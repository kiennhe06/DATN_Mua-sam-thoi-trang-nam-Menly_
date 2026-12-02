'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { MAU_SAN_PHAM, maMau, type BienTheNhap } from '../lib/product-options';

interface VariantEditorProps {
  /** Bang size hop le cua danh muc dang chon. */
  sizes: string[];
  variants: BienTheNhap[];
  onChange: (variants: BienTheNhap[]) => void;
  /**
   * Cac cap size + mau da ton tai tren may chu (dang "m|den"). O ton kho cua
   * nhung dong nay bi khoa: sua ton kho phai qua man Kho, vi con so trong form
   * la so doc luc mo form, luu xuong se ghi de mat cac don ban trong luc do.
   */
  bienTheDaCo?: Set<string>;
}

const fieldClass =
  'w-full rounded-lg border border-line-strong bg-panel px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-camel focus:outline-none';

const khoaCua = (size: string, color: string) =>
  `${size.trim().toLowerCase()}|${color.trim().toLowerCase()}`;

/**
 * Khoi chon size va mau cho san pham.
 *
 * Nguoi dung bat nhieu size va nhieu mau, component tu ghep thanh tung bien
 * the thay vi bat khai bao tung cap mot. Dung chung cho ca man them moi lan
 * man chinh sua de hai noi khong lech nhau.
 */
