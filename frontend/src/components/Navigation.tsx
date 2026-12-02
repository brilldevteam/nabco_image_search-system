"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import styles from "@/styles/Navigation.module.css";

type NavItem = { href: string; label: string; match: (path: string) => boolean };

export default function Navigation() {
  const pathname = usePathname() ?? "/";
  const { user, loading, logout, hasPermission } = useAuth();
  // Each menu remembers the page it was opened on, so navigating closes it without an effect.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [mobilePath, setMobilePath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;
  const mobileOpen = mobilePath === pathname;
  const setMenuOpen = (open: boolean) => setMenuPath(open ? pathname : null);
  const menuRef = useRef<HTMLDivElement>(null);

  const items: NavItem[] = [{ href: "/", label: "Home", match: (p) => p === "/" }];
  if (user) {
    if (hasPermission("catalog.search")) {
      items.push({ href: "/search", label: "Search", match: (p) => p.startsWith("/search") });
    }
    if (hasPermission("catalog.view")) {
      items.push({
        href: "/dashboard",
        label: "Catalog",
        match: (p) => p.startsWith("/dashboard") || p.startsWith("/upload"),
      });
    }
    if (hasPermission("inventory.view")) {
      items.push({ href: "/inventory", label: "Inventory", match: (p) => p.startsWith("/inventory") });
    }
    if (hasPermission("users.manage")) {
      items.push({ href: "/admin", label: "Admin", match: (p) => p.startsWith("/admin") });
    }
  }

  // Close the account menu on outside click and Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuPath(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuPath(null);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const initial = user?.full_name?.trim().charAt(0).toUpperCase() ?? "";
  const role = user?.roles[0]?.replace(/_/g, " ") ?? "";

  return (
    <header className={styles.navbar}>
      <a href="#main-content" className={styles.skip}>
        Skip to content
      </a>
      <div className={styles.container}>
        <Link href="/" className={styles.brand} aria-label="NABCO Furniture Centre, home">
          <Image
            src="/nabco.png"
            alt="NABCO Furniture Centre"
            width={140}
            height={45}
            className={styles.logoImage}
            priority
          />
        </Link>

        <nav
          id="primary-nav"
          aria-label="Primary"
          className={`${styles.nav} ${mobileOpen ? styles.navOpen : ""}`}
        >
          <ul className={styles.navLinks}>
            {items.map((item) => {
              const active = item.match(pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`${styles.navLink} ${active ? styles.active : ""}`}
                    aria-current={active ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
            <li>
              <a href="mailto:contact@nabco.com" className={styles.navLink}>
                Contact
              </a>
            </li>
          </ul>
        </nav>

        <div className={styles.right}>
          {!loading &&
            (user ? (
              <div className={styles.account} ref={menuRef}>
                <button
                  type="button"
                  className={styles.accountTrigger}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen(!menuOpen)}
                >
                  <span className={styles.avatar} aria-hidden="true">
                    {initial}
                  </span>
                  <span className={styles.identity}>
                    <strong>{user.full_name}</strong>
                    <small>{role}</small>
                  </span>
                  <span className={`material-symbols-outlined ${styles.chevron}`} aria-hidden="true">
                    expand_more
                  </span>
                </button>

                {menuOpen && (
                  <div className={styles.menu} role="menu">
                    <div className={styles.menuHead}>
                      <strong>{user.full_name}</strong>
                      <span>{user.email}</span>
                    </div>
                    <Link href="/change-password" className={styles.menuItem} role="menuitem">
                      <span className="material-symbols-outlined" aria-hidden="true">
                        lock
                      </span>
                      Account security
                    </Link>
                    <button
                      type="button"
                      className={`${styles.menuItem} ${styles.menuDanger}`}
                      role="menuitem"
                      onClick={() => void logout()}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        logout
                      </span>
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/login" className={styles.cta}>
                Employee login
              </Link>
            ))}

          <button
            type="button"
            className={styles.burger}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="primary-nav"
            onClick={() => setMobilePath(mobileOpen ? null : pathname)}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {mobileOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
