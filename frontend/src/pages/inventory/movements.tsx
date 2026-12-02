'use client';

import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import {
  listMovements,
  listWarehouses,
  StockMovement,
  Warehouse
} from '@/lib/inventoryApi';
import styles from '@/styles/Inventory.module.css';
import InventoryLayout from '@/components/InventoryLayout';

type BadgeTone = 'success' | 'danger' | 'warning' | 'info' | 'brand' | '';

const MOVEMENT_TYPES: Array<{ value: string; label: string; tone: BadgeTone }> = [
  { value: 'stock_in', label: 'Stock in', tone: 'success' },
  { value: 'stock_out', label: 'Stock out', tone: 'danger' },
  { value: 'adjustment', label: 'Adjustment', tone: 'brand' },
  { value: 'transfer', label: 'Transfer', tone: 'info' },
  { value: 'return_in', label: 'Return in', tone: 'success' },
  { value: 'return_out', label: 'Return out', tone: 'warning' },
  { value: 'damage', label: 'Damage', tone: 'danger' },
  { value: 'loss', label: 'Loss', tone: 'danger' }
];

const LIMIT = 25;

function getTypeInfo(type: string) {
  return MOVEMENT_TYPES.find(t => t.value === type) || { value: type, label: type.replace(/_/g, ' '), tone: '' as BadgeTone };
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatCurrency(value: number | null | undefined) {
  if (value == null) return '-';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'QAR',
    minimumFractionDigits: 2
  }).format(value);
}

