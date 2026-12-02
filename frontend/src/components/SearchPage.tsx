"use client";

import { useState, useRef, useEffect, useCallback, useId } from "react";
import {
  searchSimilarImages,
  SearchResponse,
  SearchStatus,
  getSearchStatus,
} from "@/lib/api";
import Page from "@/components/Page";
import styles from "@/styles/Search.module.css";

const MAX_BYTES = 10 * 1024 * 1024;

const formatPrice = (value: number) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function SearchPage() {
  const [queryImage, setQueryImage] = useState<File | null>(null);
  const [queryPreview, setQueryPreview] = useState<string>("");
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [errorKind, setErrorKind] = useState<"input" | "search">("input");
  const [topK, setTopK] = useState(5);
  const [threshold, setThreshold] = useState(0.5);
  const [status, setStatus] = useState<SearchStatus | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const topKId = useId();
  const thresholdId = useId();

  // Load search status on mount
  useEffect(() => {
    getSearchStatus()
      .then(setStatus)
      .catch((err) => console.error("Failed to load search status:", err));
  }, []);

  const selectFile = useCallback((file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorKind("input");
      setError("That file is not an image. Choose a JPG, PNG or WebP photo.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrorKind("input");
      setError("That image is larger than 10 MB. Choose a smaller photo.");
      return;
    }

    setQueryImage(file);
    setResults(null);
    setError("");

    const reader = new FileReader();
    reader.onloadend = () => setQueryPreview(reader.result as string);
    reader.readAsDataURL(file);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    selectFile(e.target.files?.[0]);
    e.target.value = "";
  };

  // Paste an image from the clipboard anywhere on the page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) =>
        i.type.startsWith("image/"),
      );
      const file = item?.getAsFile();
      if (file) {
        e.preventDefault();
        selectFile(file);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [selectFile]);

  const handleSearch = async () => {
    if (!queryImage) {
      setErrorKind("input");
      setError("Choose a photo to search with.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await searchSimilarImages(queryImage, topK, threshold);
      setResults(response);
    } catch (err) {
      setResults(null);
      setErrorKind("search");
      setError(
        err instanceof Error
          ? err.message
          : "The search could not be completed.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setQueryImage(null);
    setQueryPreview("");
    setResults(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const hasResults = !!results && results.results_count > 0;
  const noMatches = !!results && results.results_count === 0;

  return (
    <Page
      eyebrow="Image search"
      title="Find similar products"
      description="Upload a photo of a furniture item and see the closest matches in the catalog."
      actions={
        status ? (
          <span className="ui-badge" title={`Device: ${status.device}`}>
            {status.model}, {status.vector_dimension}D
          </span>
        ) : undefined
      }
    >
      <div className={styles.layout}>
        <aside className={styles.side} aria-label="Search setup">
          <section className={`ui-card ${styles.panel}`}>
            <h2 className={styles.panelTitle}>Query image</h2>

            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className={styles.fileInput}
            />

            <label
              htmlFor={inputId}
              className={`${styles.dropZone} ${dragging ? styles.dragActive : ""} ${
                queryPreview ? styles.hasImage : ""
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                selectFile(e.dataTransfer.files?.[0]);
              }}
            >
              {queryPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={queryPreview}
                  alt="Selected query"
                  className={styles.preview}
                />
              ) : (
                <span className={styles.dropPrompt}>
                  <span
                    className={`material-symbols-outlined ${styles.dropIcon}`}
                    aria-hidden="true"
                  >
                    add_photo_alternate
                  </span>
                  <span className={styles.dropTitle}>
                    Drop a photo here, or browse
                  </span>
                  <span className={styles.dropHint}>
                    You can also paste from the clipboard. JPG, PNG or WebP up
                    to 10 MB.
                  </span>
                </span>
              )}
            </label>

            {queryImage && (
              <div className={styles.fileRow}>
                <span className={styles.fileName} title={queryImage.name}>
                  {queryImage.name}
                </span>
                <label
                  htmlFor={inputId}
                  className="ui-btn ui-btn-sm"
                  style={{ cursor: "pointer" }}
                >
                  Replace
                </label>
                <button
                  type="button"
                  className="ui-btn ui-btn-ghost ui-btn-sm"
                  onClick={handleClear}
                >
                  Remove
                </button>
              </div>
            )}
          </section>

          <section className={`ui-card ${styles.panel}`}>
            <h2 className={styles.panelTitle}>Settings</h2>

            <div className={styles.setting}>
              <div className={styles.settingHead}>
                <label htmlFor={topKId} className="ui-label">
                  Number of results
                </label>
                <output htmlFor={topKId} className={styles.settingValue}>
                  {topK}
                </output>
              </div>
              <input
                id={topKId}
                type="range"
                min="1"
                max="20"
                value={topK}
                onChange={(e) => setTopK(parseInt(e.target.value))}
                className={styles.slider}
              />
            </div>

            <div className={styles.setting}>
              <div className={styles.settingHead}>
                <label htmlFor={thresholdId} className="ui-label">
                  Minimum similarity
                </label>
                <output htmlFor={thresholdId} className={styles.settingValue}>
                  {Math.round(threshold * 100)}%
                </output>
              </div>
              <input
                id={thresholdId}
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={threshold}
                onChange={(e) => setThreshold(parseFloat(e.target.value))}
                className={styles.slider}
              />
              <p className="ui-hint">
                Lower it to see looser matches. Raise it to keep only close ones.
              </p>
            </div>

            <button
              type="button"
              className={`ui-btn ui-btn-primary ${styles.searchBtn}`}
              onClick={handleSearch}
              disabled={!queryImage || loading}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                {loading ? "progress_activity" : "search"}
              </span>
              {loading ? "Searching" : "Search catalog"}
            </button>
          </section>
        </aside>

        <section className={styles.main} aria-live="polite" aria-busy={loading}>
          {error && (
            <div className="ui-alert ui-alert-danger" role="alert">
              <span className="material-symbols-outlined" aria-hidden="true">
                error
              </span>
              <span className={styles.alertText}>{error}</span>
              {errorKind === "search" && queryImage && (
                <button
                  type="button"
                  className="ui-btn ui-btn-sm"
                  onClick={handleSearch}
                  disabled={loading}
                >
                  Try again
                </button>
              )}
            </div>
          )}

          {loading && (
            <>
              <p className={styles.resultsLine}>Searching the catalog</p>
              <ul className={styles.grid} aria-hidden="true">
                {Array.from({ length: Math.min(topK, 6) }).map((_, i) => (
                  <li key={i} className={styles.skeleton}>
                    <div className={`ui-skeleton ${styles.skelImage}`} />
                    <div className={`ui-skeleton ${styles.skelLine}`} />
                    <div
                      className={`ui-skeleton ${styles.skelLine} ${styles.skelShort}`}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}

          {!loading && hasResults && results && (
            <>
              <div className={styles.resultsLine}>
                <span>
                  <strong>{results.results_count}</strong> similar{" "}
                  {results.results_count === 1 ? "product" : "products"}
                </span>
                <span>Minimum similarity {Math.round(threshold * 100)}%</span>
              </div>
              <ul className={styles.grid}>
                {results.results.map((result, index) => {
                  const pct = Math.min(
                    Math.max(result.similarity_score * 100, 0),
                    100,
                  );
                  return (
                    <li key={result.id} className={styles.card}>
                      <div className={styles.cardImage}>
                        {result.s3_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={result.s3_url}
                            alt={result.product_name || result.filename}
                            loading="lazy"
                          />
                        )}
                        <span className={styles.rank}>#{index + 1}</span>
                      </div>
                      <div className={styles.cardBody}>
                        <h3 className={styles.cardTitle}>
                          {result.product_name || result.filename}
                        </h3>
                        <p className={styles.cardMeta}>
                          {[result.brand, result.sku && `SKU ${result.sku}`]
                            .filter(Boolean)
                            .join(" · ") || "No brand or SKU"}
                        </p>
                        <div className={styles.match}>
                          <div className={styles.matchHead}>
                            <span>Match</span>
                            <strong>{pct.toFixed(1)}%</strong>
                          </div>
                          <div
                            className={styles.bar}
                            role="img"
                            aria-label={`${pct.toFixed(1)} percent similar`}
                          >
                            <div
                              className={styles.barFill}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        {result.price != null && result.price > 0 && (
                          <p className={styles.cardPrice}>
                            <span>QAR</span> {formatPrice(result.price)}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {!loading && noMatches && (
            <div className="ui-empty">
              <span
                className={`material-symbols-outlined ui-empty-icon`}
                aria-hidden="true"
              >
                search_off
              </span>
              <h2>No similar products</h2>
              <p>
                Nothing in the catalog reaches {Math.round(threshold * 100)}%
                similarity. Lower the minimum similarity or try a clearer photo.
              </p>
              <button
                type="button"
                className="ui-btn"
                onClick={() => setThreshold(Math.max(0, threshold - 0.15))}
              >
                Lower threshold by 15%
              </button>
            </div>
          )}

          {!loading && !results && !error && (
            <div className="ui-empty">
              <span
                className={`material-symbols-outlined ui-empty-icon`}
                aria-hidden="true"
              >
                image_search
              </span>
              <h2>Search by photo</h2>
              <p>
                Add a photo on the left, then run the search. Matches appear
                here, ranked by visual similarity.
              </p>
            </div>
          )}
        </section>
      </div>
    </Page>
  );
}
