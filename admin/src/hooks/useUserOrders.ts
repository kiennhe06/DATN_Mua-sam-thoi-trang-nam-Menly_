'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchAdminOrders } from '../lib/api';
import { Order } from '../lib/types';

export interface UserOrdersStats {
  /** Tong so don da dat. */
  totalOrders: number;
  /** Tong tien da chi (khong tinh don huy / het han / da hoan tien). */
  totalSpent: number;
  /** So don dang trong qua trinh xu ly (chua giao, chua huy). */
  activeOrders: number;
  /** So don da hoan tat. */
  completedOrders: number;
}

const DON_KHONG_TINH_DOANH_THU = ['cancelled', 'expired'];

function tinhThongKe(orders: Order[]): UserOrdersStats {
  let totalSpent = 0;
  let activeOrders = 0;
  let completedOrders = 0;

  for (const o of orders) {
    if (!DON_KHONG_TINH_DOANH_THU.includes(o.status) && !o.refunded) {
      totalSpent += o.total;
    }
    if (o.status === 'completed') completedOrders += 1;
    else if (!DON_KHONG_TINH_DOANH_THU.includes(o.status)) activeOrders += 1;
  }

  return {
    totalOrders: orders.length,
    totalSpent,
    activeOrders,
    completedOrders,
  };
}

/**
 * Tai danh sach don hang cua mot khach hang cu the.
 *
 * Chi goi API khi co userId (vi du khi mo drawer chi tiet). Truyen userId =
 * null / undefined de tam ngung — hook tra ve trang thai rong, khong goi mang.
 */
export function useUserOrders(userId: string | null | undefined) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) {
      setOrders([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminOrders({ userId, limit: 100 });
      setOrders(data);
    } catch (e) {
      setOrders([]);
      setError(e instanceof Error ? e.message : 'Không tải được đơn hàng của khách.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    orders,
    loading,
    error,
    reload: load,
    stats: tinhThongKe(orders),
  };
}
