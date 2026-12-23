import { nanoid } from "nanoid";
import {
  purgePortfolioFromCache,
  syncPublishedPortfolioToCache,
} from "../cache/tenant-resolver";
import type {
  CacheStore,
  DomainRepo,
  PortfolioRepo,
  UserRepo,
} from "../repos/types";
import {
  enforcePlanEntitlements,
  isAllowedAssetUrl,
  safeParsePortfolio,
  type Plan,
  validateSlug,
  type PortfolioSchemaV1 as PortfolioProfile,
} from "../schema/portfolio";
import { buildPortfolioUrl, buildTenantBaseUrl, DEFAULT_APP_HOST } from "../routing/host";
import type {
  DomainRecord,
  PortfolioRecord,
  UserRecord,
} from "../db/schema";

/**
 * Authenticated portfolio service (Phase 4). Pure DI layer between the
 * Astro API routes (`src/pages/api/portfolio/*`) and the D1/KV repos:
 * every function takes plain repo deps so it is unit-testable against
 * in-memory fakes, and every outcome is `{ status, body }` ready for
 * `Response.json(body, { status })`.
 */

export interface PortfolioServiceDeps {
  userRepo: UserRepo;
  portfolioRepo: PortfolioRepo;
  domainRepo: DomainRepo;
  cache: CacheStore;
  appHost?: string;
  /**
   * R2 CDN base (e.g. `https://monogram-cv.pages.dev/media`). When supplied,
   * avatar/thumbnail URLs must live under this origin scoped to the
   * owner's `users/<userId>/` tree. Optional so existing tests/callers
   * without media wiring keep working; production routes always pass it.
   */
  assetsBaseUrl?: string;
  createId?: () => string;
  /**
   * When true (default), all 9 themes, up to 8 work items, and footer badge
   * hiding are available to every signed-in user without plan tier clamping.
   */
  openAccess?: boolean;
}

export interface AuthenticatedUserInput {
  userId: string;
  /**
   * Email for first-login upsert. A string, or a lazy fetcher that is only
   * invoked when the `users` row is missing.
   */
  email?: string | (() => Promise<string | null | undefined>);
}

export interface ServiceOutcome<TBody = Record<string, unknown>> {
  status: number;
  body: TBody;
}

function appHostOf(deps: PortfolioServiceDeps): string {
  return deps.appHost?.trim().toLowerCase().replace(/\.$/, "") || DEFAULT_APP_HOST;
}

async function resolveEmail(input: AuthenticatedUserInput): Promise<string | null> {
  if (typeof input.email === "function") {
    const value = await input.email();
    return value?.trim() ? value.trim() : null;
  }
  return input.email?.trim() ? input.email.trim() : null;
}

/**
 * Upsert the `users` row on first login. Existing rows return
 * immediately (email fetcher untouched); a missing row resolves the
 * email (string or lazy fetcher) and inserts a Free-plan user.
 */
export async function ensureAuthenticatedUser(
  userRepo: UserRepo,
  input: AuthenticatedUserInput,
): Promise<UserRecord> {
  const existing = await userRepo.getUserById(input.userId);
  if (existing) return existing;
  const email = await resolveEmail(input);
  if (!email) {
    throw new Error(`Cannot create user ${input.userId}: email is required on first login`);
  }
  return userRepo.upsertUser({ id: input.userId, email });
}

function errorOutcome(status: number, error: string, extra: Record<string, unknown> = {}): ServiceOutcome {
  return { status, body: { error, ...extra } };
}

function planUpgradeOutcome(errors: string[]): ServiceOutcome {
  return {
    status: 403,
    body: { error: errors[0] ?? "Plan upgrade required", errors, code: "PLAN_UPGRADE_REQUIRED" },
  };
}

/**
 * Enforce asset-URL pinning when `deps.assetsBaseUrl` is configured:
 * the avatar image (mode === "image"), every work thumbnail, and every
 * gallery image must be `https://` URLs under the R2 assets origin at
 * `users/<userId>/...` or the KV media fallback on the app host at
 * `/media/users/<userId>/...webp`.
 * Returns a 400 INVALID_ASSET_URL outcome, or null when acceptable
 * (including when no assets base is configured).
 */
