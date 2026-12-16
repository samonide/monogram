import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "../db/schema";
import {
  createCloudflareSaasClient,
  type CloudflareSaasClient,
} from "../cloudflare/saas";
import { D1DomainRepo } from "../repos/d1-domain-repo";
import { D1InquiryRepo } from "../repos/d1-inquiry-repo";
import { D1PortfolioRepo } from "../repos/d1-portfolio-repo";
import { DEFAULT_APP_HOST } from "../routing/host";
import { KvCacheStore } from "../repos/kv-cache-store";
import { PolarBillingGateway } from "../repos/polar-billing-gateway";
import { StubBillingGateway } from "../repos/stub-billing-gateway";
import type { BillingGateway } from "../repos/types";
import { DEFAULT_R2_BUCKET_NAME } from "../repos/r2-media-store";
import type { BillingServiceDeps } from "./billing-service";
import type { DomainServiceDeps } from "./domain-service";
import type { InquiryServiceDeps } from "./inquiry-service";
import { KvInquiryDraftStore, KvInquiryRateLimiter, MemoryInquiryRateLimiter } from "./kv-inquiry-store";
import type { MediaServiceDeps, R2PresignConfig } from "./media-service";
import type { PortfolioServiceDeps, AuthenticatedUserInput } from "./portfolio-service";

/**
 * Cloudflare-runtime glue for the portfolio API routes: builds repo
 * deps from `locals.runtime.env` and extracts the authenticated user
 * (set by Clerk middleware on the app plane) from `locals.auth`.
 */

interface RuntimeLocals {
  runtime?: { env?: Partial<Env> };
  auth?: App.Locals["auth"];
  currentUser?: App.Locals["currentUser"];
}

