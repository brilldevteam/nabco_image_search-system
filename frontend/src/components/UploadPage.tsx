"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { uploadProduct, UploadResponse } from "@/lib/api";
import styles from "@/styles/Upload.module.css";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 10 * 1024 * 1024;

type Fields = {
  productName: string;
  brand: string;
  sku: string;
  price: string;
  productDate: string;
  description: string;
};

const EMPTY_FIELDS: Fields = {
  productName: "",
  brand: "",
  sku: "",
  price: "",
  productDate: "",
  description: "",
};

type Saved = {
  response: UploadResponse;
  previewUrl: string;
  name: string;
  sku: string;
};

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function UploadPage() {
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [dragging, setDragging] = useState(false);
  const [fields, setFields] = useState<Fields>(EMPTY_FIELDS);
  const [fileError, setFileError] = useState("");
  const [priceError, setPriceError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);

  // Object URLs are released by hand (see revoke) and once more on unmount.
  const liveUrls = useRef<Set<string>>(new Set());
  const track = (url: string) => {
    liveUrls.current.add(url);
    return url;
  };
  const revoke = (url: string) => {
    if (!url) return;
    URL.revokeObjectURL(url);
    liveUrls.current.delete(url);
  };
  useEffect(() => {
    const urls = liveUrls.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const setField = (key: keyof Fields, value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    if (key === "price") setPriceError("");
  };

  const acceptFile = (next: File | undefined) => {
    if (!next) return;
    if (!ACCEPTED_TYPES.includes(next.type)) {
      setFileError("Use a JPEG, PNG, WebP or GIF image.");
      return;
    }
    if (next.size > MAX_BYTES) {
      setFileError(`That file is ${formatSize(next.size)}. The limit is 10 MB.`);
      return;
    }
    setFileError("");
    setSubmitError("");
    if (saved) revoke(saved.previewUrl);
    setSaved(null);
    revoke(previewUrl);
    setFile(next);
    setPreviewUrl(track(URL.createObjectURL(next)));
  };

  const removeFile = () => {
    revoke(previewUrl);
    setFile(null);
    setPreviewUrl("");
    setFileError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const resetAll = () => {
    removeFile();
    setFields(EMPTY_FIELDS);
    setPriceError("");
    setSubmitError("");
    if (saved) revoke(saved.previewUrl);
    setSaved(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file || loading) return;

    const priceValue = fields.price.trim();
    if (priceValue && (Number.isNaN(Number(priceValue)) || Number(priceValue) < 0)) {
      setPriceError("Enter a price of 0 or more.");
      return;
    }

    setLoading(true);
    setSubmitError("");
    if (saved) revoke(saved.previewUrl);
    setSaved(null);

    try {
      const response = await uploadProduct(file, {
        sku: fields.sku.trim() || undefined,
        brand: fields.brand.trim() || undefined,
        product_name: fields.productName.trim() || undefined,
        product_date: fields.productDate || undefined,
        description: fields.description.trim() || undefined,
        price: priceValue ? Number(priceValue) : undefined,
      });

      // Keep the preview URL alive for the confirmation card.
      setSaved({
        response,
        previewUrl,
        name: fields.productName.trim() || file.name,
        sku: fields.sku.trim(),
      });
      setFile(null);
      setPreviewUrl("");
      setFields(EMPTY_FIELDS);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? `${err.message}. Check the details and try again.`
          : "The upload failed. Try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const hasInput = Boolean(file) || Object.values(fields).some((value) => value !== "");

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Catalog</p>
          <h1 className={styles.title}>Add a product</h1>
          <p className={styles.subtitle}>
            Upload one photo. We read it, index it for visual search and add it to the catalog.
          </p>
        </header>

        <form className={styles.workspace} onSubmit={handleSubmit} noValidate>
          {/* Photo */}
          <section className={styles.photoCol} aria-labelledby={`${uid}-photo`}>
            <h2 id={`${uid}-photo`} className={styles.sectionLabel}>
              Photo
            </h2>

            <input
              ref={fileInputRef}
              id={`${uid}-file`}
              type="file"
              accept={ACCEPTED_TYPES.join(",")}
              className={styles.fileInput}
              onChange={(event) => acceptFile(event.target.files?.[0])}
            />

            {previewUrl && file ? (
              <div className={styles.previewCard}>
                <div className={styles.previewFrame}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt={`Preview of ${file.name}`} className={styles.previewImg} />
                </div>
                <div className={styles.fileRow}>
                  <div className={styles.fileMeta}>
                    <span className={styles.fileName} title={file.name}>
                      {file.name}
                    </span>
                    <span className={styles.fileSize}>{formatSize(file.size)}</span>
                  </div>
                  <div className={styles.fileActions}>
                    <button
                      type="button"
                      className={styles.linkBtn}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Replace
                    </button>
                    <button type="button" className={styles.linkBtn} onClick={removeFile}>
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <label
                htmlFor={`${uid}-file`}
                className={`${styles.dropZone} ${dragging ? styles.dragActive : ""} ${
                  fileError ? styles.dropError : ""
                }`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  acceptFile(event.dataTransfer.files?.[0]);
                }}
              >
                <span className={`material-symbols-outlined ${styles.dropIcon}`} aria-hidden="true">
                  add_photo_alternate
                </span>
                <span className={styles.dropTitle}>
                  Drop a photo here, or <span className={styles.dropBrowse}>browse</span>
                </span>
                <span className={styles.dropHint}>JPEG, PNG, WebP or GIF, up to 10 MB</span>
              </label>
            )}

            {fileError && (
              <p className={styles.fieldError} role="alert">
                {fileError}
              </p>
            )}
          </section>

          {/* Details */}
          <section className={styles.detailsCol} aria-labelledby={`${uid}-details`}>
            <h2 id={`${uid}-details`} className={styles.sectionLabel}>
              Details
            </h2>

            <div className={styles.fieldGrid}>
              <div className={`${styles.field} ${styles.span2}`}>
                <label htmlFor={`${uid}-name`}>Product name</label>
                <input
                  id={`${uid}-name`}
                  type="text"
                  value={fields.productName}
                  onChange={(event) => setField("productName", event.target.value)}
                  placeholder="Oak dining chair"
                  autoComplete="off"
                />
              </div>

              <div className={styles.field}>
                <label htmlFor={`${uid}-brand`}>Brand</label>
                <input
                  id={`${uid}-brand`}
                  type="text"
                  value={fields.brand}
                  onChange={(event) => setField("brand", event.target.value)}
                  placeholder="Hartwell"
                  autoComplete="off"
                />
              </div>

              <div className={styles.field}>
                <label htmlFor={`${uid}-sku`}>SKU</label>
                <input
                  id={`${uid}-sku`}
                  type="text"
                  value={fields.sku}
                  onChange={(event) => setField("sku", event.target.value)}
                  placeholder="CH-20417"
                  autoComplete="off"
                  className={styles.mono}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor={`${uid}-price`}>Price</label>
                <div className={`${styles.affix} ${priceError ? styles.affixError : ""}`}>
                  <span className={styles.affixText}>QAR</span>
                  <input
                    id={`${uid}-price`}
                    type="text"
                    inputMode="decimal"
                    value={fields.price}
                    onChange={(event) => setField("price", event.target.value)}
                    placeholder="349.00"
                    autoComplete="off"
                    aria-invalid={Boolean(priceError)}
                    aria-describedby={priceError ? `${uid}-price-err` : undefined}
                    className={styles.mono}
                  />
                </div>
                {priceError && (
                  <p id={`${uid}-price-err`} className={styles.fieldError} role="alert">
                    {priceError}
                  </p>
                )}
              </div>

              <div className={styles.field}>
                <label htmlFor={`${uid}-date`}>Product date</label>
                <input
                  id={`${uid}-date`}
                  type="date"
                  value={fields.productDate}
                  onChange={(event) => setField("productDate", event.target.value)}
                />
              </div>

              <div className={`${styles.field} ${styles.span2}`}>
                <label htmlFor={`${uid}-desc`}>
                  Description <span className={styles.optional}>Optional</span>
                </label>
                <textarea
                  id={`${uid}-desc`}
                  value={fields.description}
                  onChange={(event) => setField("description", event.target.value)}
                  placeholder="Materials, dimensions, finish"
                  rows={4}
                />
              </div>
            </div>

            <p className={styles.note}>
              Only the photo is required. Name, brand and SKU make the product easier to find
              later.
            </p>
          </section>

          {/* Status messages */}
          <div className={styles.statusRow} aria-live="polite">
            {submitError && (
              <div className={styles.errorBanner} role="alert">
                <span className="material-symbols-outlined" aria-hidden="true">
                  error
                </span>
                <span>{submitError}</span>
              </div>
            )}

            {loading && (
              <div className={styles.progress}>
                <div className={styles.progressBar} aria-hidden="true" />
                <span>Saving the photo and reading it for search. This takes a few seconds.</span>
              </div>
            )}

            {saved && !loading && (
              <div className={styles.savedCard}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={saved.previewUrl} alt="" className={styles.savedThumb} />
                <div className={styles.savedBody}>
                  <p className={styles.savedTitle}>{saved.name} is in the catalog</p>
                  <p className={styles.savedMeta}>
                    {saved.sku ? `${saved.sku} · ` : ""}
                    {saved.response.product.embedding_computed
                      ? "Ready for visual search"
                      : "Saved, but not yet searchable"}
                  </p>
                </div>
                <div className={styles.savedActions}>
                  <Link href="/search" className={styles.linkBtn}>
                    Try a search
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Action bar */}
          <div className={styles.actionBar}>
            <p className={styles.actionHint}>
              {file ? "Ready to add." : "Choose a photo to continue."}
            </p>
            <div className={styles.actionButtons}>
              {hasInput && (
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={resetAll}
                  disabled={loading}
                >
                  Clear
                </button>
              )}
              <button type="submit" className={styles.primaryBtn} disabled={!file || loading}>
                {loading ? "Adding product" : "Add product"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
