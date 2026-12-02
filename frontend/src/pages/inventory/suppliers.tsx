'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Head from 'next/head';
import {
  listSuppliers,
  createSupplier,
  updateSupplier,
  Supplier
} from '@/lib/inventoryApi';
import InventoryLayout from '@/components/InventoryLayout';
import Modal from '@/components/Modal';
import Page from '@/components/Page';
import styles from '@/styles/InventoryTables.module.css';

type LoadResult = { key: string; suppliers: Supplier[]; error: string };

export default function SuppliersPage() {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const key = `${debounced}|${reload}`;

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3800);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    listSuppliers(debounced || undefined, true)
      .then((data) => {
        if (!cancelled) setResult({ key, suppliers: data.suppliers || [], error: '' });
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          setResult({
            key,
            suppliers: [],
            error: err instanceof Error && err.message ? err.message : 'The suppliers did not load.'
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [key, debounced]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  const initialLoad = result === null;
  const refreshing = result !== null && result.key !== key;
  const suppliers = result?.suppliers ?? [];
  const loadError = result && !refreshing ? result.error : '';
  const searching = debounced !== '';

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (supplier: Supplier) => {
    setEditing(supplier);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
  };

  return (
    <InventoryLayout>
      <Head>
        <title>Suppliers · NABCO Inventory</title>
      </Head>
      <Page
        title="Suppliers"
        description={
          initialLoad
            ? 'Loading suppliers'
            : `${suppliers.length} ${suppliers.length === 1 ? 'supplier' : 'suppliers'}${searching ? ' match your search' : ''}`
        }
        actions={
          <button type="button" className="ui-btn ui-btn-primary" onClick={openCreate}>
            <span className="material-symbols-outlined" aria-hidden="true">add</span>
            Add supplier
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
              placeholder="Search by name or code"
              aria-label="Search suppliers"
            />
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

        {initialLoad && (
          <div className="ui-table-wrap" aria-busy="true">
            <table className="ui-table">
              <caption className="ui-sr-only">Loading suppliers</caption>
              <tbody>
                {Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className={styles.skelRow}>
                    <td><span className={`ui-skeleton ${styles.skelCell}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell} ${styles.skelCellWide}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell} ${styles.skelCellWide}`} /></td>
                    <td><span className={`ui-skeleton ${styles.skelCell}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!initialLoad && !loadError && suppliers.length === 0 && (
          <div className={styles.emptyBox}>
            <div className={`ui-empty ${styles.emptyInner}`}>
              <span className="material-symbols-outlined ui-empty-icon" aria-hidden="true">
                {searching ? 'search_off' : 'local_shipping'}
              </span>
              <h2>{searching ? 'No suppliers match that search' : 'No suppliers yet'}</h2>
              <p>
                {searching
                  ? 'Try a different name or code.'
                  : 'Add the companies you buy stock from so you can raise purchase orders.'}
              </p>
              {searching ? (
                <button type="button" className="ui-btn" onClick={() => setSearch('')}>
                  Clear search
                </button>
              ) : (
                <button type="button" className="ui-btn ui-btn-primary" onClick={openCreate}>
                  <span className="material-symbols-outlined" aria-hidden="true">add</span>
                  Add supplier
                </button>
              )}
            </div>
          </div>
        )}

        {!initialLoad && suppliers.length > 0 && (
          <div className="ui-table-wrap" aria-busy={refreshing} style={refreshing ? { opacity: 0.6 } : undefined}>
            <table className="ui-table">
              <thead>
                <tr>
                  <th scope="col">Supplier</th>
                  <th scope="col">Contact</th>
                  <th scope="col">Location</th>
                  <th scope="col" className="ui-num">Lead time</th>
                  <th scope="col">Status</th>
                  <th scope="col" className={styles.actionsCol}>
                    <span className="ui-sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((supplier) => (
                  <tr key={supplier.id}>
                    <td>
                      <div className={styles.cellStack}>
                        <span className={styles.cellTitle}>{supplier.name}</span>
                        <span className={`ui-mono ${styles.cellSub}`}>{supplier.code}</span>
                      </div>
                    </td>
                    <td>
                      <div className={styles.cellStack}>
                        <span>{supplier.contact_person || '—'}</span>
                        {supplier.email && (
                          <a href={`mailto:${supplier.email}`} className={`${styles.cellSub} ${styles.tableLink}`}>
                            {supplier.email}
                          </a>
                        )}
                        {supplier.phone && <span className={styles.cellSub}>{supplier.phone}</span>}
                      </div>
                    </td>
                    <td className={styles.muted}>
                      {[supplier.city, supplier.country].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="ui-num">
                      {supplier.lead_time_days} {supplier.lead_time_days === 1 ? 'day' : 'days'}
                    </td>
                    <td>
                      <span className={`ui-badge ${supplier.is_active ? 'ui-badge-success' : ''}`}>
                        {supplier.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <button
                          type="button"
                          className="ui-btn ui-btn-ghost ui-btn-icon ui-btn-sm"
                          aria-label={`Edit ${supplier.name}`}
                          title="Edit"
                          onClick={() => openEdit(supplier)}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">edit</span>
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

      {modalOpen && (
        <SupplierModal
          supplier={editing}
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

function SupplierModal({
  supplier,
  onClose,
  onSaved
}: {
  supplier: Supplier | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const formId = useId();
  const [formData, setFormData] = useState({
    code: supplier?.code || '',
    name: supplier?.name || '',
    contact_person: supplier?.contact_person || '',
    email: supplier?.email || '',
    phone: supplier?.phone || '',
    address: supplier?.address || '',
    city: supplier?.city || '',
    country: supplier?.country || '',
    payment_terms: supplier?.payment_terms || '',
    lead_time_days: supplier?.lead_time_days || 7,
    notes: supplier?.notes || '',
    is_active: supplier?.is_active ?? true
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
      if (supplier) {
        await updateSupplier(supplier.id, formData);
        onSaved(`${formData.name} updated`);
      } else {
        await createSupplier(formData);
        onSaved(`${formData.name} added`);
      }
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'The supplier was not saved. Try again.');
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      busy={submitting}
      title={supplier ? 'Edit supplier' : 'Add supplier'}
      description={supplier ? supplier.name : 'Contact and delivery details for a company you buy from.'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="ui-btn" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form={formId} className="ui-btn ui-btn-primary" disabled={submitting}>
            {submitting ? 'Saving' : supplier ? 'Save changes' : 'Add supplier'}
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
              placeholder="SUP001"
              required
              disabled={!!supplier}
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
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-contact`}>Contact person</label>
            <input
              id={`${formId}-contact`}
              type="text"
              className="ui-input"
              value={formData.contact_person}
              onChange={(e) => set('contact_person', e.target.value)}
            />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-email`}>Email</label>
            <input
              id={`${formId}-email`}
              type="email"
              className="ui-input"
              value={formData.email}
              onChange={(e) => set('email', e.target.value)}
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
          <div className="ui-field">
            <label className="ui-label" htmlFor={`${formId}-lead`}>Lead time (days)</label>
            <input
              id={`${formId}-lead`}
              type="number"
              className="ui-input"
              value={formData.lead_time_days}
              onChange={(e) => set('lead_time_days', Number(e.target.value))}
              min="1"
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
          <div className={`ui-field ${styles.full}`}>
            <label className="ui-label" htmlFor={`${formId}-terms`}>Payment terms</label>
            <input
              id={`${formId}-terms`}
              type="text"
              className="ui-input"
              value={formData.payment_terms}
              onChange={(e) => set('payment_terms', e.target.value)}
              placeholder="Net 30"
            />
          </div>
          <div className={`ui-field ${styles.full}`}>
            <label className="ui-label" htmlFor={`${formId}-notes`}>Notes</label>
            <textarea
              id={`${formId}-notes`}
              className="ui-textarea"
              value={formData.notes}
              onChange={(e) => set('notes', e.target.value)}
              rows={3}
            />
          </div>
          {supplier && (
            <label className={`${styles.checkRow} ${styles.full}`}>
              <input
                type="checkbox"
                className="ui-check"
                checked={formData.is_active}
                onChange={(e) => set('is_active', e.target.checked)}
              />
              Active supplier
            </label>
          )}
        </div>
      </form>
    </Modal>
  );
}
