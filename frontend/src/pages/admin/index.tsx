import Link from "next/link";
import { useEffect, useState } from "react";
import { adminApi, type AuditEntry } from "@/lib/adminApi";
import styles from "@/styles/Admin.module.css";

const money = new Intl.NumberFormat("en-QA", { style: "currency", currency: "QAR" });

export default function AdminDashboard() {
  const [summary, setSummary] = useState<Record<string, any>>({});
  const [movements, setMovements] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      adminApi.inventorySummary(),
      adminApi.recentMovements(),
      adminApi.alerts(),
      adminApi.purchaseOrders(),
      adminApi.audit(8),
    ])
      .then(([metrics, movementData, alertData, orderData, auditData]) => {
        setSummary(metrics);
        setMovements(movementData.movements || []);
        setAlerts(alertData.alerts || []);
        setOrders(orderData.purchase_orders || orderData.orders || []);
        setAudit(auditData.logs);
      })
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    ["inventory_2", "Stock items", summary.total_products ?? 0, "Active warehouse records"],
    ["payments", "Inventory value", money.format(summary.total_value ?? 0), "Current weighted value"],
    ["warning", "Low stock", summary.low_stock_count ?? 0, `${summary.out_of_stock_count ?? 0} out of stock`],
    ["local_shipping", "Pending POs", summary.pending_purchase_orders ?? 0, "Awaiting completion"],
  ];

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div>
          <span className={styles.kicker}>Operations control centre</span>
          <h1>Inventory overview</h1>
          <p>Live stock health, purchasing activity, employee access, and system events.</p>
        </div>
        <Link href="/admin/users" className={styles.primaryButton}>
          <span className="material-symbols-outlined">manage_accounts</span> Manage employees
        </Link>
      </header>

      {error && <div className={styles.error}>{error}</div>}
      {loading ? <div className={styles.loading}>Loading operational data…</div> : (
        <>
          <section className={styles.metricGrid}>
            {cards.map(([icon, label, value, note]) => (
              <article className={styles.metricCard} key={String(label)}>
                <span className={`material-symbols-outlined ${styles.metricIcon}`}>{icon}</span>
                <span>{label}</span><strong>{value}</strong><small>{note}</small>
              </article>
            ))}
          </section>

          <section className={styles.flowCard}>
            <div><span>Stock received</span><strong>+{summary.movements_last_7_days?.stock_in ?? 0}</strong></div>
            <span className="material-symbols-outlined">arrow_forward</span>
            <div><span>Stock issued</span><strong>−{summary.movements_last_7_days?.stock_out ?? 0}</strong></div>
            <span className="material-symbols-outlined">equal</span>
            <div><span>7-day net</span><strong>{summary.movements_last_7_days?.net_change ?? 0}</strong></div>
          </section>

          <div className={styles.contentGrid}>
            <Panel title="Recent movements" icon="swap_vert" link="/inventory/movements">
              {movements.length ? movements.map((item) => (
                <Row key={item.id} title={item.reference_number || item.movement_type} meta={`${item.movement_type?.replace(/_/g, " ")} · ${item.quantity} units`} value={item.status} />
              )) : <Empty text="No stock movements yet" />}
            </Panel>
            <Panel title="Active alerts" icon="notifications_active" link="/inventory/alerts">
              {alerts.length ? alerts.map((item) => (
                <Row key={item.id} title={item.alert_type?.replace(/_/g, " ")} meta={`Quantity ${item.current_quantity} · threshold ${item.threshold_quantity}`} value="Action needed" danger />
              )) : <Empty text="No active stock alerts" />}
            </Panel>
            <Panel title="Purchase orders" icon="receipt_long" link="/inventory/purchase-orders">
              {orders.length ? orders.map((item) => (
                <Row key={item.id} title={item.po_number} meta={money.format(item.total_amount || 0)} value={item.status} />
              )) : <Empty text="No pending purchase orders" />}
            </Panel>
            <Panel title="Administration activity" icon="history" link="/admin/users">
              {audit.length ? audit.map((item) => (
                <Row key={item.id} title={item.action.replace(/\./g, " ")} meta={`${item.actor_name} · ${new Date(item.created_at).toLocaleString()}`} value={item.target_type} />
              )) : <Empty text="No administrative events yet" />}
            </Panel>
          </div>
        </>
      )}
    </main>
  );
}

function Panel({ title, icon, link, children }: any) {
  return <section className={styles.panel}><header><h2><span className="material-symbols-outlined">{icon}</span>{title}</h2><Link href={link}>View all</Link></header><div>{children}</div></section>;
}
function Row({ title, meta, value, danger = false }: any) {
  return <div className={styles.row}><div><strong>{title}</strong><small>{meta}</small></div><span className={danger ? styles.dangerBadge : styles.badge}>{value}</span></div>;
}
function Empty({ text }: { text: string }) { return <div className={styles.empty}>{text}</div>; }
