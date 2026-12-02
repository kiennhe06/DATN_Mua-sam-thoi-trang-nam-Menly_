'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  X,
  Mail,
  Phone,
  Calendar,
  ShoppingBag,
  Wallet,
  Clock,
  CheckCircle2,
  Shield,
  User as UserIcon,
  ArrowRight,
  PackageX,
} from 'lucide-react';
import { UserAccount } from '../lib/types';
import { OrderStatusBadge } from './Badge';
import { useUserOrders } from '../hooks/useUserOrders';

interface UserDetailDrawerProps {
  user: UserAccount | null;
  onClose: () => void;
}

const ROLE_INFO: Record<string, { label: string; cls: string; Icon: typeof UserIcon }> = {
  admin: { label: 'Quản trị viên', cls: 'bg-camel-tint text-camel-dark border-camel/30', Icon: Shield },
  staff: { label: 'Nhân viên', cls: 'bg-steel/10 text-steel border-steel/20', Icon: UserIcon },
  customer: { label: 'Khách hàng', cls: 'bg-tint text-ink-mid border-line', Icon: UserIcon },
  user: { label: 'Khách hàng', cls: 'bg-tint text-ink-mid border-line', Icon: UserIcon },
};

function dinhDangTien(n: number) {
  return n.toLocaleString('vi-VN') + ' ₫';
}

export function UserDetailDrawer({ user, onClose }: UserDetailDrawerProps) {
  const router = useRouter();
  const open = !!user;
  const { orders, loading, error, stats } = useUserOrders(user?.id);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  // Khoa cuon trang nen + bat Escape + quan ly focus khi mo drawer.
  useEffect(() => {
    if (!open) return;
    openerRef.current = document.activeElement as HTMLElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);

    // Dua focus vao drawer (nut dong) khi vua mo.
    const t = window.setTimeout(() => closeBtnRef.current?.focus(), 50);

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
      // Tra focus ve noi da mo drawer.
      openerRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!user) return null;

  const role = ROLE_INFO[user.role] ?? ROLE_INFO.user;
  const RoleIcon = role.Icon;
  const isCustomer = user.role === 'customer' || user.role === 'user';
  const displayName = user.name || user.fullName || user.email;
  const recentOrders = orders.slice(0, 6);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <button
        aria-label="Đóng"
        onClick={onClose}
        className="absolute inset-0 bg-ink/40 animate-in fade-in duration-150"
      />

      {/* Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Chi tiết khách hàng ${displayName}`}
        className="relative flex h-full w-full max-w-md flex-col bg-panel shadow-panel-lg animate-in slide-in-from-right duration-200"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-camel-tint text-base font-bold text-camel-dark">
              {displayName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-ink">{displayName}</h2>
              <span className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${role.cls}`}>
                <RoleIcon className="h-3 w-3" />
                {role.label}
              </span>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            onClick={onClose}
            aria-label="Đóng chi tiết"
            className="shrink-0 rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-tint hover:text-ink focus:outline-none focus:ring-2 focus:ring-camel/50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Thong tin lien he */}
          <section className="space-y-2.5">
            <h3 className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Thông tin tài khoản</h3>
            <div className="space-y-2 rounded-xl border border-line bg-tint/40 p-3 text-xs">
              <p className="flex items-center gap-2 text-ink-mid">
                <Mail className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                <span className="truncate font-mono">{user.email}</span>
              </p>
              <p className="flex items-center gap-2 text-ink-mid">
                <Phone className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                <span>{user.phone || <span className="italic text-ink-muted">Chưa cập nhật</span>}</span>
              </p>
              <p className="flex items-center gap-2 text-ink-mid">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                <span>Tham gia {new Date(user.createdAt).toLocaleDateString('vi-VN')}</span>
              </p>
              <p className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${user.isLocked ? 'bg-danger-bg text-danger' : 'bg-ok-bg text-ok'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${user.isLocked ? 'bg-danger' : 'bg-ok'}`} />
                  {user.isLocked ? 'Đã khóa' : 'Đang hoạt động'}
                </span>
              </p>
            </div>
          </section>

          {/* Phan don hang - chi khach hang moi co */}
          {isCustomer ? (
            <section className="space-y-2.5">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Lịch sử mua hàng</h3>

              {/* Stats */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex items-center gap-2.5 rounded-xl border border-line bg-panel p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-steel/10">
                    <ShoppingBag className="h-4 w-4 text-steel" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Tổng đơn</p>
                    <p className="text-sm font-bold text-ink">{loading ? '…' : stats.totalOrders}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-line bg-panel p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ok-bg">
                    <Wallet className="h-4 w-4 text-ok" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Đã chi tiêu</p>
                    <p className="truncate text-sm font-bold text-ink">{loading ? '…' : dinhDangTien(stats.totalSpent)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-line bg-panel p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warn-bg">
                    <Clock className="h-4 w-4 text-warn" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Đang xử lý</p>
                    <p className="text-sm font-bold text-ink">{loading ? '…' : stats.activeOrders}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-line bg-panel p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-camel-tint">
                    <CheckCircle2 className="h-4 w-4 text-camel-dark" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Hoàn tất</p>
                    <p className="text-sm font-bold text-ink">{loading ? '…' : stats.completedOrders}</p>
                  </div>
                </div>
              </div>

              {/* Danh sach don gan day */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-ink-mid">Đơn gần đây</p>
                {loading ? (
                  <div className="space-y-2">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-14 animate-pulse rounded-xl bg-tint" />
                    ))}
                  </div>
                ) : error ? (
                  <p className="rounded-xl border border-danger-line bg-danger-bg px-3 py-2.5 text-xs text-danger">{error}</p>
                ) : recentOrders.length === 0 ? (
                  <div className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed border-line py-6 text-center">
                    <PackageX className="h-6 w-6 text-ink-muted" />
                    <p className="text-xs text-ink-muted">Khách chưa có đơn hàng nào</p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {recentOrders.map((o) => (
                      <li
                        key={o.id}
                        className="flex items-center gap-3 rounded-xl border border-line bg-panel p-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-mono text-xs font-semibold text-ink">#{o.code}</p>
                          <p className="text-[11px] text-ink-muted">{new Date(o.createdAt).toLocaleDateString('vi-VN')}</p>
                        </div>
                        <OrderStatusBadge status={o.status} />
                        <p className="shrink-0 text-xs font-bold text-ink">{dinhDangTien(o.total)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ) : (
            <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-xs text-ink-muted">
              Tài khoản nội bộ — không có lịch sử mua hàng.
            </p>
          )}
        </div>

        {/* Footer */}
        {isCustomer && stats.totalOrders > 0 && (
          <div className="border-t border-line px-5 py-3">
            <button
              onClick={() => router.push(`/orders?userId=${user.id}&userName=${encodeURIComponent(displayName)}`)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-camel py-2.5 text-xs font-bold text-white transition hover:bg-camel-hover focus:outline-none focus:ring-2 focus:ring-camel/50"
            >
              Xem tất cả {stats.totalOrders} đơn hàng
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
