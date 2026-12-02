'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '../../components/Header';
import {
  StaffActivityEntry,
  StaffSummaryRow,
  fetchStaffActivity,
  fetchStaffSummary,
} from '../../lib/api';
import {
  Filter,
  MessageSquare,
  Package,
  RotateCcw,
  ShoppingBag,
  Users,
} from 'lucide-react';

function nhanLoai(loai: StaffActivityEntry['loai']) {
  if (loai === 'order') return { chu: 'Đơn hàng', Icon: ShoppingBag, lop: 'text-steel bg-steel/10' };
  if (loai === 'chat') return { chu: 'Chat', Icon: MessageSquare, lop: 'text-camel-dark bg-camel-tint' };
  return { chu: 'Kho', Icon: Package, lop: 'text-ok bg-ok-bg' };
}

export default function StaffPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<StaffSummaryRow[]>([]);
  const [activity, setActivity] = useState<StaffActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [staffId, setStaffId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const hasFilter = staffId || from || to;
  // Admin is not a nhân viên — exclude from staff table and stats
  const nhanVienSummary = summary.filter((r) => r.role !== 'admin');

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const loc = {
        staffId: staffId || undefined,
        from: from ? new Date(from).toISOString() : undefined,
        to: to ? new Date(`${to}T23:59:59.999`).toISOString() : undefined,
      };
      const [s, a] = await Promise.all([fetchStaffSummary(loc), fetchStaffActivity(loc)]);
      setSummary(s);
      setActivity(a);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Không tải được dữ liệu nhân viên.');
    } finally {
      setLoading(false);
    }
  }, [staffId, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const tongThaotac = activity.length;

  return (
    <div className="flex flex-1 flex-col">
      <Header
        title="Nhân viên"
        subtitle="Nhật ký thao tác và lương theo số việc"
        onRefresh={load}
      />

      <div className="flex-1 space-y-5 p-4 sm:p-6 xl:p-8">
        {loadError && (
          <p className="rounded-2xl border border-danger-line bg-danger-bg px-4 py-3 text-sm text-danger">
            {loadError}
          </p>
        )}

        {/* Stats strip */}
        {!loading && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
            {[
              { Icon: Users, label: 'Tổng nhân viên', value: nhanVienSummary.length.toString(), sub: null },
              {
                Icon: ShoppingBag,
                label: 'Tổng thao tác',
                value: tongThaotac.toString(),
                sub: hasFilter ? 'theo bộ lọc' : 'tất cả',
              },
            ].map((s, i) => (
              <div key={i} className="flex items-center gap-3 rounded-2xl border border-line bg-panel px-4 py-3 shadow-panel">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tint">
                  <s.Icon className="h-4 w-4 text-camel-dark" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">{s.label}</p>
                  <p className="truncate text-sm font-bold text-ink">{s.value}</p>
                  {s.sub && <p className="text-[10px] text-ink-muted">{s.sub}</p>}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-panel px-4 py-3 shadow-panel">
          <Filter className="h-3.5 w-3.5 shrink-0 text-ink-muted" />

          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Nhân viên</label>
              <select
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs text-ink focus:border-camel focus:outline-none"
              >
                <option value="">Tất cả</option>
                {nhanVienSummary.map((r) => (
                  <option key={r.staffId} value={r.staffId}>{r.staffName}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Từ ngày</label>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="rounded-lg border border-line bg-panel px-2.5 py-1.5 font-mono text-xs text-ink focus:border-camel focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Đến ngày</label>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="rounded-lg border border-line bg-panel px-2.5 py-1.5 font-mono text-xs text-ink focus:border-camel focus:outline-none"
              />
            </div>
          </div>

          {hasFilter && (
            <button
              type="button"
              onClick={() => { setStaffId(''); setFrom(''); setTo(''); }}
              className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:bg-tint hover:text-ink"
            >
              <RotateCcw className="h-3 w-3" />
              Xóa lọc
            </button>
          )}
        </div>

        {/* Bảng tổng theo người */}
        <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <span className="text-xs font-bold uppercase tracking-wider text-ink">Bảng tổng theo nhân viên</span>
          </div>
          {loading ? (
            <div className="flex justify-center py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-camel" />
            </div>
          ) : nhanVienSummary.length === 0 ? (
            <div className="py-16 text-center text-sm text-ink-muted">Chưa có nhân viên nào</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line bg-tint text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    <th className="px-5 py-3">Nhân viên</th>
                    <th className="px-4 py-3 text-center">Đơn</th>
                    <th className="px-4 py-3 text-center">Chat</th>
                    <th className="px-4 py-3 text-center">Kho</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {nhanVienSummary.map((r) => (
                    <tr
                      key={r.staffId}
                      onClick={() => setStaffId((cur) => (cur === r.staffId ? '' : r.staffId))}
                      title={staffId === r.staffId ? 'Bỏ lọc — xem tất cả nhân viên' : 'Lọc nhật ký theo nhân viên này'}
                      className={`cursor-pointer transition-colors ${staffId === r.staffId ? 'bg-camel-tint hover:bg-camel-tint' : 'hover:bg-tint/60'}`}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-camel-tint text-xs font-bold text-camel-dark">
                            {r.staffName.charAt(0).toUpperCase()}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-ink">{r.staffName}</p>
                            <p className="font-mono text-[11px] text-ink-muted">{r.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono text-xs text-ink-mid">{r.counts.orders}</td>
                      <td className="px-4 py-3.5 text-center font-mono text-xs text-ink-mid">{r.counts.chats}</td>
                      <td className="px-4 py-3.5 text-center font-mono text-xs text-ink-mid">{r.counts.stock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Nhật ký từng thao tác */}
        <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <span className="text-xs font-bold uppercase tracking-wider text-ink">Nhật ký thao tác</span>
            {!loading && (
              <span className="rounded-full bg-tint px-2 py-0.5 text-[10px] font-bold text-ink-muted">
                {activity.length} mục
              </span>
            )}
          </div>
          {loading ? (
            <div className="flex justify-center py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-camel" />
            </div>
          ) : activity.length === 0 ? (
            <div className="py-16 text-center text-sm text-ink-muted">
              Không có thao tác nào trong khoảng này
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {activity.map((a, i) => {
                const { chu, Icon, lop } = nhanLoai(a.loai);
                return (
                  <li
                    key={`${a.staffId}-${a.at}-${i}`}
                    className={`flex items-center gap-3 px-5 py-3 hover:bg-tint/40 transition-colors ${(a.loai === 'order' && a.orderCode) || a.loai === 'stock' ? 'cursor-pointer' : ''}`}
                    onClick={
                      a.loai === 'order' && a.orderCode
                        ? () => router.push(`/orders?search=${a.orderCode}`)
                        : a.loai === 'stock'
                          ? () => router.push('/inventory')
                          : undefined
                    }
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${lop}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs text-ink">
                        <strong className="font-semibold">{a.staffName}</strong>
                        <span className="text-ink-muted"> · </span>
                        {a.moTa}
                        {a.orderCode && (
                          <span className="ml-1 font-mono text-[11px] text-ink-muted">· {a.orderCode}</span>
                        )}
                      </p>
                      <p className="text-[11px] text-ink-muted">{new Date(a.at).toLocaleString('vi-VN')}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-tint px-2 py-0.5 text-[10px] font-semibold text-ink-muted border border-line">
                      {chu}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

    </div>
  );
}
