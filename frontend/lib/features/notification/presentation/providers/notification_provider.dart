import 'dart:async';

import 'package:flutter/foundation.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/utils/app_logger.dart';
import '../../data/models/notification_model.dart';

export '../../data/models/notification_model.dart';

/// Khu vuc ghi log cua thong bao.
const String _khuVuc = 'ThongBao';

/// Nhip tu tai thong bao ngam de phat hien tin nhan CSKH moi va bat bong
/// bong chat noi len, ke ca khi nguoi dung dang o man khac (khong mo trang
/// Thong bao). Khong can websocket: chi la 1 lan goi GET nhe moi 2 giay -
/// do la toc do toi da hop ly cho kieu polling, cam giac gan nhu tuc thi.
const Duration _nhipHoiThongBaoNgam = Duration(seconds: 2);

/// Provider quản lý thông báo cho Menly (AP-TB1)
/// Hỗ trợ lọc theo loại thông báo: Tất cả, Đơn hàng, Khuyến mãi, Hệ thống, Chưa đọc
/// Kết nối API: GET/POST/PATCH/DELETE /api/v1/notifications
class NotificationProvider extends ChangeNotifier {
  final ApiClient _api = ApiClient();

  static const String filterAll = 'all';
  static const String filterOrder = 'order';
  static const String filterPromo = 'promo';
  static const String filterSystem = 'system';
  static const String filterUnread = 'unread';

  List<NotificationModel> _notifications = [];
  bool _isLoading = false;
  String _selectedFilter = filterAll;
  int _unreadCount = 0;

  // Phat hien tin nhan CSKH moi de hien bong bong chat noi, khong lien quan
  // den danh sach hien tren man Thong bao.
  final Set<String> _idDaThay = {};
  bool _daNapLanDau = false;
  NotificationModel? _bongBongChoHien;
  Timer? _hoiNgamTimer;

  NotificationProvider({bool autoLoad = true}) {
    if (autoLoad) {
      loadNotifications();
      _hoiNgamTimer = Timer.periodic(
        _nhipHoiThongBaoNgam,
        (_) => loadNotifications(),
      );
    }
  }

  @override
  void dispose() {
    _hoiNgamTimer?.cancel();
    super.dispose();
  }

  /// Tin nhan CSKH moi nhat dang cho hien bong bong (null neu khong co).
  NotificationModel? get bongBongChoHien => _bongBongChoHien;

  /// Goi sau khi da hien (hoac bo qua) bong bong, de khong hien lai lan nua.
  void daXuLyBongBong() {
    _bongBongChoHien = null;
  }

  List<NotificationModel> get notifications => _notifications;
  bool get isLoading => _isLoading;
  String get selectedFilter => _selectedFilter;

  int get unreadCount {
    if (_notifications.isNotEmpty) {
      return _notifications.where((n) => !n.isRead).length;
    }
    return _unreadCount;
  }

  String get unreadCountLabel => unreadCount > 99 ? '99+' : '$unreadCount';

  /// Danh sách thông báo sau khi lọc theo loại đang chọn
  List<NotificationModel> get filteredNotifications {
    switch (_selectedFilter) {
      case filterOrder:
        return _notifications.where((n) => n.type == 'order').toList();
      case filterPromo:
        return _notifications
            .where((n) => n.type == 'promo' || n.type == 'voucher')
            .toList();
      case filterSystem:
        return _notifications
            .where((n) => n.type == 'system' || n.type == 'account')
            .toList();
      case filterUnread:
        return _notifications.where((n) => !n.isRead).toList();
      case filterAll:
      default:
        return _notifications;
    }
  }

  // Thống kê số lượng theo từng loại
  int get totalCount => _notifications.length;
  int get orderCount => _notifications.where((n) => n.type == 'order').length;
  int get promoCount => _notifications
      .where((n) => n.type == 'promo' || n.type == 'voucher')
      .length;
  int get systemCount => _notifications
      .where((n) => n.type == 'system' || n.type == 'account')
      .length;

  int getCountForFilter(String filter) {
    switch (filter) {
      case filterOrder:
        return orderCount;
      case filterPromo:
        return promoCount;
      case filterSystem:
        return systemCount;
      case filterUnread:
        return unreadCount;
      case filterAll:
      default:
        return totalCount;
    }
  }

  /// Thay đổi bộ lọc hiện tại
  void setFilter(String filter) {
    if (_selectedFilter != filter) {
      _selectedFilter = filter;
      notifyListeners();
    }
  }

