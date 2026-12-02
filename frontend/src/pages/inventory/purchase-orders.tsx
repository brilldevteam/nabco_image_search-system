'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Head from 'next/head';
import {
  listPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  updatePOStatus,
  receivePurchaseOrder,
  listSuppliers,
  listWarehouses,
  PurchaseOrder,
  Supplier,
  Warehouse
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

const formatDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const STATUSES = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'approved', label: 'Approved' },
  { value: 'received', label: 'Received' },
  { value: 'cancelled', label: 'Cancelled' }
];

const statusLabel = (status: string) => status.charAt(0).toUpperCase() + status.slice(1);

const statusBadge = (status: string) => {
  switch (status) {
    case 'submitted': return 'ui-badge-warning';
    case 'approved': return 'ui-badge-info';
    case 'received': return 'ui-badge-success';
    case 'cancelled': return 'ui-badge-danger';
    default: return '';
  }
};

const productLabel = (p: Product) => `${p.product_name || p.filename}${p.sku ? ` (${p.sku})` : ''}`;

type LoadResult = { key: string; orders: PurchaseOrder[]; error: string };

export default function PurchaseOrdersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [result, setResult] = useState<LoadResult | null>(null);
  const [reload, setReload] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);
  const [opening, setOpening] = useState<number | null>(null);
  const [openError, setOpenError] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const key = `${statusFilter}|${reload}`;

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3800);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listSuppliers(undefined, true), listWarehouses(true), listProducts(0, 1000)])
      .then(([suppliersData, warehousesData, productsData]) => {
        if (cancelled) return;
        setSuppliers(suppliersData.suppliers || []);
        setWarehouses(warehousesData.warehouses || []);
        setProducts(productsData.products || []);
      })
      .catch((err) => console.error('Failed to load initial data:', err));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    listPurchaseOrders({ status: statusFilter || undefined })
      .then((data) => {
        if (!cancelled) setResult({ key, orders: data.purchase_orders || [], error: '' });
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          setResult({
            key,
            orders: [],
            error: err instanceof Error && err.message ? err.message : 'The purchase orders did not load.'
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, statusFilter]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  const initialLoad = result === null;
  const refreshing = result !== null && result.key !== key;
  const loadError = result && !refreshing ? result.error : '';

  const orders = useMemo(() => {
    const all = result?.orders ?? [];
    const text = search.trim().toLowerCase();
    if (!text) return all;
    return all.filter((o) =>
      [o.po_number, o.supplier?.name, o.warehouse?.name].filter(Boolean).join(' ').toLowerCase().includes(text)
    );
  }, [result, search]);

  const totalForStatus = result?.orders.length ?? 0;
  const filtered = statusFilter !== '' || search.trim() !== '';

  const handleView = async (orderId: number) => {
    setOpening(orderId);
    setOpenError('');
    try {
      const data = await getPurchaseOrder(orderId);
      setActionError('');
      setSelectedOrder(data);
    } catch (err) {
      setOpenError(err instanceof Error && err.message ? err.message : 'The order details did not load. Try again.');
    } finally {
      setOpening(null);
    }
  };

  const handleStatusChange = async (orderId: number, newStatus: string) => {
    setActionBusy(true);
    setActionError('');
    try {
      await updatePOStatus(orderId, newStatus, 'Admin');
      showToast(`Order marked as ${newStatus}`);
      setReload((n) => n + 1);
      setConfirmCancel(false);
      setSelectedOrder(await getPurchaseOrder(orderId));
    } catch (err) {
      setConfirmCancel(false);
      setActionError(err instanceof Error && err.message ? err.message : 'The status was not updated. Try again.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReceive = async (orderId: number) => {
    setActionBusy(true);
    setActionError('');
    try {
      await receivePurchaseOrder(orderId, 'Admin');
      showToast('Purchase order received');
      setReload((n) => n + 1);
      setSelectedOrder(null);
    } catch (err) {
      setActionError(err instanceof Error && err.message ? err.message : 'The order was not received. Try again.');
    } finally {
      setActionBusy(false);
    }
  };

  const closeView = () => {
    setSelectedOrder(null);
    setActionError('');
  };

  return (
    <InventoryLayout>
      <Head>
        <title>Purchase orders · NABCO Inventory</title>
      </Head>
      <Page
        title="Purchase orders"
        description={
          initialLoad
            ? 'Loading purchase orders'
            : `${totalForStatus} ${totalForStatus === 1 ? 'order' : 'orders'}${statusFilter ? ` with status ${statusFilter}` : ''}`
        }
        actions={
          <button type="button" className="ui-btn ui-btn-primary" onClick={() => setShowCreate(true)}>
            <span className="material-symbols-outlined" aria-hidden="true">add</span>
            Create purchase order
          </button>
        }
      >
        <div className={styles.toolbar} role="search">
          <div className={`ui-input-wrap ${styles.search}`}>
            <span className="material-symbols-outlined" aria-hidden="true">search</span>
            <input
              type="search"
              className="ui-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PO number, supplier or warehouse"
              aria-label="Search purchase orders"
            />
          </div>
          <div className={styles.chips} role="group" aria-label="Filter by status">
            {STATUSES.map((s) => (
              <button
                key={s.value}
                type="button"
                className="ui-chip"
                aria-pressed={statusFilter === s.value}
                onClick={() => setStatusFilter(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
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

        {openError && (
          <div className={`ui-alert ui-alert-danger ${styles.alertRow}`} role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">error</span>
            <span>{openError}</span>
          </div>
        )}

        {initialLoad && (
          <div className="ui-table-wrap" aria-busy="true">
            <table className="ui-table">
              <caption className="ui-sr-only">Loading purchase orders</caption>
              <tbody>
                {Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className={styles.skelRow}>
                    <td><span className={`ui-skeleton ${styles.skelCell}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell} ${styles.skelCellWide}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell} ${styles.skelCellWide}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!initialLoad && !loadError && orders.length === 0 && (
          <div className={styles.emptyBox}>
            <div className={`ui-empty ${styles.emptyInner}`}>
              <span className="material-symbols-outlined ui-empty-icon" aria-hidden="true">
                {filtered ? 'search_off' : 'shopping_cart'}
              </span>
              <h2>{filtered ? 'No purchase orders match' : 'No purchase orders yet'}</h2>
              <p>
                {filtered
                  ? 'Try another status or search term.'
                  : 'Create a purchase order to restock from a supplier.'}
              </p>
              {filtered ? (
                <button
                  type="button"
                  className="ui-btn"
                  onClick={() => {
                    setStatusFilter('');
                    setSearch('');
                  }}
                >
                  Clear filters
                </button>
              ) : (
                <button type="button" className="ui-btn ui-btn-primary" onClick={() => setShowCreate(true)}>
                  <span className="material-symbols-outlined" aria-hidden="true">add</span>
                  Create purchase order
                </button>
              )}
            </div>
          </div>
        )}

        {!initialLoad && orders.length > 0 && (
          <div className="ui-table-wrap" aria-busy={refreshing} style={refreshing ? { opacity: 0.6 } : undefined}>
            <table className="ui-table">
              <thead>
                <tr>
                  <th scope="col">PO number</th>
                  <th scope="col">Supplier</th>
                  <th scope="col">Warehouse</th>
                  <th scope="col">Order date</th>
                  <th scope="col">Expected</th>
                  <th scope="col" className="ui-num">Items</th>
                  <th scope="col" className="ui-num">Total</th>
                  <th scope="col">Status</th>
                  <th scope="col" className={styles.actionsCol}>
                    <span className="ui-sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <span className={`ui-mono ${styles.poNumber}`}>{order.po_number}</span>
                    </td>
                    <td>{order.supplier?.name || '—'}</td>
                    <td className={styles.muted}>{order.warehouse?.name || '—'}</td>
                    <td className={`${styles.muted} ${styles.nowrap}`}>{formatDate(order.order_date)}</td>
                    <td className={`${styles.muted} ${styles.nowrap}`}>{formatDate(order.expected_date)}</td>
                    <td className="ui-num">{order.items_count || 0}</td>
                    <td className="ui-num">
                      <strong>{formatMoney(order.total_amount)}</strong>
                    </td>
                    <td>
                      <span className={`ui-badge ${statusBadge(order.status)}`}>{statusLabel(order.status)}</span>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <button
                          type="button"
                          className="ui-btn ui-btn-ghost ui-btn-icon ui-btn-sm"
                          aria-label={`View ${order.po_number}`}
                          title="View details"
                          disabled={opening === order.id}
                          onClick={() => void handleView(order.id)}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">
                            {opening === order.id ? 'progress_activity' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Page>

      {showCreate && (
        <CreatePOModal
          suppliers={suppliers}
          warehouses={warehouses}
          products={products}
          onClose={() => setShowCreate(false)}
          onSaved={(message) => {
            setShowCreate(false);
            showToast(message);
            setReload((n) => n + 1);
          }}
        />
      )}

      <Modal
        open={Boolean(selectedOrder) && !confirmCancel}
        busy={actionBusy}
        title={selectedOrder?.po_number ?? 'Purchase order'}
        description={selectedOrder?.supplier?.name}
        onClose={closeView}
        footer={
          selectedOrder && (
            <>
              {actionError && (
                <p className={styles.footerError} role="alert">
                  {actionError}
                </p>
              )}
              <button type="button" className="ui-btn" onClick={closeView} disabled={actionBusy}>
                Close
              </button>
              {selectedOrder.status === 'submitted' && (
                <button
                  type="button"
                  className="ui-btn ui-btn-danger"
                  onClick={() => setConfirmCancel(true)}
                  disabled={actionBusy}
                >
                  Cancel order
                </button>
              )}
              {selectedOrder.status === 'draft' && (
                <button
                  type="button"
                  className="ui-btn ui-btn-primary"
                  onClick={() => void handleStatusChange(selectedOrder.id, 'submitted')}
                  disabled={actionBusy}
                >
                  Submit for approval
                </button>
              )}
              {selectedOrder.status === 'submitted' && (
                <button
                  type="button"
                  className="ui-btn ui-btn-primary"
                  onClick={() => void handleStatusChange(selectedOrder.id, 'approved')}
                  disabled={actionBusy}
                >
                  Approve
                </button>
              )}
              {selectedOrder.status === 'approved' && (
                <button
                  type="button"
                  className="ui-btn ui-btn-primary"
                  onClick={() => void handleReceive(selectedOrder.id)}
                  disabled={actionBusy}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">check</span>
                  {actionBusy ? 'Receiving' : 'Receive order'}
                </button>
              )}
            </>
          )
        }
      >
        {selectedOrder && <OrderDetails order={selectedOrder} />}
      </Modal>

      <Modal
        open={confirmCancel && Boolean(selectedOrder)}
        size="sm"
        busy={actionBusy}
        title="Cancel this purchase order?"
        description={
          selectedOrder
            ? `${selectedOrder.po_number} will be marked as cancelled. This can't be undone.`
            : undefined
        }
        onClose={() => setConfirmCancel(false)}
        footer={
          <>
            <button
              type="button"
              className="ui-btn"
              onClick={() => setConfirmCancel(false)}
              disabled={actionBusy}
              data-autofocus=""
            >
              Keep order
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-danger"
              onClick={() => selectedOrder && void handleStatusChange(selectedOrder.id, 'cancelled')}
              disabled={actionBusy}
            >
              {actionBusy ? 'Cancelling' : 'Cancel order'}
            </button>
          </>
        }
      />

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

type OrderItem = {
  product?: { product_name?: string; filename?: string };
  quantity_ordered: number;
  quantity_received?: number;
  unit_price: number;
  total_price: number;
};

function OrderDetails({ order }: { order: PurchaseOrder }) {
  const items = (order.items ?? []) as OrderItem[];
  return (
    <>
      <dl className={styles.summary}>
        <div>
          <dt>Supplier</dt>
          <dd>{order.supplier?.name || '—'}</dd>
        </div>
        <div>
          <dt>Warehouse</dt>
          <dd>{order.warehouse?.name || '—'}</dd>
        </div>
        <div>
          <dt>Order date</dt>
          <dd>{formatDate(order.order_date)}</dd>
        </div>
        <div>
          <dt>Expected</dt>
          <dd>{formatDate(order.expected_date)}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <span className={`ui-badge ${statusBadge(order.status)}`}>{statusLabel(order.status)}</span>
          </dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd className={styles.summaryTotal}>{formatMoney(order.total_amount)}</dd>
        </div>
      </dl>

      {items.length > 0 && (
        <div className="ui-table-wrap">
          <table className="ui-table">
            <caption className="ui-sr-only">Order items</caption>
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col" className="ui-num">Ordered</th>
                <th scope="col" className="ui-num">Received</th>
                <th scope="col" className="ui-num">Unit price</th>
                <th scope="col" className="ui-num">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={index}>
                  <td>{item.product?.product_name || item.product?.filename || 'Unknown product'}</td>
                  <td className="ui-num">{item.quantity_ordered}</td>
                  <td className="ui-num">{item.quantity_received || 0}</td>
                  <td className="ui-num">{formatMoney(item.unit_price)}</td>
                  <td className="ui-num">{formatMoney(item.total_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function CreatePOModal({
  suppliers,
  warehouses,
  products,
  onClose,
  onSaved
}: {
  suppliers: Supplier[];
  warehouses: Warehouse[];
  products: Product[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const formId = useId();
  const [formData, setFormData] = useState({
    supplier_id: suppliers[0]?.id || 0,
    warehouse_id: warehouses.find((w) => w.is_default)?.id || warehouses[0]?.id || 0,
    expected_date: '',
    notes: ''
  });
  const [items, setItems] = useState<{ product_id: string; quantity_ordered: number; unit_price: number }[]>([
    { product_id: '', quantity_ordered: 1, unit_price: 0 }
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const addItem = () => {
    setItems([...items, { product_id: '', quantity_ordered: 1, unit_price: 0 }]);
  };

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const updateItem = (index: number, field: 'product_id' | 'quantity_ordered' | 'unit_price', value: string | number) => {
    const next = [...items];
    next[index] = { ...next[index], [field]: value };
    setItems(next);
  };

  const total = items.reduce((sum, item) => sum + item.quantity_ordered * item.unit_price, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items.filter((item) => item.product_id && item.quantity_ordered > 0);
    if (validItems.length === 0) {
      setError('Add at least one item with a product and a quantity.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await createPurchaseOrder({
        supplier_id: formData.supplier_id,
        warehouse_id: formData.warehouse_id,
        expected_date: formData.expected_date || undefined,
        items: validItems,
        notes: formData.notes || undefined,
        created_by: 'Admin'
      });
      onSaved('Purchase order created');
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'The order was not created. Try again.');
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      busy={submitting}
      title="Create purchase order"
      description="Order stock from a supplier into one warehouse."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="ui-btn" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form={formId} className="ui-btn ui-btn-primary" disabled={submitting}>
            {submitting ? 'Creating' : 'Create order'}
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
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-supplier`}>Supplier</label>
            <select
              id={`${formId}-supplier`}
              className="ui-select"
              value={formData.supplier_id}
              onChange={(e) => setFormData({ ...formData, supplier_id: Number(e.target.value) })}
              required
              data-autofocus=""
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-warehouse`}>Warehouse</label>
            <select
              id={`${formId}-warehouse`}
              className="ui-select"
              value={formData.warehouse_id}
              onChange={(e) => setFormData({ ...formData, warehouse_id: Number(e.target.value) })}
              required
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-date`}>Expected date</label>
            <input
              id={`${formId}-date`}
              type="date"
              className="ui-input"
              value={formData.expected_date}
              onChange={(e) => setFormData({ ...formData, expected_date: e.target.value })}
            />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-notes`}>Notes</label>
            <input
              id={`${formId}-notes`}
              type="text"
              className="ui-input"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            />
          </div>
        </div>

        <div className={styles.sectionHead}>
          <h3>Order items</h3>
          <button type="button" className="ui-btn ui-btn-sm" onClick={addItem}>
            <span className="material-symbols-outlined" aria-hidden="true">add</span>
            Add item
          </button>
        </div>
        <div className="ui-table-wrap">
          <table className={`ui-table ${styles.itemsTable}`}>
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col" className="ui-num">Quantity</th>
                <th scope="col" className="ui-num">Unit price (QAR)</th>
                <th scope="col" className="ui-num">Total</th>
                <th scope="col">
                  <span className="ui-sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={index}>
                  <td className={styles.itemProduct}>
                    <select
                      className="ui-select"
                      aria-label={`Product for item ${index + 1}`}
                      value={item.product_id}
                      onChange={(e) => updateItem(index, 'product_id', e.target.value)}
                    >
                      <option value="">Select a product</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{productLabel(p)}</option>
                      ))}
                    </select>
                  </td>
                  <td className={styles.itemQty}>
                    <input
                      type="number"
                      className="ui-input"
                      aria-label={`Quantity for item ${index + 1}`}
                      value={item.quantity_ordered}
                      onChange={(e) => updateItem(index, 'quantity_ordered', Number(e.target.value))}
                      min="1"
                    />
                  </td>
                  <td className={styles.itemPrice}>
                    <input
                      type="number"
                      className="ui-input"
                      aria-label={`Unit price for item ${index + 1}`}
                      value={item.unit_price}
                      onChange={(e) => updateItem(index, 'unit_price', Number(e.target.value))}
                      min="0"
                      step="0.01"
                    />
                  </td>
                  <td className="ui-num">{formatMoney(item.quantity_ordered * item.unit_price)}</td>
                  <td>
                    <button
                      type="button"
                      className="ui-btn ui-btn-ghost ui-btn-icon ui-btn-sm"
                      aria-label={`Remove item ${index + 1}`}
                      title="Remove item"
                      onClick={() => removeItem(index)}
                      disabled={items.length === 1}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">delete</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className={styles.totalRow}>
                <td colSpan={3} className="ui-num">Order total</td>
                <td className="ui-num">{formatMoney(total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </form>
    </Modal>
  );
}