export function VariantEditor({
  sizes,
  variants,
  onChange,
  bienTheDaCo,
}: VariantEditorProps) {
  /** Dong nay da co tren may chu chua. */
  const daCoTrenMayChu = (variant: BienTheNhap) =>
    bienTheDaCo?.has(khoaCua(variant.size, variant.color)) ?? false;
  const [mauMoi, setMauMoi] = useState('');
  const [tonChung, setTonChung] = useState('');

  const sizeDangChon = Array.from(new Set(variants.map((variant) => variant.size)));

  // San pham cu co the dang dung size nam ngoai bang chuan cua danh muc (vi du
  // quan luu size "M"). Hien them nhung size do thay vi lang le doi chung,
  // neu khong mo man sua roi bam luu la mat du lieu bien the.
  const sizeHienThi = [...sizes, ...sizeDangChon.filter((size) => !sizes.includes(size))];
  const mauDangChon = Array.from(
    new Set(variants.map((variant) => variant.color).filter(Boolean)),
  );

  const toggleSize = (size: string) => {
    if (variants.some((variant) => variant.size === size)) {
      const conLai = variants.filter((variant) => variant.size !== size);
      if (conLai.length > 0) onChange(conLai);
      return;
    }
    const mau = Array.from(new Set(variants.map((variant) => variant.color).filter(Boolean)));
    const danhSachMau = mau.length > 0 ? mau : [MAU_SAN_PHAM[0].ten];
    onChange([...variants, ...danhSachMau.map((color) => ({ size, color, sku: '', stock: '0' }))]);
  };

  const chonTatCaSize = () => {
    const mauHienTai = mauDangChon.length > 0 ? mauDangChon : [MAU_SAN_PHAM[0].ten];
    const combos: BienTheNhap[] = [];
    const daCo = new Set<string>();
    for (const size of sizeHienThi) {
      for (const color of mauHienTai) {
        const k = khoaCua(size, color);
        if (!daCo.has(k)) { daCo.add(k); combos.push({ size, color, sku: '', stock: '0' }); }
      }
    }
    onChange(combos);
  };

  const chonTatCaMau = () => {
    const mauTatCa = MAU_SAN_PHAM.map((m) => m.ten);
    const sizeDung = sizeDangChon.length > 0 ? sizeDangChon : [sizeHienThi[0]];
    const combos: BienTheNhap[] = [];
    const daCo = new Set<string>();
    for (const size of sizeDung) {
      for (const color of mauTatCa) {
        const k = khoaCua(size, color);
        if (!daCo.has(k)) { daCo.add(k); combos.push({ size, color, sku: '', stock: '0' }); }
      }
    }
    onChange(combos);
  };

  const toggleMau = (color: string) => {
    if (variants.some((variant) => variant.color === color)) {
      const conLai = variants.filter((variant) => variant.color !== color);
      if (conLai.length > 0) onChange(conLai);
      return;
    }
    const size = Array.from(new Set(variants.map((variant) => variant.size)));
    const danhSachSizeDangDung = size.length > 0 ? size : [sizes[0]];
    onChange([...variants, ...danhSachSizeDangDung.map((s) => ({ size: s, color, sku: '', stock: '0' }))]);
  };

  /** Them mot mau ngoai bang mau co san. */
  const themMauTuNhap = () => {
    const ten = mauMoi.trim();
    if (!ten) return;
    // So khong phan biet hoa thuong: "Đen" va "đen" la mot mau, them ca hai
    // se tao hai dong trung cap size + mau.
    const daCo = [...mauDangChon, ...MAU_SAN_PHAM.map((mau) => mau.ten)].some(
      (coSan) => coSan.toLocaleLowerCase() === ten.toLocaleLowerCase(),
    );
    if (!daCo) toggleMau(ten);
    setMauMoi('');
  };

  /** Dien cung mot so luong cho moi bien the, khoi go lai tung dong. */
  const dienTonChoTatCa = () => {
    const so = tonChung.trim();
    if (!so) return;
    // Chi dien cho bien the moi; bien the cu co o ton kho bi khoa.
    onChange(
      variants.map((variant) =>
        daCoTrenMayChu(variant) ? variant : { ...variant, stock: so },
      ),
    );
  };

  const setO = (index: number, key: 'sku' | 'stock', value: string) => {
    onChange(variants.map((variant, i) => (i === index ? { ...variant, [key]: value } : variant)));
  };

  const nutChon = (dangChon: boolean) =>
    `inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
      dangChon
        ? 'border-camel bg-camel text-white'
        : 'border-line-strong bg-panel text-ink-mid hover:border-camel'
    }`;

  return (
    <div className="space-y-3">
      <div className="space-y-3 rounded-xl border border-line bg-tint p-3">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[11px] font-semibold text-ink-mid">Size (chọn nhiều)</p>
            <div className="flex gap-2 text-[10px] font-semibold">
              <button type="button" onClick={chonTatCaSize} className="text-camel-dark hover:underline">Tất cả</button>
              <span className="text-ink-muted">·</span>
              <button type="button" onClick={() => { const f = sizeHienThi[0]; const c = mauDangChon[0] ?? MAU_SAN_PHAM[0].ten; onChange([{ size: f, color: c, sku: '', stock: '0' }]); }} className="text-ink-muted hover:underline">Bỏ hết</button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {sizeHienThi.map((size) => {
              const dangChon = sizeDangChon.includes(size);
              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={dangChon}
                  onClick={() => toggleSize(size)}
                  className={nutChon(dangChon)}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[11px] font-semibold text-ink-mid">Màu (chọn nhiều)</p>
            <div className="flex gap-2 text-[10px] font-semibold">
              <button type="button" onClick={chonTatCaMau} className="text-camel-dark hover:underline">Tất cả</button>
              <span className="text-ink-muted">·</span>
              <button type="button" onClick={() => { const s = sizeDangChon[0] ?? sizeHienThi[0]; onChange([{ size: s, color: MAU_SAN_PHAM[0].ten, sku: '', stock: '0' }]); }} className="text-ink-muted hover:underline">Bỏ hết</button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MAU_SAN_PHAM.map((mau) => {
              const dangChon = mauDangChon.includes(mau.ten);
              return (
                <button
                  key={mau.ten}
                  type="button"
                  aria-pressed={dangChon}
                  onClick={() => toggleMau(mau.ten)}
                  className={nutChon(dangChon)}
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-line-strong"
                    style={{ background: mau.ma }}
                  />
                  {mau.ten}
                </button>
              );
            })}
            {mauDangChon
              .filter((ten) => maMau(ten) === null)
              .map((ten) => (
                <button
                  key={ten}
                  type="button"
                  aria-pressed
                  onClick={() => toggleMau(ten)}
                  className={nutChon(true)}
                >
                  {ten}
                </button>
              ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              className={`${fieldClass} flex-1 py-1.5 text-xs`}
              value={mauMoi}
              onChange={(event) => setMauMoi(event.target.value)}
              onKeyDown={(event) => {
                // Enter trong form se gui form, nen chan lai va coi nhu bam
                // nut them mau.
                if (event.key === 'Enter') {
                  event.preventDefault();
                  themMauTuNhap();
                }
              }}
              maxLength={60}
              placeholder="Màu khác, ví dụ: Xanh pastel"
              aria-label="Tên màu tự nhập"
            />
            <button
              type="button"
              onClick={themMauTuNhap}
              className="shrink-0 cursor-pointer rounded-lg border border-camel/30 bg-camel-tint px-3 py-1.5 text-xs font-semibold text-camel-dark hover:bg-camel/15"
            >
              <Plus className="mr-1 inline h-3.5 w-3.5" />
              Thêm màu
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-semibold text-ink-mid">
          {variants.length} biến thể
        </p>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-ink-muted">Điền tồn kho hàng loạt:</span>
          <div className="relative">
            <input
              className="w-24 rounded-lg border border-line-strong bg-panel px-2 py-1.5 pr-8 text-xs text-ink placeholder:text-ink-muted focus:border-camel focus:outline-none"
              type="number"
              min="0"
              step="1"
              value={tonChung}
              onChange={(event) => setTonChung(event.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); dienTonChoTatCa(); } }}
              placeholder="0"
              aria-label="Tồn kho điền cho tất cả biến thể"
            />
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 select-none text-[10px] font-semibold text-ink-muted">sp</span>
          </div>
          <button
            type="button"
            onClick={dienTonChoTatCa}
            className="shrink-0 cursor-pointer rounded-lg border border-camel/40 bg-camel-tint px-3 py-1.5 text-xs font-semibold text-camel-dark hover:bg-camel/20"
          >
            Điền tất cả
          </button>
        </div>
      </div>

      {/* Bang bien the gon — header + tung dong */}
      <div className="overflow-hidden rounded-xl border border-line">
        <div className="grid grid-cols-[1.4fr_1.6fr_0.8fr_32px] gap-x-2 border-b border-line bg-tint px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
          <span>Biến thể</span>
          <span>SKU</span>
          <span>Tồn kho</span>
          <span />
        </div>
        {variants.map((variant, index) => (
          <div
            key={khoaCua(variant.size, variant.color)}
            className="grid grid-cols-[1.4fr_1.6fr_0.8fr_32px] items-center gap-x-2 border-b border-line px-3 py-1.5 last:border-b-0 hover:bg-tint/60"
          >
            <div className="flex items-center gap-1.5 text-sm">
              <span
                className="h-3 w-3 shrink-0 rounded-full border border-line-strong"
                style={{ background: maMau(variant.color) ?? 'transparent' }}
              />
              <span className="font-semibold text-ink">{variant.size}</span>
              <span className="text-ink-muted">·</span>
              <span className="truncate text-xs text-ink-mid">{variant.color}</span>
            </div>
            <input
              className="w-full rounded border border-line-strong bg-panel px-2 py-1 text-xs text-ink placeholder:text-ink-muted focus:border-camel focus:outline-none"
              aria-label={`SKU biến thể ${index + 1}`}
              value={variant.sku}
              onChange={(event) => setO(index, 'sku', event.target.value)}
              maxLength={100}
              placeholder="Tự tạo"
            />
            <input
              className={`w-full rounded border border-line-strong bg-panel px-2 py-1 text-xs text-ink focus:border-camel focus:outline-none ${
                daCoTrenMayChu(variant) ? 'cursor-not-allowed bg-tint text-ink-muted' : ''
              }`}
              aria-label={`Tồn kho biến thể ${index + 1}`}
              type="number"
              min="0"
              step="1"
              value={variant.stock}
              onChange={(event) => setO(index, 'stock', event.target.value)}
              onFocus={(e) => e.target.select()}
              readOnly={daCoTrenMayChu(variant)}
              title={
                daCoTrenMayChu(variant)
                  ? 'Sửa tồn kho ở mục Kho để được ghi nhật ký và không ghi đè đơn vừa bán'
                  : undefined
              }
              required
            />
            <button
              type="button"
              aria-label={`Xóa biến thể ${index + 1}`}
              disabled={variants.length === 1}
              onClick={() => onChange(variants.filter((_, i) => i !== index))}
              className="flex h-7 w-7 items-center justify-center rounded text-ink-muted hover:bg-danger-bg hover:text-danger disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
