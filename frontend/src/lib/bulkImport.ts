/**
 * Parsing and validation for the bulk product import.
 *
 * The import file is a ZIP that holds a `products.csv` and the product photos.
 * Everything here is pure (no network, no DOM) so it is easy to test.
 */

export const MAX_ROWS = 200;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif"];

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

type Field = "imageFile" | "productName" | "brand" | "sku" | "price" | "productDate" | "description";

const HEADER_ALIASES: Record<Field, string[]> = {
  imageFile: ["image_file", "image", "image_name", "filename", "file", "photo"],
  productName: ["product_name", "name", "title"],
  brand: ["brand", "manufacturer"],
  sku: ["sku", "code", "item_code"],
  price: ["price", "price_qar", "unit_price"],
  productDate: ["product_date", "date"],
  description: ["description", "details"],
};

/** Read CSV text into rows of cells. Handles quotes, escaped quotes, commas and line breaks in cells. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export type RawRow = {
  /** Line number in the CSV, counting the header as line 1. */
  line: number;
  imageFile: string;
  productName: string;
  brand: string;
  sku: string;
  price: string;
  productDate: string;
  description: string;
};

export type CsvResult = { rows: RawRow[]; error: string };

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

export function rowsFromCsv(text: string): CsvResult {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], error: "The CSV file is empty." };

  const headers = table[0].map(normalizeHeader);
  const index: Partial<Record<Field, number>> = {};
  (Object.keys(HEADER_ALIASES) as Field[]).forEach((field) => {
    const at = headers.findIndex((h) => HEADER_ALIASES[field].includes(h));
    if (at >= 0) index[field] = at;
  });

  if (index.imageFile === undefined) {
    return {
      rows: [],
      error: 'The CSV needs an "image_file" column that names each product photo.',
    };
  }

  const read = (cells: string[], field: Field) =>
    index[field] === undefined ? "" : (cells[index[field] as number] ?? "").trim();

  const rows = table.slice(1).map((cells, i) => ({
    line: i + 2,
    imageFile: read(cells, "imageFile"),
    productName: read(cells, "productName"),
    brand: read(cells, "brand"),
    sku: read(cells, "sku"),
    price: read(cells, "price"),
    productDate: read(cells, "productDate"),
    description: read(cells, "description"),
  }));

  return { rows, error: rows.length === 0 ? "The CSV has a header but no product rows." : "" };
}

export function baseName(path: string) {
  const parts = path.replace(/\\/g, "/").split("/");
  return parts[parts.length - 1];
}

export function extensionOf(name: string) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

export function mimeFor(name: string) {
  return MIME_BY_EXT[extensionOf(name)] ?? "application/octet-stream";
}

/** Normalise a path from the CSV or the ZIP so the two can be compared. */
export function normalizePath(path: string) {
  return path
    .trim()
    .replace(/\\/g, "/")
    .replace(/^(\.\/)+/, "")
    .replace(/^\/+/, "")
    .toLowerCase();
}

function toIsoDate(value: string): string | null {
  const v = value.trim();
  if (!v) return "";
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
  let y: number, m: number, d: number;
  if (iso) {
    [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else if (dmy) {
    [d, m, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
  } else {
    return null;
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function toPrice(value: string): number | null | "invalid" {
  const v = value.replace(/qar/i, "").replace(/,/g, "").trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : "invalid";
}

export type RowStatus = "ready" | "skipped" | "error";

export type ReviewRow = {
  line: number;
  imageFile: string;
  /** Normalised path of the ZIP entry that holds the photo, when found. */
  zipPath: string | null;
  fileName: string;
  productName: string;
  brand: string;
  sku: string;
  price: number | null;
  productDate: string;
  description: string;
  status: RowStatus;
  message: string;
};

export type ZipEntryInfo = { path: string; size: number };

type ExistingProduct = { sku?: string | null; filename?: string | null };

/** Check every CSV row against the ZIP contents and the products already in the catalog. */
export function reviewRows(rows: RawRow[], entries: ZipEntryInfo[], existing: ExistingProduct[]): ReviewRow[] {
  const byPath = new Map<string, ZipEntryInfo>();
  const byName = new Map<string, ZipEntryInfo[]>();
  entries.forEach((entry) => {
    const key = normalizePath(entry.path);
    byPath.set(key, entry);
    const name = baseName(key);
    byName.set(name, [...(byName.get(name) ?? []), entry]);
  });

  const existingSkus = new Set(existing.map((p) => (p.sku ?? "").trim().toLowerCase()).filter(Boolean));
  const existingFiles = new Set(existing.map((p) => (p.filename ?? "").trim().toLowerCase()).filter(Boolean));
  const seenSkus = new Map<string, number>();
  const seenFiles = new Map<string, number>();

  return rows.map((raw): ReviewRow => {
    const base: ReviewRow = {
      line: raw.line,
      imageFile: raw.imageFile,
      zipPath: null,
      fileName: baseName(raw.imageFile),
      productName: raw.productName,
      brand: raw.brand,
      sku: raw.sku,
      price: null,
      productDate: raw.productDate,
      description: raw.description,
      status: "ready",
      message: "",
    };
    const fail = (message: string): ReviewRow => ({ ...base, status: "error", message });
    const skip = (message: string): ReviewRow => ({ ...base, status: "skipped", message });

    if (!raw.imageFile) return fail("No image file named.");
    const wanted = normalizePath(raw.imageFile);
    if (wanted.split("/").includes("..")) return fail("Image path can't go up a folder.");

    const ext = extensionOf(wanted);
    if (!IMAGE_EXTENSIONS.includes(ext)) return fail(`"${raw.imageFile}" is not a JPEG, PNG, WebP or GIF image.`);

    let entry = byPath.get(wanted);
    if (!entry) {
      const matches = byName.get(baseName(wanted)) ?? [];
      if (matches.length === 1) entry = matches[0];
      else if (matches.length > 1) return fail(`More than one file in the ZIP is named "${baseName(wanted)}". Use the full path.`);
    }
    if (!entry) return fail(`"${raw.imageFile}" is not in the ZIP.`);
    if (entry.size > MAX_IMAGE_BYTES) return fail("Image is over the 10 MB limit.");
    if (entry.size === 0) return fail("Image file is empty.");
    base.zipPath = entry.path;
    base.fileName = baseName(entry.path);

    const date = toIsoDate(raw.productDate);
    if (date === null) return fail(`Date "${raw.productDate}" should look like 2026-11-04.`);
    base.productDate = date;

    const price = toPrice(raw.price);
    if (price === "invalid") return fail(`Price "${raw.price}" is not a number.`);
    base.price = price;

    const skuKey = raw.sku.toLowerCase();
    const fileKey = base.fileName.toLowerCase();
    if (skuKey && existingSkus.has(skuKey)) return skip(`SKU ${raw.sku} is already in the catalog.`);
    if (existingFiles.has(fileKey)) return skip(`${base.fileName} is already in the catalog.`);
    if (skuKey && seenSkus.has(skuKey)) return skip(`Same SKU as line ${seenSkus.get(skuKey)}.`);
    if (seenFiles.has(fileKey)) return skip(`Same photo as line ${seenFiles.get(fileKey)}.`);

    if (skuKey) seenSkus.set(skuKey, raw.line);
    seenFiles.set(fileKey, raw.line);

    if (!raw.productName) base.message = "No product name. It will show the file name instead.";
    return base;
  });
}
