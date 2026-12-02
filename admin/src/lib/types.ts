// ========== ORDER TYPES ==========
export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'confirmed'
  | 'shipping'
  // Database co 8 trang thai; thieu 'delivered' va 'expired' o day thi moi
  // don giao xong deu roi xuong nhanh du phong va hien nham "Cho thanh toan".
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'expired';

export interface OrderItem {
  id: string;
  orderId: string;
  variantId: string;
  productName: string;
  size: string;
  color: string;
  unitPrice: number;
  quantity: number;
}

export interface ShippingAddress {
  name: string;
  phone: string;
  address: string;
  note?: string;
}

export interface Order {
  id: string;
  code: string;
  userId: string;
  status: OrderStatus;
  paymentMethod: 'cod' | 'vnpay';
  subtotal: number;
  shippingFee: number;
  voucherCode?: string | null;
  discountAmount?: number;
  total: number;
  shipName: string;
  shipPhone: string;
  shipAddress: string;
  shippingAddress: ShippingAddress;
  createdAt: string;
  items: OrderItem[];
  /**
   * Don da duoc hoan tien qua yeu cau tra hang chua.
   *
   * Bang orders khong co trang thai "da hoan tien" nen phai mang rieng co nay,
   * khong thi don da hoan tien van hien la "Da giao hang".
   */
  refunded?: boolean;
}

// ========== PRODUCT TYPES ==========
export interface ProductVariant {
  id: string;
  productId: string;
  size: string;
  color: string;
  sku: string;
  stock: number;
}

export interface ProductImage {
  id: string;
  productId: string;
  url: string;
  sortOrder: number;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  thumbnailUrl: string | null;
  isActive?: boolean;
  /** 'pending' | 'approved' | 'rejected'. Chua duyet thi ung dung khong thay. */
  approvalStatus?: string;
  createdAt: string;
  variants?: ProductVariant[];
  images?: ProductImage[];
}

// ========== CATEGORY TYPES ==========
export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  sortOrder?: number;
}

// ========== INVENTORY TYPES ==========
export type InventoryMovementReason =
  | 'order_created'
  | 'order_cancelled'
  | 'admin_restock'
  | 'admin_correction'
  | 'admin_damaged';

/** Ba lý do người quản trị tự chọn khi chỉnh kho bằng tay. */
export const LY_DO_CHINH_KHO = [
  {
    gia_tri: 'admin_restock' as const,
    nhan: 'Nhập kho mới',
    moTa: 'Hàng mới nhập về từ nhà cung cấp.',
  },
  {
    gia_tri: 'admin_damaged' as const,
    nhan: 'Hàng hỏng / mất',
    moTa: 'Hàng vỡ, bẩn, mất — trừ khỏi kho và không bán được nữa.',
  },
  {
    gia_tri: 'admin_correction' as const,
    nhan: 'Hiệu chỉnh kiểm kê',
    moTa: 'Sửa cho khớp số đếm thực tế khi kiểm kho.',
  },
];

export interface InventoryMovement {
  id: string;
  variantId: string;
  productName?: string;
  sku?: string;
  change?: number;
  delta: number;
  reason: InventoryMovementReason;
  orderId?: string | null;
  createdBy?: string | null;
  actorId?: string | null;
  note?: string | null;
  createdAt: string;
}

// ========== AUDIT LOG TYPES ==========
export interface AuditLog {
  id: string;
  adminId?: string;
  actorId?: string;
  action: string;
  entityType?: string;
  entity?: string;
  entityId?: string | null;
  metadata?: unknown;
  before?: unknown;
  after?: unknown;
  createdAt: string;
}

// ========== USER ACCOUNT TYPES ==========
export interface UserAccount {
  id: string;
  email: string;
  name?: string;
  fullName?: string | null;
  role: 'customer' | 'admin' | 'staff' | 'guest' | 'user' | 'seller';
  createdAt: string;
  phone?: string | null;
  avatarUrl?: string | null;
  isLocked?: boolean;
  isActive?: boolean;
}

// ========== VOUCHER TYPES ==========
export type DiscountType = 'percentage' | 'fixed_amount';

export interface Voucher {
  id: string;
  code: string;
  title: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number | null;
  usageLimit: number;
  usedCount: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  createdAt: string;
}

export interface CreateVoucherInput {
  code: string;
  title: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderValue?: number;
  maxDiscount?: number | null;
  usageLimit?: number;
  startDate?: string;
  endDate: string;
  isActive?: boolean;
}
