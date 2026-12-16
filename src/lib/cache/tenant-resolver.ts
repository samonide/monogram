import type { PortfolioRecord } from "../db/schema";
import { DEFAULT_APP_HOST, normalizeHost } from "../routing/host";
import { TOMBSTONE_TTL_SECONDS } from "../repos/kv-cache-store";
import {
  DEFAULT_THEME_ID,
  FREE_THEME_IDS,
  PortfolioSchemaV1,
  enforcePlanEntitlements,
  type Plan,
  type PortfolioSchemaV1 as PortfolioProfile,
  type ThemeId,
} from "../schema/portfolio";
import { migrateProfileTheme } from "../schema/theme-migration";
import type {
  CacheStore,
  DomainRepo,
  PortfolioRepo,
  PublishedSitePayload,
  UserRepo,
} from "../repos/types";

/**
 * KV + D1 read-through tenant resolver (DESIGN.md §3):
 *
 *   KV hit (published)  → render immediately, D1 untouched
 *   KV hit (tombstone)  → branded 404, D1 untouched
 *   KV miss             → D1 lookup (slug or active domain); published
 *                         rows backfill KV via waitUntil, missing /
 *                         unpublished rows write a 60s tombstone.
 */

export type TenantResolution =
  | {
      status: "found";
      source: "kv" | "d1";
      hostname: string;
      slug: string;
      portfolioId?: string;
      profile: PortfolioProfile;
      payload: PublishedSitePayload;
      /** Server-derived plan (users.plan); "free" when unknown/legacy. */
      plan: Plan;
      /** Server-derived: Pro may hide, Free with tampered flag still shows. */
      showBadge: boolean;
      /** Free plan + Pro theme in profile → clamped to Precision Index. */
      effectiveThemeId: ThemeId;
      /** Canonical public URL when resolved on the path-based Pages host. */
      canonicalUrl?: string;
    }
  | {
      status: "not_found";
      source: "kv-tombstone" | "d1";
      hostname: string;
      slug?: string;
    };

export type WaitUntilFn = (promise: Promise<unknown>) => void;

export interface ResolveTenantInput {
  hostname: string;
  cache: CacheStore;
  portfolioRepo: PortfolioRepo;
  domainRepo: DomainRepo;
  /** Optional: when omitted, plan defaults to "free" (legacy tests). */
  userRepo?: UserRepo;
  appHost?: string;
  waitUntil?: WaitUntilFn;
}

/** Server-owned badge rule: only Pro may hide via profile flag. */
export function deriveShowBadge(profile: PortfolioProfile, plan: Plan): boolean {
  return plan === "pro" ? !profile.theme.hideFooterBadge : true;
}

/** Defense-in-depth theme clamp for downgraded / tampered Free profiles. */
export function deriveEffectiveThemeId(profile: PortfolioProfile, plan: Plan): ThemeId {
  if (plan === "free" && !FREE_THEME_IDS.includes(profile.theme.id)) {
    return DEFAULT_THEME_ID;
  }
  return profile.theme.id;
}

async function fetchPlan(userRepo: UserRepo | undefined, userId: string | undefined): Promise<Plan> {
  if (!userRepo || !userId) return "free";
  try {
    const user = await userRepo.getUserById(userId);
    return user?.plan ?? "free";
  } catch {
    return "free";
  }
}

export function buildPublishedPayload(
  portfolio: PortfolioRecord,
  hostname: string,
  plan: Plan = "free",
): PublishedSitePayload {
  if (!portfolio.publishedJson) {
    throw new Error(`Portfolio ${portfolio.id} has no publishedJson to cache`);
  }
  return {
    status: "published",
    slug: portfolio.slug,
    hostname: normalizeHost(hostname),
    profile: portfolio.publishedJson,
    publishedAt: portfolio.publishedAt
      ? new Date(portfolio.publishedAt).toISOString()
      : null,
    plan,
    showBadge: deriveShowBadge(portfolio.publishedJson, plan),
    userId: portfolio.userId,
    portfolioId: portfolio.id,
  };
}

