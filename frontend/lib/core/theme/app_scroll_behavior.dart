import 'package:flutter/material.dart';

/// Hanh vi cuon toan app: bo hieu ung "keo gian" (stretch overscroll) mac
/// dinh cua Android 12+ khi keo qua dau/cuoi danh sach - hieu ung nay lam
/// noi dung bi meo/gian hinh trong vai giay, trong xau tren man co khoi mau
/// dac (vd the khuyen mai den trong trang Thong bao). Doi sang hieu ung
/// "sang" (glow) nhe nhang hon, dung chuan Material cu, ap dung cho MOI
/// danh sach cuon trong app (ListView, GridView...) chi can sua 1 cho nay.
class AppScrollBehavior extends MaterialScrollBehavior {
  @override
  Widget buildOverscrollIndicator(
    BuildContext context,
    Widget child,
    ScrollableDetails details,
  ) {
    return GlowingOverscrollIndicator(
      axisDirection: details.direction,
      color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.35),
      child: child,
    );
  }
}
