'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, RefreshCw, ShieldCheck } from 'lucide-react';

interface HeaderProps {
  title: string;
  subtitle?: string;
  onRefresh?: () => void;
}

interface AdminIdentity {
  fullName?: string;
  name?: string;
  email?: string;
}

function getIdentityName(value: string | null): string {
  if (!value) return 'Quản trị viên';

  try {
    const user: unknown = JSON.parse(value);
    if (typeof user !== 'object' || user === null) return 'Quản trị viên';
    const identity = user as AdminIdentity;
    return identity.fullName || identity.name || identity.email || 'Quản trị viên';
  } catch {
    return 'Quản trị viên';
  }
}

export function Header({ title, subtitle, onRefresh }: HeaderProps) {
  const router = useRouter();
  const [identity, setIdentity] = useState('Quản trị viên');

  useEffect(() => {
    setIdentity(getIdentityName(localStorage.getItem('menshop_admin_user')));
  }, []);

  function handleLogout() {
    localStorage.removeItem('menshop_admin_token');
    localStorage.removeItem('menshop_admin_user');
    router.push('/login');
  }

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-line bg-panel px-4 py-3 pl-16 sm:px-6 sm:pl-16 md:px-6 md:pl-6"
      style={{ boxShadow: '0 1px 0 rgba(0,0,0,0.06)' }}>
      <div className="min-w-0">
        <h1 className="truncate text-base font-bold text-ink sm:text-lg">{title}</h1>
        {subtitle && (
          <p className="mt-0.5 hidden max-w-3xl truncate text-xs text-ink-muted sm:block">{subtitle}</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="hidden items-center gap-2 rounded-xl border border-line bg-tint px-3 py-2 lg:flex">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-camel-tint text-camel">
            <ShieldCheck className="h-3.5 w-3.5" />
          </span>
          <div className="max-w-36">
            <p className="truncate text-[11px] font-semibold text-ink">{identity}</p>
            <p className="text-[9px] text-ink-muted">Quản trị viên</p>
          </div>
        </div>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-panel text-ink-muted transition-all duration-150 hover:bg-camel-tint hover:text-camel"
            title="Làm mới dữ liệu"
            aria-label="Làm mới dữ liệu"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-panel px-3 text-[12px] font-medium text-ink-muted transition-all duration-150 hover:border-danger-line hover:bg-danger-bg hover:text-danger"
          title="Đăng xuất khỏi hệ thống"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Đăng xuất</span>
        </button>
      </div>
    </header>
  );
}
