import { supabase } from '../config/supabase.js';

export type SupportRole = 'customer' | 'staff' | 'admin';

export interface SupportConversation {
  id: string;
  user_id: string;
  assigned_staff_id: string | null;
  status: 'open' | 'closed';
  last_message: string | null;
  last_message_at: string;
  unread_user_count: number;
  unread_staff_count: number;
  created_at: string;
  customer?: {
    full_name: string | null;
    email: string | null;
  };
}

export interface SupportMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: SupportRole;
  content: string;
  image_url: string | null;
  is_read: boolean;
  created_at: string;
}

export class SupportChatError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = 'SupportChatError';
  }
}

// Noi luu anh dinh kem tin nhan CSKH, tach rieng khoi review-images de de
// quan ly quyen/doi ten rieng.
const CHAT_IMAGE_BUCKET = 'chat-images';

export class SupportChatModel {
  protected db = supabase;
  private bucketEnsured = false;

  private async ensureBucketExists() {
    if (this.bucketEnsured) return;
    try {
      const { data: buckets } = await this.db.storage.listBuckets();
      const exists = buckets?.some((b) => b.name === CHAT_IMAGE_BUCKET);
      if (!exists) {
        await this.db.storage.createBucket(CHAT_IMAGE_BUCKET, {
          public: true,
          fileSizeLimit: 5 * 1024 * 1024,
          allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
        });
      }
      this.bucketEnsured = true;
    } catch {
      this.bucketEnsured = true;
    }
  }

