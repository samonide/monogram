import { validateSlug } from "./schema/portfolio";

/** Restrict post-sign-in destinations to same-origin dashboard paths. */
export function safeRedirectPath(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw) return fallback;
  let decoded = raw;
  try { decoded = decodeURIComponent(raw); } catch { return fallback; }
  if (!decoded.startsWith("/") || decoded.startsWith("//") || decoded.includes("\\")) return fallback;
  if (decoded.startsWith("/sign-in") || decoded.startsWith("/sign-up")) return fallback;
  try {
    const base = "https://monogram.invalid";
    const resolved = new URL(decoded, base);
    if (resolved.origin !== base) return fallback;
    return resolved.pathname + resolved.search;
  } catch { return fallback; }
}

export function buildSignInHref(redirectPath: string | null | undefined): string {
  const target = safeRedirectPath(redirectPath ?? "/dashboard");
  return "/sign-in?redirect_url=" + encodeURIComponent(target);
}

export function buildSignUpHref(input: { theme?: string | null; handle?: string | null; redirect?: string | null } = {}): string {
  const params = new URLSearchParams();
  if (input.theme) params.set("theme", input.theme);
  if (input.handle && input.handle.trim()) params.set("handle", input.handle.trim().toLowerCase());
  if (input.redirect) params.set("redirect_url", safeRedirectPath(input.redirect));
  const q = params.toString();
  return "/sign-up" + (q ? "?" + q : "");
}

export interface HandleSuggestion { slug: string; available: boolean }

export async function fetchHandleSuggestions(
  handle: string,
  fetcher: typeof fetch = fetch,
): Promise<HandleSuggestion[]> {
  const base = handle.trim().toLowerCase();
  if (!base) return [];
  const candidates = [base + "-2", base + "-1", base + "-md", base + "-hq", base + "-me"].filter(
    (c) => validateSlug(c).ok,
  );
  const results: HandleSuggestion[] = [];
  for (const slug of candidates) {
    try {
      const res = await fetcher("/api/slugs/check?slug=" + encodeURIComponent(slug));
      const data = await res.json() as { available?: boolean };
      if (data.available) results.push({ slug, available: true });
      if (results.length >= 3) break;
    } catch { /* ignore suggestion failures */ }
  }
  return results;
}

export function mapOAuthError(code: string | null | undefined): string | null {
  if (!code) return null;
  switch (code) {
    case "access_denied": return "Sign-in was cancelled. Try again when you are ready.";
    case "email_exists": return "That email already has an account. Log in instead.";
    case "provider_unavailable":
    case "oauth_callback_error":
      return "That sign-in option did not complete. Try again or use email.";
    default: return "Sign-in could not be completed. Try again or use email.";
  }
}
