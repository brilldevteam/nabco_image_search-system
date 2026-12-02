'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  listStock,
  listWarehouses,
  listCategories,
  listSuppliers,
  createStock,
  createMovement,
  InventoryStock,
  Warehouse,
  Category,
  Supplier
} from '@/lib/inventoryApi';
import { listProducts, Product } from '@/lib/api';
import InventoryLayout from '@/components/InventoryLayout';
import Modal from '@/components/Modal';
import Page from '@/components/Page';
import styles from '@/styles/InventoryTables.module.css';

const moneyFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
const formatMoney = (value: number) => `QAR ${moneyFormat.format(value || 0)}`;
const numberFormat = new Intl.NumberFormat('en-US');

type LoadResult = { key: string; stocks: InventoryStock[]; count: number; error: string };

type StockStatus = { label: string; badge: string; bar: string };

function getStockStatus(stock: InventoryStock): StockStatus {
  if (stock.quantity_on_hand === 0) return { label: 'Out of stock', badge: 'ui-badge-danger', bar: styles.barDanger };
  if (stock.quantity_on_hand <= stock.safety_stock) return { label: 'Critical', badge: 'ui-badge-danger', bar: styles.barDanger };
  if (stock.quantity_on_hand <= stock.reorder_point) return { label: 'Low stock', badge: 'ui-badge-warning', bar: styles.barWarning };
  if (stock.quantity_on_hand >= stock.max_stock_level) return { label: 'Overstock', badge: 'ui-badge-info', bar: styles.barInfo };
  return { label: 'In stock', badge: 'ui-badge-success', bar: '' };
}

const productLabel = (p: Product) => `${p.product_name || p.filename}${p.sku ? ` (${p.sku})` : ''}`;

