export type AdminView = "overview" | "clients" | "orders" | "analytics" | "operations" | "inquiries";

export function parseAdminView(raw: string | null | undefined): AdminView {
  return raw === "clients" ||
    raw === "orders" ||
    raw === "analytics" ||
    raw === "operations" ||
    raw === "inquiries"
    ? raw
    : "overview";
}
