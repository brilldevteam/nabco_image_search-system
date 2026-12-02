"use client";

import { useId, useRef, useState } from "react";
import type JSZip from "jszip";
import Modal from "@/components/Modal";
import { Product, uploadProduct } from "@/lib/api";
import {
  MAX_IMAGE_BYTES,
  MAX_ROWS,
  ReviewRow,
  baseName,
  mimeFor,
  normalizePath,
  reviewRows,
  rowsFromCsv,
} from "@/lib/bulkImport";
import styles from "@/styles/BulkImportModal.module.css";

type Step = "choose" | "review" | "importing" | "done";
type Outcome = { state: "pending" | "uploading" | "created" | "failed"; message?: string };

type Props = {
  open: boolean;
  /** Products already in the catalog, used to skip duplicates. */
  existing: Product[];
  onClose: () => void;
  /** Called when the dialog is closed after at least one product was created. */
  onImported: (created: number) => void;
};

const money = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function BulkImportModal(props: Props) {
  if (!props.open) return null;
  return <BulkImportInner {...props} />;
}

function BulkImportInner({ open, existing, onClose, onImported }: Props) {
  const uid = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const zipRef = useRef<JSZip | null>(null);
  const cancelRef = useRef(false);

  const [step, setStep] = useState<Step>("choose");
  const [fileName, setFileName] = useState("");
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState("");
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [outcomes, setOutcomes] = useState<Record<number, Outcome>>({});
  const [cancelled, setCancelled] = useState(false);

  const ready = rows.filter((r) => r.status === "ready");
  const skipped = rows.filter((r) => r.status === "skipped");
  const errors = rows.filter((r) => r.status === "error");
  const created = Object.values(outcomes).filter((o) => o.state === "created").length;
  const failed = Object.values(outcomes).filter((o) => o.state === "failed").length;
  const processed = created + failed;

  const reset = () => {
    zipRef.current = null;
    cancelRef.current = false;
    setStep("choose");
    setFileName("");
    setRows([]);
    setOutcomes({});
    setCancelled(false);
    setFileError("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setFileError("");
    if (!/\.zip$/i.test(file.name)) {
      setFileError("Choose a .zip file that holds products.csv and the product photos.");
      return;
    }
    setReading(true);
    try {
      const { default: JSZipClass } = await import("jszip");
      const zip = await JSZipClass.loadAsync(file);
      const entries = Object.values(zip.files).filter((entry) => !entry.dir && !entry.name.startsWith("__MACOSX/"));

      const csvEntry =
        entries.find((e) => normalizePath(e.name) === "products.csv") ??
        entries.find((e) => baseName(e.name).toLowerCase() === "products.csv") ??
        entries.find((e) => e.name.toLowerCase().endsWith(".csv"));
      if (!csvEntry) {
        setFileError("There is no products.csv in that ZIP. Download the sample file to see the layout.");
        return;
      }

      const parsed = rowsFromCsv(await csvEntry.async("string"));
      if (parsed.error) {
        setFileError(parsed.error);
        return;
      }
      if (parsed.rows.length > MAX_ROWS) {
        setFileError(`That file has ${parsed.rows.length} products. Import up to ${MAX_ROWS} at a time.`);
        return;
      }

      const sizes = entries.map((entry) => ({
        path: entry.name,
        // JSZip keeps the uncompressed size on the internal data object.
        size: (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 1,
      }));

      zipRef.current = zip;
      setFileName(file.name);
      setRows(reviewRows(parsed.rows, sizes, existing));
      setOutcomes({});
      setStep("review");
    } catch (err) {
      console.error(err);
      setFileError("That file couldn't be read as a ZIP. Check it isn't damaged and try again.");
    } finally {
      setReading(false);
    }
  };

  const runImport = async (targets: ReviewRow[]) => {
    const zip = zipRef.current;
    if (!zip) return;
    cancelRef.current = false;
    setCancelled(false);
    setStep("importing");
    setOutcomes((current) => {
      const next = { ...current };
      targets.forEach((r) => (next[r.line] = { state: "pending" }));
      return next;
    });

    const set = (line: number, outcome: Outcome) => setOutcomes((current) => ({ ...current, [line]: outcome }));

    for (const row of targets) {
      if (cancelRef.current) break;
      set(row.line, { state: "uploading" });
      try {
        const entry = zip.file(row.zipPath ?? "");
        if (!entry) throw new Error("The photo is missing from the ZIP");
        const bytes = await entry.async("arraybuffer");
        if (bytes.byteLength > MAX_IMAGE_BYTES) throw new Error("Image is over the 10 MB limit");
        const photo = new File([bytes], row.fileName, { type: mimeFor(row.fileName) });
        await uploadProduct(photo, {
          product_name: row.productName || undefined,
          brand: row.brand || undefined,
          sku: row.sku || undefined,
          price: row.price ?? undefined,
          product_date: row.productDate || undefined,
          description: row.description || undefined,
        });
        set(row.line, { state: "created" });
      } catch (err) {
        set(row.line, {
          state: "failed",
          message: err instanceof Error ? err.message : "Upload failed",
        });
      }
    }

    setCancelled(cancelRef.current);
    setStep("done");
  };

  const retryFailed = () => {
    const targets = rows.filter((r) => outcomes[r.line]?.state === "failed");
    void runImport(targets);
  };

  const finish = () => {
    if (created > 0) onImported(created);
    else onClose();
  };

  const close = () => {
    if (step === "importing") return;
    finish();
  };

  /* ------------------------------------------------------------------ */

  const percent = ready.length === 0 ? 0 : Math.round((processed / ready.length) * 100);

  const statusBadge = (row: ReviewRow) => {
    const outcome = outcomes[row.line];
    if (outcome) {
      if (outcome.state === "created") return <span className="ui-badge ui-badge-success">Added</span>;
      if (outcome.state === "failed") return <span className="ui-badge ui-badge-danger">Failed</span>;
      if (outcome.state === "uploading") return <span className="ui-badge ui-badge-info">Adding</span>;
      if (outcome.state === "pending") return <span className="ui-badge">Waiting</span>;
    }
    if (row.status === "ready") return <span className="ui-badge ui-badge-success">Ready</span>;
    if (row.status === "skipped") return <span className="ui-badge ui-badge-warning">Skipped</span>;
    return <span className="ui-badge ui-badge-danger">Problem</span>;
  };

  const noteFor = (row: ReviewRow) => outcomes[row.line]?.message || row.message;

  const footer =
    step === "choose" ? (
      <button type="button" className="ui-btn" onClick={onClose}>
        Cancel
      </button>
    ) : step === "review" ? (
      <>
        <button type="button" className="ui-btn ui-btn-ghost" onClick={reset}>
          Choose another file
        </button>
        <button
          type="button"
          className="ui-btn ui-btn-primary"
          disabled={ready.length === 0}
          onClick={() => void runImport(ready)}
        >
          {ready.length === 0 ? "Nothing to import" : `Import ${ready.length} ${ready.length === 1 ? "product" : "products"}`}
        </button>
      </>
    ) : step === "importing" ? (
      <button type="button" className="ui-btn" onClick={() => (cancelRef.current = true)}>
        Stop after this photo
      </button>
    ) : (
      <>
        {failed > 0 && (
          <button type="button" className="ui-btn" onClick={retryFailed}>
            Retry {failed} failed
          </button>
        )}
        <button type="button" className="ui-btn ui-btn-primary" onClick={finish}>
          Done
        </button>
      </>
    );

  return (
    <Modal
      open={open}
      onClose={close}
      busy={step === "importing"}
      title="Import products"
      description={
        step === "choose"
          ? "Add many products at once from one ZIP file with a spreadsheet and the photos."
          : step === "review"
            ? `Review ${rows.length} ${rows.length === 1 ? "row" : "rows"} from ${fileName} before anything is added.`
            : step === "importing"
              ? "Keep this window open. Each photo is saved and indexed for visual search in turn."
              : cancelled
                ? "Import stopped. Products added so far are in the catalog."
                : "Import finished."
      }
      footer={footer}
    >
      {step === "choose" && (
        <div className={styles.choose}>
          <input
            ref={inputRef}
            id={`${uid}-zip`}
            type="file"
            accept=".zip,application/zip"
            className={styles.fileInput}
            onChange={(event) => void readFile(event.target.files?.[0])}
          />
          <label
            htmlFor={`${uid}-zip`}
            className={`${styles.dropZone} ${dragging ? styles.dragActive : ""} ${fileError ? styles.dropError : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void readFile(event.dataTransfer.files?.[0]);
            }}
          >
            <span className={`material-symbols-outlined ${styles.dropIcon}`} aria-hidden="true">
              folder_zip
            </span>
            <span className={styles.dropTitle}>
              {reading ? "Reading the file" : "Drop a ZIP file here, or choose one"}
            </span>
            <span className={styles.dropHint}>products.csv and a photo for each product, up to {MAX_ROWS} products</span>
          </label>

          {fileError && (
            <p className="ui-alert ui-alert-danger" role="alert">
              <span className="material-symbols-outlined" aria-hidden="true">
                error
              </span>
              {fileError}
            </p>
          )}

          <div className={styles.help}>
            <div>
              <h3>What goes in the ZIP</h3>
              <ul>
                <li>
                  <code>products.csv</code> with one row per product
                </li>
                <li>
                  A <code>images</code> folder with the photos (JPEG, PNG, WebP or GIF, up to 10 MB each)
                </li>
              </ul>
            </div>
            <div>
              <h3>CSV columns</h3>
              <p>
                <code>image_file</code> is required and must match a photo in the ZIP. The rest are optional:{" "}
                <code>product_name</code>, <code>brand</code>, <code>sku</code>, <code>price</code> (QAR),{" "}
                <code>product_date</code> (2026-11-04) and <code>description</code>.
              </p>
            </div>
          </div>

          <div className={styles.downloads}>
            <a className="ui-btn ui-btn-sm" href="/samples/nabco-sample-products.zip" download>
              <span className="material-symbols-outlined" aria-hidden="true">
                download
              </span>
              Download sample file
            </a>
            <a className="ui-btn ui-btn-sm ui-btn-ghost" href="/samples/nabco-products-template.csv" download>
              CSV template only
            </a>
          </div>
        </div>
      )}

      {step !== "choose" && (
        <div className={styles.review}>
          <div className={styles.summary} role="status" aria-live="polite">
            {step === "review" ? (
              <>
                <span className="ui-badge ui-badge-success">{ready.length} ready</span>
                {skipped.length > 0 && <span className="ui-badge ui-badge-warning">{skipped.length} skipped</span>}
                {errors.length > 0 && <span className="ui-badge ui-badge-danger">{errors.length} with problems</span>}
              </>
            ) : (
              <>
                <span className="ui-badge ui-badge-success">{created} added</span>
                {failed > 0 && <span className="ui-badge ui-badge-danger">{failed} failed</span>}
                {skipped.length > 0 && <span className="ui-badge ui-badge-warning">{skipped.length} skipped</span>}
                {errors.length > 0 && <span className="ui-badge ui-badge-danger">{errors.length} with problems</span>}
              </>
            )}
          </div>

          {(step === "importing" || step === "done") && ready.length > 0 && (
            <div className={styles.progressWrap}>
              <div
                className={styles.progress}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={ready.length}
                aria-valuenow={processed}
                aria-label="Import progress"
              >
                <div className={styles.progressFill} style={{ width: `${percent}%` }} />
              </div>
              <span className={styles.progressText}>
                {processed} of {ready.length}
              </span>
            </div>
          )}

          {step === "review" && errors.length > 0 && (
            <p className="ui-alert ui-alert-warning">
              <span className="material-symbols-outlined" aria-hidden="true">
                warning
              </span>
              Rows with problems are left out. Fix them in the CSV and import again, or continue without them.
            </p>
          )}

          <div className={`ui-table-wrap ${styles.tableWrap}`}>
            <table className="ui-table">
              <thead>
                <tr>
                  <th scope="col">Line</th>
                  <th scope="col">Product</th>
                  <th scope="col">SKU</th>
                  <th scope="col" className="ui-num">
                    Price (QAR)
                  </th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.line}>
                    <td className="ui-mono">{row.line}</td>
                    <td>
                      <div className={styles.cellMain}>{row.productName || row.fileName || "—"}</div>
                      <div className={styles.cellSub}>{row.brand || row.imageFile}</div>
                    </td>
                    <td className="ui-mono">{row.sku || "—"}</td>
                    <td className="ui-num">{row.price != null ? money.format(row.price) : "—"}</td>
                    <td>
                      <div className={styles.statusCell}>
                        {statusBadge(row)}
                        {noteFor(row) && <span className={styles.note}>{noteFor(row)}</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}
