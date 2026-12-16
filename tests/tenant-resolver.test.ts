import { describe, expect, it } from "vitest";
import type { DomainRecord, PortfolioRecord } from "../src/lib/db/schema";
import {
  TenantResolver,
  purgePortfolioFromCache,
  resolveTenantByHost,
  syncPublishedPortfolioToCache,
  type WaitUntilFn,
} from "../src/lib/cache/tenant-resolver";
import type {
  CacheEntry,
  CacheStore,
  DomainRepo,
  PortfolioRepo,
  PublishedSitePayload,
} from "../src/lib/repos/types";
import { makeValidProfile } from "./fixtures";

const APP_HOST = "monogram.cv";
const PROFILE = makeValidProfile();

function makePortfolio(overrides: Partial<PortfolioRecord> = {}): PortfolioRecord {
  return {
    id: "p1",
    userId: "user_1",
    slug: "jane-doe",
    themeId: "precision-index",
    draftJson: PROFILE,
    publishedJson: PROFILE,
    isPublished: true,
    publishedAt: new Date("2026-01-01T00:00:00Z"),
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  } as PortfolioRecord;
}

function makeDomain(overrides: Partial<DomainRecord> = {}): DomainRecord {
  return {
    id: "d1",
    portfolioId: "p1",
    userId: "user_1",
    hostname: "janedoe.com",
    cfCustomHostnameId: "cf-1",
    status: "active",
    sslStatus: "active",
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as DomainRecord;
}

/** In-memory CacheStore recording every write (host, kind, ttl). */
class FakeCache implements CacheStore {
  entries = new Map<string, CacheEntry>();
  publishedPuts: string[] = [];
  tombstonePuts: Array<{ host: string; ttl?: number }> = [];
  deletes: string[] = [];

  async get(hostname: string): Promise<CacheEntry | null> {
    return this.entries.get(hostname) ?? null;
  }
  async putPublished(hostname: string, payload: PublishedSitePayload): Promise<void> {
    this.publishedPuts.push(hostname);
    this.entries.set(hostname, payload);
  }
  async putTombstone(hostname: string, ttlSeconds?: number): Promise<void> {
    this.tombstonePuts.push({ host: hostname, ttl: ttlSeconds });
    this.entries.set(hostname, { status: "tombstone", hostname });
  }
  async delete(hostname: string): Promise<void> {
    this.deletes.push(hostname);
    this.entries.delete(hostname);
  }
}

/** In-memory repos with call counters to prove D1 was/wasn't touched. */
class FakeRepos {
  portfolio: PortfolioRecord | null = null;
  domain: DomainRecord | null = null;
  getBySlugCalls = 0;
  getByIdCalls = 0;
  getActiveByHostnameCalls = 0;

  portfolioRepo: PortfolioRepo = {
    getById: async (id) => {
      this.getByIdCalls++;
      return this.portfolio?.id === id ? this.portfolio : null;
    },
    getBySlug: async (slug) => {
      this.getBySlugCalls++;
      return this.portfolio?.slug === slug ? this.portfolio : null;
    },
    getByUserId: async () => this.portfolio,
    slugExists: async (slug) => this.portfolio?.slug === slug,
    createPortfolio: async () => { throw new Error("not implemented"); },
    updateDraftByUserId: async () => null,
    publishByUserId: async () => null,
    unpublishByUserId: async () => null,
  };

  domainRepo: DomainRepo = {
    getByHostname: async (hostname) =>
      this.domain?.hostname === hostname ? this.domain : null,
    getActiveByHostname: async (hostname) => {
      this.getActiveByHostnameCalls++;
      return this.domain?.hostname === hostname && this.domain.status === "active"
        ? this.domain
        : null;
    },
    getByPortfolioId: async (id) =>
      this.domain?.portfolioId === id ? this.domain : null,
    createDomain: async () => { throw new Error("not implemented"); },
    updateStatus: async () => null,
    deleteById: async () => {},
    deleteByPortfolioId: async () => {},
  };
}

function waitUntilCollector() {
  const promises: Promise<unknown>[] = [];
  const waitUntil: WaitUntilFn = (p) => { promises.push(p); };
  return { promises, waitUntil, flush: () => Promise.all(promises) };
}

describe("resolveTenantByHost — KV hits", () => {
  it("KV published hit returns immediately without touching D1", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    cache.entries.set("jane-doe.monogram.cv", {
      status: "published",
      slug: "jane-doe",
      hostname: "jane-doe.monogram.cv",
      profile: PROFILE,
      publishedAt: "2026-01-01T00:00:00.000Z",
    });
    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram.cv",
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
    });
    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.source).toBe("kv");
      expect(result.profile.identity.fullName).toBe("Jane Doe");
      expect(result.slug).toBe("jane-doe");
    }
    expect(repos.getBySlugCalls).toBe(0);
    expect(repos.getActiveByHostnameCalls).toBe(0);
  });

  it("KV hit clamps legacy Pro theme and work items for Free plan after migration", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    const base = makeValidProfile();
    const legacy = {
      ...base,
      theme: { ...base.theme, id: "editorial-serif" },
      work: { ...base.work, items: Array.from({ length: 6 }, (_, i) => ({ id: `w${i}`, title: `Work ${i}`, description: "x" })) },
    };
    cache.entries.set("jane-doe.monogram.cv", {
      status: "published",
      slug: "jane-doe",
      hostname: "jane-doe.monogram.cv",
      profile: legacy as never,
      publishedAt: "2026-01-01T00:00:00.000Z",
      plan: "free",
    });
    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram.cv",
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
    });
    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.profile.theme.id).toBe("precision-index");
      expect(result.profile.work.items).toHaveLength(4);
      expect(result.effectiveThemeId).toBe("precision-index");
    }
  });

  it("KV tombstone hit returns not_found without touching D1", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    cache.entries.set("ghost.monogram.cv", {
      status: "tombstone",
      hostname: "ghost.monogram.cv",
    });
    const result = await resolveTenantByHost({
      hostname: "ghost.monogram.cv",
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
    });
    expect(result.status).toBe("not_found");
    if (result.status === "not_found") expect(result.source).toBe("kv-tombstone");
    expect(repos.getBySlugCalls).toBe(0);
    expect(repos.getByIdCalls).toBe(0);
    expect(repos.getActiveByHostnameCalls).toBe(0);
  });
});

