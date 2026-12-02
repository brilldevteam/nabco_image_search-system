'use client';

import { useState, useEffect } from 'react';
import Head from 'next/head';
import {
  getStockLevelsReport,
  getLowStockReport,
  getMovementHistoryReport,
  getStockValuationReport,
  listWarehouses,
  Warehouse
} from '@/lib/inventoryApi';
import styles from '@/styles/Inventory.module.css';
import InventoryLayout from '@/components/InventoryLayout';

type ReportType = 'stock-levels' | 'low-stock' | 'movements' | 'valuation';

/* eslint-disable @typescript-eslint/no-explicit-any */

const REPORTS: Array<{ id: ReportType; label: string; icon: string }> = [
  { id: 'stock-levels', label: 'Stock levels', icon: 'inventory' },
  { id: 'low-stock', label: 'Low stock', icon: 'warning' },
  { id: 'movements', label: 'Movement history', icon: 'swap_horiz' },
  { id: 'valuation', label: 'Stock valuation', icon: 'payments' }
];

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'QAR',
  minimumFractionDigits: 2
});

const formatCurrency = (value: number | null | undefined) =>
  value == null ? '-' : currency.format(value);

const formatNumber = (value: number) => new Intl.NumberFormat('en-US').format(value);

const isInbound = (type: string) => ['stock_in', 'return_in'].includes(type);

