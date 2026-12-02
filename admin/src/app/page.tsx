'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Header } from '../components/Header';
import { DonutSegment } from '../components/CircularCharts';
import { BiAnalyticsDashboard } from '../components/BiAnalyticsDashboard';
import { DashboardCircularSection } from '../components/DashboardCircularSection';
import { DashboardDateFilter, DateFilterPreset } from '../components/DashboardDateFilter';
import {
  fetchAdminOrders,
  fetchCategories,
  fetchInventoryMovements,
  fetchAdminProducts,
} from '../lib/api';
import { Order, Category, InventoryMovement, Product } from '../lib/types';

function toLocalDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function DashboardPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [, setMovements] = useState<InventoryMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Date filter state
  const [preset, setPreset] = useState<DateFilterPreset>('all');
  const [customDay, setCustomDay] = useState('');
  const [fromDay, setFromDay] = useState('');
  const [toDay, setToDay] = useState('');

  const loadData = useCallback(async () => {
    // allSettled chu khong phai all: truoc day chi can mot nguon loi la ca bon
    // deu bi bo, bang dieu khien hien toan so 0 nhu the cua hang khong co don nao.
    const [cats, ords, movs, prods] = await Promise.allSettled([
      fetchCategories(),
      fetchAdminOrders(),
      fetchInventoryMovements(),
      fetchAdminProducts({ limit: 400 }),
    ]);

    if (cats.status === 'fulfilled') setCategories(cats.value);
    if (ords.status === 'fulfilled') setOrders(ords.value);
    if (movs.status === 'fulfilled') setMovements(movs.value);
    if (prods.status === 'fulfilled') setProducts(prods.value.items || []);

    const failures = [cats, ords, movs, prods].filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    if (failures.length > 0) {
      console.error('Loi tai du lieu bang dieu khien:', failures.map((f) => f.reason));
    }
    // Chi bao loi khi khong lay duoc gi, de mot endpoint hong khong lam ca trang
    // bao dong trong khi so lieu chinh van dung.
    setLoadError(
      failures.length === 4
        ? failures[0].reason instanceof Error
          ? failures[0].reason.message
          : 'Không tải được dữ liệu từ backend.'
        : null,
    );
    setHasLoadedOnce(true);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Realtime Polling (every 5 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      loadData();
    }, 5000);
    return () => clearInterval(interval);
  }, [loadData]);

  const safeOrders = useMemo(() => (Array.isArray(orders) ? orders : []), [orders]);

  // Filter orders according to date criteria
  const filteredOrders = useMemo(() => {
    if (preset === 'all') return safeOrders;

    const todayStr = toLocalDateString(new Date());

    const yesterdayObj = new Date();
    yesterdayObj.setDate(yesterdayObj.getDate() - 1);
    const yesterdayStr = toLocalDateString(yesterdayObj);

    const sevenDaysObj = new Date();
    sevenDaysObj.setDate(sevenDaysObj.getDate() - 7);
    const sevenDaysAgoStr = toLocalDateString(sevenDaysObj);

    const thirtyDaysObj = new Date();
    thirtyDaysObj.setDate(thirtyDaysObj.getDate() - 30);
    const thirtyDaysAgoStr = toLocalDateString(thirtyDaysObj);

    return safeOrders.filter((o) => {
      const orderDateStr = toLocalDateString(new Date(o.createdAt));
      if (preset === 'today') return orderDateStr === todayStr;
      if (preset === 'yesterday') return orderDateStr === yesterdayStr;
      if (preset === '7days') return orderDateStr >= sevenDaysAgoStr && orderDateStr <= todayStr;
      if (preset === '30days') return orderDateStr >= thirtyDaysAgoStr && orderDateStr <= todayStr;
      if (preset === 'custom_day') return customDay ? orderDateStr === customDay : true;
      if (preset === 'custom_range') {
        if (fromDay && orderDateStr < fromDay) return false;
        if (toDay && orderDateStr > toDay) return false;
        return true;
      }
      return true;
    });
  }, [safeOrders, preset, customDay, fromDay, toDay]);

  const totalOrdersCount = filteredOrders.length;
  const completedOrProcessing = filteredOrders.filter(
    (o) => o.status === 'completed' || o.status === 'shipping' || o.status === 'processing'
  ).length;
  const orderFulfillmentRate = totalOrdersCount > 0 ? Math.round((completedOrProcessing / totalOrdersCount) * 100) : 0;

  const totalRevenue = filteredOrders
    .filter((o) => o.status !== 'cancelled')
    .reduce((acc, o) => acc + o.total, 0);

  const dateLabel = useMemo(() => {
    if (preset === 'today') return 'Hôm nay';
    if (preset === 'yesterday') return 'Hôm qua';
    if (preset === '7days') return '7 ngày qua';
    if (preset === '30days') return '30 ngày qua';
    if (preset === 'custom_day' && customDay) {
      return `Ngày ${customDay.split('-').reverse().join('/')}`;
    }
    if (preset === 'custom_range' && (fromDay || toDay)) {
      const f = fromDay ? fromDay.split('-').reverse().join('/') : '...';
      const t = toDay ? toDay.split('-').reverse().join('/') : '...';
      return `${f} - ${t}`;
    }
    return 'Tất cả các ngày';
  }, [preset, customDay, fromDay, toDay]);

  // Category donut segments — real product count per category from backend data
  const categoryColors = ['#b8824a', '#1f5c8b', '#2f6b4f', '#a4553a', '#6b5b95'];
  const finalDonutSegments: DonutSegment[] = categories
    .map((cat, idx) => {
      const count = products.filter((p) => p.categoryId === cat.id).length;
      return {
        id: cat.id,
        label: cat.name,
        value: count,
        count,
        color: categoryColors[idx % categoryColors.length],
      };
    })
    .filter((seg) => seg.count > 0);

  return (
    <div className="flex-1 flex flex-col">
      <Header
        title="Bảng điều khiển Tổng quan"
        subtitle="Hệ thống giám sát mua bán & vận hành"
        onRefresh={() => loadData()}
      />

      <div className="flex-1 space-y-6 p-4 sm:space-y-8 sm:p-6 xl:p-8">
        {!hasLoadedOnce && (
          <p className="rounded-2xl border border-line bg-panel px-4 py-3 text-sm text-ink-muted shadow-panel">
            Đang tải số liệu...
          </p>
        )}
        {hasLoadedOnce && loadError && (
          <p className="rounded-2xl border border-danger-line bg-danger-bg px-4 py-3 text-sm text-danger">
            Không tải được số liệu: {loadError} — các con số bên dưới chưa phản ánh dữ liệu thật.
          </p>
        )}

        {/* 1. DATE FILTER TOOLBAR */}
        <DashboardDateFilter
          preset={preset}
          customDay={customDay}
          fromDay={fromDay}
          toDay={toDay}
          onPresetChange={setPreset}
          onCustomDayChange={(day) => {
            setCustomDay(day);
            setPreset('custom_day');
          }}
          onRangeChange={(from, to) => {
            setFromDay(from);
            setToDay(to);
            setPreset('custom_range');
          }}
          onReset={() => {
            setPreset('all');
            setCustomDay('');
            setFromDay('');
            setToDay('');
          }}
          ordersCount={totalOrdersCount}
          revenue={totalRevenue}
        />

        {/* 2. BI ANALYTICS DASHBOARD SECTION */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-line" />
            <h2 className="shrink-0 text-xs font-bold uppercase tracking-[0.16em] text-ink-muted">
              Mua bán & Hàng hoá · {dateLabel}
            </h2>
            <div className="h-px flex-1 bg-line" />
          </div>

          <BiAnalyticsDashboard orders={filteredOrders} products={products} categories={categories} />
        </div>

        {/* 3. CIRCULAR DASHBOARD GAUGES & RINGS SECTION */}
        <DashboardCircularSection
          orderFulfillmentRate={orderFulfillmentRate}
          completedOrProcessing={completedOrProcessing}
          totalOrdersCount={totalOrdersCount}
          totalRevenue={totalRevenue}
          finalDonutSegments={finalDonutSegments}
          totalProducts={products.length}
          dateLabel={dateLabel}
        />
      </div>
    </div>
  );
}
