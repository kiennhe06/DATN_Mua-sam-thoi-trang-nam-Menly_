'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Header } from '../../components/Header';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  MessageSquare,
  PackageCheck,
  PackageX,
  RefreshCcw,
  Undo2,
  Wallet,
  X,
} from 'lucide-react';
import { useConfirm, usePrompt } from '../../components/ConfirmDialog';
import {
  OrderReturn,
  fetchOrderReturns,
  updateOrderReturn,
} from '../../lib/api';

const TRANG_THAI: Record<string, { chu: string; lop: string; dot: string }> = {
  requested:            { chu: 'Chờ duyệt',           lop: 'bg-warn-bg text-warn border-warn-line',          dot: 'bg-warn' },
  shop_approved:        { chu: 'Đã duyệt · chờ nhận', lop: 'bg-camel/15 text-camel-dark border-camel/30',    dot: 'bg-camel' },
  shop_rejected:        { chu: 'Đã từ chối',           lop: 'bg-danger-bg text-danger border-danger-line',    dot: 'bg-danger' },
  admin_dispute_review: { chu: 'Khiếu nại',            lop: 'bg-warn-bg text-warn border-warn-line',          dot: 'bg-warn' },
  refunded:             { chu: 'Đã hoàn tiền',         lop: 'bg-ok-bg text-ok border-ok-line',                dot: 'bg-ok' },
  exchanged:            { chu: 'Đã đổi size',          lop: 'bg-steel/10 text-steel border-steel/20',       dot: 'bg-steel' },
  rejected:             { chu: 'Đã từ chối',           lop: 'bg-danger-bg text-danger border-danger-line',    dot: 'bg-danger' },
};

const BORDER_ACCENT: Record<string, string> = {
  requested:            'border-l-warn',
  shop_approved:        'border-l-camel',
  shop_rejected:        'border-l-danger',
  admin_dispute_review: 'border-l-warn',
  refunded:             'border-l-ok',
  exchanged:            'border-l-blue-400',
  rejected:             'border-l-danger',
};

function dinhDangNgay(iso: string) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('vi-VN');
}

type Tab = 'all' | 'pending' | 'done';

const PENDING = new Set(['requested', 'shop_approved', 'admin_dispute_review']);

