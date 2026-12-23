import { describe, expect, it, vi } from "vitest";
import {
  claimDraftWithSlug,
  reconcileOnboardingClaim,
  type OnboardingClaimDeps,
} from "../src/components/console/onboarding-claim";
import {
  createPortfolioForUser,
  ensureAuthenticatedUser,
  getPortfolioForUser,
  publishPortfolioForUser,
  unpublishPortfolioForUser,
  updatePortfolioForUser,
  type PortfolioServiceDeps,
} from "../src/lib/api/portfolio-service";
import type {
  DomainRecord,
  PortfolioRecord,
  UserRecord,
} from "../src/lib/db/schema";
import type {
  CacheEntry,
  CacheStore,
  CreateDomainInput,
  CreatePortfolioInput,
  DomainRepo,
  DomainSslStatus,
  DomainStatus,
  PortfolioRepo,
  PublishedSitePayload,
  UpsertUserInput,
  UserRepo,
} from "../src/lib/repos/types";
import { makeValidProfile, makeWorkItems } from "./fixtures";

// ---------------------------------------------------------------------------
// In-memory fakes
// ---------------------------------------------------------------------------

class FakeUserRepo implements UserRepo {
  users = new Map<string, UserRecord>();
  async getUserById(id: string) {
    return this.users.get(id) ?? null;
  }
  async upsertUser(input: UpsertUserInput) {
    const existing = this.users.get(input.id);
    const now = new Date();
    const row: UserRecord = existing
      ? { ...existing, email: input.email, plan: input.plan ?? existing.plan, updatedAt: now }
      : {
          id: input.id,
          name: "",
          email: input.email,
          passwordHash: "",
          role: "user",
          plan: input.plan ?? "free",
          billingProvider: null,
          externalCustomerId: null,
          externalSubscriptionId: null,
          subscriptionStatus: "none",
          currentPeriodEnd: null,
          createdAt: now,
          updatedAt: now,
        };
    this.users.set(input.id, row);
    return row;
  }
  async updateEntitlements(input: {
    userId: string;
    plan: UserRecord["plan"];
    provider?: UserRecord["billingProvider"];
    externalCustomerId?: string | null;
    externalSubscriptionId?: string | null;
    status?: UserRecord["subscriptionStatus"];
    currentPeriodEnd?: Date | null;
  }) {
    const existing = this.users.get(input.userId);
    if (!existing) return null;
    const row: UserRecord = {
      ...existing,
      plan: input.plan,
      billingProvider: input.provider ?? null,
      externalCustomerId: input.externalCustomerId ?? null,
      externalSubscriptionId: input.externalSubscriptionId ?? null,
      subscriptionStatus: input.status ?? "none",
      currentPeriodEnd: input.currentPeriodEnd ?? null,
      updatedAt: new Date(),
    };
    this.users.set(input.userId, row);
    return row;
  }
}

