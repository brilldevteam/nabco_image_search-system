'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import {
  listAlerts,
  acknowledgeAlert,
  resolveAlert,
  StockAlert
} from '@/lib/inventoryApi';
import styles from '@/styles/Inventory.module.css';
import InventoryLayout from '@/components/InventoryLayout';
import Modal from '@/components/Modal';

type Tone = 'warning' | 'danger' | 'info' | 'neutral';

const ALERT_META: Record<string, { icon: string; label: string; tone: Tone }> = {
  low_stock: { icon: 'trending_down', label: 'Low stock', tone: 'warning' },
  out_of_stock: { icon: 'remove_shopping_cart', label: 'Out of stock', tone: 'danger' },
  overstock: { icon: 'inventory_2', label: 'Overstock', tone: 'info' },
  expiring_soon: { icon: 'schedule', label: 'Expiring soon', tone: 'warning' }
};

const TONE_CLASS: Record<Tone, string> = {
  warning: styles.toneWarning,
  danger: styles.toneDanger,
  info: styles.toneInfo,
  neutral: ''
};

const BADGE_CLASS: Record<Tone, string> = {
  warning: 'ui-badge-warning',
  danger: 'ui-badge-danger',
  info: 'ui-badge-info',
  neutral: ''
};

const DOT_CLASS: Record<Tone, string> = {
  warning: styles.dotWarning,
  danger: styles.dotDanger,
  info: styles.dotInfo,
  neutral: ''
};

const STATUS_OPTIONS = [
  { value: 'false', label: 'Active' },
  { value: 'true', label: 'Resolved' },
  { value: '', label: 'All' }
];

