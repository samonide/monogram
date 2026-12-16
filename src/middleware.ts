import { defineMiddleware } from "astro:middleware";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import {
  resolveTenantByHost,
  resolveTenantBySlug,
  type TenantResolution,
} from "./lib/cache/tenant-resolver";
import * as schema from "./lib/db/schema";
import { D1DomainRepo } from "./lib/repos/d1-domain-repo";
import { D1PortfolioRepo } from "./lib/repos/d1-portfolio-repo";
import { KvCacheStore } from "./lib/repos/kv-cache-store";
import { classifyHost, DEFAULT_APP_HOST } from "./lib/routing/host";

/**
 * Host-first middleware (DESIGN.md §3).
 *
 * 1. classifyHost runs FIRST. Tenant hosts (subdomain / custom domain)
 *    and invalid hosts short-circuit before Clerk is ever invoked, so
 *    they never touch Clerk SDK code paths.
 * 2. App hosts: www → apex 301, direct /tenant blocked, then — only
 *    for protected routes — Clerk middleware runs (lazily imported,
 *    app plane only) and unauthenticated requests fail closed:
 *    `/api/*` → 401 JSON, `/dashboard/*` → redirect to /sign-in.
 * 3. Tenant hosts are GET/HEAD-only, serve `/robots.txt`, 404 every
 *    other path, resolve via the KV+D1 read-through cache, and rewrite
 *    `/` to `/tenant`. Tenant HTML is stripped of any injected client
 *    `<script>` tags so it stays 100% zero-JS even with the Clerk
 *    integration's global page script present on app pages.
 */

interface CloudflareRuntime {
  env?: Partial<Env>;
  ctx?: {
    waitUntil?: (promise: Promise<unknown>) => void;
  };
}

type MiddlewareContextLike = {
  request: Request;
  locals: App.Locals;
};

type MiddlewareNext = (target?: string) => Promise<Response>;

export type ClerkDecisionHandler = (input: {
  userId: string | null;
  next: MiddlewareNext;
}) => Promise<Response> | Response;

export type ClerkMiddlewareRunner = (
  context: MiddlewareContextLike,
  next: MiddlewareNext,
  handler: ClerkDecisionHandler,
) => Promise<Response>;

export interface MiddlewareDeps {
  runClerkMiddleware?: ClerkMiddlewareRunner;
}

function runtimeOf(locals: App.Locals): CloudflareRuntime {
  return (locals as App.Locals & { runtime?: CloudflareRuntime }).runtime ?? {};
}

function tenantNotFound(host: string): TenantResolution {
  return { status: "not_found", source: "d1", hostname: host };
}

function normalizePathname(rawPathname: string): string {
  let decoded = rawPathname;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    // Malformed percent-encoding stays as-is so it never matches "/" or "/robots.txt".
  }
  return decoded.replace(/\/{2,}/g, "/");
}

function isInternalTenantTarget(pathname: string): boolean {
  return (
    pathname === "/tenant" ||
    pathname.startsWith("/tenant/") ||
    pathname === "/_tenant" ||
    pathname.startsWith("/_tenant/")
  );
}

// ---------------------------------------------------------------------------
// App-plane auth (protected routes only; tenant plane never reaches this)
// ---------------------------------------------------------------------------

/**
 * Protected app-plane prefixes. `/api/billing` covers checkout + portal
 * (Clerk auth required). `/api/webhooks/billing` is deliberately NOT
 * listed: provider webhooks are authenticated by signature verification
 * in the handler, not by a Clerk session, so they bypass Clerk entirely.
 */
const PROTECTED_PREFIXES = ["/dashboard", "/api/portfolio", "/api/media", "/api/domains", "/api/billing"] as const;