export function buildPortfolioServiceDeps(locals: App.Locals): PortfolioServiceDeps | null {
  const env = (locals as RuntimeLocals).runtime?.env;
  if (!env?.DB || !env?.KV) return null;
  try {
    const db = drizzle(env.DB as D1Database) as unknown as DrizzleD1Database<typeof schema>;
    const portfolioRepo = new D1PortfolioRepo(db);
    return {
      userRepo: portfolioRepo,
      portfolioRepo,
      domainRepo: new D1DomainRepo(db),
      cache: new KvCacheStore(env.KV as KVNamespace),
      appHost: env.APP_HOST ?? DEFAULT_APP_HOST,
      assetsBaseUrl: getAssetsBaseUrl(env),
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Phase 5 env helpers: R2 presigning + Cloudflare for SaaS
// ---------------------------------------------------------------------------

type RuntimeEnv = Partial<Env>;

export function runtimeEnv(locals: App.Locals): RuntimeEnv {
  return (locals as RuntimeLocals).runtime?.env ?? {};
}

/** App host (`APP_HOST`), defaulting to `monogram-cv.pages.dev`. */
export function getAppHost(env: RuntimeEnv): string {
  return env.APP_HOST?.trim().toLowerCase().replace(/\.$/, "") || DEFAULT_APP_HOST;
}

/** Public media/CDN base (`ASSETS_BASE_URL`), default `https://<appHost>/media`. */
export function getAssetsBaseUrl(env: RuntimeEnv): string {
  const raw = env.ASSETS_BASE_URL?.trim();
  if (!raw) return `https://${getAppHost(env)}/media`;
  return raw.replace(/\/+$/, "");
}

export interface R2Config extends R2PresignConfig {
  bucketName: string;
  assetsBaseUrl: string;
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  configured: boolean;
}

/** R2 presign config from env (bucket defaults to `monogram-assets`). */
export function getR2Config(env: RuntimeEnv): R2Config {
  const accountId = env.R2_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName: env.R2_BUCKET_NAME?.trim() || DEFAULT_R2_BUCKET_NAME,
    assetsBaseUrl: getAssetsBaseUrl(env),
    configured: Boolean(accountId && accessKeyId && secretAccessKey),
  };
}

/**
 * True when `assetsBaseUrl` points at this Pages app's KV-backed /media
 * route. R2 presigned uploads cannot be served there, so uploads must stay
 * on the signed KV path or their publicUrl 404s.
 */
export function isAppMediaRouteBase(
  env: RuntimeEnv,
  assetsBaseUrl: string,
  requestOrigin?: string,
): boolean {
  const normalized = assetsBaseUrl.trim().replace(/\/+$/, "").toLowerCase();
  if (!normalized) return false;
  const candidates = [`https://${getAppHost(env)}/media`];
  if (requestOrigin) {
    try {
      candidates.push(`${new URL(requestOrigin).origin}/media`);
    } catch {
      // Ignore malformed request origins; APP_HOST still covers production.
    }
  }
  return candidates.some((candidate) => candidate.toLowerCase() === normalized);
}

/**
 * Media service deps from `locals.runtime.env`. Uses the signed KV upload
 * path when R2 is unconfigured, or when R2 is configured but ASSETS_BASE_URL
 * points at our own KV-backed /media route (where R2 objects are not served).
 */
export function buildMediaServiceDeps(
  locals: App.Locals,
  requestOrigin?: string,
): MediaServiceDeps {
  const env = runtimeEnv(locals);
  const config = getR2Config(env);
  const hasKv = Boolean(env.KV);
  const useR2 = config.configured && !isAppMediaRouteBase(env, config.assetsBaseUrl, requestOrigin);
  return {
    r2: useR2 ? config : null,
    bucketName: config.bucketName,
    assetsBaseUrl: config.assetsBaseUrl,
    ...(hasKv
      ? {
          kvFallback: {
            enabled: true,
            origin: requestOrigin ?? `https://${getAppHost(env)}`,
            signingSecret: env.CLERK_SECRET_KEY,
          },
        }
      : {}),
  };
}

export interface CloudflareConfig {
  apiToken: string;
  zoneId: string;
  configured: boolean;
}

/** Cloudflare for SaaS config (`CF_API_TOKEN` + `CF_ZONE_ID`) from env. */
export function getCloudflareConfig(env: RuntimeEnv): CloudflareConfig {
  const apiToken = env.CF_API_TOKEN?.trim() ?? "";
  const zoneId = env.CF_ZONE_ID?.trim() ?? "";
  return { apiToken, zoneId, configured: Boolean(apiToken && zoneId) };
}

/** SaaS client from env, or null when credentials are absent. */
export function buildCloudflareSaasClient(locals: App.Locals): CloudflareSaasClient | null {
  const config = getCloudflareConfig(runtimeEnv(locals));
  if (!config.configured) return null;
  try {
    return createCloudflareSaasClient({ apiToken: config.apiToken, zoneId: config.zoneId });
  } catch {
    return null;
  }
}

/** Domain service deps from env; null only when D1/KV bindings are missing. */
export function buildDomainServiceDeps(locals: App.Locals): DomainServiceDeps | null {
  const portfolioDeps = buildPortfolioServiceDeps(locals);
  if (!portfolioDeps) return null;
  return {
    userRepo: portfolioDeps.userRepo,
    portfolioRepo: portfolioDeps.portfolioRepo,
    domainRepo: portfolioDeps.domainRepo,
    cache: portfolioDeps.cache,
    saas: buildCloudflareSaasClient(locals),
    appHost: portfolioDeps.appHost,
  };
}

// ---------------------------------------------------------------------------
// Phase 6 env helpers: billing gateway selection
// ---------------------------------------------------------------------------

/**
 * Billing gateway from env: Polar when `BILLING_PROVIDER === "polar"`,
 * or when the provider is not explicitly `"stub"` and all Polar
 * credentials are configured; otherwise the local Stub gateway.
 */
function polarBillingConfigured(env: RuntimeEnv): boolean {
  return Boolean(
    env.POLAR_ACCESS_TOKEN?.trim() &&
      env.POLAR_PRO_PRODUCT_ID?.trim() &&
      env.POLAR_WEBHOOK_SECRET?.trim(),
  );
}

/**
 * True only when Polar access token, Pro product ID and webhook secret are
 * all set and `BILLING_PROVIDER` is not explicitly `"stub"`.
 */
export function isBillingConfigured(env: RuntimeEnv): boolean {
  const provider = env.BILLING_PROVIDER?.trim().toLowerCase();
  return provider !== "stub" && polarBillingConfigured(env);
}

/** True when Cloudflare for SaaS API token and zone ID are both set. */
export function isSaasConfigured(env: RuntimeEnv): boolean {
  return getCloudflareConfig(env).configured;
}

export function getBillingGateway(env: RuntimeEnv): BillingGateway {
  const provider = env.BILLING_PROVIDER?.trim().toLowerCase();
  const accessToken = env.POLAR_ACCESS_TOKEN?.trim() ?? "";
  const productId = env.POLAR_PRO_PRODUCT_ID?.trim() ?? "";
  const webhookSecret = env.POLAR_WEBHOOK_SECRET?.trim() ?? "";

  if (provider !== "stub" && polarBillingConfigured(env)) {
    return new PolarBillingGateway({
      accessToken,
      productId,
      webhookSecret,
      ...(env.POLAR_API_BASE_URL?.trim()
        ? { apiBaseUrl: env.POLAR_API_BASE_URL.trim() }
        : {}),
    });
  }
  return new StubBillingGateway();
}

/** Billing service deps from env; null only when D1/KV bindings are missing. */
export function buildBillingServiceDeps(locals: App.Locals): BillingServiceDeps | null {
  const portfolioDeps = buildPortfolioServiceDeps(locals);
  if (!portfolioDeps) return null;
  const env = runtimeEnv(locals);
  return {
    userRepo: portfolioDeps.userRepo,
    portfolioRepo: portfolioDeps.portfolioRepo,
    domainRepo: portfolioDeps.domainRepo,
    cache: portfolioDeps.cache,
    gateway: getBillingGateway(env),
    appHost: portfolioDeps.appHost,
  };
}

/** Clerk `currentUser()` email — only invoked by the service on first login. */
export function clerkEmailFetcher(locals: App.Locals): () => Promise<string | null> {
  return async () => {
    try {
      const currentUser = (locals as RuntimeLocals).currentUser;
      if (typeof currentUser !== "function") return null;
      const user = await currentUser();
      if (!user) return null;
      const primary = (user as { primaryEmailAddress?: { emailAddress?: string } | null })
        .primaryEmailAddress?.emailAddress;
      if (primary) return primary;
      const addresses = (user as { emailAddresses?: Array<{ emailAddress?: string }> })
        .emailAddresses;
      return addresses?.[0]?.emailAddress ?? null;
    } catch {
      return null;
    }
  };
}

export function authenticatedUser(locals: App.Locals): AuthenticatedUserInput | null {
  try {
    const auth = (locals as RuntimeLocals).auth;
    const userId = typeof auth === "function" ? auth().userId : null;
    if (!userId) return null;
    return { userId, email: clerkEmailFetcher(locals) };
  } catch {
    return null;
  }
}

export function unauthorizedJson(): Response {
  return Response.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
}

export function serviceUnavailableJson(): Response {
  return Response.json(
    { error: "Database not configured", code: "DB_NOT_CONFIGURED" },
    { status: 500 },
  );
}

export async function readJsonBody(request: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}

/**
 * Validate an optional billing `returnUrl`: absent → `/dashboard` on the
 * request origin; relative or same-origin absolute URLs are accepted
 * (normalized to an absolute href); anything cross-origin is rejected so
 * checkout/portal flows can never become an open redirect.
 */
export function resolveSameOriginReturnUrl(
  requestUrl: string,
  raw: unknown,
): { ok: true; returnUrl: string } | { ok: false } {
  const requestOrigin = new URL(requestUrl).origin;
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, returnUrl: new URL("/dashboard", requestOrigin).href };
  }
  if (typeof raw !== "string") return { ok: false };
  try {
    const resolved = new URL(raw, requestUrl);
    if (resolved.origin !== requestOrigin) return { ok: false };
    return { ok: true, returnUrl: resolved.href };
  } catch {
    return { ok: false };
  }
}

