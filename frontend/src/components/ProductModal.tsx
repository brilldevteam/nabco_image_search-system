"use client";

import { useEffect, useId, useRef, useState } from "react";
import Modal from "@/components/Modal";
import { Product, updateProduct, uploadProduct } from "@/lib/api";
import styles from "@/styles/ProductModal.module.css";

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

const EMPTY: Fields = {
  productName: "",
  brand: "",
  sku: "",
  price: "",
  productDate: "",
  description: "",
};

function fieldsFrom(product?: Product | null): Fields {
  if (!product) return EMPTY;
  return {
    productName: product.product_name ?? "",
    brand: product.brand ?? "",
    sku: product.sku ?? "",
    price: product.price != null ? String(product.price) : "",
    productDate: product.product_date ? product.product_date.slice(0, 10) : "",
    description: product.description ?? "",
  };
}

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type Props = {
  open: boolean;
  /** Pass a product to edit it. Leave empty to add a new one. */
  product?: Product | null;
  onClose: () => void;
  /** Called after a successful save with a short message for the toast. */
  onSaved: (message: string) => void;
};

/** Mounts a fresh form each time the dialog opens, so no state needs resetting. */
export default function ProductModal(props: Props) {
  if (!props.open) return null;
  return <ProductModalInner key={props.product?.id ?? "new"} {...props} />;
}

function ProductModalInner({ open, product, onClose, onSaved }: Props) {
  const uid = useId();
  const editing = Boolean(product);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [dragging, setDragging] = useState(false);
  const [fields, setFields] = useState<Fields>(() => fieldsFrom(product));
  const [fileError, setFileError] = useState("");
  const [priceError, setPriceError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);

  // Free the preview URL when it changes or the dialog unmounts.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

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
    setFile(next);
    setPreviewUrl(URL.createObjectURL(next));
  };

  const removeFile = () => {
    setFile(null);
    setPreviewUrl("");
    setFileError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!editing && !file) {
      setFileError("Add a photo to continue.");
      return;
    }

    const priceValue = fields.price.trim();
    if (priceValue && (Number.isNaN(Number(priceValue)) || Number(priceValue) < 0)) {
      setPriceError("Enter a price of 0 or more.");
      return;
    }

    setSaving(true);
    setSubmitError("");

    const payload = {
      sku: fields.sku.trim() || undefined,
      brand: fields.brand.trim() || undefined,
      product_name: fields.productName.trim() || undefined,
      product_date: fields.productDate || undefined,
      description: fields.description.trim() || undefined,
      price: priceValue ? Number(priceValue) : undefined,
    };

    try {
      if (editing && product) {
        await updateProduct(product.id, payload);
        onSaved(`${payload.product_name ?? "Product"} updated`);
      } else if (file) {
        await uploadProduct(file, payload);
        onSaved(`${payload.product_name ?? "Product"} added to the catalog`);
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? `${err.message}. Check the details and try again.`
          : "That didn't save. Try again.",
      );
      setSaving(false);
    }
  };

  const shownImage = editing ? product?.s3_url : previewUrl;

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={saving}
      title={editing ? "Edit product" : "Add product"}
      description={
        editing
          ? "Update the details. The photo and its search index stay as they are."
          : "Add one photo. It is indexed for visual search as soon as it saves."
      }
      footer={
        <>
          {submitError && (
            <p className={styles.footerError} role="alert">
              {submitError}
            </p>
          )}
          <button type="button" className={styles.secondaryBtn} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="submit"
            form={`${uid}-form`}
            className={styles.primaryBtn}
            disabled={saving || (!editing && !file)}
          >
            {saving ? (editing ? "Saving" : "Adding product") : editing ? "Save changes" : "Add product"}
          </button>
        </>
      }
    >
      <form id={`${uid}-form`} className={styles.layout} onSubmit={handleSubmit} noValidate>
        {/* Photo */}
        <div className={styles.photoCol}>
          <input
            ref={fileInputRef}
            id={`${uid}-file`}
            type="file"
            accept={ACCEPTED_TYPES.join(",")}
            className={styles.fileInput}
            onChange={(event) => acceptFile(event.target.files?.[0])}
          />

          {shownImage ? (
            <div className={styles.previewCard}>
              <div className={styles.previewFrame}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={shownImage}
                  alt={editing ? (product?.product_name ?? product?.filename ?? "Product photo") : `Preview of ${file?.name ?? "photo"}`}
                  className={styles.previewImg}
                />
              </div>
              {!editing && file && (
                <div className={styles.fileRow}>
                  <div className={styles.fileMeta}>
                    <span className={styles.fileName} title={file.name}>
                      {file.name}
                    </span>
                    <span className={styles.fileSize}>{formatSize(file.size)}</span>
                  </div>
                  <div className={styles.fileActions}>
                    <button type="button" className={styles.linkBtn} onClick={() => fileInputRef.current?.click()}>
                      Replace
                    </button>
                    <button type="button" className={styles.linkBtn} onClick={removeFile}>
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <label
              htmlFor={`${uid}-file`}
              className={`${styles.dropZone} ${dragging ? styles.dragActive : ""} ${fileError ? styles.dropError : ""}`}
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
        </div>

        {/* Details */}
        <div className={styles.fieldGrid}>
          <div className={`${styles.field} ${styles.span2}`}>
            <label htmlFor={`${uid}-name`}>Product name</label>
            <input
              id={`${uid}-name`}
              data-autofocus={editing ? "" : undefined}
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
      </form>
    </Modal>
  );
}
