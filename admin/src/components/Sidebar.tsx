'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Boxes,
  Images,
  Undo2,
  LayoutDashboard,
  Menu,
  MessagesSquare,
  Shirt,
  ShoppingBag,
  Star,
  Ticket,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  docNguoiDangNhap,
  duocVaoTrang,
  tenVaiTro,
  type NguoiDangNhap,
} from '../lib/admin-session';

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }> };
type NavSection = { section: string; items: NavItem[] };

const NAV_SECTIONS: NavSection[] = [
  {
    section: '',
    items: [
      { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
    ],
  },
  {
    section: 'Nghiệp vụ',
    items: [
      { href: '/products', label: 'Sản phẩm', icon: Shirt },
      { href: '/orders', label: 'Đơn hàng', icon: ShoppingBag },
      { href: '/chat', label: 'Chat CSKH', icon: MessagesSquare },
      { href: '/inventory', label: 'Kho hàng & tồn kho', icon: Boxes },
    ],
  },
  {
    section: 'Tiện ích & Vận hành',
    items: [
      { href: '/vouchers', label: 'Mã giảm giá', icon: Ticket },
      { href: '/banners', label: 'Banner quảng cáo', icon: Images },
      { href: '/returns', label: 'Yêu cầu trả hàng', icon: Undo2 },
      { href: '/reviews', label: 'Đánh giá', icon: Star },
    ],
  },
  {
    section: 'Quản lý',
    items: [
      { href: '/staff', label: 'Nhân viên', icon: UserCog },
      { href: '/users', label: 'Người dùng', icon: Users },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [nguoiDung, setNguoiDung] = useState<NguoiDangNhap | null>(null);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    setNguoiDung(docNguoiDangNhap());
  }, [pathname]);

  const sectionsHienThi = nguoiDung
    ? NAV_SECTIONS.map((s) => ({
        ...s,
        items: s.items.filter((item) => duocVaoTrang(nguoiDung.role, item.href)),
      })).filter((s) => s.items.length > 0)
    : [];

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Mở menu điều hướng"
        aria-expanded={isOpen}
        className="fixed left-4 top-4 z-30 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-panel text-ink shadow-panel transition-all duration-200 hover:border-camel/40 hover:bg-camel-tint hover:text-camel-dark md:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      {isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Đóng menu điều hướng"
          className="fixed inset-0 z-40 bg-ink/60 backdrop-blur-sm md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-64 max-w-[85vw] shrink-0 flex-col border-r border-line bg-sidebar transition-transform duration-300 ease-out md:sticky md:top-0 md:z-20 md:h-screen md:max-w-none md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ boxShadow: '2px 0 8px rgba(0,0,0,0.04)' }}
      >
        {/* Logo */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <Link href="/" className="group flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-camel text-base font-black text-white transition-all duration-200 group-hover:bg-camel-hover">
              M
            </span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-[0.12em] text-ink">MENLY</p>
              <p className="text-[9px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                Admin workspace
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Đóng menu"
            className="rounded-lg p-1.5 text-ink-muted transition-all duration-150 hover:bg-tint hover:text-ink md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nav */}
        <nav aria-label="Điều hướng quản trị" className="flex-1 overflow-y-auto px-3 py-3">
          {sectionsHienThi.map((section, si) => (
            <div key={section.section || '__root'} className={si > 0 ? 'mt-4' : ''}>
              {section.section && (
                <p className="mb-1.5 px-3 text-[9px] font-bold uppercase tracking-[0.16em] text-ink-muted/60">
                  {section.section}
                </p>
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.href ||
                    (item.href !== '/' && pathname.startsWith(`${item.href}/`));

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-all duration-150 ${
                        isActive
                          ? 'bg-sidebar-active font-semibold text-camel-dark'
                          : 'font-medium text-sidebar-muted hover:bg-tint hover:text-ink'
                      }`}
                    >
                      {/* Active left bar */}
                      {isActive && (
                        <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-camel" />
                      )}
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors duration-150 ${
                          isActive ? 'text-camel' : 'text-ink-muted/70 group-hover:text-ink-muted'
                        }`}
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User footer */}
        <div className="border-t border-line p-3">
          <div className="flex items-center gap-2.5 rounded-xl px-2 py-2.5 transition-all duration-150 hover:bg-tint">
            <div className="relative shrink-0">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-camel-tint text-sm font-bold text-camel-dark">
                {nguoiDung ? nguoiDung.email?.charAt(0).toUpperCase() ?? 'A' : 'A'}
              </span>
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-green-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-ink">
                {nguoiDung ? tenVaiTro(nguoiDung.role) : 'Hệ thống quản trị'}
              </p>
              <p className="truncate text-[10px] text-ink-muted">
                {nguoiDung?.email ?? 'Không gian làm việc Menly'}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