/** `/dashboard(.*)`, `/api/portfolio(.*)`, `/api/media(.*)`, `/api/domains(.*)`, `/api/billing(.*)` — segment-aware. */
export function isProtectedAppRoute(pathname: string): boolean {
  const path = normalizePathname(pathname);
  return PROTECTED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

/**
 * Owner inbox routes under /api/inquiries. The POST collection endpoint is
 * public (tenant forms post cross-origin), while GET/PATCH/DELETE need Clerk
 * session context populated into locals.auth. They are therefore not in
 * PROTECTED_PREFIXES (which would 401 the public POST); middleware runs Clerk
 * for non-POST requests on this prefix and the route handlers enforce 401.
 */
export function isOwnerInquiryRoute(pathname: string): boolean {
  const path = normalizePathname(pathname);
  return path === "/api/inquiries" || path.startsWith("/api/inquiries/");
}

export type ProtectedAccessDecision =
  | { kind: "allow" }
  | { kind: "redirect"; location: string }
  | { kind: "unauthorized" };

export interface ProtectedAccessInput {
  pathname: string;
  search?: string;
  userId?: string | null;
  clerkConfigured?: boolean;
}

/**
 * Pure fail-closed decision for a protected app route. Unauthenticated
 * API requests always get 401 JSON semantics (never an HTML redirect);
 * page requests redirect to /sign-in preserving the return URL.
 */
export function decideProtectedAppAccess(input: ProtectedAccessInput): ProtectedAccessDecision {
  const pathname = normalizePathname(input.pathname);
  if (!isProtectedAppRoute(pathname)) return { kind: "allow" };
  if (input.userId) return { kind: "allow" };
  if (pathname === "/api" || pathname.startsWith("/api/")) return { kind: "unauthorized" };
  const returnTo = `${pathname}${input.search ?? ""}`;
  return {
    kind: "redirect",
    location: `/sign-in?redirect_url=${encodeURIComponent(returnTo)}`,
  };
}

export function unauthorizedResponse(): Response {
  return Response.json(
    { error: "Unauthorized", code: "UNAUTHORIZED" },
    { status: 401 },
  );
}

export function signInRedirectResponse(requestUrl: string, pathname: string, search = ""): Response {
  const decision = decideProtectedAppAccess({ pathname, search });
  const path = decision.kind === "redirect" ? decision.location : "/sign-in";
  return Response.redirect(new URL(path, requestUrl).toString(), 302);
}

function envValue(runtime: CloudflareRuntime, name: "PUBLIC_CLERK_PUBLISHABLE_KEY" | "CLERK_SECRET_KEY"): string | undefined {
  const fromRuntime = runtime.env?.[name];
  if (fromRuntime) return fromRuntime;
  const meta = import.meta.env as unknown as Record<string, unknown> | undefined;
  const fromMeta = meta?.[name];
  return typeof fromMeta === "string" && fromMeta ? fromMeta : undefined;
}

/** Both Clerk keys must be present before Clerk middleware is invoked. */
export function isClerkConfigured(runtime: CloudflareRuntime): boolean {
  return Boolean(
    envValue(runtime, "PUBLIC_CLERK_PUBLISHABLE_KEY") &&
      envValue(runtime, "CLERK_SECRET_KEY"),
  );
}

async function respondProtected(
  context: MiddlewareContextLike,
  next: MiddlewareNext,
  userId: string | null,
): Promise<Response> {
  const url = new URL(context.request.url);
  const decision = decideProtectedAppAccess({
    pathname: url.pathname,
    search: url.search,
    userId,
  });
  if (decision.kind === "allow") return next();
  if (decision.kind === "unauthorized") return unauthorizedResponse();
  return Response.redirect(new URL(decision.location, context.request.url).toString(), 302);
}

/**
 * Default Clerk runner: lazily imports `@clerk/astro/server` so tenant
 * (and public app) requests never load/invoke Clerk server code, then
 * delegates the allow/deny decision to `handler` with the verified
 * `auth().userId`.
 */
const defaultRunClerkMiddleware: ClerkMiddlewareRunner = async (context, next, handler) => {
  const { clerkMiddleware } = await import("@clerk/astro/server");
  const middleware = clerkMiddleware(async (auth) => {
    let userId: string | null = null;
    try {
      userId = auth().userId ?? null;
    } catch {
      userId = null;
    }
    return handler({ userId, next });
  });
  return (await middleware(context as never, next as never)) as Response;
};

// ---------------------------------------------------------------------------
// Zero-JS tenant guarantee
// ---------------------------------------------------------------------------

/**
 * Strip client `<script>` tags (and Clerk script preloads) from tenant
 * HTML, preserving only JSON-LD and the inline
 * `data-tenant-interactive` progressive-enhancement script (no `src=`).
 * Everything else — Clerk's global page script included — is stripped.
 * Non-HTML responses pass through untouched.
 */
export type SecurityHeaderPlane = "app" | "tenant";

/**
 * Security headers (Phase 6): app-plane responses also get
 * `X-Frame-Options: DENY`; tenant responses get only the first two
 * (tenant pages may be framed by their owners).
 */
export function withSecurityHeaders(
  response: Response,
  plane: SecurityHeaderPlane,
  options?: { allowFraming?: boolean },
): Response {
  const apply = (target: Headers) => {
    target.set("X-Content-Type-Options", "nosniff");
    target.set("Referrer-Policy", "strict-origin-when-cross-origin");
    if (plane === "app" && !options?.allowFraming) {
      target.set("X-Frame-Options", "DENY");
    }
  };
  try {
    apply(response.headers);
    return response;
  } catch {
    const headers = new Headers(response.headers);
    apply(headers);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
}

export const applySecurityHeaders = withSecurityHeaders;

export async function stripTenantScriptTags(response: Response): Promise<Response> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) return response;
  const html = await response.text();
  const isJsonLd = (attrs: string) =>
    /\btype\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json\b)/i.test(
      attrs,
    );
  // Trusted progressive enhancement: inline-only tenant script. Any `src=`
  // on the opening tag rejects it, so external/module scripts stay stripped.
  const isTenantInteractive = (attrs: string) =>
    /\bdata-tenant-interactive\b/.test(attrs) && !/\bsrc\s*=/.test(attrs);
  const isAllowed = (attrs: string) => isJsonLd(attrs) || isTenantInteractive(attrs);
  const cleaned = html
    .replace(/<script\b([^>]*)\/>/gi, (full, attrs: string) => (isAllowed(attrs) ? full : ""))
    .replace(/<script\b([^>]*)>[\s\S]*?<\/script\s*>/gi, (full, attrs: string) =>
      isAllowed(attrs) ? full : "",
    )
    .replace(/<link\b[^>]*\bas\s*=\s*["']?script["']?[^>]*>/gi, "");
  if (cleaned === html) return new Response(html, response);
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(cleaned, { status: response.status, statusText: response.statusText, headers });
}

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

export function createOnRequest(deps: MiddlewareDeps = {}) {
  const runClerkMiddleware = deps.runClerkMiddleware ?? defaultRunClerkMiddleware;

  return defineMiddleware(async (context, next) => {
    const middlewareContext = context as unknown as MiddlewareContextLike;
    const middlewareNext = next as unknown as MiddlewareNext;
    const runtime = runtimeOf(middlewareContext.locals);
    const appHost =
      runtime.env?.APP_HOST?.trim().toLowerCase().replace(/\.$/, "") || DEFAULT_APP_HOST;
    // INVARIANT: host classification runs FIRST, before any Clerk code.
    const classification = classifyHost(context.request.headers.get("host"), appHost);
    const requestUrl = new URL(context.request.url);
    const pathname = normalizePathname(requestUrl.pathname);
    const allowFraming =
      classification.host === "localhost" ||
      classification.host === "127.0.0.1" ||
      classification.host === "::1" ||
      classification.host.endsWith(".run.app");

    // --- App plane ---------------------------------------------------------
    if (classification.kind === "app") {
      if (classification.canonicalRedirect) {
        const url = new URL(context.request.url);
        url.protocol = "https:";
        url.host = new URL(classification.canonicalRedirect).host;
        return withSecurityHeaders(Response.redirect(url.toString(), 301), "app", { allowFraming });
      }
      if (isInternalTenantTarget(pathname)) {
        return withSecurityHeaders(new Response("Not Found", { status: 404 }), "app", { allowFraming });
      }
      // Path-based public portfolios on the single Pages host: GET/HEAD
      // /p/<slug> (optional trailing slash). Handled before any auth/Clerk.
      if (pathname === "/p" || pathname.startsWith("/p/")) {
        if (context.request.method !== "GET" && context.request.method !== "HEAD") {
          return withSecurityHeaders(new Response("Method Not Allowed", {
            status: 405,
            headers: { Allow: "GET, HEAD" },
          }), "tenant");
        }
        const match = pathname.match(/^\/p\/([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\/?$/);
        if (!match) {
          return withSecurityHeaders(new Response("Not Found", { status: 404 }), "tenant");
        }
        const slug = match[1];
        const host = classification.host;
        const env = runtime.env;
        let resolution: TenantResolution = { status: "not_found", source: "d1", hostname: host, slug };
        if (env?.DB && env?.KV) {
          try {
            const db = drizzle(env.DB as D1Database) as unknown as DrizzleD1Database<typeof schema>;
            const waitUntil = runtime.ctx?.waitUntil?.bind(runtime.ctx);
            const portfolioRepo = new D1PortfolioRepo(db);
            resolution = await resolveTenantBySlug({
              slug,
              cache: new KvCacheStore(env.KV as KVNamespace),
              portfolioRepo,
              userRepo: portfolioRepo,
              domainRepo: new D1DomainRepo(db),
              appHost,
              waitUntil,
            });
          } catch {
            resolution = { status: "not_found", source: "d1", hostname: host, slug };
          }
        }
        if (resolution.status === "found") {
          resolution = { ...resolution, canonicalUrl: `${requestUrl.origin}/p/${slug}` };
        }
        middlewareContext.locals.tenant = resolution;
        const tenantResponse = await next(`/tenant${requestUrl.search}`);
        return withSecurityHeaders(await stripTenantScriptTags(tenantResponse), "tenant");
      }
      if (isProtectedAppRoute(pathname)) {
        // Fail closed when Clerk is not configured (local dry-run /
        // unconfigured dev): never crash, never allow through.
        if (!isClerkConfigured(runtime)) {
          return withSecurityHeaders(
            await respondProtected(middlewareContext, middlewareNext, null),
            "app",
            { allowFraming },
          );
        }
        try {
          return withSecurityHeaders(
            await runClerkMiddleware(middlewareContext, middlewareNext, ({ userId, next: innerNext }) =>
              respondProtected(middlewareContext, innerNext, userId),
            ),
            "app",
            { allowFraming },
          );
        } catch {
          return withSecurityHeaders(
            await respondProtected(middlewareContext, middlewareNext, null),
            "app",
            { allowFraming },
          );
        }
      }
      if (isOwnerInquiryRoute(pathname) && context.request.method !== "POST") {
        if (!isClerkConfigured(runtime)) {
          return withSecurityHeaders(await next(), "app", { allowFraming });
        }
        try {
          return withSecurityHeaders(
            await runClerkMiddleware(middlewareContext, middlewareNext, ({ next: innerNext }) =>
              innerNext(),
            ),
            "app",
            { allowFraming },
          );
        } catch {
          return withSecurityHeaders(await next(), "app", { allowFraming });
        }
      }
      return withSecurityHeaders(await next(), "app", { allowFraming });
    }

    if (classification.kind === "invalid") {
      return withSecurityHeaders(new Response("Invalid host", { status: 400 }), "tenant");
    }

    // --- Tenant plane (subdomain / custom domain) --------------------------
    // Short-circuit: Clerk middleware is never invoked past this point.
    const host = classification.host;

    if (context.request.method !== "GET" && context.request.method !== "HEAD") {
      return withSecurityHeaders(new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      }), "tenant");
    }

    if (pathname === "/robots.txt") {
      const body = context.request.method === "HEAD" ? "" : "User-agent: *\nAllow: /\n";
      return withSecurityHeaders(new Response(body, {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      }), "tenant");
    }

    if (pathname !== "/") {
      return withSecurityHeaders(new Response("Not Found", { status: 404 }), "tenant");
    }

    const env = runtime.env;
    let resolution: TenantResolution = tenantNotFound(host);
    if (env?.DB && env?.KV) {
      try {
        const db = drizzle(env.DB as D1Database) as unknown as DrizzleD1Database<typeof schema>;
        const waitUntil = runtime.ctx?.waitUntil?.bind(runtime.ctx);
        // D1PortfolioRepo implements UserRepo too — one instance, both roles.
        const portfolioRepo = new D1PortfolioRepo(db);
        resolution = await resolveTenantByHost({
          hostname: host,
          cache: new KvCacheStore(env.KV as KVNamespace),
          portfolioRepo,
          userRepo: portfolioRepo,
          domainRepo: new D1DomainRepo(db),
          appHost,
          waitUntil,
        });
      } catch {
        resolution = tenantNotFound(host);
      }
    }

    middlewareContext.locals.tenant = resolution;
    // Payload rewrite via next(): renders /tenant in this same render
    // context (locals preserved) without re-running middleware, which
    // would 404 on the non-root "/tenant" pathname. (context.rewrite()
    // re-enters middleware and hits exactly that rule.)
    // Preserve the full query string so tenant query params (inquiry=sent,
    // inquiry=error&token, inquiry=rate, UTM params) reach _tenant.astro.
    const tenantResponse = await next(`/tenant${requestUrl.search}`);
    return withSecurityHeaders(await stripTenantScriptTags(tenantResponse), "tenant");
  });
}

export const onRequest = createOnRequest();