function getMeta(type: string) {
  return ALERT_META[type] || { icon: 'warning', label: type.replace(/_/g, ' '), tone: 'neutral' as Tone };
}

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [resolvedFilter, setResolvedFilter] = useState<string>('false');
  const [alertTypeFilter, setAlertTypeFilter] = useState('');
  const [resolving, setResolving] = useState<StockAlert | null>(null);
  const [busy, setBusy] = useState(false);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadAlerts = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const isResolved = resolvedFilter === '' ? undefined : resolvedFilter === 'true';
      const data = await listAlerts({
        is_resolved: isResolved,
        alert_type: alertTypeFilter || undefined,
        limit: 100
      });
      setAlerts(data.alerts || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load alerts');
    } finally {
      setLoading(false);
    }
  }, [resolvedFilter, alertTypeFilter]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    return () => {
      if (successTimer.current) clearTimeout(successTimer.current);
    };
  }, []);

  const flashSuccess = (message: string) => {
    setSuccess(message);
    if (successTimer.current) clearTimeout(successTimer.current);
    successTimer.current = setTimeout(() => setSuccess(''), 3000);
  };

  const handleAcknowledge = async (alertId: number) => {
    try {
      await acknowledgeAlert(alertId, 'Admin');
      flashSuccess('Alert acknowledged.');
      loadAlerts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to acknowledge alert');
    }
  };

  const confirmResolve = async () => {
    if (!resolving) return;
    setBusy(true);
    try {
      await resolveAlert(resolving.id, 'Admin');
      setResolving(null);
      flashSuccess('Alert resolved.');
      loadAlerts();
    } catch (err) {
      setResolving(null);
      setError(err instanceof Error ? err.message : 'Failed to resolve alert');
    } finally {
      setBusy(false);
    }
  };

  const activeAlerts = alerts.filter(a => !a.is_resolved);
  const alertCounts = {
    low_stock: activeAlerts.filter(a => a.alert_type === 'low_stock').length,
    out_of_stock: activeAlerts.filter(a => a.alert_type === 'out_of_stock').length,
    overstock: activeAlerts.filter(a => a.alert_type === 'overstock').length,
    expiring_soon: activeAlerts.filter(a => a.alert_type === 'expiring_soon').length
  };

  return (
    <InventoryLayout
      title="Stock alerts"
      description="Review low stock, overstock and expiry warnings, then acknowledge or resolve them."
    >
      <Head>
        <title>Stock alerts | Inventory</title>
      </Head>

      <div className={styles.stack}>
        {success && (
          <div className="ui-alert ui-alert-success" role="status">
            <span className="material-symbols-outlined" aria-hidden="true">check_circle</span>
            {success}
          </div>
        )}
        {error && (
          <div className="ui-alert ui-alert-danger" role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">error</span>
            <span style={{ flex: 1 }}>{error}</span>
            <button type="button" className="ui-btn ui-btn-sm" onClick={loadAlerts}>
              Try again
            </button>
          </div>
        )}

        {resolvedFilter === 'false' && (
          <div className={styles.statsGrid}>
            {(Object.keys(alertCounts) as Array<keyof typeof alertCounts>).map(key => {
              const meta = getMeta(key);
              return (
                <div key={key} className="ui-stat">
                  <span className={`ui-stat-label ${styles.statTop}`}>
                    <span className={`${styles.dot} ${DOT_CLASS[meta.tone]}`} aria-hidden="true" />
                    {meta.label}
                  </span>
                  {loading ? (
                    <span className="ui-skeleton" style={{ height: 32, width: 48 }} />
                  ) : (
                    <span className="ui-stat-value">{alertCounts[key]}</span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className={`ui-card ${styles.filters}`}>
          <div className={`ui-field ${styles.filterField}`}>
            <span className="ui-label" id="alert-status-label">Status</span>
            <div className={styles.chipRow} role="group" aria-labelledby="alert-status-label">
              {STATUS_OPTIONS.map(opt => (
                <button
                  key={opt.label}
                  type="button"
                  className="ui-chip"
                  aria-pressed={resolvedFilter === opt.value}
                  onClick={() => setResolvedFilter(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className={`ui-field ${styles.filterField}`}>
            <label className="ui-label" htmlFor="alert-type">Alert type</label>
            <select
              id="alert-type"
              className="ui-select"
              value={alertTypeFilter}
              onChange={(e) => setAlertTypeFilter(e.target.value)}
            >
              <option value="">All types</option>
              <option value="low_stock">Low stock</option>
              <option value="out_of_stock">Out of stock</option>
              <option value="overstock">Overstock</option>
              <option value="expiring_soon">Expiring soon</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className={styles.stateBlock} aria-busy="true" aria-label="Loading alerts">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className={`ui-skeleton ${styles.skelStat}`} />
            ))}
          </div>
        ) : alerts.length === 0 && !error ? (
          <div className="ui-empty">
            <span className="material-symbols-outlined ui-empty-icon" aria-hidden="true">check_circle</span>
            <h2>{resolvedFilter === 'false' ? 'No active alerts' : 'No alerts found'}</h2>
            <p>
              {resolvedFilter === 'false'
                ? 'Stock levels are within their limits.'
                : 'Try a different status or alert type.'}
            </p>
          </div>
        ) : (
          <ul className={styles.alertList}>
            {alerts.map(alert => {
              const meta = getMeta(alert.alert_type);
              return (
                <li
                  key={alert.id}
                  className={`${styles.alertItem} ${alert.is_resolved ? styles.alertResolved : ''}`}
                >
                  <span
                    className={`${styles.alertIcon} ${alert.is_resolved ? styles.toneSuccess : TONE_CLASS[meta.tone]}`}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">
                      {alert.is_resolved ? 'check_circle' : meta.icon}
                    </span>
                  </span>

                  <div className={styles.alertBody}>
                    <div className={styles.alertBadges}>
                      <span className={`ui-badge ${BADGE_CLASS[meta.tone]}`}>{meta.label}</span>
                      {alert.is_acknowledged && !alert.is_resolved && (
                        <span className="ui-badge ui-badge-info">Acknowledged</span>
                      )}
                      {alert.is_resolved && <span className="ui-badge ui-badge-success">Resolved</span>}
                    </div>
                    <p className={styles.alertMessage}>{alert.message}</p>
                    <p className={styles.alertMeta}>
                      Created {formatDate(alert.created_at)}
                      {alert.resolved_at && ` · Resolved ${formatDate(alert.resolved_at)}`}
                    </p>
                  </div>

                  {!alert.is_resolved && (
                    <div className={styles.alertActions}>
                      {!alert.is_acknowledged && (
                        <button
                          type="button"
                          className="ui-btn ui-btn-sm"
                          onClick={() => handleAcknowledge(alert.id)}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">visibility</span>
                          Acknowledge
                        </button>
                      )}
                      <button
                        type="button"
                        className="ui-btn ui-btn-primary ui-btn-sm"
                        onClick={() => setResolving(alert)}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">check</span>
                        Resolve
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Modal
        open={resolving !== null}
        size="sm"
        title="Resolve this alert?"
        description={resolving?.message}
        busy={busy}
        onClose={() => setResolving(null)}
        footer={
          <>
            <button type="button" className="ui-btn" onClick={() => setResolving(null)} disabled={busy}>
              Cancel
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              onClick={confirmResolve}
              disabled={busy}
              data-autofocus
            >
              {busy ? 'Resolving...' : 'Resolve alert'}
            </button>
          </>
        }
      />
    </InventoryLayout>
  );
}
