import { validateSlug } from "../schema/portfolio";

/**
 * Auth configuration and post-auth destination helpers shared by
 * middleware, auth pages, and the dashboard entry point.
 */
export interface ClerkRuntimeLike {
  runtime?: { env?: Partial<Env> };
  env?: Partial<Env>;
}

type EnvRecord = Record<string, unknown>;

const PUBLISHABLE_KEY = "PUBLIC_CLERK_PUBLISHABLE_KEY";
const SECRET_KEY = "CLERK_SECRET_KEY";

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function metaEnvValue(name: string, metaEnv?: EnvRecord): string | undefined {
  const env = metaEnv ?? (import.meta.env as unknown as EnvRecord);
  return nonEmptyString(env?.[name]);
}

export function getClerkKey(
  locals: ClerkRuntimeLike | undefined,
  name: typeof PUBLISHABLE_KEY | typeof SECRET_KEY,
  metaEnv?: EnvRecord,
): string | undefined {
  const runtimeEnv = locals?.runtime?.env ?? locals?.env;
  return nonEmptyString(runtimeEnv?.[name]) ?? metaEnvValue(name, metaEnv);
}

/**
 * Clerk is usable only when both the publishable key (client UI) and the
 * secret key (server session verification) are present. Checking only one
 * produces either an empty widget or a sign-in redirect loop.
 */
export function isClerkConfigured(
  locals: ClerkRuntimeLike | undefined,
  metaEnv?: EnvRecord,
): boolean {
  return Boolean(
    getClerkKey(locals, PUBLISHABLE_KEY, metaEnv) &&
      getClerkKey(locals, SECRET_KEY, metaEnv),
  );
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
 * 1. explicit same-origin redirect_url (e.g. /dashboard?onboarding=claim)
 * 2. /wizard?handle=<slug> when a valid handle came from the marketing claim box
 * 3. fallback (/dashboard by default)
 */
export function resolvePostAuthRedirect(
  search: URLSearchParams | string,
  origin?: string,
  fallback = "/dashboard",
): string {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const explicit = sanitizeAuthRedirectUrl(params.get("redirect_url"), origin);
  if (explicit) return explicit;
  const handle = parseAuthHandle(params.get("handle"));
  if (handle) return `/wizard?handle=${encodeURIComponent(handle)}`;
  return fallback;
}