describe("resolveTenantByHost — KV miss → D1", () => {
  it("subdomain miss queries D1 by slug and backfills KV via waitUntil", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    repos.portfolio = makePortfolio();
    const { promises, waitUntil, flush } = waitUntilCollector();

    const resultPromise = resolveTenantByHost({
      hostname: "jane-doe.monogram.cv",
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
      waitUntil,
    });
    const result = await resultPromise;
    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.source).toBe("d1");
      expect(result.profile).toEqual(PROFILE);
    }
    expect(repos.getBySlugCalls).toBe(1);
    // Backfill was scheduled through waitUntil, not awaited inline.
    expect(promises).toHaveLength(1);
    await flush();
    const cached = await cache.get("jane-doe.monogram.cv");
    expect(cached?.status).toBe("published");
    if (cached?.status === "published") {
      expect(cached.profile.identity.fullName).toBe("Jane Doe");
      expect(cached.publishedAt).toBe("2026-01-01T00:00:00.000Z");
    }
  });

  it("custom-domain miss queries D1 by active domain then portfolio id", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    repos.portfolio = makePortfolio();
    repos.domain = makeDomain();
    const { waitUntil, flush } = waitUntilCollector();

    const result = await resolveTenantByHost({
      hostname: "janedoe.com",
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
      waitUntil,
    });
    expect(result.status).toBe("found");
    expect(repos.getActiveByHostnameCalls).toBe(1);
    expect(repos.getByIdCalls).toBe(1);
    await flush();
    expect((await cache.get("janedoe.com"))?.status).toBe("published");
  });

  it("pending (non-active) custom domain does not resolve", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    repos.portfolio = makePortfolio();
    repos.domain = makeDomain({ status: "pending", sslStatus: "pending" });

    const result = await resolveTenantByHost({
      hostname: "janedoe.com",
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
    });
    expect(result.status).toBe("not_found");
    expect(repos.getByIdCalls).toBe(0);
  });

  it("missing portfolio writes a 60s tombstone via waitUntil", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    const { promises, waitUntil, flush } = waitUntilCollector();

    const result = await resolveTenantByHost({
      hostname: "nobody.monogram.cv",
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
      waitUntil,
    });
    expect(result.status).toBe("not_found");
    if (result.status === "not_found") expect(result.source).toBe("d1");
    expect(promises).toHaveLength(1);
    await flush();
    expect(cache.tombstonePuts).toEqual([{ host: "nobody.monogram.cv", ttl: 60 }]);
    expect((await cache.get("nobody.monogram.cv"))?.status).toBe("tombstone");
  });

  it("unpublished portfolio is treated as not found + tombstone", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    repos.portfolio = makePortfolio({ isPublished: false, publishedJson: null });

    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram.cv",
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
    });
    expect(result.status).toBe("not_found");
    expect(cache.tombstonePuts).toEqual([{ host: "jane-doe.monogram.cv", ttl: 60 }]);
  });

  it("without waitUntil the backfill still completes before returning", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    repos.portfolio = makePortfolio();

    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram.cv",
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
    });
    expect(result.status).toBe("found");
    expect((await cache.get("jane-doe.monogram.cv"))?.status).toBe("published");
  });

  it("TenantResolver class form resolves the same way", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    repos.portfolio = makePortfolio();
    const resolver = new TenantResolver({
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
    });
    const result = await resolver.resolve("jane-doe.monogram.cv");
    expect(result.status).toBe("found");
  });
});

