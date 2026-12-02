'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import styles from '../styles/InventoryLayout.module.css';

interface InventoryLayoutProps {
  children: ReactNode;
  /** Optional page title. When set, a standard header is rendered under the section tabs. */
  title?: string;
  description?: ReactNode;
  /** Buttons or links shown on the right of the header. */
  actions?: ReactNode;
}

const navItems = [
  { href: '/inventory', icon: 'dashboard', label: 'Overview' },
  { href: '/inventory/stock', icon: 'inventory_2', label: 'Stock' },
  { href: '/inventory/movements', icon: 'swap_horiz', label: 'Movements' },
  { href: '/inventory/purchase-orders', icon: 'shopping_cart', label: 'Purchase orders' },
  { href: '/inventory/suppliers', icon: 'local_shipping', label: 'Suppliers' },
  { href: '/inventory/warehouses', icon: 'warehouse', label: 'Warehouses' },
  { href: '/inventory/alerts', icon: 'notifications', label: 'Alerts' },
  { href: '/inventory/reports', icon: 'assessment', label: 'Reports' },
];

/**
 * Section frame for every /inventory/* page: page width and padding, the
 * inventory sub-navigation, and an optional title row.
 */
export default function InventoryLayout({ children, title, description, actions }: InventoryLayoutProps) {
  const router = useRouter();

  return (
    <div className="ui-page">
      <div className="ui-container">
        <nav className={styles.subnav} aria-label="Inventory sections">
          <div className={`ui-tabs ${styles.tabs}`}>
            {navItems.map((item) => {
              const current = router.pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="ui-tab"
                  aria-current={current ? 'page' : undefined}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>

        {title && (
          <header className="ui-page-header">
            <div>
              <h1 className="ui-title">{title}</h1>
              {description && <p className="ui-subtitle">{description}</p>}
            </div>
            {actions && <div className="ui-actions">{actions}</div>}
          </header>
        )}

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
