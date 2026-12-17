import {
  FREE_THEME_IDS,
  validateSlug,
  type Plan,
  type ThemeId,
} from "../schema/portfolio";
import { isNewThemeId } from "../schema/theme-migration";
import { sanitizeAuthRedirectUrl } from "../auth/auth-flow";
import { THEME_REGISTRY } from "../../themes/registry";

export type DashboardTab =
  | "overview"
  | "editor"
  | "inquiries"
  | "share"
  | "domains"
  | "billing"
  | "account";

export const DASHBOARD_TABS: ReadonlyArray<{
  id: DashboardTab;
  label: string;
  icon: string;
}> = [
  { id: "overview", label: "Overview", icon: "◫" },
  { id: "editor", label: "Editor", icon: "✎" },
  { id: "inquiries", label: "Inquiries", icon: "✉" },
  { id: "share", label: "Share", icon: "⌁" },
  { id: "domains", label: "Domains", icon: "◎" },
  { id: "billing", label: "Billing", icon: "◈" },
  { id: "account", label: "Account", icon: "◉" },
];

export const DASHBOARD_TAB_IDS = DASHBOARD_TABS.map((item) => item.id);

/** Normalize legacy/bookmarked tab ids; unknown values fall back to Overview. */
export function parseDashboardTab(raw: string | null | undefined): DashboardTab {
  if (raw === "subscription") return "billing";
  if (raw && (DASHBOARD_TAB_IDS as readonly string[]).includes(raw)) {
    return raw as DashboardTab;
  }
  return "overview";
}

export function isLegacyDashboardTab(raw: string | null | undefined): boolean {
  return raw === "subscription";
}

export type EditorSection =
  | "identity"
  | "about"
  | "highlights"
  | "work"
  | "services"
  | "credentials"
  | "contact";

export const EDITOR_SECTIONS: ReadonlyArray<{ id: EditorSection; label: string }> = [
  { id: "identity", label: "Identity" },
  { id: "about", label: "About" },
  { id: "highlights", label: "Highlights" },
  { id: "work", label: "Work" },
  { id: "services", label: "Services" },
  { id: "credentials", label: "Credentials" },
  { id: "contact", label: "Contact" },
];

export function parseEditorSection(raw: string | null | undefined): EditorSection {
  if (raw && EDITOR_SECTIONS.some((section) => section.id === raw)) {
    return raw as EditorSection;
  }
  return "identity";
}

