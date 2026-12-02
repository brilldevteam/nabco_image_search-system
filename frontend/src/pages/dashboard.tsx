import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import BulkImportModal from "@/components/BulkImportModal";
import Modal from "@/components/Modal";
import ProductModal from "@/components/ProductModal";
import { deleteProduct, listProducts, Product } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import styles from "@/styles/Dashboard.module.css";

type SortKey = "newest" | "oldest" | "price-low" | "price-high" | "name-asc" | "name-desc";
type ViewMode = "grid" | "list";

const SORT_LABELS: Record<SortKey, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  "price-low": "Price, low to high",
  "price-high": "Price, high to low",
  "name-asc": "Name, A to Z",
  "name-desc": "Name, Z to A",
};

const money = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function displayName(product: Product) {
  return product.product_name || product.filename;
}

export default function CatalogPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const canManage = hasPermission("catalog.manage");

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState("");

  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [view, setView] = useState<ViewMode>("grid");

  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const searchRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3800);
  }, []);

  // Used by the "Try again" button and after a save. The first load is in the effect below.
  const loadProducts = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await listProducts(0, 500);
      setProducts(response.products || []);
    } catch (err) {
      console.error(err);
      setLoadError("The catalog didn't load. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    listProducts(0, 500)
      .then((response) => {
        if (!cancelled) setProducts(response.products || []);
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setLoadError("The catalog didn't load. Check your connection and try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  // /upload redirects here with ?add=1 so old links still work.
  const addFromUrl = router.isReady && router.query.add === "1" && canManage;
  const showAdd = addOpen || addFromUrl;
  const closeAdd = () => {
    setAddOpen(false);
    if (router.query.add) void router.replace("/dashboard", undefined, { shallow: true });
  };

  // "/" focuses the search box.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      if (p.brand) counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [products]);

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    const min = priceMin.trim() === "" ? null : Number(priceMin);
    const max = priceMax.trim() === "" ? null : Number(priceMax);

    const result = products.filter((p) => {
      if (text) {
        const haystack = [p.product_name, p.brand, p.sku, p.description, p.filename]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(text)) return false;
      }
      if (brand && p.brand !== brand) return false;
      const price = p.price ?? 0;
      if (min !== null && !Number.isNaN(min) && price < min) return false;
      if (max !== null && !Number.isNaN(max) && price > max) return false;
      return true;
    });

    const byName = (p: Product) => (p.product_name || p.filename || "").toLowerCase();
    result.sort((a, b) => {
      switch (sort) {
        case "oldest":
          return (a.created_at || "").localeCompare(b.created_at || "");
        case "price-low":
          return (a.price ?? 0) - (b.price ?? 0);
        case "price-high":
          return (b.price ?? 0) - (a.price ?? 0);
        case "name-asc":
          return byName(a).localeCompare(byName(b));
        case "name-desc":
          return byName(b).localeCompare(byName(a));
        default:
          return (b.created_at || "").localeCompare(a.created_at || "");
      }
    });
    return result;
  }, [products, query, brand, sort, priceMin, priceMax]);

  const hasFilters = Boolean(query.trim() || brand || priceMin.trim() || priceMax.trim());

  const clearFilters = () => {
    setQuery("");
    setBrand("");
    setPriceMin("");
    setPriceMax("");
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await deleteProduct(deleting.id);
      setProducts((current) => current.filter((p) => p.id !== deleting.id));
      showToast(`${displayName(deleting)} deleted`);
      setDeleting(null);
    } catch (err) {
      console.error(err);
      setDeleteError("That product wasn't deleted. Try again.");
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleSaved = (message: string) => {
    closeAdd();
    setEditing(null);
    showToast(message);
    void loadProducts();
  };

  const countLabel = loading
    ? "Loading"
    : `${products.length} ${products.length === 1 ? "product" : "products"}${
        brands.length ? ` · ${brands.length} ${brands.length === 1 ? "brand" : "brands"}` : ""
      }`;

  return (
    <div className={styles.page}>
      <Head>
        <title>Catalog · NABCO Image Search</title>
      </Head>

      <div className={styles.container}>
        {/* Header */}
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Catalog</h1>
            <p className={styles.subtitle}>{countLabel}</p>
          </div>
          {canManage && (
            <div className={styles.headerActions}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setImportOpen(true)}>
                <span className="material-symbols-outlined" aria-hidden="true">
                  upload_file
                </span>
                Import
              </button>
              <button type="button" className={styles.primaryBtn} onClick={() => setAddOpen(true)}>
                <span className="material-symbols-outlined" aria-hidden="true">
                  add
                </span>
                Add product
              </button>
            </div>
          )}
        </header>

        {/* Toolbar */}
        <div className={styles.toolbar} role="search">
          <div className={styles.searchBox}>
            <span className="material-symbols-outlined" aria-hidden="true">
              search
            </span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, brand, SKU or description"
              aria-label="Search the catalog"
            />
            <kbd className={styles.kbd} aria-hidden="true">
              /
            </kbd>
          </div>

          <div className={styles.priceBox} role="group" aria-label="Price range in QAR">
            <span className={styles.priceLabel}>QAR</span>
            <input
              type="text"
              inputMode="decimal"
              value={priceMin}
              onChange={(event) => setPriceMin(event.target.value)}
              placeholder="Min"
              aria-label="Minimum price"
            />
            <span className={styles.priceDash} aria-hidden="true">
              –
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={priceMax}
              onChange={(event) => setPriceMax(event.target.value)}
              placeholder="Max"
              aria-label="Maximum price"
            />
          </div>

          <label className={styles.selectBox}>
            <span className={styles.srOnly}>Sort by</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
              {Object.entries(SORT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <span className={`material-symbols-outlined ${styles.selectIcon}`} aria-hidden="true">
              expand_more
            </span>
          </label>

          <div className={styles.viewToggle} role="group" aria-label="View">
            <button
              type="button"
              className={view === "grid" ? styles.viewActive : ""}
              aria-pressed={view === "grid"}
              aria-label="Grid view"
              onClick={() => setView("grid")}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                grid_view
              </span>
            </button>
            <button
              type="button"
              className={view === "list" ? styles.viewActive : ""}
              aria-pressed={view === "list"}
              aria-label="List view"
              onClick={() => setView("list")}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                view_list
              </span>
            </button>
          </div>
        </div>

        {/* Brand chips */}
        {brands.length > 0 && (
          <div className={styles.chips} role="group" aria-label="Filter by brand">
            <button
              type="button"
              className={`${styles.chip} ${brand === "" ? styles.chipActive : ""}`}
              aria-pressed={brand === ""}
              onClick={() => setBrand("")}
            >
              All brands
            </button>
            {brands.map(([name, count]) => (
              <button
                key={name}
                type="button"
                className={`${styles.chip} ${brand === name ? styles.chipActive : ""}`}
                aria-pressed={brand === name}
                onClick={() => setBrand(brand === name ? "" : name)}
              >
                {name}
                <span className={styles.chipCount}>{count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Results line */}
        {!loading && !loadError && products.length > 0 && (
          <div className={styles.resultsLine} aria-live="polite">
            <span>
              {hasFilters
                ? `${filtered.length} of ${products.length} products`
                : `${products.length} ${products.length === 1 ? "product" : "products"}`}
            </span>
            {hasFilters && (
              <button type="button" className={styles.textBtn} onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        )}

        {/* Load error */}
        {loadError && (
          <div className={styles.errorBanner} role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">
              error
            </span>
            <span>{loadError}</span>
            <button type="button" className={styles.textBtn} onClick={() => void loadProducts()}>
              Try again
            </button>
          </div>
        )}

        {/* Loading skeletons */}
        {loading && (
          <div className={styles.grid} aria-hidden="true">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className={styles.skeleton}>
                <div className={styles.skelImage} />
                <div className={styles.skelLine} />
                <div className={`${styles.skelLine} ${styles.skelShort}`} />
              </div>
            ))}
          </div>
        )}

        {/* Empty: no products at all */}
        {!loading && !loadError && products.length === 0 && (
          <div className={styles.empty}>
            <span className={`material-symbols-outlined ${styles.emptyIcon}`} aria-hidden="true">
              inventory_2
            </span>
            <h2>No products yet</h2>
            <p>
              {canManage
                ? "Add your first product photo. It becomes searchable by image straight away."
                : "Products added by your team will show up here."}
            </p>
            {canManage && (
              <button type="button" className={styles.primaryBtn} onClick={() => setAddOpen(true)}>
                <span className="material-symbols-outlined" aria-hidden="true">
                  add
                </span>
                Add product
              </button>
            )}
          </div>
        )}

        {/* Empty: filters hide everything */}
        {!loading && products.length > 0 && filtered.length === 0 && (
          <div className={styles.empty}>
            <span className={`material-symbols-outlined ${styles.emptyIcon}`} aria-hidden="true">
              search_off
            </span>
            <h2>Nothing matches those filters</h2>
            <p>Try a different search term, or widen the price range.</p>
            <button type="button" className={styles.secondaryBtn} onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        )}

        {/* Grid view */}
        {!loading && filtered.length > 0 && view === "grid" && (
          <ul className={styles.grid}>
            {filtered.map((product) => (
              <li key={product.id} className={styles.card}>
                <div className={styles.cardImage}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={product.s3_url} alt={displayName(product)} loading="lazy" />
                  {canManage && (
                    <div className={styles.cardActions}>
                      <button
                        type="button"
                        aria-label={`Edit ${displayName(product)}`}
                        onClick={() => setEditing(product)}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">
                          edit
                        </span>
                      </button>
                      <button
                        type="button"
                        className={styles.dangerAction}
                        aria-label={`Delete ${displayName(product)}`}
                        onClick={() => {
                          setDeleteError("");
                          setDeleting(product);
                        }}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </div>
                  )}
                </div>
                <div className={styles.cardBody}>
                  <h3 className={styles.cardTitle}>{displayName(product)}</h3>
                  <p className={styles.cardMeta}>
                    {[product.brand, product.sku].filter(Boolean).join(" · ") || "No brand or SKU"}
                  </p>
                  {product.price != null && product.price > 0 && (
                    <p className={styles.cardPrice}>
                      <span>QAR</span> {money.format(product.price)}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* List view */}
        {!loading && filtered.length > 0 && view === "list" && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Brand</th>
                  <th scope="col">SKU</th>
                  <th scope="col" className={styles.num}>
                    Price (QAR)
                  </th>
                  <th scope="col">Added</th>
                  {canManage && (
                    <th scope="col">
                      <span className={styles.srOnly}>Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className={styles.rowProduct}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={product.s3_url} alt="" loading="lazy" />
                        <span>{displayName(product)}</span>
                      </div>
                    </td>
                    <td className={styles.muted}>{product.brand || "—"}</td>
                    <td className={styles.mono}>{product.sku || "—"}</td>
                    <td className={styles.num}>
                      {product.price != null && product.price > 0 ? money.format(product.price) : "—"}
                    </td>
                    <td className={styles.muted}>{formatDate(product.created_at) || "—"}</td>
                    {canManage && (
                      <td>
                        <div className={styles.rowActions}>
                          <button
                            type="button"
                            aria-label={`Edit ${displayName(product)}`}
                            onClick={() => setEditing(product)}
                          >
                            <span className="material-symbols-outlined" aria-hidden="true">
                              edit
                            </span>
                          </button>
                          <button
                            type="button"
                            className={styles.dangerAction}
                            aria-label={`Delete ${displayName(product)}`}
                            onClick={() => {
                              setDeleteError("");
                              setDeleting(product);
                            }}
                          >
                            <span className="material-symbols-outlined" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bulk import */}
      <BulkImportModal
        open={importOpen}
        existing={products}
        onClose={() => setImportOpen(false)}
        onImported={(count) => {
          setImportOpen(false);
          showToast(`${count} ${count === 1 ? "product" : "products"} imported`);
          void loadProducts();
        }}
      />

      {/* Add and edit */}
      <ProductModal open={showAdd} onClose={closeAdd} onSaved={handleSaved} />
      <ProductModal
        open={Boolean(editing)}
        product={editing}
        onClose={() => setEditing(null)}
        onSaved={handleSaved}
      />

      {/* Delete confirmation */}
      <Modal
        open={Boolean(deleting)}
        size="sm"
        busy={deleteBusy}
        title="Delete this product?"
        description={
          deleting
            ? `${displayName(deleting)} and its photo will be removed from the catalog and from image search. This can't be undone.`
            : undefined
        }
        onClose={() => setDeleting(null)}
        footer={
          <>
            {deleteError && (
              <p className={styles.footerError} role="alert">
                {deleteError}
              </p>
            )}
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setDeleting(null)}
              disabled={deleteBusy}
              data-autofocus=""
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.dangerBtn}
              onClick={() => void confirmDelete()}
              disabled={deleteBusy}
            >
              {deleteBusy ? "Deleting" : "Delete product"}
            </button>
          </>
        }
      />

      {/* Toast */}
      <div className={styles.toastRegion} role="status" aria-live="polite">
        {toast && (
          <div className={styles.toast}>
            <span className="material-symbols-outlined" aria-hidden="true">
              check_circle
            </span>
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
