'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Head from 'next/head';
import {
  listWarehouses,
  createWarehouse,
  updateWarehouse,
  Warehouse
} from '@/lib/inventoryApi';
import InventoryLayout from '@/components/InventoryLayout';
import Modal from '@/components/Modal';
import Page from '@/components/Page';
import styles from '@/styles/InventoryTables.module.css';

type LoadResult = { key: number; warehouses: Warehouse[]; error: string };

export default function WarehousesPage() {
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3800);
  }, []);

  useEffect(() => {
    let cancelled = false;
    listWarehouses()
      .then((data) => {
        if (!cancelled) setResult({ key: reload, warehouses: data.warehouses || [], error: '' });
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          setResult({
            key: reload,
            warehouses: [],
            error: err instanceof Error && err.message ? err.message : 'The warehouses did not load.'
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  const loading = result === null || result.key !== reload;
  const warehouses = result?.warehouses ?? [];
  const loadError = !loading && result ? result.error : '';

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (warehouse: Warehouse) => {
    setEditing(warehouse);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
  };

  return (
    <InventoryLayout>
      <Head>
        <title>Warehouses · NABCO Inventory</title>
      </Head>
      <Page
        title="Warehouses"
        description={
          loading
            ? 'Loading warehouses'
            : `${warehouses.length} ${warehouses.length === 1 ? 'warehouse' : 'warehouses'}`
        }
        actions={
          <button type="button" className="ui-btn ui-btn-primary" onClick={openCreate}>
            <span className="material-symbols-outlined" aria-hidden="true">add</span>
            Add warehouse
          </button>
        }
      >
        {loadError && (
          <div className={`ui-alert ui-alert-danger ${styles.alertRow}`} role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">error</span>
            <span>{loadError} Check your connection and try again.</span>
            <button type="button" className="ui-btn ui-btn-sm" onClick={() => setReload((n) => n + 1)}>
              Try again
            </button>
          </div>
        )}

        {loading && (
          <ul className={styles.cards} aria-busy="true">
            {Array.from({ length: 3 }).map((_, i) => (
              <li key={i} className={styles.skelCard}>
                <span className={`ui-skeleton ${styles.skelCell} ${styles.skelCellWide}`} />
                <span className={`ui-skeleton ${styles.skelCell}`} />
                <span className={`ui-skeleton ${styles.skelCell} ${styles.skelCellWide}`} />
              </li>
            ))}
          </ul>
        )}

        {!loading && !loadError && warehouses.length === 0 && (
          <div className={styles.emptyBox}>
            <div className={`ui-empty ${styles.emptyInner}`}>
              <span className="material-symbols-outlined ui-empty-icon" aria-hidden="true">warehouse</span>
              <h2>No warehouses yet</h2>
              <p>Add a warehouse before you record stock or raise purchase orders.</p>
              <button type="button" className="ui-btn ui-btn-primary" onClick={openCreate}>
                <span className="material-symbols-outlined" aria-hidden="true">add</span>
                Add warehouse
              </button>
            </div>
          </div>
        )}

        {!loading && warehouses.length > 0 && (
          <ul className={styles.cards}>
            {warehouses.map((warehouse) => (
              <li key={warehouse.id} className={styles.card}>
                <div className={styles.cardHead}>
                  <div>
                    <h2 className={styles.cardTitle}>{warehouse.name}</h2>
                    <span className={`ui-mono ${styles.cardCode}`}>{warehouse.code}</span>
                  </div>
                  <div className={styles.badges}>
                    {warehouse.is_default && <span className="ui-badge ui-badge-brand">Default</span>}
                    <span className={`ui-badge ${warehouse.is_active ? 'ui-badge-success' : ''}`}>
                      {warehouse.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>

                <ul className={styles.facts}>
                  {(warehouse.address || warehouse.city || warehouse.country) && (
                    <li>
                      <span className="material-symbols-outlined" aria-hidden="true">location_on</span>
                      <span>
                        {[warehouse.address, [warehouse.city, warehouse.country].filter(Boolean).join(', ')]
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                    </li>
                  )}
                  {warehouse.manager_name && (
                    <li>
                      <span className="material-symbols-outlined" aria-hidden="true">person</span>
                      <span>{warehouse.manager_name}</span>
                    </li>
                  )}
                  {warehouse.phone && (
                    <li>
                      <span className="material-symbols-outlined" aria-hidden="true">call</span>
                      <span>{warehouse.phone}</span>
                    </li>
                  )}
                </ul>

                <div className={styles.cardFoot}>
                  <button
                    type="button"
                    className="ui-btn ui-btn-sm"
                    aria-label={`Edit ${warehouse.name}`}
                    onClick={() => openEdit(warehouse)}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">edit</span>
                    Edit
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Page>

      {modalOpen && (
        <WarehouseModal
          warehouse={editing}
          onClose={closeModal}
          onSaved={(message) => {
            closeModal();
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

function WarehouseModal({
  warehouse,
  onClose,
  onSaved
}: {
  warehouse: Warehouse | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const formId = useId();
  const [formData, setFormData] = useState({
    code: warehouse?.code || '',
    name: warehouse?.name || '',
    address: warehouse?.address || '',
    city: warehouse?.city || '',
    country: warehouse?.country || '',
    manager_name: warehouse?.manager_name || '',
    phone: warehouse?.phone || '',
    is_default: warehouse?.is_default ?? false,
    is_active: warehouse?.is_active ?? true
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const set = <K extends keyof typeof formData>(field: K, value: (typeof formData)[K]) =>
    setFormData((current) => ({ ...current, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code.trim() || !formData.name.trim()) {
      setError('Enter a code and a name.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      if (warehouse) {
        await updateWarehouse(warehouse.id, formData);
        onSaved(`${formData.name} updated`);
      } else {
        await createWarehouse(formData);
        onSaved(`${formData.name} added`);
      }
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'The warehouse was not saved. Try again.');
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      busy={submitting}
      title={warehouse ? 'Edit warehouse' : 'Add warehouse'}
      description={warehouse ? warehouse.name : 'A location where you hold stock.'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="ui-btn" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form={formId} className="ui-btn ui-btn-primary" disabled={submitting}>
            {submitting ? 'Saving' : warehouse ? 'Save changes' : 'Add warehouse'}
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
            <label className="ui-label" htmlFor={`${formId}-code`}>Code</label>
            <input
              id={`${formId}-code`}
              type="text"
              className="ui-input"
              value={formData.code}
              onChange={(e) => set('code', e.target.value)}
              placeholder="WH001"
              required
              disabled={!!warehouse}
              data-autofocus=""
            />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-name`}>Name</label>
            <input
              id={`${formId}-name`}
              type="text"
              className="ui-input"
              value={formData.name}
              onChange={(e) => set('name', e.target.value)}
              required
            />
          </div>
          <div className={`ui-field ${styles.full}`}>
            <label className="ui-label" htmlFor={`${formId}-address`}>Address</label>
            <input
              id={`${formId}-address`}
              type="text"
              className="ui-input"
              value={formData.address}
              onChange={(e) => set('address', e.target.value)}
            />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-city`}>City</label>
            <input
              id={`${formId}-city`}
              type="text"
              className="ui-input"
              value={formData.city}
              onChange={(e) => set('city', e.target.value)}
            />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-country`}>Country</label>
            <input
              id={`${formId}-country`}
              type="text"
              className="ui-input"
              value={formData.country}
              onChange={(e) => set('country', e.target.value)}
            />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-manager`}>Manager name</label>
            <input
              id={`${formId}-manager`}
              type="text"
              className="ui-input"
              value={formData.manager_name}
              onChange={(e) => set('manager_name', e.target.value)}
            />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-phone`}>Phone</label>
            <input
              id={`${formId}-phone`}
              type="text"
              className="ui-input"
              value={formData.phone}
              onChange={(e) => set('phone', e.target.value)}
            />
          </div>
          <label className={styles.checkRow}>
            <input
              type="checkbox"
              className="ui-check"
              checked={formData.is_default}
              onChange={(e) => set('is_default', e.target.checked)}
            />
            Default warehouse
          </label>
          {warehouse && (
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                className="ui-check"
                checked={formData.is_active}
                onChange={(e) => set('is_active', e.target.checked)}
              />
              Active warehouse
            </label>
          )}
        </div>
      </form>
    </Modal>
  );
}
