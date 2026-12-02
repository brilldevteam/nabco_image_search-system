'use client';

import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import {
  getDashboardSummary,
  listAlerts,
  listMovements,
  listWarehouses,
  getMovementTrends,
  getStockByCategory,
  getStockByWarehouse,
  getTopProducts,
  getInventoryHealth,
  DashboardSummary,
  StockAlert,
  StockMovement,
  Warehouse,
  MovementTrendData,
  CategoryStockData,
  WarehouseStockData,
  TopProductData,
  InventoryHealthData
} from '@/lib/inventoryApi';
import InventoryLayout from '@/components/InventoryLayout';
import styles from '@/styles/InventoryDashboard.module.css';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

/* Chart colors come from the design tokens (SVG paints accept var()). */
const C = {
  text: 'var(--text)',
  muted: 'var(--muted)',
  grid: 'var(--line)',
  axis: 'var(--line-strong)',
  inbound: 'var(--success)',
  outbound: 'var(--danger)',
  net: 'var(--info)',
  bar: 'var(--ink)'
};

const SERIES = [
  'var(--ink)',
  'var(--info)',
  'var(--success)',
  'var(--warning)',
  'var(--brand)',
  'var(--danger)',
  'var(--muted)',
  'var(--faint)'
];

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--surface)',
  border: '1px solid var(--line)',
  borderRadius: 10,
  boxShadow: 'var(--shadow-md)',
  color: 'var(--text)',
  fontSize: 13
};

const TICK = { fill: 'var(--muted)', fontSize: 11 };

