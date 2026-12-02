'use client';

import React from 'react';
import { Calendar, Filter, RotateCcw } from 'lucide-react';

export type DateFilterPreset = 'all' | 'today' | 'yesterday' | '7days' | '30days' | 'custom_day' | 'custom_range';

interface DashboardDateFilterProps {
  preset: DateFilterPreset;
  customDay: string;
  fromDay: string;
  toDay: string;
  onPresetChange: (preset: DateFilterPreset) => void;
  onCustomDayChange: (day: string) => void;
  onRangeChange: (from: string, to: string) => void;
  onReset: () => void;
  ordersCount: number;
  revenue: number;
}

export function DashboardDateFilter({
  preset,
  customDay,
  fromDay,
  toDay,
  onPresetChange,
  onCustomDayChange,
  onRangeChange,
  onReset,
  ordersCount,
  revenue,
}: DashboardDateFilterProps) {
  const formattedRevenue = `${new Intl.NumberFormat('vi-VN').format(revenue)} ₫`;

  const presetButtons: { label: string; value: DateFilterPreset }[] = [
    { label: 'Tất cả', value: 'all' },
    { label: 'Hôm nay', value: 'today' },
    { label: 'Hôm qua', value: 'yesterday' },
    { label: '7 ngày qua', value: '7days' },
    { label: '30 ngày qua', value: '30days' },
  ];

  const isCustom = preset === 'custom_day' || preset === 'custom_range';

  return (
    <div className="rounded-2xl border border-line bg-panel shadow-panel">
      {/* Main row: presets + summary */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <Filter className="h-3.5 w-3.5 shrink-0 text-ink-muted" />

        {presetButtons.map((btn) => (
          <button
            key={btn.value}
            type="button"
            onClick={() => onPresetChange(btn.value)}
            className={`shrink-0 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              preset === btn.value
                ? 'bg-camel text-white shadow-sm'
                : 'text-ink-muted hover:bg-tint hover:text-ink'
            }`}
          >
            {btn.label}
          </button>
        ))}

        {/* Custom date toggle button */}
        <button
          type="button"
          onClick={() => onPresetChange(isCustom ? 'all' : 'custom_day')}
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
            isCustom
              ? 'bg-camel text-white shadow-sm'
              : 'text-ink-muted hover:bg-tint hover:text-ink'
          }`}
        >
          <Calendar className="h-3 w-3" />
          Tùy chọn
        </button>

        {/* Result summary — right side */}
        <div className="ml-auto flex items-center gap-3 text-xs">
          <span className="text-ink-muted">
            <strong className="font-bold text-ink">{ordersCount}</strong> đơn
          </span>
          <span className="h-3 w-px bg-line" />
          <span className="font-bold text-camel-dark font-mono">{formattedRevenue}</span>
          {preset !== 'all' && (
            <button type="button" onClick={onReset} title="Về mặc định"
              className="ml-1 flex items-center gap-1 rounded-lg px-2 py-1 text-ink-muted hover:bg-tint hover:text-ink transition-colors cursor-pointer">
              <RotateCcw className="h-3 w-3" />
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {/* Custom date pickers — only shown when custom is active */}
      {isCustom && (
        <div className="flex flex-wrap items-center gap-4 border-t border-line px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPresetChange('custom_day')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                preset === 'custom_day' ? 'bg-camel/20 text-camel-dark' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Ngày cụ thể
            </button>
            <input type="date" value={customDay} onChange={(e) => onCustomDayChange(e.target.value)}
              className="rounded-lg border border-line bg-panel px-2.5 py-1.5 font-mono text-xs text-ink focus:border-camel focus:outline-none" />
          </div>
          <span className="text-line-strong">|</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPresetChange('custom_range')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                preset === 'custom_range' ? 'bg-camel/20 text-camel-dark' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Khoảng ngày
            </button>
            <input type="date" value={fromDay} onChange={(e) => onRangeChange(e.target.value, toDay)}
              className="rounded-lg border border-line bg-panel px-2 py-1.5 font-mono text-xs text-ink focus:border-camel focus:outline-none" />
            <span className="text-ink-muted">–</span>
            <input type="date" value={toDay} onChange={(e) => onRangeChange(fromDay, e.target.value)}
              className="rounded-lg border border-line bg-panel px-2 py-1.5 font-mono text-xs text-ink focus:border-camel focus:outline-none" />
          </div>
        </div>
      )}
    </div>
  );
}
