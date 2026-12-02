import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:menly_app/core/network/api_client.dart';
import 'package:menly_app/core/utils/app_logger.dart';
import 'package:menly_app/features/cart/data/models/cart_item_model.dart';
import 'package:menly_app/features/product/data/models/product_model.dart';
import 'package:menly_app/features/voucher/data/models/voucher_model.dart';
import 'package:menly_app/core/network/api_error.dart';
import 'package:menly_app/features/order/data/models/shipping_policy_model.dart';
import 'package:menly_app/features/order/data/services/shipping_policy_service.dart';

/// Khu vuc ghi log cua gio hang.
const String _khuVuc = 'GioHang';

/// Version key de xoa cache cu khi format thay doi.
const String _kCacheVersion = 'v3';

/// Provider quan ly Gio hang va Ap dung ma giam gia
/// Ket noi truc tiep cac API backend moi nhat (AP-GH1, AP-VC1):
/// - GET /api/v1/cart (Xem chi tiet gio hang tu may chu)
/// - POST /api/v1/cart/items (Them san pham vao gio hang)
/// - PUT /api/v1/cart/items/:variantId (Cap nhat so luong mon)
/// - DELETE /api/v1/cart/items/:variantId (Xoa 1 mon)
/// - DELETE /api/v1/cart (Xoa ca gio hang)
/// - POST /api/v1/orders/shipping-fee (Tinh phi ship tu backend)
class CartProvider extends ChangeNotifier {
  final ApiClient _api = ApiClient();
  final List<CartItemModel> _items = [];
  VoucherModel? _appliedVoucher;
  int? _shippingFeeFromApi;
  /// Phuong thuc giao hang khach dang chon, de tinh tam dung muc phi khi
  /// khong goi duoc API.
  String _shippingMethod = 'standard';
  String? _shippingNote;
  bool _isLoading = false;
  String? _errorMessage;

  /// Danh dau provider da bi thao, de khong goi notifyListeners nua.
  bool _daHuy = false;

  @override
  void dispose() {
    _daHuy = true;
    super.dispose();
  }

