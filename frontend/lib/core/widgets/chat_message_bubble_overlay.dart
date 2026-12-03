import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../theme/app_colors.dart';
import '../theme/app_spacing.dart';
import '../theme/app_theme.dart';
import '../../features/notification/presentation/providers/notification_provider.dart';
import '../../features/support/presentation/pages/support_chat_page.dart';

/// Bong bong tin nhan CSKH noi len tren moi man hinh khi shop vua nhan tin,
/// du khach dang khong o trong trang chat. Tu dong an sau vai giay; bam vao
/// mo thang hoi thoai, vuot sang mot ben de dong som.
///
/// Chi doc NotificationProvider.bongBongChoHien (da duoc provider phat hien
/// qua vong hoi ngam dinh ky) - khong tu goi API, khong lam gi neu khong co
/// tin nhan moi.
class ChatMessageBubbleOverlay extends StatefulWidget {
  const ChatMessageBubbleOverlay({super.key});

  @override
  State<ChatMessageBubbleOverlay> createState() =>
      _ChatMessageBubbleOverlayState();
}

class _ChatMessageBubbleOverlayState extends State<ChatMessageBubbleOverlay> {
  NotificationModel? _dangHien;
  Timer? _tuDongAn;

  static const _thoiGianHien = Duration(seconds: 6);

  void _an() {
    _tuDongAn?.cancel();
    if (mounted) setState(() => _dangHien = null);
  }

  void _moChat() {
    final nav = Navigator.of(context);
    _an();
    nav.push(MaterialPageRoute(builder: (_) => const SupportChatPage()));
  }

  @override
  void dispose() {
    _tuDongAn?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final notifProv = context.watch<NotificationProvider>();
    final moi = notifProv.bongBongChoHien;

    // Co tin moi tu provider va khac voi cai dang hien (hoac chua hien gi):
    // nhan lay de hien. Bao provider da xu ly SAU khung hinh nay (khong goi
    // notifyListeners ngay trong build, tranh loi "called during build").
    // Neu nguoi dung dang mo san trang chat thi bo qua - tin da hien thang
    // trong do roi, hien them bong bong se chi gay roi va bam vao se mo
    // chong them 1 trang chat nua.
    if (moi != null) {
      if (!SupportChatPage.dangMo) {
        _dangHien = moi;
        _tuDongAn?.cancel();
        _tuDongAn = Timer(_thoiGianHien, _an);
      }
      WidgetsBinding.instance
          .addPostFrameCallback((_) => notifProv.daXuLyBongBong());
    }

    final item = _dangHien;
    final c = AppColors.of(context);

    return IgnorePointer(
      ignoring: item == null,
      child: Align(
        alignment: Alignment.topCenter,
        child: SafeArea(
          child: AnimatedSlide(
            offset: item == null ? const Offset(0, -1.4) : Offset.zero,
            duration: const Duration(milliseconds: 280),
            curve: Curves.easeOutCubic,
            child: AnimatedOpacity(
              opacity: item == null ? 0 : 1,
              duration: const Duration(milliseconds: 200),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.lg,
                  vertical: AppSpacing.sm,
                ),
                child: item == null
                    ? const SizedBox.shrink()
                    : Dismissible(
                        key: ValueKey('chat-bubble-${item.id}'),
                        direction: DismissDirection.horizontal,
                        onDismissed: (_) => _an(),
                        child: Material(
                          color: Colors.transparent,
                          child: InkWell(
                            onTap: _moChat,
                            borderRadius:
                                BorderRadius.circular(AppTheme.radiusLg),
                            child: Container(
                              padding: const EdgeInsets.all(AppSpacing.md),
                              decoration: BoxDecoration(
                                color: c.inkCard,
                                borderRadius:
                                    BorderRadius.circular(AppTheme.radiusLg),
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.black.withValues(alpha: 0.25),
                                    blurRadius: 16,
                                    offset: const Offset(0, 6),
                                  ),
                                ],
                              ),
                              child: Row(
                                children: [
                                  CircleAvatar(
                                    radius: 18,
                                    backgroundColor:
                                        c.primary.withValues(alpha: 0.25),
                                    child: Icon(
                                      Icons.chat_bubble_rounded,
                                      size: 18,
                                      color: c.onPrimary,
                                    ),
                                  ),
                                  const SizedBox(width: AppSpacing.sm),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Text(
                                          item.title,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            color: c.onPrimary,
                                            fontWeight: FontWeight.w700,
                                            fontSize: 13,
                                          ),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          item.body,
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            color: c.onPrimary
                                                .withValues(alpha: 0.85),
                                            fontSize: 12.5,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(width: AppSpacing.xs),
                                  Icon(
                                    Icons.close_rounded,
                                    size: 18,
                                    color: c.onPrimary.withValues(alpha: 0.6),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