function assetUrlOutcome(
  deps: PortfolioServiceDeps,
  userId: string,
  profile: PortfolioProfile,
): ServiceOutcome | null {
  const assetsBaseUrl = deps.assetsBaseUrl?.trim();
  if (!assetsBaseUrl) return null;
  const appHost = appHostOf(deps);

  const candidates: Array<{ label: string; url: string | undefined }> = [];
  if (profile.identity.avatar.mode === "image") {
    candidates.push({ label: "Avatar image", url: profile.identity.avatar.imageUrl });
  }
  for (const item of profile.work.items) {
    if (item.thumbnailUrl) candidates.push({ label: "Project thumbnail", url: item.thumbnailUrl });
    for (const image of item.gallery ?? []) {
      candidates.push({ label: "Project gallery image", url: image.url });
    }
  }
  if (profile.seo?.ogImageUrl) {
    candidates.push({ label: "Social preview image", url: profile.seo.ogImageUrl });
  }

  for (const candidate of candidates) {
    if (!candidate.url || !isAllowedAssetUrl(candidate.url, assetsBaseUrl, userId, appHost)) {
      return errorOutcome(
        400,
        `${candidate.label} URL must be hosted on your monogram assets storage`,
        { code: "INVALID_ASSET_URL", assetUrl: candidate.url ?? null },
      );
    }
  }
  return null;
}

function isOpenAccess(deps: PortfolioServiceDeps): boolean {
  return deps.openAccess ?? true;
}

/**
 * Apply legacy theme migration and (when not in openAccess mode) plan clamping
 * to a stored portfolio record before returning it.
 */
function migratePortfolioRecord(
  record: PortfolioRecord,
  plan: Plan,
  openAccess: boolean,
): PortfolioRecord {
  const draftParsed = safeParsePortfolio(record.draftJson);
  const draftJson = draftParsed.success
    ? openAccess
      ? draftParsed.data
      : enforcePlanEntitlements(draftParsed.data, plan).profile
    : record.draftJson;
  let publishedJson = record.publishedJson;
  if (record.publishedJson) {
    const publishedParsed = safeParsePortfolio(record.publishedJson);
    if (publishedParsed.success) {
      publishedJson = openAccess
        ? publishedParsed.data
        : enforcePlanEntitlements(publishedParsed.data, plan).profile;
    }
  }
  return {
    ...record,
    themeId: draftParsed.success ? draftJson.theme.id : record.themeId,
    draftJson,
    publishedJson,
  };
}

function parseProfile(raw: unknown): { ok: true; profile: PortfolioProfile } | { ok: false; outcome: ServiceOutcome } {
  const parsed = safeParsePortfolio(raw);
  if (!parsed.success) {
    return {
      ok: false,
      outcome: errorOutcome(400, "Invalid portfolio profile", {
        code: "INVALID_PROFILE",
        issues: parsed.error.issues.map((issue) => issue.message),
      }),
    };
  }
  return { ok: true, profile: parsed.data };
}

// ---------------------------------------------------------------------------
// GET / POST / PATCH / publish / unpublish
// ---------------------------------------------------------------------------

/** Client-safe user summary for `GET /api/portfolio` (no raw provider ids). */
export interface PortfolioUserSummary {
  id: string;
  name: string;
  email: string;
  plan: UserRecord["plan"];
  billingProvider: UserRecord["billingProvider"];
  subscriptionStatus: UserRecord["subscriptionStatus"];
  currentPeriodEnd: UserRecord["currentPeriodEnd"];
  hasCustomerPortal: boolean;
  createdAt: UserRecord["createdAt"];
  updatedAt: UserRecord["updatedAt"];
}

export type PortfolioUser = PortfolioUserSummary;