  final RegExp _uuidRegex = RegExp(
      r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$');

  CartProvider() {
    _loadFromLocalCache().then((_) => loadCartFromApi());
    // Tai bang gia giao hang de co so lieu du phong khi API tinh phi loi.
    // Co the provider da bi thao truoc khi API tra loi, luc do goi
    // notifyListeners se nem loi "used after being disposed".
    ShippingPolicyService.instance.tai().then((_) {
      if (_daHuy) return;
      notifyListeners();
    });
  }

  /// Bang gia giao hang may chu dang ap dung (null khi chua tai duoc).
  ShippingPolicyModel? get shippingPolicy => ShippingPolicyService.instance.daTai;

  Future<void> _loadFromLocalCache() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      // Clear cache khi version thay doi de tranh loi parse format cu.
      final cachedVersion = prefs.getString('cached_cart_version');
      if (cachedVersion != _kCacheVersion) {
        await prefs.remove('cached_cart_items');
        await prefs.setString('cached_cart_version', _kCacheVersion);
        return;
      }
      final savedStr = prefs.getString('cached_cart_items');
      if (savedStr != null && savedStr.isNotEmpty) {
        final decoded = jsonDecode(savedStr);
        if (decoded is List && decoded.isNotEmpty) {
          _items.clear();
          for (final item in decoded) {
            if (item is! Map) continue;
            try {
              _items.add(CartItemModel.fromJson(Map<String, dynamic>.from(item)));
            } catch (_) {
              // Bo qua item bi hong, khong de ca gio hang sap vi 1 mon
            }
          }
          notifyListeners();
        }
      }
    } catch (e, s) {
      AppLogger.loi(
        'Không đọc được giỏ hàng đã lưu trong máy',
        khuVuc: _khuVuc,
        loi: e,
        stackTrace: s,
      );
    }
  }

  Future<void> _saveToLocalCache() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final encoded = jsonEncode(_items.map((i) => i.toJson()).toList());
      await prefs.setString('cached_cart_items', encoded);
      await prefs.setString('cached_cart_version', _kCacheVersion);
    } catch (e, s) {
      AppLogger.loi(
        'Không lưu được giỏ hàng vào máy',
        khuVuc: _khuVuc,
        loi: e,
        stackTrace: s,
      );
    }
  }

  List<CartItemModel> get items => _items;
  VoucherModel? get appliedVoucher => _appliedVoucher;
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;
  String? get shippingNote => _shippingNote;

  /// Tong so san pham trong gio
  int get totalItemCount => _items.fold(0, (sum, item) => sum + item.quantity);

  /// Cac san pham dang duoc tick chon
  List<CartItemModel> get selectedItems =>
      _items.where((i) => i.isSelected).toList();

  /// Co dang chon tat ca khong?
  bool get isAllSelected =>
      _items.isNotEmpty && _items.every((i) => i.isSelected);

  /// Tam tinh cua cac mon duoc chon
  int get selectedSubtotal =>
      selectedItems.fold(0, (sum, item) => sum + item.totalPrice);

  /// So tien giam gia tu voucher da ap dung (AP-VC1)
  int get discountAmount {
    if (_appliedVoucher == null) return 0;
    return _appliedVoucher!.calculateDiscount(selectedSubtotal);
  }

  /// Phi van chuyen. Con so chinh thuc luon den tu API
  /// POST /orders/shipping-fee; truong hop goi API that bai thi tinh tam theo
  /// bang gia /orders/shipping-policy chu khong viet cung gia trong app.
  int get shippingFee {
    if (selectedItems.isEmpty) return 0;
    if (_shippingFeeFromApi != null) return _shippingFeeFromApi!;

    final policy = shippingPolicy;
    if (policy == null) return 0;

    final code = _appliedVoucher?.code.toUpperCase() ?? '';
    final duocFreeship = selectedSubtotal >= policy.freeShippingThreshold ||
        code.contains('FREESHIP') ||
        code.startsWith('FS');
    if (duocFreeship) return 0;
    return policy.phiGoc(_shippingMethod);
  }

  /// Tong tien can thanh toan cuoi cung
  int get finalTotal {
    if (selectedItems.isEmpty) return 0;
    final total = selectedSubtotal - discountAmount + shippingFee;
    return total > 0 ? total : 0;
  }

  /// Tinh phi van chuyen tu Backend API: POST /api/v1/orders/shipping-fee (ho tro ca mua ngay customSubtotal)
  Future<void> calculateShippingFeeApi(
      {String province = '',
      String shippingMethod = 'standard',
      int? customSubtotal}) async {
    _shippingMethod = shippingMethod;
    final subtotal = customSubtotal ?? selectedSubtotal;
    if (subtotal <= 0 && selectedItems.isEmpty) {
      _shippingFeeFromApi = 0;
      _shippingNote = null;
      notifyListeners();
      return;
    }

    try {
      final res = await _api.dio.post('/orders/shipping-fee', data: {
        'subtotal': subtotal,
        if (province.isNotEmpty) 'province': province,
        'shippingMethod': shippingMethod,
        if (_appliedVoucher != null) 'voucherCode': _appliedVoucher!.code,
      });

      if (res.statusCode == 200 &&
          res.data != null &&
          res.data['data'] != null) {
        final data = res.data['data'];
        if (data['shippingFee'] is num) {
          _shippingFeeFromApi = (data['shippingFee'] as num).toInt();
        }
        _shippingNote = data['note']?.toString();
        notifyListeners();
      }
    } catch (e) {
      // Khong tinh duoc phi ship tu backend -> dung chinh sach local trong getter shippingFee
      AppLogger.canhBao(
        'Không tính được phí ship từ máy chủ, dùng bảng giá trong máy',
        khuVuc: _khuVuc,
        loi: e,
      );
      _shippingFeeFromApi = null;
      notifyListeners();
    }
  }

  // =================== AP-GH1: KẾT NỐI API BACKEND GIỎ HÀNG ===================

  /// Goi API GET /api/v1/cart de dong bo gio hang tu may chu
  Future<void> loadCartFromApi() async {
    _isLoading = true;
    notifyListeners();

    try {
      final res = await _api.dio.get('/cart');
      if (res.statusCode == 200 && res.data != null) {
        final cartData = res.data['data'] ?? res.data;
        final rawItems = cartData['items'] ?? cartData;

        if (rawItems is List) {
          _items.clear();
          for (var item in rawItems) {
            if (item is! Map) continue;
            try {
              _items.add(CartItemModel.fromBackendJson(
                  Map<String, dynamic>.from(item)));
            } catch (itemErr) {
              AppLogger.canhBao(
                'Bỏ qua item giỏ hàng lỗi parse từ API',
                khuVuc: _khuVuc,
                loi: itemErr,
              );
            }
          }
          _saveToLocalCache();
        }
      }
    } catch (e) {
      // Giu nguyen gio hang hien tai khi loi mang hoac chua dang nhap
      AppLogger.canhBao(
        'Không tải được giỏ hàng từ máy chủ, giữ nguyên giỏ trong máy',
        khuVuc: _khuVuc,
        loi: e,
      );
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Them san pham vao gio (POST /api/v1/cart/items)
  Future<bool> addToCart(ProductModel product,
      {String size = '', String color = '', int quantity = 1}) async {
    ProductVariantModel? selectedVariant;
    for (final variant in product.variants) {
      final sameSize = variant.size.toLowerCase() == size.toLowerCase();
      final sameColor = variant.color.toLowerCase() == color.toLowerCase();
      if (sameSize && sameColor) {
        selectedVariant = variant;
        break;
      }
    }
    if (selectedVariant == null ||
        !_uuidRegex.hasMatch(selectedVariant.id) ||
        selectedVariant.stock < quantity) {
      _errorMessage =
          'Biến thể đã chọn không còn hàng hoặc chưa được thiết lập.';
      notifyListeners();
      return false;
    }

    final existingIndex = _items.indexWhere(
      (item) =>
          item.product.id == product.id &&
          item.size.toLowerCase() == size.toLowerCase() &&
          item.color.toLowerCase() == color.toLowerCase(),
    );

    final variantId = selectedVariant.id;
    final previousQuantity =
        existingIndex >= 0 ? _items[existingIndex].quantity : null;
    final newQuantity = (previousQuantity ?? 0) + quantity;
    if (newQuantity > selectedVariant.stock || newQuantity > 20) {
      _errorMessage = 'Số lượng vượt quá tồn kho hiện tại.';
      notifyListeners();
      return false;
    }

    if (existingIndex >= 0) {
      _items[existingIndex].quantity = newQuantity;
    } else {
      _items.insert(
          0,
          CartItemModel(
            id: 'cart-${DateTime.now().millisecondsSinceEpoch}',
            product: product,
            variantId: variantId,
            size: size,
            color: color,
            quantity: quantity,
            isSelected: true,
          ));
    }
    _errorMessage = null;
    notifyListeners();

    try {
      final res = await _api.dio.post('/cart/items', data: {
        'variantId': variantId,
        'quantity': quantity,
      });
      final rawList = res.data?['data'];
      if (rawList is! List) {
        throw StateError('Backend trả về giỏ hàng không hợp lệ');
      }
      _items
        ..clear()
        ..addAll(rawList.map((item) =>
            CartItemModel.fromBackendJson(Map<String, dynamic>.from(item))));
      _saveToLocalCache();
      notifyListeners();
      return true;
    } catch (error) {
      if (existingIndex >= 0 && previousQuantity != null) {
        _items[existingIndex].quantity = previousQuantity;
      } else {
        _items.removeWhere((item) => item.variantId == variantId);
      }
      _errorMessage = friendlyErrorMessage(error,
          fallback: 'Không thêm được vào giỏ hàng, vui lòng thử lại.');
      notifyListeners();
      return false;
    }
  }

  /// Tang so luong (+1) (PUT /api/v1/cart/items/:variantId)
  Future<void> incrementQuantity(String cartItemId) async {
    final index = _items.indexWhere((i) => i.id == cartItemId);
    if (index >= 0 && _items[index].quantity < 20) {
      _items[index].quantity++;
      final item = _items[index];
      _saveToLocalCache();
      notifyListeners();

      if (_uuidRegex.hasMatch(item.variantId)) {
        try {
          await _api.dio.put('/cart/items/${item.variantId}', data: {
            'quantity': item.quantity,
          });
        } catch (e) {
          // Gio hang trong may da doi roi ma may chu chua biet. Khong ghi lai
          // thi khong the giai thich vi sao mo app tren may khac lai ra so cu.
          AppLogger.canhBao(
            'Không đồng bộ được số lượng lên máy chủ',
            khuVuc: _khuVuc,
            loi: e,
          );
        }
      }
    }
  }

  /// Giam so luong (-1) (PUT /api/v1/cart/items/:variantId hoac DELETE)
  Future<void> decrementQuantity(String cartItemId) async {
    final index = _items.indexWhere((i) => i.id == cartItemId);
    if (index >= 0) {
      if (_items[index].quantity > 1) {
        _items[index].quantity--;
        final item = _items[index];
        _saveToLocalCache();
        notifyListeners();

        if (_uuidRegex.hasMatch(item.variantId)) {
          try {
            await _api.dio.put('/cart/items/${item.variantId}', data: {
              'quantity': item.quantity,
            });
          } catch (e) {
            AppLogger.canhBao(
              'Không đồng bộ được số lượng lên máy chủ',
              khuVuc: _khuVuc,
              loi: e,
            );
          }
        }
      } else {
        await removeItem(cartItemId);
      }
    }
  }

  /// Xoa 1 mon khoi gio (DELETE /api/v1/cart/items/:variantId)
  Future<void> removeItem(String cartItemId) async {
    final index = _items.indexWhere((i) => i.id == cartItemId);
    if (index >= 0) {
      final variantId = _items[index].variantId;
      _items.removeAt(index);
      _checkVoucherEligibility();
      _saveToLocalCache();
      notifyListeners();

      if (_uuidRegex.hasMatch(variantId)) {
        try {
          await _api.dio.delete('/cart/items/$variantId');
        } catch (e) {
          AppLogger.canhBao(
            'Không xóa được sản phẩm khỏi giỏ trên máy chủ',
            khuVuc: _khuVuc,
            loi: e,
          );
        }
      }
    }
  }

  /// Chon / Bo chon 1 mon
  void toggleItemSelected(String cartItemId) {
    final index = _items.indexWhere((i) => i.id == cartItemId);
    if (index >= 0) {
      _items[index].isSelected = !_items[index].isSelected;
      _checkVoucherEligibility();
      notifyListeners();
    }
  }

  /// Chon tat ca / Bo chon tat ca
  void toggleSelectAll() {
    final targetState = !isAllSelected;
    for (var item in _items) {
      item.isSelected = targetState;
    }
    _checkVoucherEligibility();
    notifyListeners();
  }

  /// Xóa các sản phẩm đã mua thành công ra khỏi giỏ hàng (cả ở state cục bộ, cache và máy chủ)
  Future<void> removePurchasedItems(List<CartItemModel> purchasedItems) async {
    final purchasedVariantIds = purchasedItems.map((e) => e.variantId).toSet();
    final toRemove = _items.where((i) => purchasedVariantIds.contains(i.variantId)).toList();
    if (toRemove.isEmpty) {
      toRemove.addAll(_items.where((i) => i.isSelected));
    }
    _items.removeWhere((i) => toRemove.contains(i) || purchasedVariantIds.contains(i.variantId));
    _appliedVoucher = null;
    _shippingFeeFromApi = null;
    _shippingNote = null;
    _saveToLocalCache();
    notifyListeners();

    for (var item in toRemove) {
      if (_uuidRegex.hasMatch(item.variantId)) {
        try {
          await _api.dio.delete('/cart/items/${item.variantId}');
        } catch (e) {
          AppLogger.canhBao(
            'Không xóa được sản phẩm khỏi giỏ trên máy chủ',
            khuVuc: _khuVuc,
            loi: e,
          );
        }
      }
    }
    await loadCartFromApi();
  }

  /// Xoa cac mon da duoc tick chon sau khi dat hang thanh cong
  Future<void> clearSelectedItems() async {
    final toRemove = _items.where((i) => i.isSelected).toList();
    _items.removeWhere((i) => i.isSelected);
    _appliedVoucher = null;
    _shippingFeeFromApi = null;
    _shippingNote = null;
    _saveToLocalCache();
    notifyListeners();

    for (var item in toRemove) {
      if (_uuidRegex.hasMatch(item.variantId)) {
        try {
          await _api.dio.delete('/cart/items/${item.variantId}');
        } catch (e) {
          AppLogger.canhBao(
            'Không xóa được sản phẩm khỏi giỏ trên máy chủ',
            khuVuc: _khuVuc,
            loi: e,
          );
        }
      }
    }
  }

  /// Xoa sach gio hang (DELETE /api/v1/cart)
  Future<void> clearCart() async {
    _items.clear();
    _appliedVoucher = null;
    _shippingFeeFromApi = null;
    _shippingNote = null;
    _saveToLocalCache();
    notifyListeners();

    try {
      await _api.dio.delete('/cart');
    } catch (e) {
      AppLogger.canhBao(
        'Không xóa được giỏ hàng trên máy chủ',
        khuVuc: _khuVuc,
        loi: e,
      );
    }
  }

  // =================== AP-VC1: ÁP DỤNG MÃ GIẢM GIÁ ===================

  String? applyVoucher(VoucherModel voucher) {
    // Khong gioi han so tien don hang de ap dung voucher
    _appliedVoucher = voucher;
    notifyListeners();
    return null;
  }

  Future<void> updateQuantity(String cartItemId, int newQty) async {
    if (newQty <= 0) {
      await removeItem(cartItemId);
      return;
    }
    final index = _items.indexWhere((i) => i.id == cartItemId);
    if (index >= 0) {
      _items[index].quantity = newQty > 20 ? 20 : newQty;
      final item = _items[index];
      notifyListeners();

      if (_uuidRegex.hasMatch(item.variantId)) {
        try {
          await _api.dio.put('/cart/items/${item.variantId}', data: {
            'quantity': item.quantity,
          });
        } catch (e) {
          // Gio hang trong may da doi roi ma may chu chua biet. Khong ghi lai
          // thi khong the giai thich vi sao mo app tren may khac lai ra so cu.
          AppLogger.canhBao(
            'Không đồng bộ được số lượng lên máy chủ',
            khuVuc: _khuVuc,
            loi: e,
          );
        }
      }
    }
  }

  void toggleItemSelection(String cartItemId) {
    final index = _items.indexWhere((i) => i.id == cartItemId);
    if (index >= 0) {
      _items[index].isSelected = !_items[index].isSelected;
      notifyListeners();
    }
  }

  void removeVoucher() {
    _appliedVoucher = null;
    notifyListeners();
  }

  void _checkVoucherEligibility() {
    // Khong gioi han so tien don hang
  }

  /// Xoa du lieu cua nguoi dung truoc khi doi tai khoan.
  void clearUserData() {
    _items.clear();
    _shippingFeeFromApi = null;
    _shippingNote = null;
    _errorMessage = null;
    _isLoading = false;
    notifyListeners();
  }

}
