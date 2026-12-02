'use client';

import { Fragment, useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { Header } from '../../components/Header';
import { OrderStatusBadge } from '../../components/Badge';
import { ChangeOrderStatusModal } from '../../components/ChangeOrderStatusModal';
import { OrderInvoiceModal } from '../../components/OrderInvoiceModal';
import { fetchAdminOrders, updateOrderStatus } from '../../lib/api';
import {
  KhoangNgay,
  NHAN_KHOANG_NGAY,
  tinhMocLoc,
} from '../../lib/order-date-filter';
import {
  NHAN_TRANG_THAI_DON,
  cacTrangThaiTiepTheo,
  laTrangThaiKetThuc,
} from '../../lib/order-status-flow';
import { Order, OrderStatus } from '../../lib/types';
import {
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
  Truck,
  CreditCard,
  User,
  MapPin,
  Calendar,
  Search,
  Printer,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  X,
} from 'lucide-react';

/** So don toi da tai ve mot lan. Cham nguong nay thi phai thu hep khoang ngay. */
const GIOI_HAN_TAI = 200;

const STATUS_TABS: { label: string; value: OrderStatus | 'all' }[] = [
  { label: 'Tất cả', value: 'all' },
  { label: 'Chờ TT', value: 'pending_payment' },
  { label: 'Đã TT', value: 'paid' },
  { label: 'Đang xử lý', value: 'processing' },
  { label: 'Đã xác nhận', value: 'confirmed' },
  { label: 'Đang giao', value: 'shipping' },
  { label: 'Đã giao', value: 'delivered' },
  { label: 'Hoàn tất', value: 'completed' },
  { label: 'Đã hủy', value: 'cancelled' },
  { label: 'Hết hạn', value: 'expired' },
];

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<OrderStatus | 'all'>('all');
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('search') ?? '');
  const userIdFilter = searchParams.get('userId') ?? undefined;
  const userNameFilter = searchParams.get('userName') ?? undefined;
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [khoangNgay, setKhoangNgay] = useState<KhoangNgay>('all');
  const [tuNgay, setTuNgay] = useState('');
  const [denNgay, setDenNgay] = useState('');

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [newStatus, setNewStatus] = useState<OrderStatus>('processing');
  const [statusNote, setStatusNote] = useState('');
  const [updating, setUpdating] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const moc = tinhMocLoc(khoangNgay, tuNgay, denNgay);
      // Tai tat ca don (khong loc theo tab o server) de badge dem tung tab
      // dung, va chuyen tab tuc thi khong phai goi lai API. Van loc theo khoang
      // ngay / userId o server.
      const data = await fetchAdminOrders({
        status: 'all',
        limit: GIOI_HAN_TAI,
        from: moc.from,
        to: moc.to,
        userId: userIdFilter,
      });
      setOrders(data);
    } catch (error) {
      setOrders([]);
      setLoadError(error instanceof Error ? error.message : 'Không thể tải danh sách đơn hàng.');
    } finally {
      setLoading(false);
    }
  }, [khoangNgay, tuNgay, denNgay, userIdFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const filteredOrders = orders.filter((order) => {
    if (activeTab !== 'all' && order.status !== activeTab) return false;
    if (
      normalizedSearch &&
      ![order.code, order.id, order.shippingAddress.name, order.shippingAddress.phone].some(
        (v) => v.toLocaleLowerCase().includes(normalizedSearch)
      )
    ) {
      return false;
    }
    return true;
  });

  const doanhThu = filteredOrders
    .filter((o) => !['cancelled', 'expired'].includes(o.status))
    .reduce((s, o) => s + o.total, 0);
  const chamGioiHan = orders.length >= GIOI_HAN_TAI;

  async function handleUpdateStatus() {
    if (!selectedOrder) return;
    if (selectedOrder.status === 'cancelled') {
      setFeedback({ text: 'Đơn hàng đã ở trạng thái ĐÃ HUỶ, không thể chuyển sang trạng thái khác', type: 'error' });
      setSelectedOrder(null);
      return;
    }
    setUpdating(true);
    setFeedback(null);
    try {
      await updateOrderStatus(selectedOrder.id, newStatus, statusNote);
      setFeedback({ text: 'Cập nhật trạng thái đơn hàng thành công!', type: 'success' });
      // orders giu tat ca don, loc theo tab o phia client nen chi can doi status;
      // don se tu roi khoi tab cu va badge dem cap nhat theo.
      setOrders((prev) =>
        (Array.isArray(prev) ? prev : []).map((o) =>
          o.id === selectedOrder.id ? { ...o, status: newStatus } : o
        )
      );
      setSelectedOrder(null);
      setStatusNote('');
    } catch (err: unknown) {
      setFeedback({ text: err instanceof Error ? err.message : 'Lỗi khi cập nhật trạng thái', type: 'error' });
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="flex-1 flex flex-col">
      <Header
        title="Quản lý Đơn hàng"
        subtitle="Theo dõi và chuyển đổi trạng thái quy trình đơn hàng"
        onRefresh={loadOrders}
      />

      <div className="flex-1 space-y-5 p-4 sm:p-6 xl:p-8">

        {/* User filter banner */}
        {userIdFilter && (
          <div className="flex items-center gap-3 rounded-xl border border-steel/20 bg-steel/5 px-4 py-2.5">
            <User className="h-4 w-4 shrink-0 text-steel" />
            <p className="flex-1 text-xs font-semibold text-steel">
              Đang xem đơn của: <span className="text-ink">{userNameFilter || userIdFilter}</span>
            </p>
            <a href="/orders" className="flex items-center gap-1 text-xs text-ink-muted hover:text-ink">
              <X className="h-3.5 w-3.5" /> Xem tất cả đơn
            </a>
          </div>
        )}

        {/* Stats strip */}
        {!loading && !loadError && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Tổng đơn', value: filteredOrders.length.toString(), icon: ShoppingBag },
              {
                label: 'Doanh thu',
                value: doanhThu.toLocaleString('vi-VN') + ' ₫',
                icon: TrendingUp,
                small: true,
              },
              {
                label: 'Đang xử lý',
                value: filteredOrders.filter((o) => o.status === 'processing').length.toString(),
                icon: Truck,
              },
              {
                label: 'Đã hoàn tất',
                value: filteredOrders.filter((o) => o.status === 'completed').length.toString(),
                icon: CheckCircle2,
              },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-3 rounded-2xl border border-line bg-panel px-4 py-3 shadow-panel">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-camel-tint text-camel-dark">
                  <s.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">{s.label}</p>
                  <p className={`font-bold text-ink ${s.small ? 'text-sm' : 'text-lg'} leading-tight truncate`}>{s.value}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filter + Search */}
        <div className="rounded-2xl border border-line bg-panel shadow-panel">
          {/* Status tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-3 pb-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                onClick={() => setActiveTab(tab.value)}
                className={`shrink-0 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  activeTab === tab.value
                    ? 'bg-camel text-white shadow-sm'
                    : 'text-ink-muted hover:bg-tint hover:text-ink'
                }`}
              >
                {tab.label}
                {tab.value !== 'all' && !loading && (
                  <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === tab.value ? 'bg-ink/20 text-ink' : 'bg-tint text-ink-muted'
                  }`}>
                    {orders.filter((o) => o.status === tab.value).length}
                  </span>
                )}
              </button>
            ))}

            <div className="ml-auto flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-ink-muted" />
              <select
                value={khoangNgay}
                onChange={(e) => {
                  const v = e.target.value as KhoangNgay;
                  setKhoangNgay(v);
                  if (v !== 'custom') { setTuNgay(''); setDenNgay(''); }
                }}
                className="cursor-pointer rounded-lg border border-line bg-tint px-2.5 py-1.5 text-xs font-semibold text-ink-mid outline-none focus:border-camel"
              >
                {NHAN_KHOANG_NGAY.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
              {khoangNgay === 'custom' && (
                <>
                  <input type="date" value={tuNgay} max={denNgay || undefined} onChange={(e) => setTuNgay(e.target.value)}
                    className="rounded-lg border border-line bg-panel px-2 py-1.5 text-xs text-ink outline-none focus:border-camel" />
                  <span className="text-xs text-ink-muted">–</span>
                  <input type="date" value={denNgay} min={tuNgay || undefined} onChange={(e) => setDenNgay(e.target.value)}
                    className="rounded-lg border border-line bg-panel px-2 py-1.5 text-xs text-ink outline-none focus:border-camel" />
                </>
              )}
            </div>
          </div>

          {/* Search */}
          <div className="flex items-center gap-3 border-t border-line px-4 py-2.5">
            <Search className="h-4 w-4 shrink-0 text-ink-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo mã đơn, tên hoặc số điện thoại người nhận..."
              className="flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
            />
            {!loading && !loadError && filteredOrders.length > 0 && (
              <span className="shrink-0 text-xs text-ink-muted">
                <strong className="text-ink">{filteredOrders.length}</strong> đơn
                {chamGioiHan && <span className="ml-1 text-warn">· {GIOI_HAN_TAI} đơn gần nhất</span>}
              </span>
            )}
          </div>
        </div>

        {/* Feedback */}
        {feedback && (
          <div className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success' ? 'border-ok-line bg-ok-bg text-ok' : 'border-danger-line bg-danger-bg text-danger'
          }`}>
            {feedback.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {feedback.text}
          </div>
        )}

        {/* Orders table */}
        <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-panel">
          {loading ? (
            <div className="py-20 text-center text-sm text-ink-muted">Đang tải đơn hàng...</div>
          ) : loadError ? (
            <div className="py-12 text-center">
              <p className="text-sm text-danger">{loadError}</p>
              <button type="button" onClick={loadOrders} className="mt-3 rounded-lg border border-danger-line px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger-bg">
                Thử lại
              </button>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="py-20 text-center text-sm text-ink-muted">
              {orders.length > 0 ? 'Không tìm thấy đơn khớp với tìm kiếm' : 'Không có đơn hàng nào'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-tint text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    <th className="px-4 py-3">Đơn hàng</th>
                    <th className="px-4 py-3">Khách hàng</th>
                    <th className="px-4 py-3">Thanh toán</th>
                    <th className="px-4 py-3 text-right">Tổng tiền</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredOrders.map((ord) => {
                    const isExpanded = expandedId === ord.id;
                    const isEnd = laTrangThaiKetThuc(ord.status);
                    return (
                      <Fragment key={ord.id}>
                        <tr
                          onClick={() => setExpandedId(isExpanded ? null : ord.id)}
                          className="cursor-pointer hover:bg-tint transition-colors"
                        >
                          {/* Code + date */}
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-camel-tint text-camel-dark">
                                <ShoppingBag className="h-3.5 w-3.5" />
                              </span>
                              <div>
                                <p className="font-mono text-xs font-bold text-ink">#{ord.code}</p>
                                <p className="mt-0.5 text-[11px] text-ink-muted">
                                  {new Date(ord.createdAt).toLocaleDateString('vi-VN')}
                                  {' · '}
                                  {new Date(ord.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Customer */}
                          <td className="px-4 py-3">
                            <p className="text-xs font-semibold text-ink">{ord.shippingAddress.name}</p>
                            <p className="mt-0.5 text-[11px] text-ink-muted">{ord.shippingAddress.phone}</p>
                          </td>

                          {/* Payment */}
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                              ord.paymentMethod === 'vnpay'
                                ? 'bg-steel/10 text-steel'
                                : 'bg-tint text-ink-mid'
                            }`}>
                              <CreditCard className="h-3 w-3" />
                              {ord.paymentMethod === 'vnpay' ? 'VNPay' : 'COD'}
                            </span>
                            <p className="mt-0.5 text-[11px] text-ink-muted">{ord.items.length} sản phẩm</p>
                          </td>

                          {/* Total */}
                          <td className="px-4 py-3 text-right">
                            <p className="font-mono text-sm font-bold text-ink">{ord.total.toLocaleString('vi-VN')} ₫</p>
                            {ord.refunded && (
                              <span className="mt-0.5 text-[11px] font-semibold text-danger">Đã hoàn tiền</span>
                            )}
                          </td>

                          {/* Status */}
                          <td className="px-4 py-3">
                            {ord.refunded ? (
                              <span className="inline-flex items-center rounded-full border border-danger-line bg-danger-bg px-2.5 py-0.5 text-[11px] font-bold text-danger">
                                Đã hoàn tiền
                              </span>
                            ) : (
                              <OrderStatusBadge status={ord.status} />
                            )}
                          </td>

                          {/* Actions */}
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setInvoiceOrder(ord); }}
                                title="Xem / In hóa đơn"
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-ink-muted transition hover:border-camel/50 hover:bg-camel-tint hover:text-camel-dark"
                              >
                                <Printer className="h-3.5 w-3.5" />
                              </button>
                              {isEnd ? (
                                <span
                                  title={NHAN_TRANG_THAI_DON[ord.status] + ' (Cố định)'}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-danger-line bg-danger-bg text-danger cursor-not-allowed"
                                >
                                  <AlertCircle className="h-3.5 w-3.5" />
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedOrder(ord);
                                    setNewStatus(cacTrangThaiTiepTheo(ord.status)[0] ?? ord.status);
                                    setStatusNote('');
                                  }}
                                  title="Đổi trạng thái"
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-camel-dark transition hover:border-camel/50 hover:bg-camel-tint"
                                >
                                  <Truck className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setExpandedId(isExpanded ? null : ord.id); }}
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-ink-muted transition hover:bg-tint"
                              >
                                {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Expanded detail row */}
                        {isExpanded && (
                          <tr className="bg-tint">
                            <td colSpan={6} className="px-6 py-4">
                              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                {/* Customer */}
                                <div className="space-y-1 text-xs">
                                  <p className="flex items-center gap-1 font-semibold text-ink-muted">
                                    <User className="h-3 w-3" /> Người nhận
                                  </p>
                                  <p className="font-semibold text-ink">{ord.shippingAddress.name}</p>
                                  <p className="text-ink-muted">{ord.shippingAddress.phone}</p>
                                </div>

                                {/* Address */}
                                <div className="space-y-1 text-xs">
                                  <p className="flex items-center gap-1 font-semibold text-ink-muted">
                                    <MapPin className="h-3 w-3" /> Địa chỉ
                                  </p>
                                  <p className="leading-relaxed text-ink-mid">{ord.shippingAddress.address}</p>
                                  {ord.shippingAddress.note && (
                                    <p className="text-[11px] text-camel-dark">* {ord.shippingAddress.note}</p>
                                  )}
                                </div>

                                {/* Price breakdown */}
                                <div className="space-y-1 text-xs">
                                  <p className="font-semibold text-ink-muted">Thanh toán</p>
                                  <div className="space-y-1">
                                    <div className="flex justify-between text-ink-muted">
                                      <span>Tạm tính</span>
                                      <span className="font-mono">{ord.subtotal.toLocaleString('vi-VN')} ₫</span>
                                    </div>
                                    <div className="flex justify-between text-ink-muted">
                                      <span>Vận chuyển</span>
                                      <span className="font-mono">{ord.shippingFee === 0 ? 'Miễn phí' : `${ord.shippingFee.toLocaleString('vi-VN')} ₫`}</span>
                                    </div>
                                    {(ord.discountAmount ?? 0) > 0 && (
                                      <div className="flex justify-between text-ok">
                                        <span>Giảm giá{ord.voucherCode ? ` (${ord.voucherCode})` : ''}</span>
                                        <span className="font-mono">-{(ord.discountAmount ?? 0).toLocaleString('vi-VN')} ₫</span>
                                      </div>
                                    )}
                                    <div className="flex justify-between border-t border-line pt-1 font-bold text-ink">
                                      <span>Tổng</span>
                                      <span className="font-mono text-camel-dark">{ord.total.toLocaleString('vi-VN')} ₫</span>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Items */}
                              <div className="mt-4 border-t border-line pt-4">
                                <p className="mb-2 text-xs font-semibold text-ink-muted">Sản phẩm ({ord.items.length})</p>
                                <div className="divide-y divide-line rounded-xl border border-line bg-panel">
                                  {ord.items.map((item) => (
                                    <div key={item.id} className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs">
                                      <div>
                                        <p className="font-semibold text-ink">{item.productName}</p>
                                        <p className="mt-0.5 text-ink-muted">Size {item.size} · Màu {item.color} · x{item.quantity}</p>
                                      </div>
                                      <p className="shrink-0 font-mono text-ink-mid">
                                        {item.unitPrice.toLocaleString('vi-VN')} ₫ × {item.quantity}{' = '}
                                        <span className="font-bold text-camel-dark">{(item.unitPrice * item.quantity).toLocaleString('vi-VN')} ₫</span>
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ChangeOrderStatusModal
        selectedOrder={selectedOrder}
        newStatus={newStatus}
        statusNote={statusNote}
        updating={updating}
        onClose={() => setSelectedOrder(null)}
        onStatusChange={setNewStatus}
        onNoteChange={setStatusNote}
        onSave={handleUpdateStatus}
      />
      <OrderInvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}
