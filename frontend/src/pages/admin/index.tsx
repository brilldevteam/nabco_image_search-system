import Head from "next/head";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import Page from "@/components/Page";
import { adminApi, type AuditEntry } from "@/lib/adminApi";
import styles from "@/styles/Admin.module.css";

const money = new Intl.NumberFormat("en-QA", { style: "currency", currency: "QAR" });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any>;

function statusTone(status?: string) {
  const value = (status || "").toLowerCase();
  if (["completed", "received", "approved", "done"].includes(value)) return "ui-badge-success";
  if (["pending", "draft", "ordered", "partial"].includes(value)) return "ui-badge-warning";
  if (["cancelled", "rejected", "failed"].includes(value)) return "ui-badge-danger";
  return "";
}

export default function AdminDashboard() {
  const [summary, setSummary] = useState<Json>({});
  const [movements, setMovements] = useState<Json[]>([]);
  const [alerts, setAlerts] = useState<Json[]>([]);
  const [orders, setOrders] = useState<Json[]>([]);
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
    ["Stock items", summary.total_products ?? 0, "Active warehouse records"],
    ["Inventory value", money.format(summary.total_value ?? 0), "Current weighted value"],
    ["Low stock", summary.low_stock_count ?? 0, `${summary.out_of_stock_count ?? 0} out of stock`],
    ["Pending POs", summary.pending_purchase_orders ?? 0, "Awaiting completion"],
  ];
  const week = summary.movements_last_7_days;

  return (
    <>
      <Head>
        <title>Admin overview | NABCO</title>
      </Head>
      <Page
        eyebrow="Administration"
        title="Inventory overview"
        description="Live stock health, purchasing activity, employee access and system events."
        actions={
          <Link href="/admin/users" className="ui-btn ui-btn-primary">
            <span className="material-symbols-outlined" aria-hidden="true">manage_accounts</span>
            Manage employees
          </Link>
        }
      >
        {error && (
          <div className="ui-alert ui-alert-danger" role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">error</span>
            <span>Operational data didn&apos;t load: {error}. Refresh the page to try again.</span>
          </div>
        )}

        {loading ? (
          <div aria-busy="true" aria-label="Loading operational data">
            <div className={styles.statGrid}>
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className={`ui-skeleton ${styles.skelStat}`} />
              ))}
            </div>
            <div className={styles.panelGrid}>
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className={`ui-skeleton ${styles.skelPanel}`} />
              ))}
            </div>
          </div>
        ) : (
          !error && (
            <>
              <section className={styles.statGrid} aria-label="Key figures">
                {cards.map(([label, value, note]) => (
                  <div className="ui-stat" key={String(label)}>
                    <span className="ui-stat-label">{label}</span>
                    <span className="ui-stat-value">{value}</span>
                    <span className="ui-stat-note">{note}</span>
                  </div>
                ))}
              </section>

              <section className={`ui-card ${styles.flow}`} aria-label="Stock flow, last 7 days">
                <div>
                  <span className="ui-stat-label">Stock received, 7 days</span>
                  <strong className={`${styles.flowValue} ${styles.pos}`}>+{week?.stock_in ?? 0}</strong>
                </div>
                <div>
                  <span className="ui-stat-label">Stock issued, 7 days</span>
                  <strong className={styles.flowValue}>−{week?.stock_out ?? 0}</strong>
                </div>
                <div>
                  <span className="ui-stat-label">Net change</span>
                  <strong className={styles.flowValue}>{week?.net_change ?? 0}</strong>
                </div>
              </section>

              <div className={styles.panelGrid}>
                <Panel title="Recent movements" icon="swap_vert" link="/inventory/movements">
                  {movements.length ? movements.map((item) => (
                    <Row
                      key={item.id}
                      title={item.reference_number || item.movement_type}
                      meta={`${item.movement_type?.replace(/_/g, " ")} · ${item.quantity} units`}
                      badge={item.status}
                      tone={statusTone(item.status)}
                    />
                  )) : <Empty text="No stock movements yet" />}
                </Panel>
                <Panel title="Active alerts" icon="notifications_active" link="/inventory/alerts">
                  {alerts.length ? alerts.map((item) => (
                    <Row
                      key={item.id}
                      title={item.alert_type?.replace(/_/g, " ")}
                      meta={`Quantity ${item.current_quantity} · threshold ${item.threshold_quantity}`}
                      badge="Action needed"
                      tone="ui-badge-danger"
                    />
                  )) : <Empty text="No active stock alerts" />}
                </Panel>
                <Panel title="Purchase orders" icon="receipt_long" link="/inventory/purchase-orders">
                  {orders.length ? orders.map((item) => (
                    <Row
                      key={item.id}
                      title={item.po_number}
                      meta={money.format(item.total_amount || 0)}
                      badge={item.status}
                      tone={statusTone(item.status)}
                    />
                  )) : <Empty text="No pending purchase orders" />}
                </Panel>
                <Panel title="Administration activity" icon="history" link="/admin/users">
                  {audit.length ? audit.map((item) => (
                    <Row
                      key={item.id}
                      title={item.action.replace(/\./g, " ")}
                      meta={`${item.actor_name} · ${new Date(item.created_at).toLocaleString()}`}
                      badge={item.target_type}
                      tone=""
                    />
                  )) : <Empty text="No administrative events yet" />}
                </Panel>
              </div>
            </>
          )
        )}
      </Page>
    </>
  );
}

function Panel({ title, icon, link, children }: { title: string; icon: string; link: string; children: ReactNode }) {
  return (
    <section className={`ui-card ${styles.panel}`}>
      <header className={styles.panelHead}>
        <h2>
          <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>
          {title}
        </h2>
        <Link href={link} className="ui-link">View all</Link>
      </header>
      <ul className={styles.list}>{children}</ul>
    </section>
  );
}

function Row({ title, meta, badge, tone }: { title: string; meta: string; badge?: string; tone: string }) {
  return (
    <li className={styles.row}>
      <div className={styles.rowText}>
        <strong>{title}</strong>
        <small>{meta}</small>
      </div>
      {badge && <span className={`ui-badge ${tone}`}>{badge}</span>}
    </li>
  );
}

function Empty({ text }: { text: string }) {
  return <li className={styles.empty}>{text}</li>;
}