export default function MovementsPage() {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [selectedWarehouse, setSelectedWarehouse] = useState<number | undefined>();
  const [selectedType, setSelectedType] = useState<string>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Pagination
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    const loadWarehouses = async () => {
      try {
        const data = await listWarehouses(true);
        setWarehouses(data.warehouses || []);
      } catch (err) {
        console.error('Failed to load warehouses:', err);
      }
    };
    loadWarehouses();
  }, []);

  const loadMovements = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await listMovements({
        warehouse_id: selectedWarehouse,
        movement_type: selectedType || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        skip: page * LIMIT,
        limit: LIMIT
      });
      setMovements(data.movements || []);
      setTotalCount(data.count || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load movements');
    } finally {
      setLoading(false);
    }
  }, [selectedWarehouse, selectedType, dateFrom, dateTo, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadMovements();
  }, [loadMovements]);

  const hasFilters = Boolean(selectedWarehouse || selectedType || dateFrom || dateTo);

  const clearFilters = () => {
    setSelectedWarehouse(undefined);
    setSelectedType('');
    setDateFrom('');
    setDateTo('');
    setPage(0);
  };

  return (
    <InventoryLayout
      title="Stock movements"
      description="Every receipt, issue, transfer and adjustment, with the quantity before and after."
      actions={
        <Link href="/inventory/stock" className="ui-btn ui-btn-primary">
          <span className="material-symbols-outlined" aria-hidden="true">add</span>
          New movement
        </Link>
      }
    >
      <Head>
        <title>Stock movements | Inventory</title>
      </Head>

      <div className={styles.stack}>
        <div className={`ui-card ${styles.filters}`}>
          <div className={`ui-field ${styles.filterField}`}>
            <label className="ui-label" htmlFor="mv-warehouse">Warehouse</label>
            <select
              id="mv-warehouse"
              className="ui-select"
              value={selectedWarehouse || ''}
              onChange={(e) => { setSelectedWarehouse(e.target.value ? Number(e.target.value) : undefined); setPage(0); }}
            >
              <option value="">All warehouses</option>
              {warehouses.map(w => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <div className={`ui-field ${styles.filterField}`}>
            <label className="ui-label" htmlFor="mv-type">Movement type</label>
            <select
              id="mv-type"
              className="ui-select"
              value={selectedType}
              onChange={(e) => { setSelectedType(e.target.value); setPage(0); }}
            >
              <option value="">All types</option>
              {MOVEMENT_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div className={`ui-field ${styles.filterField}`}>
            <label className="ui-label" htmlFor="mv-from">From date</label>
            <input
              id="mv-from"
              type="date"
              className="ui-input"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(0); }}
            />
          </div>
          <div className={`ui-field ${styles.filterField}`}>
            <label className="ui-label" htmlFor="mv-to">To date</label>
            <input
              id="mv-to"
              type="date"
              className="ui-input"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(0); }}
            />
          </div>
          {hasFilters && (
            <button type="button" className="ui-btn ui-btn-ghost" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        {error && (
          <div className="ui-alert ui-alert-danger" role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">error</span>
            <span style={{ flex: 1 }}>{error}</span>
            <button type="button" className="ui-btn ui-btn-sm" onClick={loadMovements}>
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <div className={styles.stateBlock} aria-busy="true" aria-label="Loading movements">
            {[0, 1, 2, 3, 4, 5].map(i => (
              <div key={i} className={`ui-skeleton ${styles.skelRow}`} />
            ))}
          </div>
        ) : movements.length === 0 ? (
          !error && (
            <div className="ui-empty">
              <span className="material-symbols-outlined ui-empty-icon" aria-hidden="true">swap_horiz</span>
              <h2>No stock movements found</h2>
              <p>{hasFilters ? 'No movements match these filters.' : 'Movements appear here once stock is received or issued.'}</p>
              {hasFilters && (
                <button type="button" className="ui-btn" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </div>
          )
        ) : (
          <>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <caption className="ui-sr-only">Stock movements</caption>
                <thead>
                  <tr>
                    <th scope="col">Reference</th>
                    <th scope="col">Date</th>
                    <th scope="col">Type</th>
                    <th scope="col">Product</th>
                    <th scope="col">Warehouse</th>
                    <th scope="col" className="ui-num">Qty change</th>
                    <th scope="col" className="ui-num">Before to after</th>
                    <th scope="col" className="ui-num">Cost</th>
                    <th scope="col">By</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map(movement => {
                    const typeInfo = getTypeInfo(movement.movement_type);
                    const isPositive = ['stock_in', 'return_in'].includes(movement.movement_type);
                    return (
                      <tr key={movement.id}>
                        <td className={`ui-mono ${styles.muted}`}>{movement.reference_number}</td>
                        <td className={styles.muted} style={{ whiteSpace: 'nowrap' }}>
                          {formatDate(movement.movement_date)}
                        </td>
                        <td>
                          <span className={`ui-badge ${typeInfo.tone ? `ui-badge-${typeInfo.tone}` : ''}`}>
                            {typeInfo.label}
                          </span>
                        </td>
                        <td>
                          <span className={styles.productName}>
                            {movement.product?.product_name || movement.product?.filename || 'N/A'}
                          </span>
                          {movement.product?.sku && (
                            <span className={`${styles.subText} ui-mono`}>{movement.product.sku}</span>
                          )}
                        </td>
                        <td>{movement.warehouse?.name || 'N/A'}</td>
                        <td className="ui-num">
                          <span className={isPositive ? styles.qtyPositive : styles.qtyNegative}>
                            {isPositive ? '+' : ''}{movement.quantity}
                          </span>
                        </td>
                        <td className={`ui-num ${styles.muted}`}>
                          {movement.quantity_before} → {movement.quantity_after}
                        </td>
                        <td className="ui-num">{formatCurrency(movement.total_cost)}</td>
                        <td className={styles.muted}>{movement.performed_by || '-'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <nav className={styles.pagination} aria-label="Pagination">
              <span>
                Showing {page * LIMIT + 1} to {Math.min((page + 1) * LIMIT, totalCount)} of {totalCount} records
              </span>
              <div className={styles.paginationButtons}>
                <button
                  type="button"
                  className="ui-btn ui-btn-sm"
                  onClick={() => setPage(p => p - 1)}
                  disabled={page === 0}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
                  Previous
                </button>
                <button
                  type="button"
                  className="ui-btn ui-btn-sm"
                  onClick={() => setPage(p => p + 1)}
                  disabled={(page + 1) * LIMIT >= totalCount}
                >
                  Next
                  <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
                </button>
              </div>
            </nav>
          </>
        )}
      </div>
    </InventoryLayout>
  );
}
