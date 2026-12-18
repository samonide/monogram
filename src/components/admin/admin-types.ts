import type { AdminIconName } from "./AdminIcon";

export type AdminView = "overview" | "clients" | "orders" | "analytics" | "operations" | "inquiries";

export interface AdminNavItem {
  id: AdminView;
  label: string;
  icon: AdminIconName;
  count?: number;
  title?: string;
}

export function parseAdminView(raw: string | null | undefined): AdminView {
  return raw === "clients" ||
    raw === "orders" ||
    raw === "analytics" ||
    raw === "operations" ||
    raw === "inquiries"
    ? raw
    : "overview";
}