class FakePortfolioRepo implements PortfolioRepo {
  rows = new Map<string, PortfolioRecord>();
  async getById(id: string) {
    return this.rows.get(id) ?? null;
  }
  async getBySlug(slug: string) {
    return [...this.rows.values()].find((r) => r.slug === slug) ?? null;
  }
  async getByUserId(userId: string) {
    return [...this.rows.values()].find((r) => r.userId === userId) ?? null;
  }
  async slugExists(slug: string) {
    return [...this.rows.values()].some((r) => r.slug === slug);
  }
  async createPortfolio(input: CreatePortfolioInput) {
    const now = new Date();
    const row: PortfolioRecord = {
      id: input.id,
      userId: input.userId,
      slug: input.slug,
      themeId: input.draftJson.theme.id,
      draftJson: structuredClone(input.draftJson),
      publishedJson: null,
      isPublished: false,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(row.id, row);
    return row;
  }
  async updateDraftByUserId(userId: string, draftJson: CreatePortfolioInput["draftJson"], slug?: string) {
    const existing = await this.getByUserId(userId);
    if (!existing) return null;
    const updated: PortfolioRecord = {
      ...existing,
      draftJson: structuredClone(draftJson),
      themeId: draftJson.theme.id,
      slug: slug ?? existing.slug,
      updatedAt: new Date(),
    };
    this.rows.set(existing.id, updated);
    return updated;
  }
  async publishByUserId(userId: string, publishedJson: CreatePortfolioInput["draftJson"]) {
    const existing = await this.getByUserId(userId);
    if (!existing) return null;
    const now = new Date();
    const updated: PortfolioRecord = {
      ...existing,
      publishedJson: structuredClone(publishedJson),
      themeId: publishedJson.theme.id,
      isPublished: true,
      publishedAt: now,
      updatedAt: now,
    };
    this.rows.set(existing.id, updated);
    return updated;
  }
  async unpublishByUserId(userId: string) {
    const existing = await this.getByUserId(userId);
    if (!existing) return null;
    const updated: PortfolioRecord = {
      ...existing,
      isPublished: false,
      publishedAt: null,
      updatedAt: new Date(),
    };
    this.rows.set(existing.id, updated);
    return updated;
  }
}

class FakeDomainRepo implements DomainRepo {
  rows = new Map<string, DomainRecord>();
  async getByHostname(hostname: string) {
    return [...this.rows.values()].find((r) => r.hostname === hostname.toLowerCase()) ?? null;
  }
  async getActiveByHostname(hostname: string) {
    const row = await this.getByHostname(hostname);
    return row && row.status === "active" && row.sslStatus === "active" ? row : null;
  }
  async getByPortfolioId(portfolioId: string) {
    return [...this.rows.values()].find((r) => r.portfolioId === portfolioId) ?? null;
  }
  async createDomain(input: CreateDomainInput) {
    const now = new Date();
    const row: DomainRecord = {
      id: input.id,
      portfolioId: input.portfolioId,
      userId: input.userId,
      hostname: input.hostname.toLowerCase(),
      cfCustomHostnameId: input.cfCustomHostnameId ?? null,
      status: input.status ?? "pending",
      sslStatus: input.sslStatus ?? "pending",
      lastError: null,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(row.id, row);
    return row;
  }
  async updateStatus(
    id: string,
    update: {
      status?: DomainStatus;
      sslStatus?: DomainSslStatus;
      cfCustomHostnameId?: string | null;
      lastError?: string | null;
    },
  ) {
    const existing = this.rows.get(id);
    if (!existing) return null;
    const row: DomainRecord = { ...existing, ...update, updatedAt: new Date() };
    this.rows.set(id, row);
    return row;
  }
  async deleteById(id: string) {
    this.rows.delete(id);
  }
  async deleteByPortfolioId(portfolioId: string) {
    for (const [id, row] of this.rows) if (row.portfolioId === portfolioId) this.rows.delete(id);
  }
}

class FakeCache implements CacheStore {
  entries = new Map<string, CacheEntry>();
  deleted: string[] = [];
  async get(hostname: string) {
    return this.entries.get(hostname) ?? null;
  }
  async putPublished(hostname: string, payload: PublishedSitePayload) {
    this.entries.set(hostname, { ...payload, hostname });
  }
  async putTombstone(hostname: string) {
    this.entries.set(hostname, { status: "tombstone", hostname });
  }
  async delete(hostname: string) {
    this.deleted.push(hostname);
    this.entries.delete(hostname);
  }
}

function makeDeps() {
  const userRepo = new FakeUserRepo();
  const portfolioRepo = new FakePortfolioRepo();
  const domainRepo = new FakeDomainRepo();
  const cache = new FakeCache();
  let seq = 0;
  const deps: PortfolioServiceDeps = {
    userRepo,
    portfolioRepo,
    domainRepo,
    cache,
    appHost: "monogram-cv.pages.dev",
    createId: () => `pf_${++seq}`,
  };
  return { deps, userRepo, portfolioRepo, domainRepo, cache };
}

async function seedPublished() {
  const ctx = makeDeps();
  const auth = { userId: "user_jane", email: "jane@example.com" };
  const created = await createPortfolioForUser(ctx.deps, auth, {
    slug: "jane-doe",
    draftJson: makeValidProfile(),
  });
  expect(created.status).toBe(201);
  const portfolio = created.body.portfolio as PortfolioRecord;
  await ctx.domainRepo.createDomain({
    id: "dom_1",
    portfolioId: portfolio.id,
    userId: "user_jane",
    hostname: "drjane.com",
    status: "active",
    sslStatus: "active",
  });
  const published = await publishPortfolioForUser(ctx.deps, auth);
  expect(published.status).toBe(200);
  return { ...ctx, auth, portfolioId: portfolio.id };
}

// ---------------------------------------------------------------------------
// ensureAuthenticatedUser
// ---------------------------------------------------------------------------

describe("ensureAuthenticatedUser", () => {
  it("upserts on first login using a plain email", async () => {
    const { userRepo } = makeDeps();
    const user = await ensureAuthenticatedUser(userRepo, {
      userId: "user_new",
      email: "new@example.com",
    });
    expect(user.email).toBe("new@example.com");
    expect(user.plan).toBe("free");
    expect(userRepo.users.size).toBe(1);
  });

  it("does not call the email fetcher when the row already exists", async () => {
    const { userRepo } = makeDeps();
    await userRepo.upsertUser({ id: "user_old", email: "old@example.com", plan: "pro" });
    const fetcher = vi.fn(async () => "should-not-be-called@example.com");
    const user = await ensureAuthenticatedUser(userRepo, { userId: "user_old", email: fetcher });
    expect(fetcher).not.toHaveBeenCalled();
    expect(user.email).toBe("old@example.com");
    expect(user.plan).toBe("pro");
  });

  it("calls the lazy fetcher exactly once on first login", async () => {
    const { userRepo } = makeDeps();
    const fetcher = vi.fn(async () => "person@example.com");
    const user = await ensureAuthenticatedUser(userRepo, { userId: "user_1", email: fetcher });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(user.email).toBe("person@example.com");
  });
});

// ---------------------------------------------------------------------------
// POST /api/portfolio (create)
// ---------------------------------------------------------------------------

describe("createPortfolioForUser", () => {
  it("creates a portfolio, upserts the user, and returns 201", async () => {
    const { deps, userRepo, portfolioRepo } = makeDeps();
    const outcome = await createPortfolioForUser(
      deps,
      { userId: "user_jane", email: "jane@example.com" },
      { slug: "Jane-Doe", draftJson: makeValidProfile() },
    );
    expect(outcome.status).toBe(201);
    const portfolio = outcome.body.portfolio as PortfolioRecord;
    expect(portfolio.slug).toBe("jane-doe");
    expect(portfolio.isPublished).toBe(false);
    expect(userRepo.users.get("user_jane")?.email).toBe("jane@example.com");
    expect((await portfolioRepo.getByUserId("user_jane"))?.slug).toBe("jane-doe");
  });

  it("rejects invalid/reserved slugs with 400 and invalid profiles with 400", async () => {
    const { deps } = makeDeps();
    const auth = { userId: "user_jane", email: "jane@example.com" };
    const badSlug = await createPortfolioForUser(deps, auth, {
      slug: "Bad Slug!",
      draftJson: makeValidProfile(),
    });
    expect(badSlug.status).toBe(400);
    const reserved = await createPortfolioForUser(deps, auth, {
      slug: "dashboard",
      draftJson: makeValidProfile(),
    });
    expect(reserved.status).toBe(400);
    const badProfile = await createPortfolioForUser(deps, auth, {
      slug: "jane-doe",
      draftJson: { nope: true },
    });
    expect(badProfile.status).toBe(400);
    expect(badProfile.body.code).toBe("INVALID_PROFILE");
  });

  it("returns 409 SLUG_TAKEN when another user owns the slug", async () => {
    const { deps } = makeDeps();
    await createPortfolioForUser(deps, { userId: "user_a", email: "a@example.com" }, {
      slug: "taken-name",
      draftJson: makeValidProfile(),
    });
    const outcome = await createPortfolioForUser(
      deps,
      { userId: "user_b", email: "b@example.com" },
      { slug: "taken-name", draftJson: makeValidProfile() },
    );
    expect(outcome.status).toBe(409);
    expect(outcome.body).toMatchObject({ error: "Slug is already taken", code: "SLUG_TAKEN" });
  });

  it("returns 409 when the user already owns a portfolio", async () => {
    const { deps } = makeDeps();
    const auth = { userId: "user_jane", email: "jane@example.com" };
    await createPortfolioForUser(deps, auth, { slug: "jane-doe", draftJson: makeValidProfile() });
    const outcome = await createPortfolioForUser(deps, auth, {
      slug: "another-slug",
      draftJson: makeValidProfile(),
    });
    expect(outcome.status).toBe(409);
    expect(outcome.body.code).toBe("PORTFOLIO_EXISTS");
  });

  it("returns 403 PLAN_UPGRADE_REQUIRED for a Free user with a Pro theme", async () => {
    const { deps, portfolioRepo } = makeDeps();
    deps.openAccess = false;
    const proProfile = makeValidProfile({
      theme: { id: "nocturne", accentColor: "#0F172A", hideFooterBadge: false },
    });
    const outcome = await createPortfolioForUser(
      deps,
      { userId: "user_free", email: "free@example.com" },
      { slug: "free-user", draftJson: proProfile },
    );
    expect(outcome.status).toBe(403);
    expect(outcome.body.code).toBe("PLAN_UPGRADE_REQUIRED");
    expect(Array.isArray(outcome.body.errors)).toBe(true);
    expect(await portfolioRepo.getByUserId("user_free")).toBeNull();
  });

  it("with normalizeForPlan:true persists the normalized profile + notice", async () => {
    const { deps, portfolioRepo } = makeDeps();
    deps.openAccess = false;
    const proProfile = makeValidProfile({
      theme: { id: "salon", accentColor: "#0F172A", hideFooterBadge: true },
      work: { enabled: true, items: makeWorkItems(6) },
    });
    const outcome = await createPortfolioForUser(
      deps,
      { userId: "user_free", email: "free@example.com" },
      { slug: "free-user", draftJson: proProfile, publishNow: false, normalizeForPlan: true },
    );
    expect(outcome.status).toBe(201);
    const notices = outcome.body.normalizedNotice as string[];
    expect(notices.length).toBeGreaterThanOrEqual(2);
    const stored = await portfolioRepo.getByUserId("user_free");
    expect(stored?.draftJson.theme.id).toBe("aurelia");
    expect(stored?.draftJson.theme.hideFooterBadge).toBe(false);
    expect(stored?.draftJson.work.items).toHaveLength(4);
  });

  it("allows a Pro user to claim a Pro theme without normalization", async () => {
    const { deps, userRepo } = makeDeps();
    await userRepo.upsertUser({ id: "user_pro", email: "pro@example.com", plan: "pro" });
    const proProfile = makeValidProfile({
      theme: { id: "nocturne", accentColor: "#172554", hideFooterBadge: true },
      work: { enabled: true, items: makeWorkItems(6) },
    });
    const outcome = await createPortfolioForUser(
      deps,
      { userId: "user_pro", email: "pro@example.com" },
      { slug: "pro-user", draftJson: proProfile },
    );
    expect(outcome.status).toBe(201);
    expect(outcome.body.normalizedNotice).toBeUndefined();
    const portfolio = outcome.body.portfolio as PortfolioRecord;
    expect(portfolio.draftJson.theme.id).toBe("nocturne");
    expect(portfolio.draftJson.work.items).toHaveLength(6);
  });

  it("publishNow publishes and synchronously syncs KV before returning", async () => {
    const { deps, cache } = makeDeps();
    const outcome = await createPortfolioForUser(
      deps,
      { userId: "user_jane", email: "jane@example.com" },
      { slug: "jane-doe", draftJson: makeValidProfile(), publishNow: true },
    );
    expect(outcome.status).toBe(201);
    const portfolio = outcome.body.portfolio as PortfolioRecord;
    expect(portfolio.isPublished).toBe(true);
    const entry = await cache.get("jane-doe.monogram-cv.pages.dev");
    expect(entry?.status).toBe("published");
  });
});

// ---------------------------------------------------------------------------
// GET
// ---------------------------------------------------------------------------

describe("getPortfolioForUser", () => {
  it("returns { user, portfolio, domain } and upserts on first call", async () => {
    const { deps } = makeDeps();
    const outcome = await getPortfolioForUser(deps, {
      userId: "user_jane",
      email: "jane@example.com",
    });
    expect(outcome.status).toBe(200);
    expect(outcome.body.user.email).toBe("jane@example.com");
    expect(outcome.body.portfolio).toBeNull();
    expect(outcome.body.domain).toBeNull();
  });

  it("clamps a migrated Pro theme and excess work items for Free users on load", async () => {
    const { deps, portfolioRepo } = makeDeps();
    deps.openAccess = false;
    const auth = { userId: "user_jane", email: "jane@example.com" };
    await createPortfolioForUser(deps, auth, { slug: "jane-doe", draftJson: makeValidProfile() });
    const row = [...portfolioRepo.rows.values()][0];
    const legacyProfile = {
      ...row.draftJson,
      theme: { ...row.draftJson.theme, id: "aurelia" },
      work: { ...row.draftJson.work, items: makeWorkItems(6) },
    };
    portfolioRepo.rows.set(row.id, { ...row, themeId: "aurelia" as never, draftJson: legacyProfile as never });

    const outcome = await getPortfolioForUser(deps, auth);
    expect(outcome.status).toBe(200);
    expect(outcome.body.portfolio?.draftJson.theme.id).toBe("aurelia");
    expect(outcome.body.portfolio?.draftJson.work.items).toHaveLength(4);
    expect(outcome.body.portfolio?.themeId).toBe("aurelia");
  });

  it("rejects gallery URLs outside the assets allowlist", async () => {
    const { deps, userRepo } = makeDeps();
    deps.assetsBaseUrl = "https://monogram-cv.pages.dev/media";
    const auth = { userId: "user_jane", email: "jane@example.com" };
    const base = makeValidProfile();
    const external = makeValidProfile({
      work: {
        enabled: true,
        items: [
          {
            ...base.work.items[0],
            gallery: [{ url: "https://evil.example/tracker.png" }],
          },
        ],
      },
    });
    const rejected = await createPortfolioForUser(deps, auth, { slug: "jane-doe", draftJson: external });
    expect(rejected.status).toBe(400);
    expect(rejected.body.code).toBe("INVALID_ASSET_URL");

    const owned = makeValidProfile({
      work: {
        enabled: true,
        items: [
          {
            ...base.work.items[0],
            gallery: [{ url: "https://monogram-cv.pages.dev/media/users/user_jane/projects/g1.webp" }],
          },
        ],
      },
    });
    const accepted = await createPortfolioForUser(deps, auth, { slug: "jane-doe", draftJson: owned });
    expect(accepted.status).toBe(201);
    expect(await userRepo.getUserById("user_jane")).not.toBeNull();
  });

  it("accepts KV app-host /media/users/<userId>/ URLs for avatar, thumbnail, and gallery on create, update, and publish", async () => {
    const { deps } = makeDeps();
    deps.appHost = "monogram-cv.pages.dev";
    deps.assetsBaseUrl = "https://monogram-cv.pages.dev/media";
    const auth = { userId: "user_jane", email: "jane@example.com" };
    const origin = "https://monogram-cv.pages.dev";
    const base = makeValidProfile();

    const kvProfile = (version: string) =>
      makeValidProfile({
        identity: {
          ...base.identity,
          avatar: {
            mode: "image",
            initials: "JD",
            accentColor: "#0F172A",
            imageUrl: `${origin}/media/users/user_jane/avatar.webp?v=${version}`,
          },
        },
        work: {
          enabled: true,
          items: [
            {
              ...base.work.items[0],
              thumbnailUrl: `${origin}/media/users/user_jane/projects/w1.webp?v=${version}`,
              gallery: [
                {
                  url: `${origin}/media/users/user_jane/projects/w1/g1.webp?v=${version}`,
                  alt: "Gallery image",
                },
              ],
            },
          ],
        },
      });

    const created = await createPortfolioForUser(deps, auth, {
      slug: "jane-doe",
      draftJson: kvProfile("1"),
    });
    expect(created.status).toBe(201);

    const updated = await updatePortfolioForUser(deps, auth, {
      draftJson: kvProfile("2"),
    });
    expect(updated.status).toBe(200);

    const published = await publishPortfolioForUser(deps, auth);
    expect(published.status).toBe(200);
    const portfolio = published.body.portfolio as PortfolioRecord;
    const publishedProfile = portfolio.publishedJson as ReturnType<typeof makeValidProfile>;
    expect(publishedProfile.identity.avatar.imageUrl).toContain(
      "/media/users/user_jane/avatar.webp?v=2",
    );
    expect(publishedProfile.work.items[0].thumbnailUrl).toContain(
      "/media/users/user_jane/projects/w1.webp?v=2",
    );
    expect(publishedProfile.work.items[0].gallery?.[0].url).toContain(
      "/media/users/user_jane/projects/w1/g1.webp?v=2",
    );
  });

  it("accepts preview-host KV /media/users/<userId>/ URLs on create, update, and publish", async () => {
    const { deps } = makeDeps();
    deps.appHost = "monogram-cv.pages.dev";
    deps.assetsBaseUrl = "https://monogram-cv.pages.dev/media";
    const auth = { userId: "user_jane", email: "jane@example.com" };
    const origin = "https://feature-pages-dev-migration.monogram-cv.pages.dev";
    const base = makeValidProfile();
    const previewProfile = (version: string) =>
      makeValidProfile({
        identity: {
          ...base.identity,
          avatar: {
            mode: "image",
            initials: "JD",
            accentColor: "#0F172A",
            imageUrl: `${origin}/media/users/user_jane/avatar.webp?v=${version}`,
          },
        },
        work: {
          enabled: true,
          items: [
            {
              ...base.work.items[0],
              thumbnailUrl: `${origin}/media/users/user_jane/projects/w1.webp?v=${version}`,
              gallery: [
                {
                  url: `${origin}/media/users/user_jane/projects/w1/g1.webp?v=${version}`,
                  alt: "Gallery image",
                },
              ],
            },
          ],
        },
      });

    const created = await createPortfolioForUser(deps, auth, {
      slug: "jane-doe",
      draftJson: previewProfile("1"),
    });
    expect(created.status).toBe(201);

    const updated = await updatePortfolioForUser(deps, auth, {
      draftJson: previewProfile("2"),
    });
    expect(updated.status).toBe(200);

    const published = await publishPortfolioForUser(deps, auth);
    expect(published.status).toBe(200);
    const portfolio = published.body.portfolio as PortfolioRecord;
    const publishedProfile = portfolio.publishedJson as ReturnType<typeof makeValidProfile>;
    expect(publishedProfile.identity.avatar.imageUrl).toBe(
      `${origin}/media/users/user_jane/avatar.webp?v=2`,
    );
  });

  it("still rejects external origins, other users, traversal, and http KV media URLs", async () => {
    const { deps } = makeDeps();
    deps.appHost = "monogram-cv.pages.dev";
    deps.assetsBaseUrl = "https://monogram-cv.pages.dev/media";
    const auth = { userId: "user_jane", email: "jane@example.com" };
    const base = makeValidProfile();
    const withGallery = (url: string) =>
      makeValidProfile({
        work: {
          enabled: true,
          items: [
            {
              ...base.work.items[0],
              gallery: [{ url }],
            },
          ],
        },
      });

    for (const badUrl of [
      "https://evil.example/media/users/user_jane/avatar.webp",
      "https://monogram-cv.pages.dev/media/users/user_other/avatar.webp",
      "https://monogram-cv.pages.dev/media/users/user_jane/../user_other/avatar.webp",
      "https://monogram-cv.pages.dev/media/users/user_jane/%2e%2e/user_other/avatar.webp",
      "https://monogram-cv.pages.dev/media/users/user_jane/../avatar.webp",
    ]) {
      const outcome = await createPortfolioForUser(deps, auth, {
        slug: "jane-doe",
        draftJson: withGallery(badUrl),
      });
      expect(outcome.status, badUrl).toBe(400);
      expect(outcome.body.code, badUrl).toBe("INVALID_ASSET_URL");
    }

    const httpOutcome = await createPortfolioForUser(deps, auth, {
      slug: "jane-doe",
      draftJson: withGallery("http://monogram-cv.pages.dev/media/users/user_jane/avatar.webp"),
    });
    expect(httpOutcome.status).toBe(400);
    expect(httpOutcome.body.code).toBe("INVALID_PROFILE");

    const r2Profile = makeValidProfile({
      identity: {
        ...base.identity,
        avatar: {
          mode: "image",
          initials: "JD",
          accentColor: "#0F172A",
          imageUrl: "https://monogram-cv.pages.dev/media/users/user_jane/avatar.webp",
        },
      },
      work: {
        enabled: true,
        items: [
          {
            ...base.work.items[0],
            thumbnailUrl: "https://monogram-cv.pages.dev/media/users/user_jane/projects/w1.webp",
            gallery: [
              { url: "https://monogram-cv.pages.dev/media/users/user_jane/projects/w1/g1.webp" },
            ],
          },
        ],
      },
    });
    const r2Outcome = await createPortfolioForUser(deps, auth, {
      slug: "jane-doe",
      draftJson: r2Profile,
    });
    expect(r2Outcome.status).toBe(201);
  });

  it("migrates legacy theme ids when returning a stored portfolio", async () => {
    const { deps, portfolioRepo } = makeDeps();
    const auth = { userId: "user_jane", email: "jane@example.com" };
    await createPortfolioForUser(deps, auth, { slug: "jane-doe", draftJson: makeValidProfile() });
    const row = [...portfolioRepo.rows.values()][0];
    const legacyProfile = {
      ...row.draftJson,
      theme: { ...row.draftJson.theme, id: "aurelia" },
    };
    portfolioRepo.rows.set(row.id, { ...row, themeId: "aurelia" as never, draftJson: legacyProfile as never });

    const outcome = await getPortfolioForUser(deps, auth);
    expect(outcome.status).toBe(200);
    expect(outcome.body.portfolio?.draftJson.theme.id).toBe("aurelia");
    expect(outcome.body.portfolio?.themeId).toBe("aurelia");
  });
});

// ---------------------------------------------------------------------------
// PATCH
// ---------------------------------------------------------------------------

describe("updatePortfolioForUser", () => {
  it("saves a draft update", async () => {
    const { deps, portfolioRepo } = makeDeps();
    const auth = { userId: "user_jane", email: "jane@example.com" };
    await createPortfolioForUser(deps, auth, { slug: "jane-doe", draftJson: makeValidProfile() });

    const next = makeValidProfile();
    next.identity.headline = "Updated Headline Here";
    const outcome = await updatePortfolioForUser(deps, auth, { draftJson: next });
    expect(outcome.status).toBe(200);
    const stored = await portfolioRepo.getByUserId("user_jane");
    expect(stored?.draftJson.identity.headline).toBe("Updated Headline Here");
  });

  it("rejects invalid drafts (400) and entitlement violations (403)", async () => {
    const { deps } = makeDeps();
    deps.openAccess = false;
    const auth = { userId: "user_jane", email: "jane@example.com" };
    await createPortfolioForUser(deps, auth, { slug: "jane-doe", draftJson: makeValidProfile() });

    const bad = await updatePortfolioForUser(deps, auth, { draftJson: { nope: 1 } });
    expect(bad.status).toBe(400);

    const proTheme = makeValidProfile({
      theme: { id: "salon", accentColor: "#0F172A", hideFooterBadge: false },
    });
    const forbidden = await updatePortfolioForUser(deps, auth, { draftJson: proTheme });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe("PLAN_UPGRADE_REQUIRED");
  });

  it("404s when no portfolio exists", async () => {
    const { deps } = makeDeps();
    const outcome = await updatePortfolioForUser(
      deps,
      { userId: "user_ghost", email: "g@example.com" },
      { draftJson: makeValidProfile() },
    );
    expect(outcome.status).toBe(404);
  });

  it("validates slug renames: 400 invalid, 409 taken", async () => {
    const { deps } = makeDeps();
    const authA = { userId: "user_a", email: "a@example.com" };
    const authB = { userId: "user_b", email: "b@example.com" };
    await createPortfolioForUser(deps, authA, { slug: "alpha-user", draftJson: makeValidProfile() });
    await createPortfolioForUser(deps, authB, { slug: "bravo-user", draftJson: makeValidProfile() });

    expect((await updatePortfolioForUser(deps, authA, { slug: "No Good!" })).status).toBe(400);
    const taken = await updatePortfolioForUser(deps, authA, { slug: "bravo-user" });
    expect(taken.status).toBe(409);
    expect(taken.body.code).toBe("SLUG_TAKEN");
  });

  it("on slug rename while published: purges old KV key and syncs new slug + active custom domain", async () => {
    const { deps, cache, auth } = await seedPublished();
    expect(await cache.get("jane-doe.monogram-cv.pages.dev")).toMatchObject({ status: "published" });
    expect(await cache.get("drjane.com")).toMatchObject({ status: "published" });

    const outcome = await updatePortfolioForUser(deps, auth, { slug: "jane-md" });
    expect(outcome.status).toBe(200);
    const updated = outcome.body.portfolio as PortfolioRecord;
    expect(updated.slug).toBe("jane-md");
    expect(updated.isPublished).toBe(true);

    expect(cache.deleted).toContain("jane-doe.monogram-cv.pages.dev");
    expect(await cache.get("jane-doe.monogram-cv.pages.dev")).toBeNull();

    const newEntry = await cache.get("jane-md.monogram-cv.pages.dev");
    expect(newEntry?.status).toBe("published");
    if (newEntry?.status === "published") expect(newEntry.slug).toBe("jane-md");

    const customEntry = await cache.get("drjane.com");
    expect(customEntry?.status).toBe("published");
    if (customEntry?.status === "published") expect(customEntry.slug).toBe("jane-md");
  });

  it("slug rename while unpublished does not touch KV", async () => {
    const { deps, cache } = makeDeps();
    const auth = { userId: "user_jane", email: "jane@example.com" };
    await createPortfolioForUser(deps, auth, { slug: "jane-doe", draftJson: makeValidProfile() });
    const outcome = await updatePortfolioForUser(deps, auth, { slug: "jane-md" });
    expect(outcome.status).toBe(200);
    expect(cache.deleted).toEqual([]);
    expect(cache.entries.size).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Publish / unpublish
// ---------------------------------------------------------------------------

describe("publish / unpublish", () => {
  it("publish freezes the draft, syncs KV for subdomain + active domain, returns liveUrl", async () => {
    const { deps, cache, auth } = await seedPublished();
    // seedPublished already published once; publish again to assert the outcome shape.
    const outcome = await publishPortfolioForUser(deps, auth);
    expect(outcome.status).toBe(200);
    expect(outcome.body.liveUrl).toBe("https://drjane.com/");
    const portfolio = outcome.body.portfolio as PortfolioRecord;
    expect(portfolio.isPublished).toBe(true);
    expect(portfolio.publishedJson).not.toBeNull();
    expect((await cache.get("jane-doe.monogram-cv.pages.dev"))?.status).toBe("published");
    expect((await cache.get("drjane.com"))?.status).toBe("published");
  });

  it("publish returns the path-based Pages URL when there is no active custom domain", async () => {
    const { deps } = makeDeps();
    const auth = { userId: "user_jane", email: "jane@example.com" };
    const created = await createPortfolioForUser(deps, auth, {
      slug: "jane-doe",
      draftJson: makeValidProfile(),
    });
    expect(created.status).toBe(201);

    const outcome = await publishPortfolioForUser(deps, auth);
    expect(outcome.status).toBe(200);
    expect(outcome.body.liveUrl).toBe("https://monogram-cv.pages.dev/p/jane-doe");
  });

  it("publish 403s when the stored draft violates plan entitlements", async () => {
    const { deps, portfolioRepo, userRepo, cache } = makeDeps();
    deps.openAccess = false;
    await userRepo.upsertUser({ id: "user_free", email: "free@example.com", plan: "free" });
    // Bypass service-layer entitlement check by seeding the repo directly.
    await portfolioRepo.createPortfolio({
      id: "pf_bad",
      userId: "user_free",
      slug: "free-user",
      draftJson: makeValidProfile({
        theme: { id: "nocturne", accentColor: "#172554", hideFooterBadge: false },
      }),
    });
    const outcome = await publishPortfolioForUser(deps, {
      userId: "user_free",
      email: "free@example.com",
    });
    expect(outcome.status).toBe(403);
    expect(outcome.body.code).toBe("PLAN_UPGRADE_REQUIRED");
    expect(cache.entries.size).toBe(0);
  });

  it("publish and unpublish 404 without a portfolio", async () => {
    const { deps } = makeDeps();
    const auth = { userId: "user_ghost", email: "g@example.com" };
    expect((await publishPortfolioForUser(deps, auth)).status).toBe(404);
    expect((await unpublishPortfolioForUser(deps, auth)).status).toBe(404);
  });

  it("unpublish flips is_published off and purges KV synchronously", async () => {
    const { deps, cache, auth, portfolioRepo } = await seedPublished();
    const outcome = await unpublishPortfolioForUser(deps, auth);
    expect(outcome.status).toBe(200);
    const portfolio = outcome.body.portfolio as PortfolioRecord;
    expect(portfolio.isPublished).toBe(false);
    expect((await portfolioRepo.getByUserId("user_jane"))?.isPublished).toBe(false);
    expect(cache.deleted).toContain("jane-doe.monogram-cv.pages.dev");
    expect(cache.deleted).toContain("drjane.com");
    expect(await cache.get("jane-doe.monogram-cv.pages.dev")).toBeNull();
    expect(await cache.get("drjane.com")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Onboarding claim reconciliation
// ---------------------------------------------------------------------------

describe("onboarding claim reconciliation", () => {
  const draft = () => ({ slug: "jane-doe", profile: makeValidProfile() });

  it("existing D1 portfolio clears the local draft and never claims", async () => {
    const clearDraft = vi.fn();
    const createPortfolio = vi.fn<OnboardingClaimDeps["createPortfolio"]>(async () => {
      throw new Error("must not be called");
    });
    const result = await reconcileOnboardingClaim({
      fetchCurrent: async () => ({
        status: 200,
        body: { portfolio: { id: "pf_1", slug: "jane-doe" }, user: { id: "user_jane", plan: "free" } },
      }),
      createPortfolio,
      loadDraft: () => draft(),
      clearDraft,
    });
    expect(result.kind).toBe("existing");
    if (result.kind === "existing") {
      expect((result.portfolio as { id: string }).id).toBe("pf_1");
    }
    expect(clearDraft).toHaveBeenCalledTimes(1);
    expect(createPortfolio).not.toHaveBeenCalled();
  });

  it("missing D1 portfolio claims the wizard draft with normalizeForPlan", async () => {
    const clearDraft = vi.fn();
    const createPortfolio = vi.fn<OnboardingClaimDeps["createPortfolio"]>(async (input) => {
      expect(input.slug).toBe("jane-doe");
      expect(input.publishNow).toBe(false);
      expect(input.normalizeForPlan).toBe(true);
      return { status: 201, body: { portfolio: { id: "pf_new", slug: input.slug } } };
    });
    const result = await reconcileOnboardingClaim({
      fetchCurrent: async () => ({ status: 200, body: { portfolio: null, user: { id: "user_jane" } } }),
      createPortfolio,
      loadDraft: () => draft(),
      clearDraft,
    });
    expect(result.kind).toBe("claimed");
    expect(createPortfolio).toHaveBeenCalledTimes(1);
    expect(clearDraft).toHaveBeenCalledTimes(1);
  });

  it("surfaces normalizedNotice on claim", async () => {
    const result = await reconcileOnboardingClaim({
      fetchCurrent: async () => ({ status: 200, body: { portfolio: null, user: {} } }),
      createPortfolio: async () => ({
        status: 201,
        body: { portfolio: { id: "pf_new" }, normalizedNotice: ["Theme requires Pro"] },
      }),
      loadDraft: () => draft(),
      clearDraft: () => {},
    });
    expect(result.kind).toBe("claimed");
    if (result.kind === "claimed") expect(result.normalizedNotice).toEqual(["Theme requires Pro"]);
  });

  it("409 SLUG_TAKEN keeps the draft and prompts for a slug retry", async () => {
    const clearDraft = vi.fn();
    const result = await reconcileOnboardingClaim({
      fetchCurrent: async () => ({ status: 200, body: { portfolio: null, user: {} } }),
      createPortfolio: async () => ({
        status: 409,
        body: { error: "Slug is already taken", code: "SLUG_TAKEN" },
      }),
      loadDraft: () => draft(),
      clearDraft,
    });
    expect(result.kind).toBe("slug-conflict");
    if (result.kind === "slug-conflict") {
      expect(result.slug).toBe("jane-doe");
      expect(result.draft.profile?.identity.fullName).toBe("Jane Doe");
    }
    expect(clearDraft).not.toHaveBeenCalled();
  });

  it("retrying with a fresh slug claims and clears the draft", async () => {
    const clearDraft = vi.fn();
    const seenSlugs: string[] = [];
    const deps: OnboardingClaimDeps = {
      fetchCurrent: async () => ({ status: 200, body: { portfolio: null, user: {} } }),
      createPortfolio: async (input) => {
        seenSlugs.push(input.slug);
        return { status: 201, body: { portfolio: { id: "pf_new", slug: input.slug } } };
      },
      loadDraft: () => draft(),
      clearDraft,
    };
    const conflict = await reconcileOnboardingClaim({
      ...deps,
      createPortfolio: async () => ({ status: 409, body: { code: "SLUG_TAKEN", error: "taken" } }),
    });
    expect(conflict.kind).toBe("slug-conflict");
    if (conflict.kind !== "slug-conflict") return;

    const retried = await claimDraftWithSlug(deps, conflict.draft, "Jane-MD");
    expect(retried.kind).toBe("claimed");
    expect(seenSlugs).toEqual(["jane-md"]);
    expect(clearDraft).toHaveBeenCalledTimes(1);
  });

  it("neither server portfolio nor draft -> empty", async () => {
    const result = await reconcileOnboardingClaim({
      fetchCurrent: async () => ({ status: 200, body: { portfolio: null, user: {} } }),
      createPortfolio: async () => {
        throw new Error("must not be called");
      },
      loadDraft: () => null,
      clearDraft: () => {},
    });
    expect(result.kind).toBe("empty");
  });
});
