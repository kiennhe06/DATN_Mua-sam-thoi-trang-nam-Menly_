'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  docNguoiDangNhap,
  docToken,
  duocVaoTrang,
  trangMacDinh,
} from '../lib/admin-session';

export function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  // Must start false to match SSR — localStorage only available on client
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    if (pathname === '/login') {
      setAuthorized(true);
      return;
    }

    if (!docToken()) {
      router.replace('/login');
      return;
    }

    const nguoiDung = docNguoiDangNhap();
    if (!nguoiDung) {
      router.replace('/login');
      return;
    }

    if (!duocVaoTrang(nguoiDung.role, pathname)) {
      router.replace(trangMacDinh(nguoiDung.role));
      return;
    }

    setAuthorized(true);
  }, [pathname, router]);

  if (!authorized && pathname !== '/login') {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center gap-3 text-ink-muted text-sm animate-fade-in">
        <span className="inline-block h-4 w-4 rounded-full border-2 border-camel border-t-transparent animate-spin" />
        Đang kiểm tra quyền...
      </div>
    );
  }

  return <div className="animate-fade-in contents">{children}</div>;
}
