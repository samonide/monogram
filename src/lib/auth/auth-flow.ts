import { validateSlug } from "../schema/portfolio";

/**
 * Post-auth destination helpers shared by auth pages, auth API routes,
 * and the dashboard entry point.
 */

/** Same-origin check for state-changing auth POSTs (CSRF defense). */
export function isTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

/**
 * Accept only same-origin relative paths for post-auth redirects.
 * Rejects protocol-relative URLs, backslashes, control characters, and
 * cross-origin absolute URLs; returns the normalized path + query + hash.
 */
export function sanitizeAuthRedirectUrl(
  raw: string | null | undefined,
  origin?: string,
): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || /[\u0000-\u001f\u007f]/.test(value) || value.includes("\\")) return null;
  try {
    if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith("//")) {
      if (!origin || !/^https?:\/\//i.test(value)) return null;
      const parsed = new URL(value);
      if (parsed.origin !== origin) return null;
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    if (!value.startsWith("/")) return null;
    const parsed = new URL(value, "https://monogram.invalid");
    if (parsed.origin !== "https://monogram.invalid") return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function parseAuthHandle(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const result = validateSlug(raw);
  return result.ok ? result.slug : null;
}

/**
 * Pick the safe post-auth destination:
 * 1. explicit same-origin redirect_url or next param (e.g. /dashboard?onboarding=claim)
 *    - When explicitly targeting /dashboard/editor AND a valid handle is present,
 *      bounce through /dashboard?onboarding=1&handle=<slug>&next=/dashboard/editor
 *      so the browser draft-claim handshake runs before the editor opens.
 * 2. /dashboard?onboarding=1&handle=<slug> when a valid handle came from the
 *    marketing claim box, so the signed-in dashboard starts its setup modal
 * 3. fallback (/dashboard by default)
 */
export function resolvePostAuthRedirect(
  search: URLSearchParams | string,
  origin?: string,
  fallback = "/dashboard",
): string {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const explicit = sanitizeAuthRedirectUrl(params.get("redirect_url") ?? params.get("next"), origin);
  const handle = parseAuthHandle(params.get("handle"));
  if (explicit === "/dashboard/editor" && handle) {
    return `/dashboard?onboarding=1&handle=${encodeURIComponent(handle)}&next=${encodeURIComponent("/dashboard/editor")}`;
  }
  if (explicit) return explicit;
  if (handle) {
    return `/dashboard?onboarding=1&handle=${encodeURIComponent(handle)}`;
  }
  return fallback;
}