describe("publish sync & purge — dual-host", () => {
  it("sync writes BOTH subdomain and active custom domain synchronously", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    repos.domain = makeDomain({ status: "active" });

    await syncPublishedPortfolioToCache({
      cache,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
      portfolio: makePortfolio(),
    });

    expect(new Set(cache.publishedPuts)).toEqual(
      new Set(["jane-doe.monogram.cv", "janedoe.com"]),
    );
    expect((await cache.get("jane-doe.monogram.cv"))?.status).toBe("published");
    expect((await cache.get("janedoe.com"))?.status).toBe("published");
  });

  it("sync skips a non-active custom domain", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    repos.domain = makeDomain({ status: "pending" });

    await syncPublishedPortfolioToCache({
      cache,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
      portfolio: makePortfolio(),
    });

    expect(cache.publishedPuts).toEqual(["jane-doe.monogram.cv"]);
  });

  it("sync with no domain row writes only the subdomain", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();

    await syncPublishedPortfolioToCache({
      cache,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
      portfolio: makePortfolio(),
    });

    expect(cache.publishedPuts).toEqual(["jane-doe.monogram.cv"]);
  });

  it("purge deletes BOTH hosts", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    repos.domain = makeDomain({ status: "active" });
    await syncPublishedPortfolioToCache({
      cache,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
      portfolio: makePortfolio(),
    });

    await purgePortfolioFromCache({
      cache,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
      portfolio: makePortfolio(),
    });

    expect(new Set(cache.deletes)).toEqual(new Set(["jane-doe.monogram.cv", "janedoe.com"]));
    expect(await cache.get("jane-doe.monogram.cv")).toBeNull();
    expect(await cache.get("janedoe.com")).toBeNull();
  });

  it("purge by slug/customHostname without a portfolio record", async () => {
    const cache = new FakeCache();
    await purgePortfolioFromCache({
      cache,
      appHost: APP_HOST,
      slug: "jane-doe",
      customHostname: "janedoe.com",
    });
    expect(new Set(cache.deletes)).toEqual(new Set(["jane-doe.monogram.cv", "janedoe.com"]));
  });
});

describe("schema safety on cache/D1 read", () => {
  it("treats corrupt KV payload as miss and heals from valid D1 row", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    repos.portfolio = makePortfolio();
    await cache.putPublished("jane-doe.monogram.cv", {
      status: "published",
      slug: "jane-doe",
      hostname: "jane-doe.monogram.cv",
      profile: { broken: true } as unknown as ReturnType<typeof makeValidProfile>,
      publishedAt: null,
    });

    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram.cv",
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
    });

    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.source).toBe("d1");
      expect(result.profile.identity.fullName).toBe("Jane Doe");
    }
    expect(repos.getBySlugCalls).toBe(1);
    const healed = await cache.get("jane-doe.monogram.cv");
    expect(healed?.status).toBe("published");
  });

  it("rejects corrupt D1 publishedJson as not_found without caching garbage", async () => {
    const cache = new FakeCache();
    const repos = new FakeRepos();
    repos.portfolio = makePortfolio({
      publishedJson: { corrupt: true } as unknown as ReturnType<typeof makeValidProfile>,
    });

    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram.cv",
      cache,
      portfolioRepo: repos.portfolioRepo,
      domainRepo: repos.domainRepo,
      appHost: APP_HOST,
    });

    expect(result.status).toBe("not_found");
    expect(cache.publishedPuts).toEqual([]);
  });
});
