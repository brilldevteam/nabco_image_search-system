import type { AuthUser } from "@/lib/auth";

export interface SystemRole {
  code: string;
  name: string;
  description?: string;
  permissions: string[];
}

export interface AuditEntry {
  id: number;
  actor_name: string;
  action: string;
  target_type: string;
  target_id?: string;
  details: Record<string, unknown>;
  created_at: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/backend-api/api/v1${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || "The request could not be completed");
  }
  return data as T;
}

export const adminApi = {
  users: () => request<{ users: AuthUser[] }>("/users"),
  roles: () => request<{ roles: SystemRole[] }>("/users/roles"),
  audit: (limit = 20) => request<{ logs: AuditEntry[] }>(`/users/audit?limit=${limit}`),
  createUser: (payload: object) =>
    request<{ user: AuthUser }>("/users", { method: "POST", body: JSON.stringify(payload) }),
  updateStatus: (id: string, is_active: boolean) =>
    request(`/users/${id}/status`, {
      method: "PUT",
      body: JSON.stringify({ is_active }),
    }),
  updateRoles: (id: string, role_codes: string[]) =>
    request<{ user: AuthUser }>(`/users/${id}/roles`, {
      method: "PUT",
      body: JSON.stringify({ role_codes }),
    }),
  resetPassword: (id: string, temporary_password: string) =>
    request(`/users/${id}/reset-password`, {
      method: "POST",
      body: JSON.stringify({ temporary_password }),
    }),
  inventorySummary: () => request<Record<string, any>>("/inventory/dashboard/summary"),
  recentMovements: () => request<Record<string, any>>("/inventory/movements?limit=6"),
  alerts: () => request<Record<string, any>>("/inventory/alerts?limit=6&is_resolved=false"),
  purchaseOrders: () => request<Record<string, any>>("/inventory/purchase-orders?limit=6"),
};