export const SELECTED_THEME_STORAGE_KEY = "monogram:selected-theme";
export const PENDING_THEME_STORAGE_KEY = "monogram:pending-theme";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(kind: "session" | "local"): StorageLike | null {
  try {
    if (typeof window === "undefined") return null;
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

export function readSelectedTheme(storage?: StorageLike | null): ThemeId | null {
  const store = storage === undefined ? defaultStorage("session") : storage;
  if (!store) return null;
  try {
    const raw = store.getItem(SELECTED_THEME_STORAGE_KEY);
    return isNewThemeId(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeSelectedTheme(theme: ThemeId, storage?: StorageLike | null): void {
  const store = storage === undefined ? defaultStorage("session") : storage;
  if (!store) return;
  try {
    store.setItem(SELECTED_THEME_STORAGE_KEY, theme);
  } catch {
    // Storage unavailable: carry-on without persistence.
  }
}

export function readPendingTheme(storage?: StorageLike | null): ThemeId | null {
  const store = storage === undefined ? defaultStorage("local") : storage;
  if (!store) return null;
  try {
    const raw = store.getItem(PENDING_THEME_STORAGE_KEY);
    return isNewThemeId(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writePendingTheme(theme: ThemeId, storage?: StorageLike | null): void {
  const store = storage === undefined ? defaultStorage("local") : storage;
  if (!store) return;
  try {
    store.setItem(PENDING_THEME_STORAGE_KEY, theme);
  } catch {
    // Storage unavailable: keep the in-memory notice only.
  }
}

export function clearPendingTheme(storage?: StorageLike | null): void {
  const store = storage === undefined ? defaultStorage("local") : storage;
  if (!store) return;
  try {
    store.removeItem(PENDING_THEME_STORAGE_KEY);
  } catch {
    // Best effort.
  }
}

export interface SignUpContext {
  handle: string | null;
  theme: ThemeId | null;
  unknownTheme: string | null;
  plan: Plan | null;
  cycle: "monthly" | "annual" | null;
  redirectUrl: string | null;
}

/** Parse the sign-up parameter contract without accepting untrusted redirects. */
export function parseSignUpContext(
  search: URLSearchParams | string,
  origin?: string,
): SignUpContext {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const handleRaw = params.get("handle");
  const handle = handleRaw ? validateSlug(handleRaw) : null;
  const themeRaw = params.get("theme");
  const planRaw = params.get("plan");
  const cycleRaw = params.get("cycle");
  return {
    handle: handle?.ok ? handle.slug : null,
    theme: isNewThemeId(themeRaw) ? themeRaw : null,
    unknownTheme: themeRaw && !isNewThemeId(themeRaw) ? themeRaw : null,
    plan: planRaw === "pro" || planRaw === "free" ? planRaw : null,
    cycle: cycleRaw === "monthly" || cycleRaw === "annual" ? cycleRaw : null,
    redirectUrl: sanitizeAuthRedirectUrl(params.get("redirect_url"), origin),
  };
}

/**
 * Build the sign-up URL after an explicit theme choice on the Free path.
 * "field-notes" keeps the account moving on the free theme; "keep" removes
 * the Pro theme from the URL (the pending choice is stored separately).
 */
export function signUpThemeChoiceHref(
  search: URLSearchParams | string,
  choice: "field-notes" | "keep",
): string {
  const params = new URLSearchParams(typeof search === "string" ? search : search.toString());
  params.delete("cycle");
  params.set("plan", "free");
  if (choice === "field-notes") {
    params.set("theme", "field-notes");
  } else {
    params.delete("theme");
  }
  const query = params.toString();
  return `/sign-up${query ? `?${query}` : ""}`;
}

export function themeName(themeId: ThemeId): string {
  return THEME_REGISTRY[themeId]?.name ?? themeId;
}

export function isProTheme(themeId: ThemeId): boolean {
  return THEME_REGISTRY[themeId]?.tier === "pro";
}

/** Apply the Free-plan theme rule: Pro choice becomes a pending notice + Field Notes. */
export function resolveThemeForPlan(
  themeId: ThemeId | null | undefined,
  plan: Plan,
): { theme: ThemeId | null; pendingProTheme: ThemeId | null } {
  if (!themeId) return { theme: null, pendingProTheme: null };
  if (plan === "free" && !FREE_THEME_IDS.includes(themeId)) {
    return { theme: "field-notes", pendingProTheme: themeId };
  }
  return { theme: themeId, pendingProTheme: null };
}

export function pendingProNotice(themeId: ThemeId): string {
  return `${themeName(themeId)} is saved for when Pro launches. Your page will start on Field Notes.`;
}

/**
 * Build the post-auth dashboard target carrying handle/theme/plan/cycle.
 * Explicit non-dashboard redirect_url targets are preserved untouched.
 */
export function buildSignUpDestination(
  context: SignUpContext,
  fallback = "/dashboard?tab=overview",
): string {
  const target = context.redirectUrl ?? fallback;
  if (!target.startsWith("/dashboard")) return target;
  const url = new URL(target, "https://monogram.invalid");
  if (url.pathname !== "/dashboard") return target;
  if (!url.searchParams.has("tab")) url.searchParams.set("tab", "overview");
  if (context.handle) url.searchParams.set("handle", context.handle);
  if (context.theme) url.searchParams.set("theme", context.theme);
  if (context.plan) url.searchParams.set("plan", context.plan);
  if (context.cycle) url.searchParams.set("cycle", context.cycle);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function formatDraftDate(iso: string | undefined): string {
  if (!iso) return "your last visit";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "your last visit";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function formatRelativeTime(iso: string | Date | null | undefined, now = Date.now()): string {
  if (!iso) return "Not published yet";
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return "Not published yet";
  const diff = Math.max(0, now - date.getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Saved just now";
  if (minutes < 60) return `Saved ${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Saved ${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `Saved ${days} day${days === 1 ? "" : "s"} ago`;
  return `Saved ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
}

export function suggestHandles(slug: string): string[] {
  const base = slug.trim().toLowerCase() || "your-name";
  const suggestions = [`${base}-md`, `${base}-1`, `${base}-page`];
  return suggestions.filter((item) => validateSlug(item).ok && item !== base);
}
