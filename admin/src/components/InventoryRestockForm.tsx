'use client';

import React, { useState } from 'react';
import { PackagePlus, PackageMinus, CheckCircle2, AlertCircle, ArrowRight, Minus, Plus } from 'lucide-react';
import { InventoryMovementReason, LY_DO_CHINH_KHO, Product } from '../lib/types';
import { adjustInventory } from '../lib/api';

/** Lý do nào thì mặc định là trừ kho chứ không cộng. */
const LY_DO_TRU_KHO: InventoryMovementReason[] = ['admin_damaged'];

interface InventoryRestockFormProps {
  products: Product[];
  selectedVariantId: string;
  onVariantChange: (variantId: string) => void;
  onSuccess: () => void;
}

export function InventoryRestockForm({
  products,
  selectedVariantId,
  onVariantChange,
  onSuccess,
}: InventoryRestockFormProps) {
  const [qty, setQty] = useState(20); // always positive; sign derived from reason
  const [reason, setReason] = useState<InventoryMovementReason>('admin_restock');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const isDeduct = LY_DO_TRU_KHO.includes(reason);
  const delta = isDeduct ? -qty : qty;
  const reasonInfo = LY_DO_CHINH_KHO.find((m) => m.gia_tri === reason);

  const selectedVariant = products
    .flatMap((p) => (p.variants || []).map((v) => ({ ...v, productName: p.name })))
    .find((v) => v.id === selectedVariantId);

  const allVariants = products.flatMap((p) =>
    (p.variants || []).map((v) => ({ ...v, productName: p.name }))
  );

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedVariantId) return;
    setSubmitting(true);
    setMessage(null);
    try {
      await adjustInventory(selectedVariantId, delta, reason, note);
      setMessage({ text: 'Đã cập nhật tồn kho thành công!', type: 'success' });
      setNote('');
      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi khi cập nhật kho';
      setMessage({ text: msg, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-panel p-6 shadow-panel">
      {/* Header */}
      <div className="mb-5 flex items-center gap-3">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${isDeduct ? 'bg-danger-bg text-danger' : 'bg-ok-bg text-ok'}`}>
          {isDeduct ? <PackageMinus className="h-5 w-5" /> : <PackagePlus className="h-5 w-5" />}
        </span>
        <div>
          <h3 className="text-base font-bold text-ink">
            {isDeduct ? 'Xuất / giảm hàng' : 'Nhập / thêm hàng'}
          </h3>
          <p className="text-[11px] text-ink-muted">{reasonInfo?.moTa}</p>
        </div>
      </div>

      {message && (
        <div className={`mb-4 flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold ${
          message.type === 'success'
            ? 'border-ok-line bg-ok-bg text-ok'
            : 'border-danger-line bg-danger-bg text-danger'
        }`}>
          {message.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      <form onSubmit={handleAdjust} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {/* Variant picker */}
          <div className="lg:col-span-2">
            <label className="mb-1.5 block font-semibold text-ink-mid">Chọn sản phẩm / biến thể</label>
            <select
              value={selectedVariantId}
              onChange={(e) => onVariantChange(e.target.value)}
              className="w-full truncate rounded-xl border border-line bg-panel px-3 py-2 text-xs text-ink shadow-panel focus:border-camel focus:outline-none"
            >
              {allVariants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.productName} — Size {v.size} / {v.color || 'Tiêu chuẩn'} (tồn: {v.stock})
                </option>
              ))}
            </select>
          </div>

          {/* Reason */}
          <div>
            <label className="mb-1.5 block font-semibold text-ink-mid">Lý do thay đổi</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as InventoryMovementReason)}
              className="w-full rounded-xl border border-line bg-panel px-3 py-2 text-xs text-ink shadow-panel focus:border-camel focus:outline-none"
            >
              {LY_DO_CHINH_KHO.map((m) => (
                <option key={m.gia_tri} value={m.gia_tri}>{m.nhan}</option>
              ))}
            </select>
          </div>

          {/* Quantity — always positive, sign shown via icon */}
          <div>
            <label className="mb-1.5 block font-semibold text-ink-mid">Số lượng</label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-tint text-ink-muted transition hover:bg-tint-strong"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <div className={`flex flex-1 items-center gap-1.5 rounded-xl border px-3 py-2 font-mono font-bold ${
                isDeduct ? 'border-danger-line bg-danger-bg text-danger' : 'border-ok-line bg-ok-bg text-ok'
              }`}>
                <span className="text-sm">{isDeduct ? '−' : '+'}</span>
                <input
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-transparent text-xs focus:outline-none"
                />
                <span className="text-[10px] font-semibold opacity-70">sp</span>
              </div>
              <button
                type="button"
                onClick={() => setQty((q) => q + 1)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-tint text-ink-muted transition hover:bg-tint-strong"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Note */}
        <div>
          <label className="mb-1.5 block font-semibold text-ink-mid">Ghi chú (tuỳ chọn)</label>
          <input
            type="text"
            placeholder="VD: Hóa đơn nhập đợt 2, kiểm kho tháng 12..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-xl border border-line bg-panel px-3 py-2 text-xs text-ink placeholder:text-ink-muted shadow-panel focus:border-camel focus:outline-none"
          />
        </div>

        {/* Preview summary */}
        {selectedVariant && (
          <div className={`flex items-center gap-3 rounded-xl border p-3 ${
            isDeduct ? 'border-danger-line bg-danger-bg' : 'border-ok-line bg-ok-bg'
          }`}>
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              isDeduct ? 'bg-danger/10 text-danger' : 'bg-ok/10 text-ok'
            }`}>
              {isDeduct ? <PackageMinus className="h-4 w-4" /> : <PackagePlus className="h-4 w-4" />}
            </span>
            <div className="min-w-0 flex-1 text-xs">
              <p className="font-semibold text-ink">
                {isDeduct ? 'Trừ' : 'Cộng'} {qty} sản phẩm{isDeduct ? ' ra khỏi' : ' vào'} kho
                <span className="ml-1 font-normal text-ink-muted">
                  ({reasonInfo?.nhan})
                </span>
              </p>
              <div className="mt-0.5 flex items-center gap-1.5 text-ink-muted">
                <span>Tồn hiện tại: <strong className="text-ink">{selectedVariant.stock}</strong></span>
                <ArrowRight className="h-3 w-3" />
                <span className={`font-bold ${isDeduct ? 'text-danger' : 'text-ok'}`}>
                  {selectedVariant.stock + delta}
                </span>
                <span>sau khi {isDeduct ? 'xuất' : 'nhập'}</span>
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold text-white transition disabled:opacity-50 ${
                isDeduct ? 'bg-danger hover:bg-red-700' : 'bg-camel hover:bg-camel-hover'
              }`}
            >
              {submitting ? 'Đang lưu...' : 'Xác nhận'}
            </button>
          </div>
        )}

        {!selectedVariant && (
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-camel py-2.5 text-xs font-bold text-white shadow-md shadow-camel/20 transition hover:bg-camel-hover disabled:opacity-50"
          >
            {submitting ? 'Đang lưu...' : 'Xác nhận thay đổi kho'}
          </button>
        )}
      </form>
    </div>
  );
}