/** Run a cache write via waitUntil when available, else await it inline. */
async function scheduleWrite(
  write: Promise<void>,
  waitUntil?: WaitUntilFn,
): Promise<void> {
  if (waitUntil) {
    waitUntil(write);
    return;
  }
  await write;
}

function subdomainSlug(hostname: string, appHost: string): string | null {
  const suffix = `.${appHost}`;
  if (!hostname.endsWith(suffix)) return null;
  const slug = hostname.slice(0, -suffix.length);
  return slug && !slug.includes(".") ? slug : null;
}

export async function resolveTenantByHost(
  input: ResolveTenantInput,
): Promise<TenantResolution> {
  const hostname = normalizeHost(input.hostname);
  const appHost = normalizeHost(input.appHost ?? DEFAULT_APP_HOST) || DEFAULT_APP_HOST;
  const slug = subdomainSlug(hostname, appHost) ?? undefined;

  // 1. KV read-through (re-validate cached payload against schema).
  const cached = await input.cache.get(hostname);
  if (cached?.status === "published") {
    const parsed = PortfolioSchemaV1.safeParse(migrateProfileTheme(cached.profile));
    if (parsed.success) {
      // Plan is server-derived at publish/sync time and stored on the
      // payload; recompute badge/theme from it — never trust a cached
      // `showBadge: false` on a Free payload.
      const plan: Plan = cached.plan ?? "free";
      const normalizedProfile = enforcePlanEntitlements(parsed.data, plan).profile;
      const showBadge = deriveShowBadge(normalizedProfile, plan);
      const effectiveThemeId = deriveEffectiveThemeId(normalizedProfile, plan);
      const payload: PublishedSitePayload = {
        ...cached,
        profile: normalizedProfile,
        plan,
        showBadge,
      };
      return {
        status: "found",
        source: "kv",
        hostname,
        slug: cached.slug ?? slug ?? "",
        portfolioId: cached.portfolioId,
        profile: normalizedProfile,
        payload,
        plan,
        showBadge,
        effectiveThemeId,
      };
    }
    // Corrupt KV entry: fall through to D1 so valid DB state heals KV.
  }
  if (cached?.status === "tombstone") {
    return { status: "not_found", source: "kv-tombstone", hostname, slug };
  }

  // 2. KV miss → D1 (by slug on the app host suffix, else active domain).
  let portfolio: PortfolioRecord | null = null;
  if (slug) {
    portfolio = await input.portfolioRepo.getBySlug(slug);
  } else {
    const domain = await input.domainRepo.getActiveByHostname(hostname);
    if (domain) {
      portfolio = await input.portfolioRepo.getById(domain.portfolioId);
    }
  }

  if (portfolio && portfolio.isPublished && portfolio.publishedJson) {
    const parsed = PortfolioSchemaV1.safeParse(migrateProfileTheme(portfolio.publishedJson));
    if (parsed.success) {
      const plan = await fetchPlan(input.userRepo, portfolio.userId);
      const normalizedProfile = enforcePlanEntitlements(parsed.data, plan).profile;
      const normalizedPortfolio: PortfolioRecord = {
        ...portfolio,
        publishedJson: normalizedProfile,
      };
      const payload = buildPublishedPayload(normalizedPortfolio, hostname, plan);
      await scheduleWrite(
        input.cache.putPublished(hostname, payload),
        input.waitUntil,
      );
      return {
        status: "found",
        source: "d1",
        hostname,
        slug: portfolio.slug,
        portfolioId: portfolio.id,
        profile: normalizedProfile,
        payload,
        plan,
        showBadge: deriveShowBadge(normalizedProfile, plan),
        effectiveThemeId: deriveEffectiveThemeId(normalizedProfile, plan),
      };
    }
  }

  // Missing/unpublished → 60s tombstone so hot misses don't hammer D1.
  await scheduleWrite(
    input.cache.putTombstone(hostname, TOMBSTONE_TTL_SECONDS),
    input.waitUntil,
  );
  return { status: "not_found", source: "d1", hostname, slug };
}

