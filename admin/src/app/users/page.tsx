'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Header } from '../../components/Header';
import { UsersTable } from '../../components/UsersTable';
import { UserDetailDrawer } from '../../components/UserDetailDrawer';
import { EditUserModal } from '../../components/UserModal';
import {
  fetchAdminUsers,
  updateAdminUser,
  deleteAdminUser,
  toggleLockAdminUser,
} from '../../lib/user-api';
import { UserAccount } from '../../lib/types';
import { Search, CheckCircle2, AlertCircle, Shield, User, Users, Lock } from 'lucide-react';
import { useConfirm } from '../../components/ConfirmDialog';

export default function UsersPage() {
  const confirmDialog = useConfirm();
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [detailUser, setDetailUser] = useState<UserAccount | null>(null);
  // Chong bam hai lan vao nut khoa/mo khoa cua cung mot tai khoan.
  const [lockBusyId, setLockBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'staff' | 'user' | 'seller'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');

  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminUsers();
      setUsers(data);
    } catch (e: unknown) {
      setMsg({ text: (e as Error).message || 'Lỗi khi tải danh sách người dùng', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleToggleLock = async (u: UserAccount) => {
    if (lockBusyId) return;
    setLockBusyId(u.id);
    try {
      const nextLocked = !u.isLocked;
      await toggleLockAdminUser(u.id, nextLocked);
      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? { ...item, isLocked: nextLocked } : item))
      );
      setMsg({
        text: nextLocked
          ? `Đã khóa tài khoản ${u.email}. Tài khoản này không thể đăng nhập được nữa!`
          : `Đã mở khóa tài khoản ${u.email} thành công!`,
        type: 'success',
      });
    } catch (e: unknown) {
      setMsg({ text: (e as Error).message || 'Lỗi khi cập nhật trạng thái', type: 'error' });
    } finally {
      setLockBusyId(null);
    }
  };

  const handleDelete = async (u: UserAccount) => {
    const ok = await confirmDialog({
      title: 'Xóa tài khoản này?',
      message: `Tài khoản ${u.email} sẽ bị xóa vĩnh viễn, không khôi phục được.`,
      confirmLabel: 'Xóa tài khoản',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteAdminUser(u.id);
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
      setMsg({ text: `Đã xóa tài khoản ${u.email} thành công!`, type: 'success' });
    } catch (e: unknown) {
      setMsg({ text: (e as Error).message || 'Lỗi khi xóa người dùng', type: 'error' });
    }
  };

  const stats = useMemo(() => ({
    total: users.length,
    admins: users.filter((u) => u.role === 'admin').length,
    staff: users.filter((u) => u.role === 'staff').length,
    locked: users.filter((u) => u.isLocked).length,
  }), [users]);

  const filteredUsers = users.filter((u) => {
    const nameMatch = (u.name || u.fullName || '').toLowerCase();
    const emailMatch = (u.email || '').toLowerCase();
    const query = search.toLowerCase().trim();
    const matchesSearch = !query || nameMatch.includes(query) || emailMatch.includes(query);

    const userRole = (u.role || '').toLowerCase();
    const matchesRole =
      roleFilter === 'all' ||
      userRole === roleFilter ||
      (roleFilter === 'user' && (userRole === 'user' || userRole === 'customer')) ||
      (roleFilter === 'staff' && userRole === 'staff') ||
      (roleFilter === 'admin' && userRole === 'admin') ||
      (roleFilter === 'seller' && userRole === 'seller');

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && !u.isLocked) ||
      (statusFilter === 'locked' && Boolean(u.isLocked));
    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <div className="flex-1 flex flex-col">
      <Header
        title="Quản lý Người dùng & Phân quyền"
        subtitle="Quản lý danh sách tài khoản, phân quyền Admin/User, thêm sửa xóa và khóa tài khoản"
        onRefresh={loadUsers}
      />

      <div className="flex-1 space-y-5 p-4 sm:p-6 xl:p-8">
        {msg && (
          <div className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            msg.type === 'success'
              ? 'border-ok-line bg-ok-bg text-ok'
              : 'border-danger-line bg-danger-bg text-danger'
          }`}>
            {msg.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            <span>{msg.text}</span>
          </div>
        )}

        {/* Stats strip */}
        {!loading && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { Icon: Users, label: 'Tổng tài khoản', value: stats.total.toString(), sub: null },
              { Icon: Shield, label: 'Quản trị viên', value: stats.admins.toString(), sub: null },
              { Icon: User, label: 'Nhân viên', value: stats.staff.toString(), sub: `${users.length - stats.admins - stats.staff} khách hàng` },
              {
                Icon: Lock,
                label: 'Đang bị khóa',
                value: stats.locked.toString(),
                sub: null,
                warn: stats.locked > 0,
              },
            ].map((s, i) => (
              <div key={i} className={`flex items-center gap-3 rounded-2xl border bg-panel px-4 py-3 shadow-panel ${s.warn ? 'border-warn-line' : 'border-line'}`}>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${s.warn ? 'bg-warn-bg' : 'bg-tint'}`}>
                  <s.Icon className={`h-4 w-4 ${s.warn ? 'text-warn' : 'text-camel-dark'}`} />
                </span>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">{s.label}</p>
                  <p className={`text-lg font-bold leading-tight ${s.warn ? 'text-warn' : 'text-ink'}`}>{s.value}</p>
                  {s.sub && <p className="text-[10px] text-ink-muted">{s.sub}</p>}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-panel px-4 py-3 shadow-panel">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              placeholder="Tìm tên hoặc email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-line bg-panel py-2 pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted focus:border-camel focus:outline-none"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | 'admin' | 'staff' | 'user' | 'seller')}
            className="rounded-lg border border-line bg-panel px-3 py-2 text-xs text-ink-mid focus:border-camel focus:outline-none"
          >
            <option value="all">Tất cả vai trò</option>
            <option value="admin">Quản trị viên (Admin)</option>
            <option value="staff">Nhân viên (Staff)</option>
            <option value="user">Khách hàng (User)</option>
            <option value="seller">Người bán (Seller)</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'locked')}
            className="rounded-lg border border-line bg-panel px-3 py-2 text-xs text-ink-mid focus:border-camel focus:outline-none"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="locked">Đã bị khóa</option>
          </select>
          {filteredUsers.length !== users.length && (
            <span className="ml-auto text-xs text-ink-muted">
              Hiện <strong className="text-ink">{filteredUsers.length}</strong> / {users.length}
            </span>
          )}
        </div>

        {/* Users Table Component */}
        <UsersTable
          users={filteredUsers}
          loading={loading}
          onToggleLock={handleToggleLock}
          lockBusyId={lockBusyId}
          onEdit={(u) => setEditingUser(u)}
          onDelete={handleDelete}
          onViewDetail={(u) => setDetailUser(u)}
        />
      </div>

      <EditUserModal
        user={editingUser}
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        onSubmit={async (id, data) => {
          const updated = await updateAdminUser(id, data);
          setUsers((prev) => prev.map((item) => (item.id === id ? updated : item)));
          setMsg({ text: `Đã cập nhật tài khoản ${updated.email} thành công!`, type: 'success' });
        }}
      />

      <UserDetailDrawer user={detailUser} onClose={() => setDetailUser(null)} />
    </div>
  );
}