  /// Load danh sách thông báo từ backend (GET /api/v1/notifications)
  Future<void> loadNotifications() async {
    _isLoading = true;
    notifyListeners();
    try {
      final res = await _api.dio.get('/notifications');
      if (res.statusCode == 200 && res.data['data'] != null) {
        final list = res.data['data'] as List;
        // Server la nguon du lieu duy nhat: thay the hoan toan, khong gop voi
        // danh sach cu (tranh tro vinh vien thong bao da xoa/cua tai khoan khac).
        _notifications = list
            .map((item) =>
                NotificationModel.fromJson(Map<String, dynamic>.from(item)))
            .toList();
        final apiUnread = res.data['unread_count'];
        _unreadCount = apiUnread is num
            ? apiUnread.toInt()
            : _notifications.where((n) => !n.isRead).length;
        _phatHienTinNhanMoi();
      }
    } catch (e) {
      // Offline hoac chua dang nhap: giu nguyen danh sach dang co, khong
      // thay bang du lieu gia - thieu du lieu thi phai bao la thieu.
      AppLogger.canhBao(
        'Không tải được thông báo, giữ dữ liệu đang có',
        khuVuc: _khuVuc,
        loi: e,
      );
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// So danh sach vua tai voi lan truoc de tim tin nhan CSKH (type 'system'
  /// co conversation_id) that su moi, roi dua len thanh bong bong noi.
  ///
  /// Lan nap dau tien (mo app / dang nhap) chi danh dau "da thay" ma khong
  /// bat bong bong, tranh hien lai y het lich su cu moi lan mo app.
  void _phatHienTinNhanMoi() {
    if (!_daNapLanDau) {
      _idDaThay.addAll(_notifications.map((n) => n.id));
      _daNapLanDau = true;
      return;
    }

    // Danh sach tu server xep moi nhat truoc - lay tin nhan moi dau tien
    // gap duoc lam bong bong (du co nhieu tin den cung luc giua 2 lan hoi).
    for (final n in _notifications) {
      if (_idDaThay.contains(n.id)) continue;
      _idDaThay.add(n.id);
      if (_bongBongChoHien == null &&
          n.type == 'system' &&
          n.data?['conversation_id'] != null) {
        _bongBongChoHien = n;
      }
    }
  }

  /// Thêm một thông báo mới từ bất kỳ nơi nào trong ứng dụng
  /// (Khi đặt hàng, hủy thanh toán, áp voucher, cập nhật địa chỉ...)
  Future<void> addNotification({
    required String title,
    required String body,
    String type = 'system',
    Map<String, dynamic>? data,
  }) async {
    final newItem = NotificationModel(
      id: 'notif-${DateTime.now().millisecondsSinceEpoch}',
      title: title,
      body: body,
      type: type,
      isRead: false,
      createdAt: DateTime.now(),
      data: data,
    );

    _notifications.insert(0, newItem);
    notifyListeners();

    // Đồng bộ lên backend nếu đã đăng nhập
    try {
      final backendType =
          (type == 'order' || type == 'promo' || type == 'system')
              ? type
              : 'system';
      await _api.dio.post('/notifications', data: {
        'title': title,
        'body': body,
        'type': backendType,
        if (data != null) 'data': data,
      });
    } catch (e) {
      AppLogger.canhBao('Không tạo được thông báo', khuVuc: _khuVuc, loi: e);
    }
  }

  /// Đánh dấu 1 thông báo đã đọc (PATCH /api/v1/notifications/:id/read)
  Future<void> markRead(String id) async {
    final idx = _notifications.indexWhere((n) => n.id == id);
    if (idx >= 0) {
      _notifications[idx].isRead = true;
      if (_unreadCount > 0) _unreadCount--;
      notifyListeners();
      try {
        await _api.dio.patch('/notifications/$id/read');
      } catch (e) {
        // Da danh dau da doc trong may roi; may chu chua biet thi lan sau mo
        // app no se hien lai la chua doc.
        AppLogger.canhBao(
          'Không đánh dấu được thông báo đã đọc trên máy chủ',
          khuVuc: _khuVuc,
          loi: e,
        );
      }
    }
  }

  /// Đánh dấu tất cả đã đọc (PATCH /api/v1/notifications/read-all)
  Future<void> markAllRead() async {
    for (var n in _notifications) {
      n.isRead = true;
    }
    _unreadCount = 0;
    notifyListeners();
    try {
      await _api.dio.patch('/notifications/read-all');
    } catch (e) {
      AppLogger.canhBao(
        'Không đánh dấu được tất cả thông báo đã đọc trên máy chủ',
        khuVuc: _khuVuc,
        loi: e,
      );
    }
  }

  /// Xóa 1 thông báo (DELETE /api/v1/notifications/:id)
  Future<void> deleteNotification(String id) async {
    final removed = _notifications.cast<NotificationItem?>().firstWhere(
          (n) => n?.id == id,
          orElse: () => null,
        );
    _notifications.removeWhere((n) => n.id == id);
    if (removed != null && !removed.isRead && _unreadCount > 0) {
      _unreadCount--;
    }
    notifyListeners();
    try {
      await _api.dio.delete('/notifications/$id');
    } catch (e) {
      AppLogger.canhBao(
        'Không xóa được thông báo trên máy chủ',
        khuVuc: _khuVuc,
        loi: e,
      );
    }
  }

  /// Xóa toàn bộ thông báo đã đọc
  void clearReadNotifications() {
    _notifications.removeWhere((n) => n.isRead);
    notifyListeners();
  }

  /// Xoa du lieu cua nguoi dung truoc khi doi tai khoan.
  void clearUserData() {
    _notifications = [];
    _unreadCount = 0;
    _isLoading = false;
    notifyListeners();
  }
}