export default function ReportsPage() {
  const [activeReport, setActiveReport] = useState<ReportType>('stock-levels');
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState<number | undefined>();
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Movement report filters
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [movementType, setMovementType] = useState('');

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

  const loadReport = async () => {
    try {
      setLoading(true);
      setError('');
      let data;

      switch (activeReport) {
        case 'stock-levels':
          data = await getStockLevelsReport(selectedWarehouse);
          break;
        case 'low-stock':
          data = await getLowStockReport(selectedWarehouse);
          break;
        case 'movements':
          data = await getMovementHistoryReport({
            warehouse_id: selectedWarehouse,
            date_from: dateFrom || undefined,
            date_to: dateTo || undefined,
            movement_type: movementType || undefined
          });
          break;
        case 'valuation':
          data = await getStockValuationReport(selectedWarehouse);
          break;
      }

      setReportData(data);
    } catch (err) {
      setReportData(null);
      setError(err instanceof Error ? err.message : 'Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadReport();
    // Date and type filters apply with the Update button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeReport, selectedWarehouse]);

  const exportToCSV = () => {
    if (!reportData?.data?.length) return;

    const headers = Object.keys(reportData.data[0]).join(',');
    const rows = reportData.data.map((row: any) =>
      Object.values(row).map(v => typeof v === 'string' && v.includes(',') ? `"${v}"` : v).join(',')
    ).join('\n');

    const csv = `${headers}\n${rows}`;
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeReport}-report-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasRows = reportData?.data?.length > 0;

  return (
    <InventoryLayout
      title="Inventory reports"
      description="Run a report, filter it by warehouse and export the result as CSV."
      actions={
        hasRows && (
          <button type="button" className="ui-btn" onClick={exportToCSV}>
            <span className="material-symbols-outlined" aria-hidden="true">download</span>
            Export CSV
          </button>
        )
      }
    >
      <Head>
        <title>Inventory reports | Inventory</title>
      </Head>

      <div className={styles.stack}>
        <div className="ui-tabs" role="tablist" aria-label="Report type" style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
          {REPORTS.map(report => (
            <button
              key={report.id}
              type="button"
              role="tab"
              id={`tab-${report.id}`}
              aria-selected={activeReport === report.id}
              aria-controls="report-panel"
              className="ui-tab"
              onClick={() => setActiveReport(report.id)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">{report.icon}</span>
              {report.label}
            </button>
          ))}
        </div>

        <div className={`ui-card ${styles.filters}`}>
          <div className={`ui-field ${styles.filterField}`}>
            <label className="ui-label" htmlFor="rep-warehouse">Warehouse</label>
            <select
              id="rep-warehouse"
              className="ui-select"
              value={selectedWarehouse || ''}
              onChange={(e) => setSelectedWarehouse(e.target.value ? Number(e.target.value) : undefined)}
            >
              <option value="">All warehouses</option>
              {warehouses.map(w => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>

          {activeReport === 'movements' && (
            <>
              <div className={`ui-field ${styles.filterField}`}>
                <label className="ui-label" htmlFor="rep-from">From date</label>
                <input
                  id="rep-from"
                  type="date"
                  className="ui-input"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>
              <div className={`ui-field ${styles.filterField}`}>
                <label className="ui-label" htmlFor="rep-to">To date</label>
                <input
                  id="rep-to"
                  type="date"
                  className="ui-input"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>
              <div className={`ui-field ${styles.filterField}`}>
                <label className="ui-label" htmlFor="rep-type">Movement type</label>
                <select
                  id="rep-type"
                  className="ui-select"
                  value={movementType}
                  onChange={(e) => setMovementType(e.target.value)}
                >
                  <option value="">All types</option>
                  <option value="stock_in">Stock in</option>
                  <option value="stock_out">Stock out</option>
                  <option value="adjustment">Adjustment</option>
                  <option value="transfer">Transfer</option>
                </select>
              </div>
              <button type="button" className="ui-btn ui-btn-primary" onClick={loadReport} disabled={loading}>
                <span className="material-symbols-outlined" aria-hidden="true">refresh</span>
                Update
              </button>
            </>
          )}
        </div>

        <div role="tabpanel" id="report-panel" aria-labelledby={`tab-${activeReport}`} className={styles.stack}>
          {error && (
            <div className="ui-alert ui-alert-danger" role="alert">
              <span className="material-symbols-outlined" aria-hidden="true">error</span>
              <span style={{ flex: 1 }}>{error}</span>
              <button type="button" className="ui-btn ui-btn-sm" onClick={loadReport}>
                Try again
              </button>
            </div>
          )}

          {loading ? (
            <div className={styles.stateBlock} aria-busy="true" aria-label="Loading report">
              <div className={styles.summaryGrid}>
                {[0, 1, 2].map(i => (
                  <div key={i} className={`ui-skeleton ${styles.skelStat}`} />
                ))}
              </div>
              {[0, 1, 2, 3, 4].map(i => (
                <div key={i} className={`ui-skeleton ${styles.skelRow}`} />
              ))}
            </div>
          ) : reportData ? (
            <>
              <div className={styles.summaryGrid}>
                <div className="ui-stat">
                  <span className="ui-stat-label">Total items</span>
                  <span className="ui-stat-value">
                    {formatNumber(reportData.total_items || reportData.total_movements || 0)}
                  </span>
                </div>
                {reportData.total_value !== undefined && (
                  <div className="ui-stat">
                    <span className="ui-stat-label">Total value</span>
                    <span className="ui-stat-value">{formatCurrency(reportData.total_value)}</span>
                  </div>
                )}
                {reportData.urgent_items !== undefined && (
                  <div className="ui-stat">
                    <span className="ui-stat-label">Urgent (out of stock)</span>
                    <span className="ui-stat-value" style={{ color: reportData.urgent_items > 0 ? 'var(--danger)' : undefined }}>
                      {reportData.urgent_items}
                    </span>
                  </div>
                )}
                <div className="ui-stat">
                  <span className="ui-stat-label">Generated</span>
                  <span className={`ui-stat-value ${styles.dateTime}`}>
                    {new Date(reportData.generated_at).toLocaleString()}
                  </span>
                </div>
              </div>

              {hasRows ? (
                <>
                  {activeReport === 'movements' && <MovementSummary summary={reportData.summary_by_type} />}
                  <div className="ui-table-wrap">
                    {activeReport === 'stock-levels' && <StockLevelsTable data={reportData.data} />}
                    {activeReport === 'low-stock' && <LowStockTable data={reportData.data} />}
                    {activeReport === 'movements' && <MovementHistoryTable data={reportData.data} />}
                    {activeReport === 'valuation' && <ValuationTable data={reportData.data} />}
                  </div>
                </>
              ) : (
                <div className="ui-empty">
                  <span className="material-symbols-outlined ui-empty-icon" aria-hidden="true">description</span>
                  <h2>No data for this report</h2>
                  <p>Try another warehouse or a wider date range.</p>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </InventoryLayout>
  );
}

function stockBadge(status: string) {
  if (status === 'Out of Stock') return 'ui-badge-danger';
  if (status === 'Low Stock') return 'ui-badge-warning';
  return 'ui-badge-success';
}

function StockLevelsTable({ data }: { data: any[] }) {
  return (
    <table className="ui-table">
      <caption className="ui-sr-only">Stock levels</caption>
      <thead>
        <tr>
          <th scope="col">Product</th>
          <th scope="col">SKU</th>
          <th scope="col">Warehouse</th>
          <th scope="col">Category</th>
          <th scope="col" className="ui-num">On hand</th>
          <th scope="col" className="ui-num">Reserved</th>
          <th scope="col" className="ui-num">Available</th>
          <th scope="col" className="ui-num">Reorder point</th>
          <th scope="col">Status</th>
          <th scope="col" className="ui-num">Value</th>
        </tr>
      </thead>
      <tbody>
        {data.map((row, i) => (
          <tr key={i}>
            <td className={styles.productName}>{row.product_name || 'N/A'}</td>
            <td className={`ui-mono ${styles.muted}`}>{row.sku || '-'}</td>
            <td>{row.warehouse || '-'}</td>
            <td>{row.category || '-'}</td>
            <td className={`ui-num ${styles.strong}`}>{row.quantity_on_hand}</td>
            <td className="ui-num">{row.quantity_reserved}</td>
            <td className="ui-num">{row.quantity_available}</td>
            <td className="ui-num">{row.reorder_point}</td>
            <td>
              <span className={`ui-badge ${stockBadge(row.status)}`}>{row.status}</span>
            </td>
            <td className="ui-num">{formatCurrency(row.value)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LowStockTable({ data }: { data: any[] }) {
  return (
    <table className="ui-table">
      <caption className="ui-sr-only">Low stock items</caption>
      <thead>
        <tr>
          <th scope="col">Product</th>
          <th scope="col">SKU</th>
          <th scope="col">Warehouse</th>
          <th scope="col">Supplier</th>
          <th scope="col" className="ui-num">On hand</th>
          <th scope="col" className="ui-num">Reorder point</th>
          <th scope="col" className="ui-num">Shortage</th>
          <th scope="col" className="ui-num">Reorder qty</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        {data.map((row, i) => (
          <tr key={i}>
            <td className={styles.productName}>{row.product_name || 'N/A'}</td>
            <td className={`ui-mono ${styles.muted}`}>{row.sku || '-'}</td>
            <td>{row.warehouse || '-'}</td>
            <td>{row.supplier || '-'}</td>
            <td className={`ui-num ${row.quantity_on_hand === 0 ? styles.qtyNegative : styles.qtyWarning}`}>
              {row.quantity_on_hand}
            </td>
            <td className="ui-num">{row.reorder_point}</td>
            <td className={`ui-num ${styles.qtyNegative}`}>{row.shortage}</td>
            <td className="ui-num">{row.reorder_quantity}</td>
            <td>
              <span className={`ui-badge ${row.status === 'Out of Stock' ? 'ui-badge-danger' : 'ui-badge-warning'}`}>
                {row.status}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MovementSummary({ summary }: { summary: any }) {
  if (!summary || Object.keys(summary).length === 0) return null;
  return (
    <div className={styles.summaryGrid}>
      {Object.entries(summary).map(([type, stats]: [string, any]) => (
        <div key={type} className="ui-stat">
          <span className="ui-stat-label" style={{ textTransform: 'capitalize' }}>
            {type.replace(/_/g, ' ')}
          </span>
          <span className="ui-stat-value">{stats.count} txns</span>
          <span className="ui-stat-note">
            {stats.total_quantity} units · {formatCurrency(stats.total_value)}
          </span>
        </div>
      ))}
    </div>
  );
}

function MovementHistoryTable({ data }: { data: any[] }) {
  return (
    <table className="ui-table">
      <caption className="ui-sr-only">Movement history</caption>
      <thead>
        <tr>
          <th scope="col">Reference</th>
          <th scope="col">Date</th>
          <th scope="col">Type</th>
          <th scope="col">Product</th>
          <th scope="col">SKU</th>
          <th scope="col">Warehouse</th>
          <th scope="col" className="ui-num">Quantity</th>
          <th scope="col" className="ui-num">Unit cost</th>
          <th scope="col" className="ui-num">Total cost</th>
          <th scope="col">By</th>
        </tr>
      </thead>
      <tbody>
        {data.map((row, i) => (
          <tr key={i}>
            <td className={`ui-mono ${styles.muted}`}>{row.reference_number}</td>
            <td style={{ whiteSpace: 'nowrap' }}>
              {row.movement_date ? new Date(row.movement_date).toLocaleDateString() : '-'}
            </td>
            <td>
              <span className={`ui-badge ${isInbound(row.movement_type) ? 'ui-badge-success' : 'ui-badge-danger'}`} style={{ textTransform: 'capitalize' }}>
                {row.movement_type.replace(/_/g, ' ')}
              </span>
            </td>
            <td className={styles.productName}>{row.product_name || 'N/A'}</td>
            <td className={`ui-mono ${styles.muted}`}>{row.sku || '-'}</td>
            <td>{row.warehouse || '-'}</td>
            <td className={`ui-num ${isInbound(row.movement_type) ? styles.qtyPositive : styles.qtyNegative}`}>
              {isInbound(row.movement_type) ? '+' : ''}{row.quantity}
            </td>
            <td className="ui-num">{formatCurrency(row.unit_cost)}</td>
            <td className="ui-num">{formatCurrency(row.total_cost)}</td>
            <td className={styles.muted}>{row.performed_by || '-'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ValuationTable({ data }: { data: any[] }) {
  const totalValue = data.reduce((sum, r) => sum + r.total_value, 0);
  return (
    <table className="ui-table">
      <caption className="ui-sr-only">Stock valuation</caption>
      <thead>
        <tr>
          <th scope="col">Product</th>
          <th scope="col">SKU</th>
          <th scope="col">Warehouse</th>
          <th scope="col">Category</th>
          <th scope="col" className="ui-num">Quantity</th>
          <th scope="col" className="ui-num">Avg cost</th>
          <th scope="col" className="ui-num">Total value</th>
          <th scope="col">Share of total</th>
        </tr>
      </thead>
      <tbody>
        {data.map((row, i) => {
          const percentage = totalValue > 0 ? ((row.total_value / totalValue) * 100).toFixed(1) : '0.0';
          return (
            <tr key={i}>
              <td className={styles.productName}>{row.product_name || 'N/A'}</td>
              <td className={`ui-mono ${styles.muted}`}>{row.sku || '-'}</td>
              <td>{row.warehouse || '-'}</td>
              <td>{row.category || '-'}</td>
              <td className={`ui-num ${styles.strong}`}>{row.quantity}</td>
              <td className="ui-num">{formatCurrency(row.average_cost)}</td>
              <td className={`ui-num ${styles.strong}`}>{formatCurrency(row.total_value)}</td>
              <td>
                <span className={styles.share}>
                  <span className={styles.shareTrack} aria-hidden="true">
                    <span className={styles.shareFill} style={{ width: `${percentage}%` }} />
                  </span>
                  <span className={`${styles.muted} ui-num`} style={{ textAlign: 'left' }}>{percentage}%</span>
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