export type ResolveTenantBySlugInput = Omit<ResolveTenantInput, "hostname"> & {
  slug: string;
};

/**
 * Resolve a published portfolio by slug on the single app host by
 * delegating to the host-keyed resolver with the synthetic
 * `<slug>.<appHost>` hostname, so existing KV keys (`slug.appHost`) and
 * the D1 slug lookup keep working unchanged.
 */
export async function resolveTenantBySlug(
  input: ResolveTenantBySlugInput,
): Promise<TenantResolution> {
  const appHost = normalizeHost(input.appHost ?? DEFAULT_APP_HOST) || DEFAULT_APP_HOST;
  const { slug, ...rest } = input;
  return resolveTenantByHost({
    ...rest,
    appHost,
    hostname: `${slug}.${appHost}`,
  });
}

export interface TenantResolverDeps {
  cache: CacheStore;
  portfolioRepo: PortfolioRepo;
  domainRepo: DomainRepo;
  userRepo?: UserRepo;
  appHost?: string;
}

/** Class form of the resolver, for callers preferring bound deps. */
export class TenantResolver {
  constructor(private readonly deps: TenantResolverDeps) {}

  resolve(hostname: string, waitUntil?: WaitUntilFn): Promise<TenantResolution> {
    return resolveTenantByHost({ ...this.deps, hostname, waitUntil });
  }

  syncPublished(portfolio: PortfolioRecord): Promise<void> {
    return syncPublishedPortfolioToCache({ ...this.deps, portfolio });
  }

  purge(portfolio: PortfolioRecord): Promise<void> {
    return purgePortfolioFromCache({ ...this.deps, portfolio });
  }
}

// ---------------------------------------------------------------------------
// Publish / unpublish cache synchronization (synchronous, pre-200 OK)
// ---------------------------------------------------------------------------

export interface SyncPublishedInput {
  cache: CacheStore;
  domainRepo: DomainRepo;
  userRepo?: UserRepo;
  appHost?: string;
  portfolio: PortfolioRecord;
}

/**
 * Write the published payload to KV for BOTH `<slug>.<appHost>` and the
 * active custom domain (when one exists). Synchronous by design: the
 * publish endpoint awaits this before returning 200.
 */
export async function syncPublishedPortfolioToCache(
  input: SyncPublishedInput,
): Promise<void> {
  const appHost = normalizeHost(input.appHost ?? DEFAULT_APP_HOST) || DEFAULT_APP_HOST;
  const { portfolio } = input;
  const hosts = [`${portfolio.slug}.${appHost}`];

  const domain = await input.domainRepo.getByPortfolioId(portfolio.id);
  if (domain && domain.status === "active" && domain.sslStatus === "active") {
    hosts.push(domain.hostname);
  }

  const plan = await fetchPlan(input.userRepo, portfolio.userId);
  for (const host of hosts) {
    await input.cache.putPublished(host, buildPublishedPayload(portfolio, host, plan));
  }
}

export interface PurgeInput {
  cache: CacheStore;
  domainRepo?: DomainRepo;
  appHost?: string;
  portfolio?: PortfolioRecord | null;
  slug?: string;
  customHostname?: string;
}

/** Delete KV entries for both the subdomain and any custom domain. */
export async function purgePortfolioFromCache(input: PurgeInput): Promise<void> {
  const appHost = normalizeHost(input.appHost ?? DEFAULT_APP_HOST) || DEFAULT_APP_HOST;
  const slug = input.slug ?? input.portfolio?.slug;
  const hosts: string[] = [];
  if (slug) hosts.push(`${slug}.${appHost}`);
  if (input.customHostname) hosts.push(input.customHostname);
  if (input.portfolio && input.domainRepo) {
    const domain = await input.domainRepo.getByPortfolioId(input.portfolio.id);
    if (domain) hosts.push(domain.hostname);
  }
  for (const host of hosts) {
    await input.cache.delete(host);
  }
}
