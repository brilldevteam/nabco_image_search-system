/**
 * API Client for Image Search Engine
 * Handles all backend communication
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/backend-api";

export interface SearchResult {
  id: string;
  filename: string;
  s3_url: string;
  sku?: string;
  brand?: string;
  product_name?: string;
  price?: number;
  similarity_score: number;
}

export interface SearchResponse {
  status: string;
  query_file: string;
  embedding_dimension: number;
  top_k: number;
  threshold: number;
  results_count: number;
  results: SearchResult[];
}

export interface Product {
  id: string;
  filename: string;
  s3_url: string;
  sku?: string | null;
  brand?: string | null;
  product_name?: string | null;
  product_date?: string | null;
  description?: string | null;
  price?: number | null;
  created_at?: string | null;
}

export interface UploadResponse {
  status: string;
  message: string;
  product: {
    id: string;
    filename: string;
    s3_url: string;
    embedding_computed: boolean;
    embedding_dimension: number;
  };
}

export interface SearchStatus {
  status: string;
  model: string;
  vector_dimension: number;
  device: string;
  similarity_metric: string;
  message?: string;
}

/**
 * Search for similar images using CLIP embeddings
 */
export async function searchSimilarImages(
  file: File,
  topK: number = 5,
  threshold: number = 0.5,
): Promise<SearchResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_BASE_URL}/api/v1/search/?top_k=${topK}&threshold=${threshold}`,
    {
      method: "POST",
      body: formData,
    },
  );

  if (!response.ok) {
    throw new Error(`Search failed: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Upload and index a new product image
 */
export async function uploadProduct(
  file: File,
  metadata?: {
    sku?: string;
    brand?: string;
    product_name?: string;
    product_date?: string;
    description?: string;
    price?: number;
  },
): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  if (metadata) {
    if (metadata.sku) formData.append("sku", metadata.sku);
    if (metadata.brand) formData.append("brand", metadata.brand);
    if (metadata.product_name)
      formData.append("product_name", metadata.product_name);
    if (metadata.product_date)
      formData.append("product_date", metadata.product_date);
    if (metadata.description)
      formData.append("description", metadata.description);
    if (metadata.price) formData.append("price", metadata.price.toString());
  }

  const response = await fetch(`${API_BASE_URL}/api/v1/admin/upload`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body = await response.json();
      if (typeof body?.detail === "string") detail = body.detail;
    } catch {
      // The server did not send JSON; keep the status text.
    }
    throw new Error(detail.startsWith("Upload failed") ? detail : `Upload failed: ${detail}`);
  }

  return await response.json();
}

/**
 * Get search engine status (check if CLIP model is loaded)
 */
export async function getSearchStatus(): Promise<SearchStatus> {
  const response = await fetch(`${API_BASE_URL}/api/v1/search/status`);

  if (!response.ok) {
    throw new Error(`Failed to get search status: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Get admin statistics
 */
export async function getAdminStats() {
  const response = await fetch(`${API_BASE_URL}/api/v1/admin/stats`);

  if (!response.ok) {
    throw new Error(`Failed to get admin stats: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * List all products
 */
export async function listProducts(skip: number = 0, limit: number = 50) {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/products/list?skip=${skip}&limit=${limit}`,
  );

  if (!response.ok) {
    throw new Error(`Failed to list products: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Get specific product by ID
 */
export async function getProduct(productId: string) {
  const response = await fetch(`${API_BASE_URL}/api/v1/products/${productId}`);

  if (!response.ok) {
    throw new Error(`Failed to get product: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Delete a product
 */
export async function deleteProduct(productId: string) {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/admin/product/${productId}`,
    {
      method: "DELETE",
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to delete product: ${response.statusText}`);
  }

  return await response.json();
}

/**
 * Update a product
 */
export async function updateProduct(
  productId: string,
  data: {
    sku?: string;
    brand?: string;
    product_name?: string;
    product_date?: string;
    description?: string;
    price?: number;
  },
) {
  const response = await fetch(`${API_BASE_URL}/api/v1/products/${productId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`Failed to update product: ${response.statusText}`);
  }

  return await response.json();
}