export function toPortfolioUserSummary(user: UserRecord): PortfolioUserSummary {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    plan: user.plan,
    billingProvider: user.billingProvider ?? null,
    subscriptionStatus: user.subscriptionStatus,
    currentPeriodEnd: user.currentPeriodEnd ?? null,
    hasCustomerPortal: Boolean(user.externalCustomerId),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function getPortfolioForUser(
  deps: PortfolioServiceDeps,
  auth: AuthenticatedUserInput,
): Promise<ServiceOutcome<{ user: PortfolioUserSummary; portfolio: PortfolioRecord | null; domain: DomainRecord | null }>> {
  const user = await ensureAuthenticatedUser(deps.userRepo, auth);
  const portfolio = await deps.portfolioRepo.getByUserId(auth.userId);
  const migratedPortfolio = portfolio
    ? migratePortfolioRecord(portfolio, user.plan, isOpenAccess(deps))
    : null;
  const domain = portfolio ? await deps.domainRepo.getByPortfolioId(portfolio.id) : null;
  return { status: 200, body: { user: toPortfolioUserSummary(user), portfolio: migratedPortfolio, domain } };
}

export interface CreatePortfolioInput {
  slug: string;
  draftJson: unknown;
  publishNow?: boolean;
  normalizeForPlan?: boolean;
}

export async function createPortfolioForUser(
  deps: PortfolioServiceDeps,
  auth: AuthenticatedUserInput,
  input: CreatePortfolioInput,
): Promise<ServiceOutcome> {
  const slugResult = validateSlug(input.slug);
  if (!slugResult.ok) {
    return errorOutcome(400, slugResult.error ?? "Invalid slug", { code: "INVALID_SLUG" });
  }
  const parsed = parseProfile(input.draftJson);
  if (!parsed.ok) return parsed.outcome;

  const assetOutcome = assetUrlOutcome(deps, auth.userId, parsed.profile);
  if (assetOutcome) return assetOutcome;

  const user = await ensureAuthenticatedUser(deps.userRepo, auth);

  const existing = await deps.portfolioRepo.getByUserId(auth.userId);
  if (existing) {
    return errorOutcome(409, "User already has a portfolio", { code: "PORTFOLIO_EXISTS" });
  }
  if (await deps.portfolioRepo.slugExists(slugResult.slug)) {
    return errorOutcome(409, "Slug is already taken", { code: "SLUG_TAKEN" });
  }

  let profileToPersist = parsed.profile;
  let normalizedNotice: string[] | undefined;
  if (!isOpenAccess(deps)) {
    const entitlement = enforcePlanEntitlements(parsed.profile, user.plan);
    if (!entitlement.ok) {
      if (input.normalizeForPlan === true) {
        profileToPersist = entitlement.profile;
        normalizedNotice = entitlement.errors;
      } else {
        return planUpgradeOutcome(entitlement.errors);
      }
    }
  }

  const created = await deps.portfolioRepo.createPortfolio({
    id: (deps.createId ?? nanoid)(),
    userId: auth.userId,
    slug: slugResult.slug,
    draftJson: profileToPersist,
  });

  let portfolio = created;
  if (input.publishNow === true) {
    const published = await deps.portfolioRepo.publishByUserId(auth.userId, profileToPersist);
    if (published) {
      portfolio = published;
      await syncPublishedPortfolioToCache({
        cache: deps.cache,
        domainRepo: deps.domainRepo,
        userRepo: deps.userRepo,
        appHost: appHostOf(deps),
        portfolio: published,
      });
    }
  }

  return {
    status: 201,
    body: normalizedNotice ? { portfolio, normalizedNotice } : { portfolio },
  };
}

export interface UpdatePortfolioInput {
  draftJson?: unknown;
  slug?: string;
}

export async function updatePortfolioForUser(
  deps: PortfolioServiceDeps,
  auth: AuthenticatedUserInput,
  input: UpdatePortfolioInput,
): Promise<ServiceOutcome> {
  const existing = await deps.portfolioRepo.getByUserId(auth.userId);
  if (!existing) return errorOutcome(404, "Portfolio not found", { code: "NOT_FOUND" });

  const user = await ensureAuthenticatedUser(deps.userRepo, auth);
  const appHost = appHostOf(deps);

  if (input.draftJson === undefined && input.slug === undefined) {
    return errorOutcome(400, "Nothing to update: draftJson or slug is required", { code: "EMPTY_UPDATE" });
  }

  let nextDraft: PortfolioProfile = existing.draftJson;
  if (input.draftJson !== undefined) {
    const parsed = parseProfile(input.draftJson);
    if (!parsed.ok) return parsed.outcome;
    const assetOutcome = assetUrlOutcome(deps, auth.userId, parsed.profile);
    if (assetOutcome) return assetOutcome;
    if (!isOpenAccess(deps)) {
      const entitlement = enforcePlanEntitlements(parsed.profile, user.plan);
      if (!entitlement.ok) return planUpgradeOutcome(entitlement.errors);
    }
    nextDraft = parsed.profile;
  }

  let nextSlug: string | undefined;
  let slugChanged = false;
  if (input.slug !== undefined) {
    const slugResult = validateSlug(input.slug);
    if (!slugResult.ok) {
      return errorOutcome(400, slugResult.error ?? "Invalid slug", { code: "INVALID_SLUG" });
    }
    nextSlug = slugResult.slug;
    slugChanged = nextSlug !== existing.slug;
    if (slugChanged && (await deps.portfolioRepo.slugExists(nextSlug))) {
      return errorOutcome(409, "Slug is already taken", { code: "SLUG_TAKEN" });
    }
  }

  const updated = await deps.portfolioRepo.updateDraftByUserId(auth.userId, nextDraft, nextSlug);
  if (!updated) return errorOutcome(404, "Portfolio not found", { code: "NOT_FOUND" });

  if (existing.isPublished && slugChanged) {
    await purgePortfolioFromCache({ cache: deps.cache, appHost, slug: existing.slug });
    await syncPublishedPortfolioToCache({
      cache: deps.cache,
      domainRepo: deps.domainRepo,
      userRepo: deps.userRepo,
      appHost,
      portfolio: updated,
    });
  }

  return { status: 200, body: { portfolio: updated } };
}

export async function publishPortfolioForUser(
  deps: PortfolioServiceDeps,
  auth: AuthenticatedUserInput,
): Promise<ServiceOutcome> {
  const existing = await deps.portfolioRepo.getByUserId(auth.userId);
  if (!existing) return errorOutcome(404, "Portfolio not found", { code: "NOT_FOUND" });

  const user = await ensureAuthenticatedUser(deps.userRepo, auth);
  const parsed = parseProfile(existing.draftJson);
  if (!parsed.ok) return parsed.outcome;

  const assetOutcome = assetUrlOutcome(deps, auth.userId, parsed.profile);
  if (assetOutcome) return assetOutcome;

  if (!isOpenAccess(deps)) {
    const entitlement = enforcePlanEntitlements(parsed.profile, user.plan);
    if (!entitlement.ok) return planUpgradeOutcome(entitlement.errors);
  }

  const published = await deps.portfolioRepo.publishByUserId(auth.userId, parsed.profile);
  if (!published) return errorOutcome(404, "Portfolio not found", { code: "NOT_FOUND" });

  await syncPublishedPortfolioToCache({
    cache: deps.cache,
    domainRepo: deps.domainRepo,
    userRepo: deps.userRepo,
    appHost: appHostOf(deps),
    portfolio: published,
  });

  const domain = await deps.domainRepo.getByPortfolioId(published.id);
  const activeCustomDomain =
    domain && domain.status === "active" && domain.sslStatus === "active" ? domain : null;
  const liveUrl = activeCustomDomain
    ? `${buildTenantBaseUrl(activeCustomDomain.hostname)}/`
    : buildPortfolioUrl(published.slug, appHostOf(deps));

  return {
    status: 200,
    body: {
      portfolio: published,
      liveUrl,
    },
  };
}

export async function unpublishPortfolioForUser(
  deps: PortfolioServiceDeps,
  auth: AuthenticatedUserInput,
): Promise<ServiceOutcome> {
  const existing = await deps.portfolioRepo.getByUserId(auth.userId);
  if (!existing) return errorOutcome(404, "Portfolio not found", { code: "NOT_FOUND" });

  const unpublished = await deps.portfolioRepo.unpublishByUserId(auth.userId);
  if (!unpublished) return errorOutcome(404, "Portfolio not found", { code: "NOT_FOUND" });

  await purgePortfolioFromCache({
    cache: deps.cache,
    domainRepo: deps.domainRepo,
    appHost: appHostOf(deps),
    portfolio: existing,
  });

  return { status: 200, body: { portfolio: unpublished } };
}
