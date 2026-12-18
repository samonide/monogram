import {
  buildPortfolioUrl,
  buildTenantBaseUrl,
} from "../../lib/routing/host";
import type { AdminClientRecord } from "../../lib/admin/dashboard";
export { percentage as pct } from "../../lib/admin/percentage";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

function asDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Dates in the console are rendered in UTC so SSR and hydration agree. */
export function formatDate(value: string | null | undefined): string {
  const date = asDate(value);
  if (!date) return "—";
  return `${String(date.getUTCDate()).padStart(2, "0")} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function formatDateTime(value: string | null | undefined): string {
  const date = asDate(value);
  if (!date) return "—";
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${formatDate(value)} · ${hh}:${mm} UTC`;
}

export function formatDay(value: string): string {
  const date = asDate(`${value}T00:00:00.000Z`);
  if (!date) return value;
  return `${String(date.getUTCDate()).padStart(2, "0")} ${MONTHS[date.getUTCMonth()]}`;
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatDelta(current: number, previous: number): string {
  if (current === previous) return "No change";
  if (previous === 0) return current > 0 ? "New this period" : "No change";
  const change = Math.round(((current - previous) / previous) * 100);
  return `${change > 0 ? "+" : ""}${change}% vs prior 30d`;
}

export function siteUrlFor(client: AdminClientRecord, appHost: string): string | null {
  if (!client.portfolio?.isPublished) return null;
  if (client.domain && client.domain.status === "active" && client.domain.sslStatus === "active") {
    return buildTenantBaseUrl(client.domain.hostname);
  }
  return buildPortfolioUrl(client.portfolio.slug, appHost);
}

function csvCell(value: string | number): string {
  let text = String(value);
  // Spreadsheet apps evaluate cells starting with =, +, -, @, tab or CR as
  // formulas. Prefix those cells with a literal apostrophe before quoting.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function clientsToCsv(clients: AdminClientRecord[]): string {
  const header = [
    "Name",
    "Email",
    "Plan",
    "Subscription status",
    "Site state",
    "Slug",
    "Theme",
    "Custom domain",
    "Joined",
    "Password set",
  ];
  const rows = clients.map((client) => [
    client.displayName,
    client.email,
    client.plan,
    client.subscriptionStatus,
    client.siteState,
    client.portfolio?.slug ?? "",
    client.portfolio?.themeName ?? "",
    client.domain?.hostname ?? "",
    formatDate(client.createdAt),
    client.hasPassword ? "yes" : "no",
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function downloadClientCsv(clients: AdminClientRecord[], generatedAt: string): void {
  const csv = clientsToCsv(clients);
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `monogram-clients-${generatedAt.slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function copyText(value: string): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.clipboard) {
    return Promise.reject(new Error("Clipboard unavailable"));
  }
  return navigator.clipboard.writeText(value);
}
