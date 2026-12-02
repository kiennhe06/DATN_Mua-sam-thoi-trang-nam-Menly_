'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { AdminAuthGuard } from './AdminAuthGuard';
import { ConfirmProvider } from './ConfirmDialog';

export function AdminLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname === '/login') {
    return <AdminAuthGuard>{children}</AdminAuthGuard>;
  }

  return (
    <AdminAuthGuard>
      <ConfirmProvider>
        <div className="flex min-h-screen w-full">
          <Sidebar />
          {/* key tren pathname de React unmount/mount lai va chay lai animation moi khi doi trang */}
          <div
            key={pathname}
            className="flex-1 flex flex-col min-w-0 min-h-screen overflow-x-hidden animate-page-enter"
          >
            {children}
          </div>
        </div>
      </ConfirmProvider>
    </AdminAuthGuard>
  );
}
