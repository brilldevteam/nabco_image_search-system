"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import styles from "@/styles/Navigation.module.css";

export default function Navigation() {
  const pathname = usePathname();
  const { user, loading, logout, hasPermission } = useAuth();

  return (
    <nav className={styles.navbar}>
      <div className={styles.container}>
        {/* Logo/Brand */}
        <Link href="/" className={styles.brand}>
          <Image
            src="/nabco.png"
            alt="Nabco Furniture"
            width={140}
            height={45}
            className={styles.logoImage}
            priority
          />
        </Link>

        {/* Nav Links */}
        <ul className={styles.navLinks}>
          <li>
            <Link
              href="/"
              className={`${styles.navLink} ${pathname === "/" ? styles.active : ""}`}
            >
              Home
            </Link>
          </li>
          {user && (
            <>
              {hasPermission("catalog.search") && <li>
                <Link
                  href="/search"
                  className={`${styles.navLink} ${pathname === "/search" ? styles.active : ""}`}
                >
                  Search
                </Link>
              </li>}
              {hasPermission("catalog.view") && <li>
                <Link
                  href="/dashboard"
                  className={`${styles.navLink} ${pathname === "/dashboard" ? styles.active : ""}`}
                >
                  Catalog
                </Link>
              </li>}
              {hasPermission("inventory.view") && <li>
                <Link
                  href="/inventory"
                  className={`${styles.navLink} ${pathname?.startsWith("/inventory") ? styles.active : ""}`}
                >
                  Inventory
                </Link>
              </li>}
              {hasPermission("catalog.manage") && <li>
                <Link
                  href="/upload"
                  className={`${styles.navLink} ${pathname === "/upload" ? styles.active : ""}`}
                >
                  Upload
                </Link>
              </li>}
              {hasPermission("users.manage") && <li>
                <Link
                  href="/admin"
                  className={`${styles.navLink} ${pathname?.startsWith("/admin") ? styles.active : ""}`}
                >
                  Admin
                </Link>
              </li>}
            </>
          )}
          <li>
            <a href="mailto:contact@nabco.com" className={styles.navLink}>
              Contact
            </a>
          </li>
        </ul>

        {!loading &&
          (user ? (
            <div className={styles.userControls}>
              <Link href="/change-password" className={styles.accountButton} aria-label="Account security">
                <span className="material-symbols-outlined">manage_accounts</span>
              </Link>
              <span className={styles.userAvatar}>
                {user.full_name.charAt(0).toUpperCase()}
              </span>
              <span className={styles.userIdentity}>
                <strong>{user.full_name}</strong>
                <small>{user.roles[0]?.replace(/_/g, " ")}</small>
              </span>
              <button
                type="button"
                className={styles.logoutButton}
                onClick={() => void logout()}
                aria-label="Sign out"
              >
                <span className="material-symbols-outlined">logout</span>
              </button>
            </div>
          ) : (
            <Link href="/login" className={styles.navCta}>
              Employee login
              <span className="material-symbols-outlined">login</span>
            </Link>
          ))}
      </div>
    </nav>
  );
}
