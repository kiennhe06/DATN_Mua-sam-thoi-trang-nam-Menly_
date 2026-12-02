'use client';

import { useState, useEffect, useCallback } from 'react';
import { Boxes, ClipboardList } from 'lucide-react';
import { Header } from '../../components/Header';
import { InventoryProductsTable } from '../../components/InventoryProductsTable';
import { InventoryRestockForm } from '../../components/InventoryRestockForm';
import { InventoryMovementsTable } from '../../components/InventoryMovementsTable';
import {
  fetchInventoryMovements,
  fetchAdminProducts,
  fetchCategories,
} from '../../lib/api';
import { InventoryMovement, Product, Category } from '../../lib/types';

type Tab = 'products' | 'movements';

export default function InventoryPage() {
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [tab, setTab] = useState<Tab>('products');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [movs, prods, cats] = await Promise.all([
        fetchInventoryMovements(),
        fetchAdminProducts({ limit: 400 }),
        fetchCategories(),
      ]);
      setMovements(movs);
      setProducts(prods.items || []);
      setCategories(cats || []);
      if (
        prods.items &&
        prods.items.length > 0 &&
        prods.items[0].variants &&
        prods.items[0].variants.length > 0
      ) {
        setSelectedVariantId(prods.items[0].variants[0].id);
      }
      setLoadError(null);
    } catch (err) {
      // Truoc day loi bi nuot: bang kho hien rong y het luc kho that su trong,
      // thu kho nhin vao tuong khong co hang nao can nhap.
      console.error('Loi tai du lieu kho:', err);
      setLoadError(err instanceof Error ? err.message : 'Không tải được dữ liệu kho.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const reloadMovementsAndProducts = async () => {
    const [updatedMovs, updatedProds] = await Promise.all([
      fetchInventoryMovements(),
      fetchAdminProducts({ limit: 400 }),
    ]);
    setMovements(updatedMovs);
    setProducts(updatedProds.items || []);
  };

  return (
    <div className="flex-1 flex flex-col">
      <Header
        title="Kho hàng"
        subtitle={`${products.length} sản phẩm · tồn kho theo từng size`}
        onRefresh={loadData}
      />

      <div className="flex-1 space-y-6 p-4 sm:space-y-8 sm:p-6 xl:p-8">
        {loadError && (
          <p className="rounded-2xl border border-danger-line bg-danger-bg px-4 py-3 text-sm text-danger">
            Không tải được dữ liệu kho: {loadError} — số liệu bên dưới chưa phản ánh kho thật.
          </p>
        )}
        {/* Quick restock and policy cards */}
        <InventoryRestockForm
          products={products}
          selectedVariantId={selectedVariantId}
          onVariantChange={setSelectedVariantId}
          onSuccess={reloadMovementsAndProducts}
        />

        {/* Tab switcher */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`group flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition-all ${
              tab === 'products'
                ? 'border-camel/30 bg-camel-tint shadow-panel'
                : 'border-line bg-panel hover:border-line-strong hover:bg-tint'
            }`}
          >
            <Boxes className={`mt-0.5 h-4 w-4 shrink-0 ${tab === 'products' ? 'text-camel' : 'text-ink-muted'}`} />
            <div>
              <p className={`text-sm font-semibold ${tab === 'products' ? 'text-camel-dark' : 'text-ink'}`}>
                Tồn kho
              </p>
              <p className="text-[11px] text-ink-muted">Số lượng hiện có của từng sản phẩm</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setTab('movements')}
            className={`group flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition-all ${
              tab === 'movements'
                ? 'border-camel/30 bg-camel-tint shadow-panel'
                : 'border-line bg-panel hover:border-line-strong hover:bg-tint'
            }`}
          >
            <ClipboardList className={`mt-0.5 h-4 w-4 shrink-0 ${tab === 'movements' ? 'text-camel' : 'text-ink-muted'}`} />
            <div>
              <p className={`text-sm font-semibold ${tab === 'movements' ? 'text-camel-dark' : 'text-ink'}`}>
                Lịch sử nhập / xuất
                {movements.length > 0 && (
                  <span className="ml-1.5 rounded-full bg-camel-tint px-1.5 py-0.5 text-[10px] font-bold text-camel-dark">
                    {movements.length}
                  </span>
                )}
              </p>
              <p className="text-[11px] text-ink-muted">Mọi lần thêm / trừ hàng có ghi lại</p>
            </div>
          </button>
        </div>

        {tab === 'products' && (
          <InventoryProductsTable
            products={products}
            categories={categories}
            loading={loading}
            onSelectVariantToAdjust={(variantId) => {
              setSelectedVariantId(variantId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {tab === 'movements' && (
          <InventoryMovementsTable movements={movements} loading={loading} />
        )}
      </div>
    </div>
  );
}