const formatCurrency = (value: number) => {
  if (value >= 1000000) return `QAR ${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `QAR ${(value / 1000).toFixed(1)}K`;
  return `QAR ${value.toFixed(0)}`;
};

const formatNumber = (value: number) => {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return value.toLocaleString();
};

const ALERT_META: Record<string, { icon: string; tone: string }> = {
  low_stock: { icon: 'warning', tone: styles.toneWarning },
  out_of_stock: { icon: 'error', tone: styles.toneDanger },
  overstock: { icon: 'inventory', tone: styles.toneInfo },
  expiring_soon: { icon: 'schedule', tone: styles.toneWarning }
};

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function ChartEmpty({ icon, text }: { icon: string; text: string }) {
  return (
    <div className={styles.chartEmpty}>
      <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>
      <p>{text}</p>
    </div>
  );
}

export default function InventoryDashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [recent, setRecent] = useState<StockMovement[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState<number | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [movementTrends, setMovementTrends] = useState<MovementTrendData[]>([]);
  const [categoryData, setCategoryData] = useState<CategoryStockData[]>([]);
  const [warehouseData, setWarehouseData] = useState<WarehouseStockData[]>([]);
  const [topProducts, setTopProducts] = useState<TopProductData[]>([]);
  const [healthData, setHealthData] = useState<InventoryHealthData | null>(null);

  const loadDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [
        summaryData,
        alertsData,
        warehousesData,
        trendsData,
        categoryResult,
        warehouseResult,
        topProductsResult,
        healthResult,
        movementsResult
      ] = await Promise.all([
        getDashboardSummary(selectedWarehouse),
        listAlerts({ is_resolved: false, limit: 5 }),
        listWarehouses(true),
        getMovementTrends(30, selectedWarehouse),
        getStockByCategory(selectedWarehouse),
        getStockByWarehouse(),
        getTopProducts(8, 'value', selectedWarehouse),
        getInventoryHealth(selectedWarehouse),
        // Recent activity is secondary, so a failure here should not blank the page.
        listMovements({ warehouse_id: selectedWarehouse, limit: 6 }).catch(() => null)
      ]);

      setSummary(summaryData);
      setAlerts(alertsData.alerts || []);
      setWarehouses(warehousesData.warehouses || []);
      setMovementTrends(trendsData.data || []);
      setCategoryData(categoryResult.data || []);
      setWarehouseData(warehouseResult.data || []);
      setTopProducts(topProductsResult.data || []);
      setHealthData(healthResult);
      setRecent(movementsResult?.movements || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [selectedWarehouse]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadDashboardData();
  }, [loadDashboardData]);

  const totalIn = movementTrends.reduce((sum, d) => sum + d.stock_in, 0);
  const totalOut = movementTrends.reduce((sum, d) => sum + d.stock_out, 0);
  const net = totalIn - totalOut;
  const lowStock = summary?.low_stock_count || 0;
  const activeAlerts = summary?.active_alerts || 0;
  const health = healthData?.health_score || 0;
  const healthColor = health >= 80 ? 'var(--success)' : health >= 60 ? 'var(--warning)' : 'var(--danger)';

  const toolbar = (
    <div className={styles.toolbar}>
      <label className="ui-sr-only" htmlFor="inv-warehouse">Warehouse</label>
      <select
        id="inv-warehouse"
        className={`ui-select ${styles.warehouseSelect}`}
        value={selectedWarehouse || ''}
        onChange={(e) => setSelectedWarehouse(e.target.value ? Number(e.target.value) : undefined)}
      >
        <option value="">All warehouses</option>
        {warehouses.map(w => (
          <option key={w.id} value={w.id}>{w.name}</option>
        ))}
      </select>
      <button
        type="button"
        className="ui-btn ui-btn-icon"
        onClick={loadDashboardData}
        disabled={loading}
        aria-label="Refresh"
        title="Refresh"
      >
        <span className="material-symbols-outlined" aria-hidden="true">refresh</span>
      </button>
      <Link href="/inventory/reports" className="ui-btn ui-btn-primary">
        <span className="material-symbols-outlined" aria-hidden="true">assessment</span>
        Reports
      </Link>
    </div>
  );

  return (
    <InventoryLayout
      title="Inventory overview"
      description="Stock levels, movement and alerts across your warehouses."
      actions={toolbar}
    >
      <Head>
        <title>Inventory overview</title>
      </Head>

      {error ? (
        <div className="ui-alert ui-alert-danger" role="alert">
          <span className="material-symbols-outlined" aria-hidden="true">error</span>
          <span style={{ flex: 1 }}>The overview did not load. {error}. Check your connection and try again.</span>
          <button type="button" className="ui-btn ui-btn-sm" onClick={loadDashboardData}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <div className={styles.stack} aria-busy="true" aria-label="Loading overview">
          <div className={styles.statsGrid}>
            {[0, 1, 2, 3].map(i => (
              <div key={i} className={`ui-skeleton ${styles.skelStat}`} />
            ))}
          </div>
          <div className={`${styles.row} ${styles.row2to1}`}>
            <div className={`ui-skeleton ${styles.skelPanel}`} />
            <div className={`ui-skeleton ${styles.skelPanel}`} />
          </div>
        </div>
      ) : (
        <div className={styles.stack}>
          {/* KPI tiles */}
          <div className={styles.statsGrid}>
            <div className="ui-stat">
              <span className={`ui-stat-label ${styles.statLabel}`}>
                <span className="material-symbols-outlined" aria-hidden="true">inventory_2</span>
                Total products
              </span>
              <span className="ui-stat-value">{formatNumber(summary?.total_products || 0)}</span>
              <span className="ui-stat-note">Items in the system</span>
            </div>
            <div className="ui-stat">
              <span className={`ui-stat-label ${styles.statLabel}`}>
                <span className="material-symbols-outlined" aria-hidden="true">payments</span>
                Total value
              </span>
              <span className="ui-stat-value">{formatCurrency(summary?.total_value || 0)}</span>
              <span className="ui-stat-note">Inventory valuation</span>
            </div>
            <div className="ui-stat">
              <span className={`ui-stat-label ${styles.statLabel}`}>
                <span className="material-symbols-outlined" aria-hidden="true">trending_down</span>
                Low stock
              </span>
              <span className={`ui-stat-value ${lowStock > 0 ? styles.valueWarning : ''}`}>{lowStock}</span>
              <span className="ui-stat-note">Items below reorder point</span>
            </div>
            <div className="ui-stat">
              <span className={`ui-stat-label ${styles.statLabel}`}>
                <span className="material-symbols-outlined" aria-hidden="true">notifications</span>
                Active alerts
              </span>
              <span className={`ui-stat-value ${activeAlerts > 0 ? styles.valueDanger : ''}`}>{activeAlerts}</span>
              <span className="ui-stat-note">Requiring attention</span>
            </div>
          </div>

          {/* Movement trend and category split */}
          <div className={`${styles.row} ${styles.row2to1}`}>
            <section className={`ui-card ${styles.panel}`} aria-labelledby="ov-trend">
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle} id="ov-trend">Stock movement</h2>
                <span className={styles.panelMeta}>Last 30 days</span>
              </div>
              <div className={styles.chartBody}>
                {movementTrends.length > 0 ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <AreaChart data={movementTrends} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="fillIn" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={C.inbound} stopOpacity={0.18} />
                          <stop offset="95%" stopColor={C.inbound} stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="fillOut" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={C.outbound} stopOpacity={0.14} />
                          <stop offset="95%" stopColor={C.outbound} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.grid} vertical={false} />
                      <XAxis
                        dataKey="date"
                        stroke={C.axis}
                        tick={TICK}
                        tickLine={false}
                        minTickGap={24}
                        tickFormatter={(value) => {
                          const date = new Date(value);
                          return `${date.getDate()}/${date.getMonth() + 1}`;
                        }}
                      />
                      <YAxis stroke={C.axis} tick={TICK} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Area type="monotone" dataKey="stock_in" stroke={C.inbound} strokeWidth={2} fill="url(#fillIn)" name="Stock in" />
                      <Area type="monotone" dataKey="stock_out" stroke={C.outbound} strokeWidth={2} fill="url(#fillOut)" name="Stock out" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <ChartEmpty icon="show_chart" text="No movement in this period" />
                )}
              </div>
              <ul className={`${styles.legend} ${styles.legendInline}`}>
                <li className={styles.legendItem}>
                  <span className={styles.legendDot} style={{ background: C.inbound }} />
                  Stock in
                  <span className={styles.legendValue}>+{formatNumber(totalIn)}</span>
                </li>
                <li className={styles.legendItem}>
                  <span className={styles.legendDot} style={{ background: C.outbound }} />
                  Stock out
                  <span className={styles.legendValue}>-{formatNumber(totalOut)}</span>
                </li>
                <li className={styles.legendItem}>
                  <span className={styles.legendDot} style={{ background: C.net }} />
                  Net change
                  <span className={styles.legendValue}>
                    {net >= 0 ? '+' : '-'}{formatNumber(Math.abs(net))}
                  </span>
                </li>
              </ul>
            </section>

            <section className={`ui-card ${styles.panel}`} aria-labelledby="ov-category">
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle} id="ov-category">Stock by category</h2>
              </div>
              <div className={styles.chartBody}>
                {categoryData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={2}
                        dataKey="value"
                        nameKey="name"
                        stroke="var(--surface)"
                      >
                        {categoryData.map((entry, index) => (
                          <Cell key={entry.name} fill={SERIES[index % SERIES.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(value: number) => formatCurrency(value)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <ChartEmpty icon="donut_large" text="No category data" />
                )}
              </div>
              {categoryData.length > 0 && (
                <ul className={styles.legend} style={{ flexDirection: 'column', gap: 8 }}>
                  {categoryData.slice(0, 5).map((cat, i) => (
                    <li key={cat.name} className={styles.legendItem}>
                      <span className={styles.legendDot} style={{ background: SERIES[i % SERIES.length] }} />
                      <span className={styles.categoryName}>{cat.name}</span>
                      <span className={styles.legendValue}>{cat.percentage}%</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Warehouse and top products */}
          <div className={`${styles.row} ${styles.row1to1}`}>
            <section className={`ui-card ${styles.panel}`} aria-labelledby="ov-wh">
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle} id="ov-wh">Stock by warehouse</h2>
                <span className={styles.panelMeta}>Units on hand</span>
              </div>
              <div className={styles.chartBody}>
                {warehouseData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={warehouseData} layout="vertical" margin={{ left: 0, right: 12 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.grid} horizontal={false} />
                      <XAxis type="number" stroke={C.axis} tick={TICK} tickLine={false} />
                      <YAxis
                        dataKey="name"
                        type="category"
                        stroke={C.axis}
                        tick={TICK}
                        tickLine={false}
                        width={100}
                      />
                      <Tooltip
                        cursor={{ fill: 'var(--surface-3)' }}
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(value: number) => [formatNumber(value), 'Quantity']}
                      />
                      <Bar dataKey="quantity" fill={C.bar} radius={[0, 4, 4, 0]} name="Quantity" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <ChartEmpty icon="warehouse" text="No warehouse data" />
                )}
              </div>
            </section>

            <section className={`ui-card ${styles.panel}`} aria-labelledby="ov-top">
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle} id="ov-top">Top products by value</h2>
              </div>
              <div className={styles.chartBody}>
                {topProducts.length > 0 ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={topProducts} margin={{ left: -4, right: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.grid} vertical={false} />
                      <XAxis
                        dataKey="name"
                        stroke={C.axis}
                        tick={{ ...TICK, fontSize: 10 }}
                        tickLine={false}
                        interval={0}
                        angle={-45}
                        textAnchor="end"
                        height={60}
                      />
                      <YAxis stroke={C.axis} tick={TICK} tickLine={false} axisLine={false} />
                      <Tooltip
                        cursor={{ fill: 'var(--surface-3)' }}
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(value: number) => formatCurrency(value)}
                      />
                      <Bar dataKey="value" fill={C.bar} radius={[4, 4, 0, 0]} name="Value" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <ChartEmpty icon="leaderboard" text="No product data" />
                )}
              </div>
            </section>
          </div>

          {/* Health and alerts */}
          <div className={`${styles.row} ${styles.row1to1}`}>
            <section className={`ui-card ${styles.panel}`} aria-labelledby="ov-health">
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle} id="ov-health">Inventory health</h2>
              </div>
              <div className={styles.health}>
                <div className={styles.gauge} role="img" aria-label={`Health score ${Math.round(health)} percent`}>
                  <svg viewBox="0 0 100 100" className={styles.gaugeSvg} aria-hidden="true">
                    <circle cx="50" cy="50" r="40" fill="none" strokeWidth="8" className={styles.gaugeTrack} />
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke={healthColor}
                      strokeWidth="8"
                      strokeDasharray={`${health * 2.51} 251`}
                      strokeLinecap="round"
                      transform="rotate(-90 50 50)"
                    />
                  </svg>
                  <div className={styles.gaugeValue}>
                    <span className={styles.gaugeNumber}>{Math.round(health)}%</span>
                    <span className={styles.gaugeLabel}>Health score</span>
                  </div>
                </div>
                <div className={styles.bars}>
                  {[
                    { label: 'In stock', value: healthData?.in_stock_pct || 0, color: 'var(--success)' },
                    { label: 'Low stock', value: healthData?.low_stock_pct || 0, color: 'var(--warning)' },
                    { label: 'Out of stock', value: healthData?.out_of_stock_pct || 0, color: 'var(--danger)' }
                  ].map(bar => (
                    <div key={bar.label}>
                      <div className={styles.barLabel}>
                        <span>{bar.label}</span>
                        <span>{bar.value.toFixed(0)}%</span>
                      </div>
                      <div className={styles.barTrack}>
                        <span className={styles.barFill} style={{ width: `${bar.value}%`, background: bar.color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className={`ui-card ${styles.panel}`} aria-labelledby="ov-alerts">
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle} id="ov-alerts">Needs attention</h2>
                <Link href="/inventory/alerts" className="ui-link">View all alerts</Link>
              </div>
              {alerts.length > 0 ? (
                <ul className={styles.list}>
                  {alerts.slice(0, 5).map((alert) => {
                    const meta = ALERT_META[alert.alert_type] || { icon: 'schedule', tone: styles.toneInfo };
                    return (
                      <li key={alert.id} className={styles.listItem}>
                        <span className={`${styles.listIcon} ${meta.tone}`}>
                          <span className="material-symbols-outlined" aria-hidden="true">{meta.icon}</span>
                        </span>
                        <div className={styles.listInfo}>
                          <span className={styles.listMain}>
                            {alert.product?.product_name || alert.product?.filename || 'Product'}
                          </span>
                          <span className={styles.listSub}>{alert.alert_type.replace(/_/g, ' ')}</span>
                        </div>
                        <span className={styles.listEnd}>Qty {alert.current_quantity}</span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className={styles.emptyInline}>
                  <span className="material-symbols-outlined" aria-hidden="true">check_circle</span>
                  <p>No active alerts</p>
                </div>
              )}
            </section>
          </div>

          {/* Recent activity */}
          <section className={`ui-card ${styles.panel}`} aria-labelledby="ov-recent">
            <div className={styles.panelHead}>
              <h2 className={styles.panelTitle} id="ov-recent">Recent activity</h2>
              <Link href="/inventory/movements" className="ui-link">View all movements</Link>
            </div>
            {recent.length > 0 ? (
              <ul className={styles.list}>
                {recent.map((m) => {
                  const inbound = ['stock_in', 'return_in'].includes(m.movement_type);
                  return (
                    <li key={m.id} className={styles.listItem}>
                      <span className={`${styles.listIcon} ${inbound ? styles.toneSuccess : styles.toneDanger}`}>
                        <span className="material-symbols-outlined" aria-hidden="true">
                          {inbound ? 'south_west' : 'north_east'}
                        </span>
                      </span>
                      <div className={styles.listInfo}>
                        <span className={styles.listMain}>
                          {m.product?.product_name || m.product?.filename || 'Product'}
                        </span>
                        <span className={styles.listSub}>
                          {m.movement_type.replace(/_/g, ' ')} · {m.warehouse?.name || 'N/A'} · {formatDate(m.movement_date)}
                        </span>
                      </div>
                      <span className={`${styles.listEnd} ${inbound ? styles.qtyIn : styles.qtyOut}`}>
                        {inbound ? '+' : ''}{m.quantity}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className={styles.emptyInline}>
                <span className="material-symbols-outlined" aria-hidden="true" style={{ color: 'var(--faint)' }}>swap_horiz</span>
                <p>No recent stock movements</p>
              </div>
            )}
          </section>
        </div>
      )}
    </InventoryLayout>
  );
}