/** JSON body where an empty body counts as `{}` (optional-body POSTs). */
export async function readOptionalJsonBody(
  request: Request,
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false }> {
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false };
  }
  if (!text.trim()) return { ok: true, body: {} };
  try {
    const parsed: unknown = JSON.parse(text);
    if (!isRecord(parsed)) return { ok: false };
    return { ok: true, body: parsed };
  } catch {
    return { ok: false };
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// ---------------------------------------------------------------------------
// Inquiry plumbing (public tenant form → app-host POST /api/inquiries)
// ---------------------------------------------------------------------------

interface KvLike {
  get(key: string, type?: "text" | "json"): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

function domainHostsFromRepo(domainRepo: D1DomainRepo) {
  return async (portfolioId: string): Promise<string[]> => {
    try {
      const domain = await domainRepo.getByPortfolioId(portfolioId);
      if (domain && domain.status === "active" && domain.sslStatus === "active") {
        return [domain.hostname];
      }
    } catch {
      // Domain lookup is best-effort; the app host is always allowed.
    }
    return [];
  };
}

export function buildInquiryServiceDeps(locals: App.Locals): InquiryServiceDeps | null {
  const env = runtimeEnv(locals);
  if (!env.DB) return null;
  try {
    const db = drizzle(env.DB as D1Database) as unknown as DrizzleD1Database<typeof schema>;
    const portfolioRepo = new D1PortfolioRepo(db);
    const inquiryRepo = new D1InquiryRepo(db);
    const domainRepo = new D1DomainRepo(db);
    const kv = env.KV as unknown as KvLike | undefined;
    const appHost = getAppHost(env);
    return {
      portfolioRepo,
      inquiryRepo,
      rateLimiter: kv ? new KvInquiryRateLimiter(kv) : new MemoryInquiryRateLimiter(),
      draftStore: kv ? new KvInquiryDraftStore(kv) : undefined,
      appHost,
      isLocalHost: appHost === "localhost" || appHost === "127.0.0.1",
      domainHostsForPortfolio: domainHostsFromRepo(domainRepo),
    };
  } catch {
    return null;
  }
}

/** Authenticated owner inbox for Dashboard → Inquiries. */
export function buildOwnedInquiryService(
  locals: App.Locals,
): { portfolioRepo: D1PortfolioRepo; inquiryRepo: D1InquiryRepo; appHost: string } | null {
  const env = runtimeEnv(locals);
  if (!env.DB) return null;
  try {
    const db = drizzle(env.DB as D1Database) as unknown as DrizzleD1Database<typeof schema>;
    return {
      portfolioRepo: new D1PortfolioRepo(db),
      inquiryRepo: new D1InquiryRepo(db),
      appHost: getAppHost(env),
    };
  } catch {
    return null;
  }
}