export default function ReturnsPage() {
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const [returns, setReturns] = useState<OrderReturn[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [dangLuu, setDangLuu] = useState<string | null>(null);
  const [nhacGiaoHang, setNhacGiaoHang] = useState<{ orderId: string } | null>(null);
  const [tab, setTab] = useState<Tab>('all');
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setReturns(await fetchOrderReturns());
    } catch (e) {
      setReturns([]);
      setLoadError(e instanceof Error ? e.message : 'Không tải được danh sách trả hàng.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function doiTrangThai(
    yeuCau: OrderReturn,
    status: string,
    thongBao: string,
    them: { restock?: boolean; rejectionReason?: string | null } = {},
  ) {
    setDangLuu(yeuCau.id);
    try {
      const saved = await updateOrderReturn(yeuCau.id, { status, ...them });
      setReturns((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
      setMsg({ text: thongBao, type: 'success' });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : 'Không cập nhật được yêu cầu', type: 'error' });
    } finally {
      setDangLuu(null);
    }
  }

  async function hoanTien(yeuCau: OrderReturn, nhapLaiKho: boolean) {
    const moTa = nhapLaiKho ? 'hàng còn bán được → sẽ cộng lại vào kho' : 'hàng lỗi → KHÔNG cộng lại vào kho';
    const ok = await confirmDialog({
      title: `Hoàn tiền ${yeuCau.refundAmount.toLocaleString('vi-VN')} ₫?`,
      message: `Đơn ${yeuCau.orderId.slice(0, 8)}… · ${moTa}. Thao tác này không hoàn tác được.`,
      confirmLabel: 'Hoàn tiền',
      danger: true,
    });
    if (!ok) return;
    doiTrangThai(yeuCau, 'refunded', nhapLaiKho ? 'Đã hoàn tiền và nhập lại kho' : 'Đã hoàn tiền, không nhập lại kho', { restock: nhapLaiKho });
  }

  async function doiSize(yeuCau: OrderReturn, hangCuConBanDuoc: boolean) {
    const moTa = hangCuConBanDuoc ? 'size cũ cộng lại vào kho' : 'size cũ bị lỗi, KHÔNG cộng vào kho';
    const ok = await confirmDialog({
      title: `Duyệt đổi size cho đơn ${yeuCau.orderId.slice(0, 8)}…?`,
      message: `Kho trừ 1 cái ở size mới, ${moTa}. Tiền giữ nguyên. Thao tác này không hoàn tác được.`,
      confirmLabel: 'Duyệt đổi size',
    });
    if (!ok) return;
    doiTrangThai(yeuCau, 'exchanged', 'Đã duyệt đổi size', { restock: hangCuConBanDuoc });
    setNhacGiaoHang({ orderId: yeuCau.orderId });
  }

  async function tuChoi(yeuCau: OrderReturn) {
    const lyDo = await promptDialog({
      title: 'Từ chối yêu cầu trả hàng',
      message: 'Nhập lý do từ chối để khách hiểu (có thể để trống).',
      placeholder: 'VD: Sản phẩm đã qua sử dụng, không đủ điều kiện đổi trả…',
      confirmLabel: 'Từ chối yêu cầu',
      multiline: true,
      danger: true,
    });
    if (lyDo === null) return;
    doiTrangThai(yeuCau, 'shop_rejected', 'Đã từ chối yêu cầu', { rejectionReason: lyDo.trim() || null });
  }

  const pendingCount = returns.filter((r) => PENDING.has(r.status)).length;
  const exchangeCount = returns.filter((r) => r.requestType === 'exchange').length;
  const refundCount = returns.filter((r) => r.requestType !== 'exchange').length;

  const shown = returns.filter((r) =>
    tab === 'pending' ? PENDING.has(r.status) : tab === 'done' ? !PENDING.has(r.status) : true
  );

  return (
    <div className="flex flex-1 flex-col">
      <Header
        title="Yêu cầu trả hàng"
        subtitle="Duyệt, từ chối và hoàn tiền cho yêu cầu trả hàng của khách"
        onRefresh={load}
      />

      <div className="flex-1 space-y-5 p-4 sm:p-6 xl:p-8">

        {/* Ship reminder banner */}
        {nhacGiaoHang && (
          <div className="flex items-start gap-3 rounded-2xl border border-camel/40 bg-camel-tint px-4 py-3.5">
            <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-camel-dark" />
            <div className="flex-1 text-sm">
              <p className="font-bold text-camel-dark">Nhớ giao hàng size mới cho khách!</p>
              <p className="mt-0.5 text-ink-mid">
                Đơn <span className="font-mono font-semibold">{nhacGiaoHang.orderId.slice(0, 8)}…</span> đã được duyệt đổi size. Hãy chuẩn bị và gửi hàng sớm.
              </p>
            </div>
            <button type="button" onClick={() => setNhacGiaoHang(null)} className="shrink-0 text-xs font-semibold text-camel-dark hover:underline">Đã biết</button>
          </div>
        )}

        {/* Alerts */}
        {loadError && (
          <p className="rounded-2xl border border-danger-line bg-danger-bg px-4 py-3 text-sm text-danger">{loadError}</p>
        )}
        {msg && (
          <p className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm ${msg.type === 'success' ? 'border-ok-line bg-ok-bg text-ok' : 'border-danger-line bg-danger-bg text-danger'}`}>
            {msg.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {msg.text}
          </p>
        )}

        {/* Stats */}
        {!loading && !loadError && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Tổng yêu cầu', value: returns.length, icon: RefreshCcw, color: 'text-ink-mid bg-tint' },
              { label: 'Chờ xử lý',    value: pendingCount,   icon: Clock,      color: 'text-warn bg-warn-bg' },
              { label: 'Đổi size',      value: exchangeCount,  icon: ArrowLeftRight, color: 'text-steel bg-steel/10' },
              { label: 'Hoàn tiền',    value: refundCount,    icon: Wallet,     color: 'text-ok bg-ok-bg' },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-3 rounded-2xl border border-line bg-panel px-4 py-3 shadow-panel">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${s.color}`}>
                  <s.icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">{s.label}</p>
                  <p className="text-lg font-bold leading-tight text-ink">{s.value}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 rounded-xl border border-line bg-tint p-1 w-fit">
          {([
            { key: 'all',     label: 'Tất cả',       count: returns.length },
            { key: 'pending', label: 'Chờ xử lý',    count: pendingCount },
            { key: 'done',    label: 'Đã xử lý',     count: returns.length - pendingCount },
          ] as { key: Tab; label: string; count: number }[]).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                tab === t.key ? 'bg-panel text-ink shadow-panel border border-line' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${tab === t.key ? 'bg-camel-tint text-camel-dark' : 'bg-line text-ink-muted'}`}>
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {/* List */}
        {loading ? (
          <p className="py-20 text-center text-sm text-ink-muted">Đang tải...</p>
        ) : shown.length === 0 ? (
          <p className="py-20 text-center text-sm text-ink-muted">Không có yêu cầu nào</p>
        ) : (
          <div className="space-y-3">
            {shown.map((yeuCau) => {
              const nhan = TRANG_THAI[yeuCau.status] ?? { chu: yeuCau.status, lop: 'bg-tint text-ink-mid border-line', dot: 'bg-ink-muted' };
              const accent = BORDER_ACCENT[yeuCau.status] ?? 'border-l-line';
              const choXuLy = PENDING.has(yeuCau.status);
              const dangBan = dangLuu === yeuCau.id;
              const isExchange = yeuCau.requestType === 'exchange';

              return (
                <article
                  key={yeuCau.id}
                  className={`rounded-2xl border border-line border-l-4 ${accent} bg-panel shadow-panel overflow-hidden`}
                >
                  {/* Header row */}
                  <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          isExchange ? 'border-blue-200 bg-steel/10 text-steel' : 'border-line bg-tint text-ink-mid'
                        }`}>
                          {isExchange ? <ArrowLeftRight className="h-3 w-3" /> : <Wallet className="h-3 w-3" />}
                          {isExchange ? 'Đổi size' : 'Hoàn tiền'}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${nhan.lop}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${nhan.dot}`} />
                          {nhan.chu}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-ink">{yeuCau.reason}</p>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-ink-muted">
                        <span className="font-mono">#{yeuCau.orderId.slice(0, 8)}…</span>
                        <span>·</span>
                        <span>{dinhDangNgay(yeuCau.createdAt)}</span>
                        {!isExchange && yeuCau.refundAmount > 0 && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-ok">{yeuCau.refundAmount.toLocaleString('vi-VN')} ₫</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Proof images */}
                  {yeuCau.proofImages.length > 0 && (
                    <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3">
                      {yeuCau.proofImages.map((url) => (
                        <button
                          key={url}
                          type="button"
                          onClick={() => setPreviewImg(url)}
                          className="relative h-14 w-14 overflow-hidden rounded-xl border border-line bg-tint hover:border-camel/50 transition-colors"
                        >
                          <Image src={url} alt="Ảnh minh chứng" fill unoptimized className="object-contain" />
                        </button>
                      ))}
                      <span className="self-center text-[11px] text-ink-muted">Click ảnh để phóng to</span>
                    </div>
                  )}

                  {/* Status notes */}
                  {(yeuCau.rejectionReason || yeuCau.status === 'refunded') && (
                    <div className="border-t border-line px-5 py-2.5 text-xs">
                      {yeuCau.rejectionReason && (
                        <p className="text-danger">Lý do từ chối: {yeuCau.rejectionReason}</p>
                      )}
                      {yeuCau.status === 'refunded' && (
                        <p className="text-ink-muted">
                          {yeuCau.restocked === true
                            ? 'Hàng còn bán được, đã nhập lại kho.'
                            : yeuCau.restocked === false
                              ? 'Hàng lỗi, không nhập lại kho.'
                              : 'Chưa ghi nhận tình trạng hàng.'}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  {choXuLy && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-line bg-tint px-5 py-3">
                      {isExchange ? (
                        <>
                          <button type="button" disabled={dangBan} onClick={() => doiSize(yeuCau, true)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-ok-line bg-ok-bg px-3.5 py-2 text-xs font-semibold text-ok hover:brightness-95 disabled:opacity-50 cursor-pointer">
                            <PackageCheck className="h-3.5 w-3.5" />
                            Đổi size · hàng cũ dùng lại được
                          </button>
                          <button type="button" disabled={dangBan} onClick={() => doiSize(yeuCau, false)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-panel px-3.5 py-2 text-xs font-semibold text-ink-mid hover:bg-panel/80 disabled:opacity-50 cursor-pointer">
                            <PackageX className="h-3.5 w-3.5" />
                            Đổi size · hàng cũ bị lỗi
                          </button>
                        </>
                      ) : (
                        <>
                          <button type="button" disabled={dangBan} onClick={() => hoanTien(yeuCau, true)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-ok-line bg-ok-bg px-3.5 py-2 text-xs font-semibold text-ok hover:brightness-95 disabled:opacity-50 cursor-pointer">
                            <PackageCheck className="h-3.5 w-3.5" />
                            Hoàn tiền · hàng còn bán được
                          </button>
                          <button type="button" disabled={dangBan} onClick={() => hoanTien(yeuCau, false)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-panel px-3.5 py-2 text-xs font-semibold text-ink-mid hover:bg-panel/80 disabled:opacity-50 cursor-pointer">
                            <PackageX className="h-3.5 w-3.5" />
                            Hoàn tiền · hàng lỗi
                          </button>
                        </>
                      )}
                      {yeuCau.status === 'requested' && (
                        <button type="button" disabled={dangBan}
                          onClick={() => doiTrangThai(yeuCau, 'shop_approved', 'Đã duyệt, chờ nhận hàng về')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-camel/30 bg-camel-tint px-3.5 py-2 text-xs font-semibold text-camel-dark hover:bg-camel/15 disabled:opacity-50 cursor-pointer">
                          <Undo2 className="h-3.5 w-3.5" />
                          Duyệt · chờ nhận hàng về
                        </button>
                      )}
                      <button type="button"
                        onClick={() => router.push(`/chat?openCustomer=${yeuCau.userId}`)}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-panel px-3.5 py-2 text-xs font-semibold text-ink-mid hover:bg-panel/80 cursor-pointer">
                        <MessageSquare className="h-3.5 w-3.5" />
                        Nhắn tin
                      </button>
                      <button type="button" disabled={dangBan} onClick={() => tuChoi(yeuCau)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-danger-line bg-danger-bg px-3.5 py-2 text-xs font-semibold text-danger hover:brightness-95 disabled:opacity-50 cursor-pointer">
                        <X className="h-3.5 w-3.5" />
                        Từ chối
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Image lightbox */}
      {previewImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setPreviewImg(null)}
        >
          <div className="relative max-h-[80vh] max-w-lg w-full overflow-hidden rounded-2xl bg-panel">
            <Image src={previewImg} alt="Ảnh minh chứng phóng to" width={600} height={600} unoptimized className="h-full w-full object-contain" />
            <button
              type="button"
              onClick={() => setPreviewImg(null)}
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
