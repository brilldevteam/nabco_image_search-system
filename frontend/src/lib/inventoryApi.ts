/**
 * Inventory Management API Client
 * Handles all inventory-related backend communication
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/backend-api";

// ============================================================
// INTERFACES
// ============================================================

export interface Category {
  id: number;
  name: string;
  slug: string;
  description?: string;
  parent_id?: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface Supplier {
  id: number;
  code: string;
  name: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  payment_terms?: string;
  lead_time_days: number;
  is_active: boolean;
  notes?: string;
  created_at: string;
}

export interface Warehouse {
  id: number;
  code: string;
  name: string;
  address?: string;
  city?: string;
  country?: string;
  manager_name?: string;
  phone?: string;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
}

export interface InventoryStock {
  id: number;
  product_id: string;
  warehouse_id: number;
  category_id?: number;
  supplier_id?: number;
  quantity_on_hand: number;
  quantity_reserved: number;
  quantity_available: number;
  reorder_point: number;
  reorder_quantity: number;
  safety_stock: number;
  max_stock_level: number;
  unit_cost: number;
  average_cost: number;
  bin_location?: string;
  batch_number?: string;
  is_active: boolean;
  last_movement_date?: string;
  product?: any;
  warehouse?: Warehouse;
  category?: Category;
  supplier?: Supplier;
}

export interface StockMovement {
  id: number;
  reference_number: string;
  movement_type: string;
  status: string;
  product_id: string;
  warehouse_id: number;
  supplier_id?: number;
  to_warehouse_id?: number;
  quantity: number;
  quantity_before: number;
  quantity_after: number;
  unit_cost?: number;
  total_cost?: number;
  document_type?: string;
  document_number?: string;
  reason?: string;
  notes?: string;
  performed_by?: string;
  batch_number?: string;
  movement_date: string;
  product?: any;
  warehouse?: Warehouse;
}

export interface PurchaseOrder {
  id: number;
  po_number: string;
  supplier_id: number;
  warehouse_id: number;
  status: string;
  order_date: string;
  expected_date?: string;
  received_date?: string;
  subtotal: number;
  tax_amount: number;
  shipping_cost: number;
  total_amount: number;
  notes?: string;
  created_by?: string;
  approved_by?: string;
  supplier?: Supplier;
  warehouse?: Warehouse;
  items?: any[];
  items_count?: number;
}

export interface StockAlert {
  id: number;
  product_id: string;
  warehouse_id?: number;
  alert_type: string;
  current_quantity: number;
  threshold_quantity: number;
  message?: string;
  is_resolved: boolean;
  is_acknowledged?: boolean;
  resolved_at?: string;
  resolved_by?: string;
  notes?: string;
  created_at: string;
  product?: any;
  warehouse?: Warehouse;
}

export interface DashboardSummary {
  total_products: number;
  total_quantity: number;
  total_value: number;
  low_stock_count: number;
  out_of_stock_count: number;
  active_alerts: number;
  pending_purchase_orders: number;
  movements_last_7_days: {
    stock_in: number;
    stock_out: number;
    net_change: number;
  };
}

// ============================================================
// DASHBOARD API
// ============================================================

export async function getDashboardSummary(warehouseId?: number): Promise<DashboardSummary> {
  const params = warehouseId ? `?warehouse_id=${warehouseId}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/dashboard/summary${params}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get dashboard summary: ${response.statusText}`);
  }
  
  return await response.json();
}

// ============================================================
// CATEGORIES API
// ============================================================

export async function listCategories(isActive?: boolean) {
  const params = isActive !== undefined ? `?is_active=${isActive}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/categories${params}`);
  
  if (!response.ok) {
    throw new Error(`Failed to list categories: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function createCategory(data: Partial<Category>) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/categories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!response.ok) {
    throw new Error(`Failed to create category: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function updateCategory(id: number, data: Partial<Category>) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/categories/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!response.ok) {
    throw new Error(`Failed to update category: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function deleteCategory(id: number) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/categories/${id}`, {
    method: 'DELETE',
  });
  
  if (!response.ok) {
    throw new Error(`Failed to delete category: ${response.statusText}`);
  }
  
  return await response.json();
}

// ============================================================
// SUPPLIERS API
// ============================================================

export async function listSuppliers(search?: string, isActive?: boolean) {
  const params = new URLSearchParams();
  if (search) params.append('search', search);
  if (isActive !== undefined) params.append('is_active', String(isActive));
  
  const queryString = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/suppliers${queryString}`);
  
  if (!response.ok) {
    throw new Error(`Failed to list suppliers: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getSupplier(id: number) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/suppliers/${id}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get supplier: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function createSupplier(data: Partial<Supplier>) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/suppliers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!response.ok) {
    throw new Error(`Failed to create supplier: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function updateSupplier(id: number, data: Partial<Supplier>) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/suppliers/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!response.ok) {
    throw new Error(`Failed to update supplier: ${response.statusText}`);
  }
  
  return await response.json();
}

// ============================================================
// WAREHOUSES API
// ============================================================

export async function listWarehouses(isActive?: boolean) {
  const params = isActive !== undefined ? `?is_active=${isActive}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/warehouses${params}`);
  
  if (!response.ok) {
    throw new Error(`Failed to list warehouses: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getWarehouse(id: number) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/warehouses/${id}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get warehouse: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function createWarehouse(data: Partial<Warehouse>) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/warehouses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!response.ok) {
    throw new Error(`Failed to create warehouse: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function updateWarehouse(id: number, data: Partial<Warehouse>) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/warehouses/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!response.ok) {
    throw new Error(`Failed to update warehouse: ${response.statusText}`);
  }
  
  return await response.json();
}

// ============================================================
// STOCK API
// ============================================================

export async function listStock(params?: {
  warehouse_id?: number;
  category_id?: number;
  supplier_id?: number;
  low_stock_only?: boolean;
  search?: string;
  skip?: number;
  limit?: number;
}) {
  const queryParams = new URLSearchParams();
  if (params?.warehouse_id) queryParams.append('warehouse_id', String(params.warehouse_id));
  if (params?.category_id) queryParams.append('category_id', String(params.category_id));
  if (params?.supplier_id) queryParams.append('supplier_id', String(params.supplier_id));
  if (params?.low_stock_only) queryParams.append('low_stock_only', 'true');
  if (params?.search) queryParams.append('search', params.search);
  if (params?.skip) queryParams.append('skip', String(params.skip));
  if (params?.limit) queryParams.append('limit', String(params.limit));
  
  const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/stock${queryString}`);
  
  if (!response.ok) {
    throw new Error(`Failed to list stock: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getStock(id: number) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/stock/${id}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get stock: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getStockByProduct(productId: string) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/stock/product/${productId}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get stock by product: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function createStock(data: {
  product_id: string;
  warehouse_id: number;
  category_id?: number;
  supplier_id?: number;
  quantity_on_hand?: number;
  reorder_point?: number;
  reorder_quantity?: number;
  safety_stock?: number;
  max_stock_level?: number;
  unit_cost?: number;
  bin_location?: string;
}) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/stock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!response.ok) {
    throw new Error(`Failed to create stock: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function updateStock(id: number, data: Partial<InventoryStock>) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/stock/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!response.ok) {
    throw new Error(`Failed to update stock: ${response.statusText}`);
  }
  
  return await response.json();
}

// ============================================================
// MOVEMENTS API
// ============================================================

export async function listMovements(params?: {
  product_id?: string;
  warehouse_id?: number;
  movement_type?: string;
  date_from?: string;
  date_to?: string;
  skip?: number;
  limit?: number;
}) {
  const queryParams = new URLSearchParams();
  if (params?.product_id) queryParams.append('product_id', params.product_id);
  if (params?.warehouse_id) queryParams.append('warehouse_id', String(params.warehouse_id));
  if (params?.movement_type) queryParams.append('movement_type', params.movement_type);
  if (params?.date_from) queryParams.append('date_from', params.date_from);
  if (params?.date_to) queryParams.append('date_to', params.date_to);
  if (params?.skip) queryParams.append('skip', String(params.skip));
  if (params?.limit) queryParams.append('limit', String(params.limit));
  
  const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/movements${queryString}`);
  
  if (!response.ok) {
    throw new Error(`Failed to list movements: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function createMovement(data: {
  movement_type: string;
  product_id: string;
  warehouse_id: number;
  quantity: number;
  supplier_id?: number;
  to_warehouse_id?: number;
  unit_cost?: number;
  document_type?: string;
  document_number?: string;
  reason?: string;
  notes?: string;
  performed_by?: string;
  batch_number?: string;
}) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/movements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!response.ok) {
    throw new Error(`Failed to create movement: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getMovement(id: number) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/movements/${id}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get movement: ${response.statusText}`);
  }
  
  return await response.json();
}

// ============================================================
// PURCHASE ORDERS API
// ============================================================

export async function listPurchaseOrders(params?: {
  status?: string;
  supplier_id?: number;
  skip?: number;
  limit?: number;
}) {
  const queryParams = new URLSearchParams();
  if (params?.status) queryParams.append('status', params.status);
  if (params?.supplier_id) queryParams.append('supplier_id', String(params.supplier_id));
  if (params?.skip) queryParams.append('skip', String(params.skip));
  if (params?.limit) queryParams.append('limit', String(params.limit));
  
  const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/purchase-orders${queryString}`);
  
  if (!response.ok) {
    throw new Error(`Failed to list purchase orders: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getPurchaseOrder(id: number) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/purchase-orders/${id}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get purchase order: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function createPurchaseOrder(data: {
  supplier_id: number;
  warehouse_id: number;
  expected_date?: string;
  items: {
    product_id: string;
    quantity_ordered: number;
    unit_price: number;
    notes?: string;
  }[];
  notes?: string;
  created_by?: string;
}) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/purchase-orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!response.ok) {
    throw new Error(`Failed to create purchase order: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function updatePOStatus(id: number, status: string, approvedBy?: string) {
  const params = new URLSearchParams();
  params.append('status', status);
  if (approvedBy) params.append('approved_by', approvedBy);
  
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/purchase-orders/${id}/status?${params.toString()}`, {
    method: 'PUT',
  });
  
  if (!response.ok) {
    throw new Error(`Failed to update PO status: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function receivePurchaseOrder(id: number, performedBy?: string) {
  const params = performedBy ? `?performed_by=${performedBy}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/purchase-orders/${id}/receive${params}`, {
    method: 'POST',
  });
  
  if (!response.ok) {
    throw new Error(`Failed to receive purchase order: ${response.statusText}`);
  }
  
  return await response.json();
}

// ============================================================
// ALERTS API
// ============================================================

export async function listAlerts(params?: {
  is_resolved?: boolean;
  alert_type?: string;
  skip?: number;
  limit?: number;
}) {
  const queryParams = new URLSearchParams();
  if (params?.is_resolved !== undefined) queryParams.append('is_resolved', String(params.is_resolved));
  if (params?.alert_type) queryParams.append('alert_type', params.alert_type);
  if (params?.skip) queryParams.append('skip', String(params.skip));
  if (params?.limit) queryParams.append('limit', String(params.limit));
  
  const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/alerts${queryString}`);
  
  if (!response.ok) {
    throw new Error(`Failed to list alerts: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function resolveAlert(id: number, resolvedBy?: string, notes?: string) {
  const params = new URLSearchParams();
  if (resolvedBy) params.append('resolved_by', resolvedBy);
  if (notes) params.append('notes', notes);
  
  const queryString = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/alerts/${id}/resolve${queryString}`, {
    method: 'PUT',
  });
  
  if (!response.ok) {
    throw new Error(`Failed to resolve alert: ${response.statusText}`);
  }
  
  return await response.json();
}

// ============================================================
// REPORTS API
// ============================================================

export async function getStockLevelsReport(warehouseId?: number, categoryId?: number) {
  const params = new URLSearchParams();
  if (warehouseId) params.append('warehouse_id', String(warehouseId));
  if (categoryId) params.append('category_id', String(categoryId));
  
  const queryString = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/reports/stock-levels${queryString}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get stock levels report: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getLowStockReport(warehouseId?: number) {
  const params = warehouseId ? `?warehouse_id=${warehouseId}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/reports/low-stock${params}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get low stock report: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getMovementHistoryReport(params?: {
  date_from?: string;
  date_to?: string;
  product_id?: string;
  warehouse_id?: number;
  movement_type?: string;
}) {
  const queryParams = new URLSearchParams();
  if (params?.date_from) queryParams.append('date_from', params.date_from);
  if (params?.date_to) queryParams.append('date_to', params.date_to);
  if (params?.product_id) queryParams.append('product_id', params.product_id);
  if (params?.warehouse_id) queryParams.append('warehouse_id', String(params.warehouse_id));
  if (params?.movement_type) queryParams.append('movement_type', params.movement_type);
  
  const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/reports/movement-history${queryString}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get movement history report: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getStockValuationReport(warehouseId?: number) {
  const params = warehouseId ? `?warehouse_id=${warehouseId}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/reports/stock-valuation${params}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get stock valuation report: ${response.statusText}`);
  }
  
  return await response.json();
}


// ============================================================
// ANALYTICS API (For Dashboard Charts)
// ============================================================

export interface MovementTrendData {
  date: string;
  stock_in: number;
  stock_out: number;
  adjustments: number;
  net: number;
}

export interface CategoryStockData {
  name: string;
  quantity: number;
  value: number;
  items: number;
  percentage: number;
}

export interface WarehouseStockData {
  name: string;
  quantity: number;
  value: number;
  items: number;
  low_stock: number;
}

export interface TopProductData {
  product_id: string;
  name: string;
  sku?: string;
  quantity: number;
  value: number;
}

export interface InventoryHealthData {
  health_score: number;
  in_stock_pct: number;
  low_stock_pct: number;
  out_of_stock_pct: number;
  optimal_pct: number;
  details: {
    in_stock: number;
    low_stock: number;
    out_of_stock: number;
    optimal: number;
    total: number;
  };
}

export interface AlertsSummary {
  low_stock: number;
  out_of_stock: number;
  overstock: number;
  expiring_soon: number;
  total: number;
}

export async function getMovementTrends(days: number = 30, warehouseId?: number): Promise<{period_days: number; data: MovementTrendData[]}> {
  const params = new URLSearchParams();
  params.append('days', String(days));
  if (warehouseId) params.append('warehouse_id', String(warehouseId));
  
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/analytics/movement-trends?${params.toString()}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get movement trends: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getStockByCategory(warehouseId?: number): Promise<{data: CategoryStockData[]; total_value: number}> {
  const params = warehouseId ? `?warehouse_id=${warehouseId}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/analytics/stock-by-category${params}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get stock by category: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getStockByWarehouse(): Promise<{data: WarehouseStockData[]}> {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/analytics/stock-by-warehouse`);
  
  if (!response.ok) {
    throw new Error(`Failed to get stock by warehouse: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getTopProducts(limit: number = 10, by: 'value' | 'quantity' = 'value', warehouseId?: number): Promise<{data: TopProductData[]; sorted_by: string}> {
  const params = new URLSearchParams();
  params.append('limit', String(limit));
  params.append('by', by);
  if (warehouseId) params.append('warehouse_id', String(warehouseId));
  
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/analytics/top-products?${params.toString()}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get top products: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getAlertsSummary(): Promise<AlertsSummary> {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/analytics/alerts-summary`);
  
  if (!response.ok) {
    throw new Error(`Failed to get alerts summary: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function getInventoryHealth(warehouseId?: number): Promise<InventoryHealthData> {
  const params = warehouseId ? `?warehouse_id=${warehouseId}` : '';
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/analytics/inventory-health${params}`);
  
  if (!response.ok) {
    throw new Error(`Failed to get inventory health: ${response.statusText}`);
  }
  
  return await response.json();
}

export async function acknowledgeAlert(id: number, acknowledgedBy?: string) {
  const response = await fetch(`${API_BASE_URL}/api/v1/inventory/alerts/${id}/acknowledge`, {
    method: 'POST',
  });

  if (!response.ok) {
    throw new Error('Failed to acknowledge alert');
  }

  return response.json();
}
