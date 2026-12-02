import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

/// Vang dong co dinh cho chu M + vien + vach tagline. Dung mau rieng (khong
/// theo mau nhan nguoi dung) vi mau nhan mac dinh la "Muc den" -> dat tren huy
/// hieu nen den se chim mat. Vang dong luon noi bat tren nen toi, dung chat
/// thoi trang cao cap.
const Color _logoGold = Color(0xFFCBA45C);

/// Logo thuong hieu Menly: huy hieu chu "M" ve vector + wordmark "MENLY".
///
/// Khong dung file anh (tranh phai them asset, luon sac net moi do phan giai)
/// va tu thich nghi theo sang/toi + mau nhan nguoi dung chon qua [AppColors],
/// nen dung lai duoc o man dang nhap, dang ky, man gioi thieu...
class MenlyLogo extends StatelessWidget {
  /// Canh huy hieu (hinh vuong bo goc). Wordmark co giam theo kich thuoc nay.
  final double size;

  /// An/hien dong chu "MENLY" + tagline ben duoi huy hieu.
  final bool showWordmark;

  const MenlyLogo({super.key, this.size = 76, this.showWordmark = true});

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        // Huy hieu nen muc (gan den o ca 2 che do) + chu M vang dong noi bat.
        Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(size * 0.28),
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [c.inkCard, Color.lerp(c.inkCard, Colors.black, 0.35)!],
            ),
            boxShadow: [
              BoxShadow(
                color: _logoGold.withValues(alpha: 0.30),
                blurRadius: 24,
                offset: const Offset(0, 10),
              ),
            ],
            border: Border.all(
              color: _logoGold.withValues(alpha: 0.45),
              width: 1,
            ),
          ),
          child: Center(
            child: CustomPaint(
              size: Size(size * 0.52, size * 0.46),
              painter: const _MMarkPainter(color: _logoGold),
            ),
          ),
        ),
        if (showWordmark) ...[
          SizedBox(height: size * 0.22),
          Text(
            'MENLY',
            style: TextStyle(
              fontSize: size * 0.34,
              fontWeight: FontWeight.w800,
              letterSpacing: size * 0.09,
              color: c.textPrimary,
              height: 1,
            ),
          ),
          SizedBox(height: size * 0.11),
          // Tagline co 2 vach nhan am hai ben cho cang can doi.
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              _AccentLine(color: _logoGold, width: size * 0.18),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: size * 0.1),
                child: Text(
                  'THỜI TRANG NAM',
                  style: TextStyle(
                    fontSize: size * 0.13,
                    fontWeight: FontWeight.w600,
                    letterSpacing: size * 0.04,
                    color: c.textMuted,
                  ),
                ),
              ),
              _AccentLine(color: _logoGold, width: size * 0.18),
            ],
          ),
        ],
      ],
    );
  }
}

/// Vach ngang mau nhan hai ben tagline.
class _AccentLine extends StatelessWidget {
  final Color color;
  final double width;
  const _AccentLine({required this.color, required this.width});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: 1.5,
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.55),
        borderRadius: BorderRadius.circular(1),
      ),
    );
  }
}

/// Ve chu "M" hinh hoc bang net (vung dip o giua), bo goc tron cho mem mai.
class _MMarkPainter extends CustomPainter {
  final Color color;
  const _MMarkPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    // Net day + goc noi mitre cho dinh chu M sac nhon, de doc ro tu xa.
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = size.width * 0.24
      ..strokeJoin = StrokeJoin.miter
      ..strokeMiterLimit = 8
      ..strokeCap = StrokeCap.square;

    final w = size.width;
    final h = size.height;
    // V giua sau hon (xuong gan 3/4 chieu cao) cho hinh M dut khoat.
    final path = Path()
      ..moveTo(0, h)
      ..lineTo(0, 0)
      ..lineTo(w / 2, h * 0.74)
      ..lineTo(w, 0)
      ..lineTo(w, h);

    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(_MMarkPainter oldDelegate) => oldDelegate.color != color;
}
