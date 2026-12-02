import 'package:flutter/foundation.dart';
import 'package:menly_app/core/network/api_client.dart';
import 'package:menly_app/core/utils/app_logger.dart';
import 'package:menly_app/features/product/data/models/product_model.dart';

/// Khu vuc ghi log cua danh sach yeu thich.
const String _khuVuc = 'YeuThich';

/// Provider quan ly Danh sach yeu thich (Wishlist) & Nut trai tim
/// Ket noi truc tiep cac API backend da hoan thien (AP-YT1):
/// - GET /api/v1/wishlist (Lay danh sach yeu thich cua toi)
/// - POST /api/v1/wishlist/:productId (Them vao yeu thich)
/// - DELETE /api/v1/wishlist/:productId (Bo yeu thich)
/// - GET /api/v1/wishlist/check/:productId (Kiem tra da yeu thich chua)
class WishlistProvider extends ChangeNotifier {
  final ApiClient _api = ApiClient();
  final List<ProductModel> _favorites = [];
  bool _isLoading = false;
  String? _error;

  WishlistProvider() {
    loadFavorites();
  }

  List<ProductModel> get favorites => _favorites;
  int get count => _favorites.length;
  bool get isLoading => _isLoading;
  String? get error => _error;

  /// Kiem tra xem 1 san pham co dang trong danh sach yeu thich khong
  bool isFavorite(String productId) {
    return _favorites.any((p) => p.id == productId);
  }

  /// Toggle trai tim yeu thich (Them hoac Xoa) - Dong bo voi Backend.
  ///
  /// Cap nhat lac quan truoc, nhung neu may chu loi thi HOAN TAC lai de trai
  /// tim khong hien nguoc voi du lieu that (lan mo app sau se khong "nhay").
  /// Tra ve trang thai yeu thich THUC TE sau cung.
  Future<bool> toggleFavorite(ProductModel product) async {
    final exists = isFavorite(product.id);

    if (exists) {
      final index = _favorites.indexWhere((p) => p.id == product.id);
      final ProductModel removed = index >= 0 ? _favorites[index] : product;
      _favorites.removeWhere((p) => p.id == product.id);
      notifyListeners();

      // Goi API backend DELETE /api/v1/wishlist/:productId
      try {
        await _api.dio.delete('/wishlist/${product.id}');
        return false;
      } catch (e) {
        AppLogger.canhBao(
          'Không bỏ được yêu thích trên máy chủ',
          khuVuc: _khuVuc,
          loi: e,
        );
        if (!isFavorite(removed.id)) {
          _favorites.insert(index < 0 || index > _favorites.length ? 0 : index, removed);
          notifyListeners();
        }
        return true; // van con yeu thich vi da hoan tac
      }
    } else {
      _favorites.insert(0, product);
      notifyListeners();

      // Goi API backend POST /api/v1/wishlist/:productId
      try {
        await _api.dio.post('/wishlist/${product.id}');
        return true;
      } catch (e) {
        AppLogger.canhBao(
          'Không thêm được yêu thích trên máy chủ',
          khuVuc: _khuVuc,
          loi: e,
        );
        _favorites.removeWhere((p) => p.id == product.id);
        notifyListeners();
        return false; // da bo vi da hoan tac
      }
    }
  }

  /// Xoa khoi danh sach yeu thich (hoan tac neu may chu loi).
  Future<void> removeFavorite(String productId) async {
    final index = _favorites.indexWhere((p) => p.id == productId);
    if (index < 0) return;
    final ProductModel removed = _favorites[index];
    _favorites.removeAt(index);
    notifyListeners();

    try {
      await _api.dio.delete('/wishlist/$productId');
    } catch (e) {
      AppLogger.canhBao(
        'Không bỏ được yêu thích trên máy chủ',
        khuVuc: _khuVuc,
        loi: e,
      );
      if (!isFavorite(productId)) {
        _favorites.insert(index > _favorites.length ? _favorites.length : index, removed);
        notifyListeners();
      }
    }
  }

  /// Xoa toan bo (tra lai nhung muc xoa that bai tren may chu).
  Future<void> clearAll() async {
    final List<ProductModel> backup = List<ProductModel>.from(_favorites);
    _favorites.clear();
    notifyListeners();

    final List<ProductModel> failed = [];
    for (final p in backup) {
      try {
        await _api.dio.delete('/wishlist/${p.id}');
      } catch (e) {
        AppLogger.canhBao(
          'Không xóa được mục yêu thích ${p.id} trên máy chủ',
          khuVuc: _khuVuc,
          loi: e,
        );
        failed.add(p);
      }
    }
    if (failed.isNotEmpty) {
      _favorites.insertAll(0, failed);
      notifyListeners();
    }
  }

  /// Load tu Backend API GET /api/v1/wishlist (chi dung du lieu that tu may chu)
  Future<void> loadFavorites() async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final res = await _api.dio.get('/wishlist');
      if (res.statusCode == 200 && res.data['data'] != null) {
        final list = res.data['data'] as List;
        final List<ProductModel> loaded = [];

        for (var item in list) {
          if (item['products'] != null) {
            loaded.add(ProductModel.fromJson(
                Map<String, dynamic>.from(item['products'])));
          }
        }

        _favorites
          ..clear()
          ..addAll(loaded);
      } else {
        _favorites.clear();
        _error = 'Không tải được danh sách yêu thích';
      }
    } catch (e) {
      // Loi API hoac chua dang nhap -> trang thai loi that, khong dung du lieu gia
      AppLogger.canhBao(
        'Không tải được danh sách yêu thích',
        khuVuc: _khuVuc,
        loi: e,
      );
      _favorites.clear();
      _error = 'Không tải được danh sách yêu thích. Vui lòng thử lại.';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Xoa du lieu cua nguoi dung truoc khi doi tai khoan.
  void clearUserData() {
    _favorites.clear();
    _error = null;
    _isLoading = false;
    notifyListeners();
  }

}