  /** Tai 1 anh dinh kem tin nhan len Supabase Storage, tra ve URL cong khai. */
  async uploadChatImage(senderId: string, file: Express.Multer.File): Promise<string> {
    await this.ensureBucketExists();

    const extMatch = file.originalname.match(/\.([a-zA-Z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : file.mimetype.split('/')[1] || 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const filePath = `${senderId}/${fileName}`;

    const { error } = await this.db.storage
      .from(CHAT_IMAGE_BUCKET)
      .upload(filePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (error) {
      throw new Error(`Lỗi tải ảnh lên lưu trữ: ${error.message}`);
    }

    const { data } = this.db.storage.from(CHAT_IMAGE_BUCKET).getPublicUrl(filePath);
    return data.publicUrl;
  }

  async getOrCreateOpenConversation(userId: string): Promise<SupportConversation> {
    const { data: existing, error: findError } = await this.db
      .from('support_conversations')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'open')
      .maybeSingle();

    if (findError) throw new Error(findError.message);
    if (existing) return existing as SupportConversation;

    const { data: created, error: createError } = await this.db
      .from('support_conversations')
      .insert({ user_id: userId })
      .select('*')
      .single();

    if (!createError && created) return created as SupportConversation;

    // Another request may have created this user's open conversation concurrently.
    const { data: concurrent, error: retryError } = await this.db
      .from('support_conversations')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'open')
      .maybeSingle();

    if (retryError || !concurrent) {
      throw new Error(createError?.message ?? retryError?.message ?? 'Không thể tạo hội thoại CSKH');
    }
    return concurrent as SupportConversation;
  }

  /**
   * Dong mot hoi thoai.
   *
   * Khong xoa tin nhan: lich su van con de tra cuu sau nay, chi la hoi thoai
   * khong con nam trong danh sach dang mo. Khach nhan tiep thi
   * getOrCreateOpenConversation se tu mo mot hoi thoai moi.
   */
  /**
   * Tao hoac mo lai hoi thoai cho mot khach hang cu the (staff chu dong nhan).
   *
   * Neu khach da co hoi thoai dang mo thi tra ve luon (khong tao them). Neu
   * hoi thoai truoc da dong, mo lai bang cach chuyen status -> 'open' de giu
   * lich su tin nhan. Neu chua co bao gio thi tao moi.
   */
  async createOrReopenForCustomer(customerId: string): Promise<SupportConversation> {
    const { data: existing, error: findOpenError } = await this.db
      .from('support_conversations')
      .select('*')
      .eq('user_id', customerId)
      .eq('status', 'open')
      .maybeSingle();

    if (findOpenError) throw new Error(findOpenError.message);
    if (existing) return existing as SupportConversation;

    // Reopen most recent closed conversation to keep history.
    const { data: closed } = await this.db
      .from('support_conversations')
      .select('*')
      .eq('user_id', customerId)
      .eq('status', 'closed')
      .order('last_message_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (closed) {
      const { data: reopened, error: reopenError } = await this.db
        .from('support_conversations')
        .update({ status: 'open' })
        .eq('id', closed.id)
        .select('*')
        .single();

      if (reopenError) throw new Error(reopenError.message);
      return reopened as SupportConversation;
    }

    const { data: created, error: createError } = await this.db
      .from('support_conversations')
      .insert({ user_id: customerId })
      .select('*')
      .single();

    if (createError || !created) {
      throw new Error(createError?.message ?? 'Không thể tạo hội thoại CSKH');
    }
    return created as SupportConversation;
  }

  async closeConversation(conversationId: string): Promise<void> {
    const { error } = await this.db
      .from('support_conversations')
      .update({ status: 'closed' })
      .eq('id', conversationId);

    if (error) throw new Error(error.message);
  }

  async listOpenConversations(): Promise<SupportConversation[]> {
    const { data, error } = await this.db
      .from('support_conversations')
      .select('*')
      .eq('status', 'open')
      .order('last_message_at', { ascending: false })
      .limit(200);

    if (error) throw new Error(error.message);
    const conversations = (data ?? []) as SupportConversation[];
    if (conversations.length === 0) return conversations;

    const userIds = [...new Set(conversations.map((conversation) => conversation.user_id))];
    const { data: profiles, error: profileError } = await this.db
      .from('profiles')
      .select('id, full_name, email')
      .in('id', userIds);

    if (profileError) throw new Error(profileError.message);
    const profilesById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    return conversations.map((conversation) => {
      const profile = profilesById.get(conversation.user_id);
      return {
        ...conversation,
        customer: {
          full_name: profile?.full_name ?? null,
          email: profile?.email ?? null,
        },
      };
    });
  }

  /**
   * Danh sach khach hang (chi id/ho ten/email) de nhan vien chon mo hoi
   * thoai truoc. Rieng cho nhan vien vi bang profiles day du (AdminModel)
   * chi admin duoc xem - o day chi lo du du lieu toi thieu cho modal "Nhan
   * truoc", khong lo trang thai khoa/vai tro cua nguoi dung khac.
   */
  async listCustomers(): Promise<{ id: string; full_name: string | null; email: string | null }[]> {
    const { data, error } = await this.db
      .from('profiles')
      .select('id, full_name, email')
      .eq('role', 'customer')
      .order('full_name', { ascending: true });

    if (error) throw new Error(error.message);
    return data ?? [];
  }

  async assertCanAccess(conversationId: string, userId: string, role: string): Promise<SupportConversation> {
    const { data, error } = await this.db
      .from('support_conversations')
      .select('*')
      .eq('id', conversationId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) throw new SupportChatError('Không tìm thấy hội thoại CSKH', 404);

    const conversation = data as SupportConversation;
    const isStaff = role === 'staff' || role === 'admin';
    if (!isStaff && conversation.user_id !== userId) {
      throw new SupportChatError('Bạn không có quyền truy cập hội thoại này', 403);
    }
    return conversation;
  }

  /**
   * Lay tin nhan theo tung doan thay vi ca hoi thoai.
   *
   * Man chat tu lam moi 2 giay mot lan. Neu lan nao cung keo ve toan bo doan
   * chat thi hoi thoai cang dai, moi vong lam moi cang nang - 500 tin nhan moi
   * 2 giay la vo ly. Gio:
   *   - khong co moc    -> lay 'limit' tin moi nhat (man vua mo)
   *   - co 'tuMoc'      -> chi lay tin tu moc do tro di (vong lam moi)
   *   - co 'truocMoc'   -> lay tin cu hon moc do (bam "xem tin cu hon")
   *
   * Dung >= va <= chu khong phai > va < de khong bo sot tin trung dung mot
   * moc thoi gian; phia goi tu loai trung theo id.
   */
  async listMessages(
    conversationId: string,
    tuyChon: { tuMoc?: string; truocMoc?: string; limit?: number } = {},
  ): Promise<SupportMessage[]> {
    const limit = Math.min(Math.max(tuyChon.limit ?? 50, 1), 200);
    let truyVan = this.db
      .from('support_messages')
      .select('*')
      .eq('conversation_id', conversationId);

    if (tuyChon.tuMoc) {
      // Tin moi: lay xuoi tu moc tro di.
      truyVan = truyVan
        .gte('created_at', tuyChon.tuMoc)
        .order('created_at', { ascending: true })
        .limit(limit);
      const { data, error } = await truyVan;
      if (error) throw new Error(error.message);
      return (data ?? []) as SupportMessage[];
    }

    // Tin cu: lay nguoc tu moc lui ve, hoac lay nhung tin moi nhat khi chua co
    // moc nao. Ca hai deu phai dao lai cho dung thu tu thoi gian.
    if (tuyChon.truocMoc) {
      truyVan = truyVan.lte('created_at', tuyChon.truocMoc);
    }
    const { data, error } = await truyVan
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(error.message);
    return ((data ?? []) as SupportMessage[]).reverse();
  }

  async sendMessage(
    conversationId: string,
    senderId: string,
    senderRole: SupportRole,
    content: string,
    imageUrl: string | null = null,
  ): Promise<SupportMessage> {
    const { data, error } = await this.db
      .from('support_messages')
      .insert({
        conversation_id: conversationId,
        sender_id: senderId,
        sender_role: senderRole,
        content,
        image_url: imageUrl,
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return data as SupportMessage;
  }

  /**
   * Bao cho khach biet co tin nhan moi tu shop, ghi vao bang notifications
   * chung (mobile da co san man "Thong bao" + badge chuong doc bang nay).
   * Khong co websocket/FCM nen day la cach toi thieu de khach khong phai tu
   * mo trang chat moi biet co tin moi.
   */
  async notifyCustomerNewMessage(customerId: string, conversationId: string, preview: string): Promise<void> {
    const body = preview.length > 120 ? `${preview.slice(0, 120)}...` : preview;
    const { error } = await this.db.from('notifications').insert({
      user_id: customerId,
      title: 'Tin nhắn mới từ Menly',
      body,
      type: 'system',
      data: { conversation_id: conversationId },
    });
    if (error) console.error('Khong tao duoc thong bao tin nhan CSKH:', error.message);
  }

  /**
   * Danh dau da doc nhung chi khi that su con tin chua doc. Man chat tu tai lai
   * moi 5 giay, neu lan nao cung chay hai cau UPDATE thi phan lon la chay khong.
   * Tra ve true khi co ghi xuong database.
   */
  async markReadIfNeeded(
    conversation: SupportConversation,
    userId: string,
    role: string
  ): Promise<boolean> {
    const isStaff = role === 'staff' || role === 'admin';
    const chuaDoc = isStaff ? conversation.unread_staff_count : conversation.unread_user_count;
    if (!chuaDoc || chuaDoc <= 0) return false;
    await this.markRead(conversation.id, userId, role);
    return true;
  }

  async markRead(conversationId: string, userId: string, role: string): Promise<void> {
    const isStaff = role === 'staff' || role === 'admin';
    const { error: messageError } = await this.db
      .from('support_messages')
      .update({ is_read: true })
      .eq('conversation_id', conversationId)
      .neq('sender_id', userId)
      .eq('is_read', false);

    if (messageError) throw new Error(messageError.message);

    const { error: conversationError } = await this.db
      .from('support_conversations')
      .update(isStaff ? { unread_staff_count: 0 } : { unread_user_count: 0 })
      .eq('id', conversationId);

    if (conversationError) throw new Error(conversationError.message);
  }
}