export default function StockPage() {
  const router = useRouter();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [result, setResult] = useState<LoadResult | null>(null);
  const [reload, setReload] = useState(0);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Filters
  const [selectedWarehouse, setSelectedWarehouse] = useState<number | undefined>();
  const [selectedCategory, setSelectedCategory] = useState<number | undefined>();
  const [lowStockOnly, setLowStockOnly] = useState(router.query.low_stock === 'true');

  // Dialogs
  const [showAddStock, setShowAddStock] = useState(false);
  const [selectedStock, setSelectedStock] = useState<InventoryStock | null>(null);

  // Pagination
  const [page, setPage] = useState(0);
  const limit = 20;

  const key = `${selectedWarehouse ?? ''}|${selectedCategory ?? ''}|${lowStockOnly}|${page}|${reload}`;

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3800);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listWarehouses(true), listCategories(true), listSuppliers(undefined, true), listProducts(0, 1000)])
      .then(([warehousesData, categoriesData, suppliersData, productsData]) => {
        if (cancelled) return;
        setWarehouses(warehousesData.warehouses || []);
        setCategories(categoriesData.categories || []);
        setSuppliers(suppliersData.suppliers || []);
        setProducts(productsData.products || []);
      })
      .catch((err) => console.error('Failed to load initial data:', err));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    listStock({
      warehouse_id: selectedWarehouse,
      category_id: selectedCategory,
      low_stock_only: lowStockOnly,
      skip: page * limit,
      limit
    })
      .then((data) => {
        if (!cancelled) setResult({ key, stocks: data.stock || [], count: data.count || 0, error: '' });
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          setResult({
            key,
            stocks: [],
            count: 0,
            error: err instanceof Error && err.message ? err.message : 'The stock list did not load.'
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, selectedWarehouse, selectedCategory, lowStockOnly, page]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  const initialLoad = result === null;
  const refreshing = result !== null && result.key !== key;
  const stocks = result?.stocks ?? [];
  const totalCount = result?.count ?? 0;
  const loadError = result && !refreshing ? result.error : '';
  const hasFilters = selectedWarehouse !== undefined || selectedCategory !== undefined || lowStockOnly;

  const clearFilters = () => {
    setSelectedWarehouse(undefined);
    setSelectedCategory(undefined);
    setLowStockOnly(false);
    setPage(0);
  };

  return (
    <InventoryLayout>
      <Head>
        <title>Stock · NABCO Inventory</title>
      </Head>
      <Page
        title="Stock"
        description={initialLoad ? 'Loading stock' : `${numberFormat.format(totalCount)} ${totalCount === 1 ? 'record' : 'records'}`}
        actions={
          <button type="button" className="ui-btn ui-btn-primary" onClick={() => setShowAddStock(true)}>
            <span className="material-symbols-outlined" aria-hidden="true">add</span>
            Add stock record
          </button>
        }
      >
        <div className={styles.toolbar} role="group" aria-label="Filter stock">
          <div className={styles.filter}>
            <label className="ui-sr-only" htmlFor="stock-warehouse">Warehouse</label>
            <select
              id="stock-warehouse"
              className="ui-select"
              value={selectedWarehouse ?? ''}
              onChange={(e) => {
                setSelectedWarehouse(e.target.value ? Number(e.target.value) : undefined);
                setPage(0);
              }}
            >
              <option value="">All warehouses</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <div className={styles.filter}>
            <label className="ui-sr-only" htmlFor="stock-category">Category</label>
            <select
              id="stock-category"
              className="ui-select"
              value={selectedCategory ?? ''}
              onChange={(e) => {
                setSelectedCategory(e.target.value ? Number(e.target.value) : undefined);
                setPage(0);
              }}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="ui-chip"
            aria-pressed={lowStockOnly}
            onClick={() => {
              setLowStockOnly((v) => !v);
              setPage(0);
            }}
          >
            <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>warning</span>
            Low stock only
          </button>
          {hasFilters && (
            <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        {loadError && (
          <div className={`ui-alert ui-alert-danger ${styles.alertRow}`} role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">error</span>
            <span>{loadError} Check your connection and try again.</span>
            <button type="button" className="ui-btn ui-btn-sm" onClick={() => setReload((n) => n + 1)}>
              Try again
            </button>
          </div>
        )}

        {initialLoad && (
          <div className="ui-table-wrap" aria-busy="true">
            <table className="ui-table">
              <caption className="ui-sr-only">Loading stock</caption>
              <tbody>
                {Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className={styles.skelRow}>
                    <td><span className={`ui-skeleton ${styles.skelCell} ${styles.skelCellWide}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell} ${styles.skelCellWide}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!initialLoad && !loadError && stocks.length === 0 && (
          <div className={styles.emptyBox}>
            <div className={`ui-empty ${styles.emptyInner}`}>
              <span className="material-symbols-outlined ui-empty-icon" aria-hidden="true">
                {hasFilters ? 'search_off' : 'inventory_2'}
              </span>
              <h2>{hasFilters ? 'No stock matches those filters' : 'No stock records yet'}</h2>
              <p>
                {hasFilters
                  ? 'Try another warehouse or category, or clear the filters.'
                  : 'Add a stock record to start tracking quantities, costs and reorder points.'}
              </p>
              {hasFilters ? (
                <button type="button" className="ui-btn" onClick={clearFilters}>Clear filters</button>
              ) : (
                <button type="button" className="ui-btn ui-btn-primary" onClick={() => setShowAddStock(true)}>
                  <span className="material-symbols-outlined" aria-hidden="true">add</span>
                  Add stock record
                </button>
              )}
            </div>
          </div>
        )}

        {!initialLoad && stocks.length > 0 && (
          <>
            <div className="ui-table-wrap" aria-busy={refreshing} style={refreshing ? { opacity: 0.6 } : undefined}>
              <table className="ui-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Warehouse</th>
                    <th scope="col" className="ui-num">On hand</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="ui-num">Reorder point</th>
                    <th scope="col" className="ui-num">Unit cost</th>
                    <th scope="col" className="ui-num">Value</th>
                    <th scope="col" className={styles.actionsCol}>
                      <span className="ui-sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {stocks.map((stock) => {
                    const status = getStockStatus(stock);
                    const name = stock.product?.product_name || stock.product?.filename || 'Unknown product';
                    const fill = stock.max_stock_level > 0
                      ? Math.min((stock.quantity_on_hand / stock.max_stock_level) * 100, 100)
                      : 0;
                    return (
                      <tr key={stock.id}>
                        <td>
                          <div className={styles.cellStack}>
                            <span className={styles.cellTitle}>{name}</span>
                            {stock.product?.sku && (
                              <span className={`ui-mono ${styles.cellSub}`}>{stock.product.sku}</span>
                            )}
                          </div>
                        </td>
                        <td className={styles.muted}>{stock.warehouse?.name || '—'}</td>
                        <td className="ui-num">
                          <div className={styles.level}>
                            <span className={styles.levelMain}>{numberFormat.format(stock.quantity_on_hand)}</span>
                            <span className={styles.levelSub}>
                              {numberFormat.format(stock.quantity_available)} available, {numberFormat.format(stock.quantity_reserved)} reserved
                            </span>
                            <span className={styles.bar} aria-hidden="true">
                              <span className={`${styles.barFill} ${status.bar}`} style={{ width: `${fill}%` }} />
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className={`ui-badge ${status.badge}`}>{status.label}</span>
                        </td>
                        <td className="ui-num">{numberFormat.format(stock.reorder_point)}</td>
                        <td className="ui-num">{formatMoney(stock.unit_cost)}</td>
                        <td className="ui-num">{formatMoney(stock.quantity_on_hand * stock.average_cost)}</td>
                        <td>
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              className="ui-btn ui-btn-ghost ui-btn-icon ui-btn-sm"
                              aria-label={`Record movement for ${name}`}
                              title="Record movement"
                              onClick={() => setSelectedStock(stock)}
                            >
                              <span className="material-symbols-outlined" aria-hidden="true">swap_horiz</span>
                            </button>
                            <Link
                              href={`/inventory/stock/${stock.id}`}
                              className="ui-btn ui-btn-ghost ui-btn-icon ui-btn-sm"
                              aria-label={`View details for ${name}`}
                              title="View details"
                            >
                              <span className="material-symbols-outlined" aria-hidden="true">visibility</span>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <nav className={styles.pagination} aria-label="Stock pagination">
              <span>
                Showing {numberFormat.format(page * limit + 1)} to {numberFormat.format(Math.min((page + 1) * limit, totalCount))} of {numberFormat.format(totalCount)} records
              </span>
              <div className={styles.paginationButtons}>
                <button
                  type="button"
                  className="ui-btn ui-btn-sm"
                  onClick={() => setPage((p) => p - 1)}
                  disabled={page === 0}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
                  Previous
                </button>
                <button
                  type="button"
                  className="ui-btn ui-btn-sm"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={(page + 1) * limit >= totalCount}
                >
                  Next
                  <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
                </button>
              </div>
            </nav>
          </>
        )}
      </Page>

      {showAddStock && (
        <AddStockModal
          warehouses={warehouses}
          categories={categories}
          suppliers={suppliers}
          products={products}
          onClose={() => setShowAddStock(false)}
          onSaved={(message) => {
            setShowAddStock(false);
            showToast(message);
            setReload((n) => n + 1);
          }}
        />
      )}

      {selectedStock && (
        <MovementModal
          stock={selectedStock}
          warehouses={warehouses}
          suppliers={suppliers}
          onClose={() => setSelectedStock(null)}
          onSaved={(message) => {
            setSelectedStock(null);
            showToast(message);
            setReload((n) => n + 1);
          }}
        />
      )}

      <div className={styles.toastRegion} role="status" aria-live="polite">
        {toast && (
          <div className={styles.toast}>
            <span className="material-symbols-outlined" aria-hidden="true">check_circle</span>
            {toast}
          </div>
        )}
      </div>
    </InventoryLayout>
  );
}

function AddStockModal({
  warehouses,
  categories,
  suppliers,
  products,
  onClose,
  onSaved
}: {
  warehouses: Warehouse[];
  categories: Category[];
  suppliers: Supplier[];
  products: Product[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const formId = useId();
  const [formData, setFormData] = useState({
    product_id: '',
    warehouse_id: warehouses.find((w) => w.is_default)?.id || warehouses[0]?.id || 0,
    category_id: '',
    supplier_id: '',
    quantity_on_hand: 0,
    reorder_point: 10,
    reorder_quantity: 50,
    safety_stock: 5,
    max_stock_level: 500,
    unit_cost: 0,
    bin_location: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const set = <K extends keyof typeof formData>(field: K, value: (typeof formData)[K]) =>
    setFormData((current) => ({ ...current, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.product_id || !formData.warehouse_id) {
      setError('Choose a product and a warehouse.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await createStock({
        product_id: formData.product_id,
        warehouse_id: Number(formData.warehouse_id),
        category_id: formData.category_id ? Number(formData.category_id) : undefined,
        supplier_id: formData.supplier_id ? Number(formData.supplier_id) : undefined,
        quantity_on_hand: formData.quantity_on_hand,
        reorder_point: formData.reorder_point,
        reorder_quantity: formData.reorder_quantity,
        safety_stock: formData.safety_stock,
        max_stock_level: formData.max_stock_level,
        unit_cost: formData.unit_cost,
        bin_location: formData.bin_location || undefined
      });
      onSaved('Stock record added');
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'The stock record was not saved. Try again.');
      setSubmitting(false);
    }
  };

  const numberField = (
    field: 'quantity_on_hand' | 'unit_cost' | 'reorder_point' | 'reorder_quantity' | 'safety_stock' | 'max_stock_level',
    label: string,
    step?: string
  ) => (
    <div className="ui-field">
      <label className="ui-label" htmlFor={`${formId}-${field}`}>{label}</label>
      <input
        id={`${formId}-${field}`}
        type="number"
        className="ui-input"
        value={formData[field]}
        onChange={(e) => set(field, Number(e.target.value))}
        min="0"
        step={step}
      />
    </div>
  );

  return (
    <Modal
      open
      busy={submitting}
      title="Add stock record"
      description="Track one product in one warehouse."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="ui-btn" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form={formId} className="ui-btn ui-btn-primary" disabled={submitting}>
            {submitting ? 'Saving' : 'Add stock record'}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate>
        {error && (
          <div className={`ui-alert ui-alert-danger ${styles.formAlert}`} role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">error</span>
            <span>{error}</span>
          </div>
        )}
        <div className={styles.formGrid}>
          <div className={`ui-field ${styles.full}`}>
            <label className="ui-label" htmlFor={`${formId}-product`}>Product</label>
            <select
              id={`${formId}-product`}
              className="ui-select"
              value={formData.product_id}
              onChange={(e) => set('product_id', e.target.value)}
              required
              data-autofocus=""
            >
              <option value="">Select a product</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{productLabel(p)}</option>
              ))}
            </select>
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-warehouse`}>Warehouse</label>
            <select
              id={`${formId}-warehouse`}
              className="ui-select"
              value={formData.warehouse_id}
              onChange={(e) => set('warehouse_id', Number(e.target.value))}
              required
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-category`}>Category</label>
            <select
              id={`${formId}-category`}
              className="ui-select"
              value={formData.category_id}
              onChange={(e) => set('category_id', e.target.value)}
            >
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-supplier`}>Supplier</label>
            <select
              id={`${formId}-supplier`}
              className="ui-select"
              value={formData.supplier_id}
              onChange={(e) => set('supplier_id', e.target.value)}
            >
              <option value="">No supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          {numberField('quantity_on_hand', 'Initial quantity')}
          {numberField('unit_cost', 'Unit cost (QAR)', '0.01')}
          {numberField('reorder_point', 'Reorder point')}
          {numberField('reorder_quantity', 'Reorder quantity')}
          {numberField('safety_stock', 'Safety stock')}
          {numberField('max_stock_level', 'Max stock level')}
          <div className={`ui-field ${styles.full}`}>
            <label className="ui-label" htmlFor={`${formId}-bin`}>Bin location</label>
            <input
              id={`${formId}-bin`}
              type="text"
              className="ui-input"
              value={formData.bin_location}
              onChange={(e) => set('bin_location', e.target.value)}
              placeholder="A-01-02"
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}

const MOVEMENT_TYPES = [
  { value: 'stock_in', label: 'Stock in' },
  { value: 'stock_out', label: 'Stock out' },
  { value: 'adjustment', label: 'Adjustment' },
  { value: 'transfer', label: 'Transfer' },
  { value: 'return_in', label: 'Return in' },
  { value: 'return_out', label: 'Return out' },
  { value: 'damage', label: 'Damage' },
  { value: 'loss', label: 'Loss' }
];

function MovementModal({
  stock,
  warehouses,
  suppliers,
  onClose,
  onSaved
}: {
  stock: InventoryStock;
  warehouses: Warehouse[];
  suppliers: Supplier[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const formId = useId();
  const [formData, setFormData] = useState({
    movement_type: 'stock_in',
    quantity: 1,
    supplier_id: '',
    to_warehouse_id: '',
    unit_cost: stock.unit_cost || 0,
    reason: '',
    notes: '',
    performed_by: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const set = <K extends keyof typeof formData>(field: K, value: (typeof formData)[K]) =>
    setFormData((current) => ({ ...current, [field]: value }));

  const name = stock.product?.product_name || stock.product?.filename || 'Product';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.quantity <= 0) {
      setError('Quantity must be greater than 0.');
      return;
    }
    if (formData.movement_type === 'transfer' && !formData.to_warehouse_id) {
      setError('Choose the destination warehouse for a transfer.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await createMovement({
        movement_type: formData.movement_type,
        product_id: stock.product_id,
        warehouse_id: stock.warehouse_id,
        quantity: formData.quantity,
        supplier_id: formData.supplier_id ? Number(formData.supplier_id) : undefined,
        to_warehouse_id: formData.to_warehouse_id ? Number(formData.to_warehouse_id) : undefined,
        unit_cost: formData.unit_cost,
        reason: formData.reason || undefined,
        notes: formData.notes || undefined,
        performed_by: formData.performed_by || undefined
      });
      onSaved('Stock movement recorded');
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'The movement was not recorded. Try again.');
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      busy={submitting}
      title="Record stock movement"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="ui-btn" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form={formId} className="ui-btn ui-btn-primary" disabled={submitting}>
            {submitting ? 'Recording' : 'Record movement'}
          </button>
        </>
      }
    >
      <div className={styles.movementProduct}>
        <div className={styles.cellTitle}>{name}</div>
        <div className={styles.cellSub}>
          {numberFormat.format(stock.quantity_on_hand)} on hand
          {stock.warehouse?.name ? ` in ${stock.warehouse.name}` : ''}
        </div>
      </div>
      <form id={formId} onSubmit={handleSubmit} noValidate>
        {error && (
          <div className={`ui-alert ui-alert-danger ${styles.formAlert}`} role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">error</span>
            <span>{error}</span>
          </div>
        )}
        <div className={styles.formGrid}>
          <div className={`ui-field ${styles.full}`}>
            <label className="ui-label" htmlFor={`${formId}-type`}>Movement type</label>
            <select
              id={`${formId}-type`}
              className="ui-select"
              value={formData.movement_type}
              onChange={(e) => set('movement_type', e.target.value)}
              required
              data-autofocus=""
            >
              {MOVEMENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-qty`}>Quantity</label>
            <input
              id={`${formId}-qty`}
              type="number"
              className="ui-input"
              value={formData.quantity}
              onChange={(e) => set('quantity', Number(e.target.value))}
              min="1"
              required
            />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-cost`}>Unit cost (QAR)</label>
            <input
              id={`${formId}-cost`}
              type="number"
              className="ui-input"
              value={formData.unit_cost}
              onChange={(e) => set('unit_cost', Number(e.target.value))}
              min="0"
              step="0.01"
            />
          </div>
          {formData.movement_type === 'stock_in' && (
            <div className={`ui-field ${styles.full}`}>
              <label className="ui-label" htmlFor={`${formId}-supplier`}>Supplier</label>
              <select
                id={`${formId}-supplier`}
                className="ui-select"
                value={formData.supplier_id}
                onChange={(e) => set('supplier_id', e.target.value)}
              >
                <option value="">No supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}
          {formData.movement_type === 'transfer' && (
            <div className={`ui-field ${styles.full}`}>
              <label className="ui-label" htmlFor={`${formId}-dest`}>Transfer to warehouse</label>
              <select
                id={`${formId}-dest`}
                className="ui-select"
                value={formData.to_warehouse_id}
                onChange={(e) => set('to_warehouse_id', e.target.value)}
                required
              >
                <option value="">Select a destination</option>
                {warehouses
                  .filter((w) => w.id !== stock.warehouse_id)
                  .map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
              </select>
            </div>
          )}
          <div className={`ui-field ${styles.full}`}>
            <label className="ui-label" htmlFor={`${formId}-reason`}>Reason</label>
            <input
              id={`${formId}-reason`}
              type="text"
              className="ui-input"
              value={formData.reason}
              onChange={(e) => set('reason', e.target.value)}
              placeholder="Brief reason for this movement"
            />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-by`}>Performed by</label>
            <input
              id={`${formId}-by`}
              type="text"
              className="ui-input"
              value={formData.performed_by}
              onChange={(e) => set('performed_by', e.target.value)}
              placeholder="Name of person"
            />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-notes`}>Notes</label>
            <input
              id={`${formId}-notes`}
              type="text"
              className="ui-input"
              value={formData.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Additional notes"
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
