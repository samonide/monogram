import { describe, expect, it, vi } from "vitest";
import { h } from "preact";
import { render } from "preact-render-to-string";
import { DomainSettings } from "../src/components/console/DomainSettings";
import {
  publishPortfolioForUser,
  unpublishPortfolioForUser,
  updatePortfolioForUser,
  createPortfolioForUser,
  type PortfolioServiceDeps,
} from "../src/lib/api/portfolio-service";
import {
  connectDomainForUser,
  deleteDomainForUser,
  verifyDomainForUser,
  type DomainServiceDeps,
} from "../src/lib/api/domain-service";
import {
  createCloudflareSaasClient,
  mapCloudflareCustomHostname,
  type CloudflareCustomHostname,
  type CloudflareSaasClient,
} from "../src/lib/cloudflare/saas";
import { isValidExternalDomain } from "../src/lib/routing/host";
import { isValidExternalDomain as isValidExternalDomainFromSchema } from "../src/lib/schema/portfolio";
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
import { DELETE as domainsDELETE, POST as domainsPOST } from "../src/pages/api/domains/index";
import { makeValidProfile } from "./fixtures";

// ---------------------------------------------------------------------------
// isValidExternalDomain
// ---------------------------------------------------------------------------

describe("isValidExternalDomain", () => {
  it("accepts normal external FQDNs and normalizes case/trailing dot", () => {
    expect(isValidExternalDomain("drrahman.com")).toEqual({ ok: true, hostname: "drrahman.com" });
    expect(isValidExternalDomain(" WWW.Example.CO.UK. ")).toEqual({
      ok: true,
      hostname: "www.example.co.uk",
    });
    expect(isValidExternalDomain("a.io")).toEqual({ ok: true, hostname: "a.io" });
    expect(isValidExternalDomain("sub.dr-jane-clinic.example.org")).toMatchObject({ ok: true });
    expect(isValidExternalDomain("example.xn--p1ai")).toMatchObject({ ok: true });
  });

  it("rejects the app host family", () => {
    for (const host of ["monogram-cv.pages.dev", "www.monogram-cv.pages.dev", "*.monogram-cv.pages.dev", "jane.monogram-cv.pages.dev"]) {
      const r = isValidExternalDomain(host);
      expect(r.ok, host).toBe(false);
      expect(r.error, host).toBeTruthy();
    }
    // respects a custom app host argument
    expect(isValidExternalDomain("example.com", "example.com").ok).toBe(false);
    expect(isValidExternalDomain("example.com").ok).toBe(true);
  });

  it("rejects IP literals, localhost and internal suffixes", () => {
    for (const host of [
      "192.168.1.1",
      "203.0.113.9",
      "1.2.3.4",
      "::1",
      "[::1]",
      "localhost",
      "dev.localhost",
      "host.local",
      "host.internal",
      "host.arpa",
      "host.lan",
    ]) {
      expect(isValidExternalDomain(host).ok, host).toBe(false);
    }
  });

  it("rejects malformed FQDNs", () => {
    for (const host of [
      "",
      "   ",
      "nodot",
      "example.c",
      "example.123",
      "-bad.com",
      "bad-.com",
      "bad..com",
      ".example.com",
      "exam ple.com",
      "bad_host.com",
      "*.example.com",
      `${"a".repeat(64)}.com`,
      `${"a".repeat(250)}.com`,
    ]) {
      expect(isValidExternalDomain(host).ok, JSON.stringify(host)).toBe(false);
    }
  });

  it("is re-exported from the portfolio schema module", () => {
    expect(isValidExternalDomainFromSchema).toBe(isValidExternalDomain);
  });
});

// ---------------------------------------------------------------------------
// Cloudflare for SaaS client
// ---------------------------------------------------------------------------

function cfEnvelope(result: Record<string, unknown>) {
  return { success: true, errors: [], messages: [], result };
}

function fakeFetch(responder: (call: { url: string; init?: RequestInit }) => Response) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetchFn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, init });
    return responder({ url, init });
  });
  return { calls, fetchFn };
}

describe("CloudflareSaasClient", () => {
  it("POSTs a DV/http custom hostname with min TLS 1.2 and maps the result", async () => {
    const { calls, fetchFn } = fakeFetch(() =>
      Response.json(
        cfEnvelope({
          id: "cf_1",
          hostname: "drjane.com",
          status: "pending",
          ssl: { status: "pending", method: "http", type: "dv" },
          verification_errors: [],
        }),
      ),
    );
    const client = createCloudflareSaasClient({ apiToken: "tok", zoneId: "zone1", fetchFn });
    const created = await client.createCustomHostname("DrJane.com");

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(
      "https://api.cloudflare.com/client/v4/zones/zone1/custom_hostnames",
    );
    expect(calls[0].init?.method).toBe("POST");
    const headers = calls[0].init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer tok");
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({
      hostname: "drjane.com",
      ssl: { method: "http", type: "dv", settings: { min_tls_version: "1.2" } },
    });
    expect(created).toMatchObject({
      id: "cf_1",
      hostname: "drjane.com",
      status: "pending",
      sslStatus: "pending",
      lastError: null,
    });
  });

  it("maps active statuses and collects verification/validation errors into lastError", async () => {
    const mapped = mapCloudflareCustomHostname({
      id: "cf_2",
      hostname: "blocked.example.com",
      status: "blocked",
      verification_errors: ["DNS record not found"],
      ssl: { status: "error", validation_errors: ["TXT validation failed"] },
    });
    expect(mapped.status).toBe("error");
    expect(mapped.sslStatus).toBe("error");
    expect(mapped.lastError).toContain("DNS record not found");
    expect(mapped.lastError).toContain("TXT validation failed");

    const active = mapCloudflareCustomHostname(cfEnvelope({
      id: "cf_3",
      hostname: "ok.example.com",
      status: "active",
      ssl: { status: "active" },
    }));
    expect(active).toMatchObject({ status: "active", sslStatus: "active", lastError: null });
  });

  it("GETs and DELETEs individual custom hostnames", async () => {
    const { calls, fetchFn } = fakeFetch(({ init }) =>
      init?.method === "DELETE"
        ? Response.json(cfEnvelope({ id: "cf_1" }))
        : Response.json(cfEnvelope({ id: "cf_1", hostname: "drjane.com", status: "active", ssl: { status: "active" } })),
    );
    const client = createCloudflareSaasClient({ apiToken: "tok", zoneId: "zone1", fetchFn });
    const got = await client.getCustomHostname("cf_1");
    expect(got.status).toBe("active");
    expect(calls[0].url).toContain("/zones/zone1/custom_hostnames/cf_1");
    expect(calls[0].init?.method).toBe("GET");

    await client.deleteCustomHostname("cf_1");
    expect(calls[1].init?.method).toBe("DELETE");
  });

  it("throws a CloudflareApiError with the HTTP status on failure", async () => {
    const { fetchFn } = fakeFetch(() =>
      Response.json(
        { success: false, errors: [{ code: 1440, message: "Hostname already exists" }] },
        { status: 409 },
      ),
    );
    const client = createCloudflareSaasClient({ apiToken: "tok", zoneId: "zone1", fetchFn });
    await expect(client.createCustomHostname("taken.com")).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining("already exists"),
    });
  });
});

// ---------------------------------------------------------------------------
// In-memory fakes (domain-aware: getActiveByHostname requires SSL active)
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
  async updateEntitlements(input: { userId: string; plan: UserRecord["plan"] }) {
    const existing = this.users.get(input.userId);
    if (!existing) return null;
    const row = { ...existing, plan: input.plan, updatedAt: new Date() } as UserRecord;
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
    const updated: PortfolioRecord = {
      ...existing,
      publishedJson: structuredClone(publishedJson),
      themeId: publishedJson.theme.id,
      isPublished: true,
      publishedAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.set(existing.id, updated);
    return updated;
  }
  async unpublishByUserId(userId: string) {
    const existing = await this.getByUserId(userId);
    if (!existing) return null;
    const updated: PortfolioRecord = { ...existing, isPublished: false, publishedAt: null, updatedAt: new Date() };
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
    // Phase 5 gate: BOTH status and sslStatus must be active.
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
      lastError: input.lastError ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(row.id, row);
    return row;
  }
  async updateStatus(id: string, update: { status?: DomainStatus; sslStatus?: DomainSslStatus; cfCustomHostnameId?: string | null; lastError?: string | null }) {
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

function fakeSaas(overrides: Partial<CloudflareSaasClient> = {}): CloudflareSaasClient {
  const base: CloudflareCustomHostname = {
    id: "cf_1",
    hostname: "drjane.com",
    status: "pending",
    sslStatus: "pending",
    lastError: null,
    raw: {},
  };
  return {
    createCustomHostname: vi.fn(async (hostname: string | { hostname: string }) => ({
      ...base,
      hostname: typeof hostname === "string" ? hostname : hostname.hostname,
    })),
    getCustomHostname: vi.fn(async () => ({ ...base })),
    deleteCustomHostname: vi.fn(async () => undefined),
    ...overrides,
  };
}

function makeWorld() {
  const userRepo = new FakeUserRepo();
  const portfolioRepo = new FakePortfolioRepo();
  const domainRepo = new FakeDomainRepo();
  const cache = new FakeCache();
  let seq = 0;
  const createId = () => `id_${++seq}`;
  const portfolioDeps: PortfolioServiceDeps = {
    userRepo,
    portfolioRepo,
    domainRepo,
    cache,
    appHost: "monogram-cv.pages.dev",
    createId,
  };
  const saas = fakeSaas();
  const domainDeps: DomainServiceDeps = {
    userRepo,
    portfolioRepo,
    domainRepo,
    cache,
    saas,
    appHost: "monogram-cv.pages.dev",
    createId,
  };
  return { userRepo, portfolioRepo, domainRepo, cache, saas, portfolioDeps, domainDeps };
}

const AUTH = { userId: "user_jane", email: "jane@example.com" };

async function seedUserWithPortfolio(world: ReturnType<typeof makeWorld>, plan: "free" | "pro") {
  await world.userRepo.upsertUser({ id: AUTH.userId, email: AUTH.email, plan });
  const created = await createPortfolioForUser(world.portfolioDeps, AUTH, {
    slug: "jane-doe",
    draftJson: makeValidProfile(),
  });
  expect(created.status).toBe(201);
  return created.body.portfolio as PortfolioRecord;
}

// ---------------------------------------------------------------------------
// POST /api/domains (connect)
// ---------------------------------------------------------------------------

describe("connect domain (POST /api/domains)", () => {
  it("201s for Pro, persists a pending row, and returns the CNAME target", async () => {
    const world = makeWorld();
    const portfolio = await seedUserWithPortfolio(world, "pro");

    const outcome = await connectDomainForUser(world.domainDeps, AUTH, { hostname: "DrJane.com." });
    expect(outcome.status).toBe(201);
    expect(outcome.body.cnameTarget).toBe("fallback.monogram-cv.pages.dev");
    const domain = outcome.body.domain as DomainRecord;
    expect(domain).toMatchObject({
      hostname: "drjane.com",
      status: "pending",
      sslStatus: "pending",
      cfCustomHostnameId: "cf_1",
      portfolioId: portfolio.id,
    });
    expect(world.saas.createCustomHostname).toHaveBeenCalledWith("drjane.com");
  });

  it("403 PRO_REQUIRED on Free", async () => {
    const world = makeWorld();
    await seedUserWithPortfolio(world, "free");
    const outcome = await connectDomainForUser(world.domainDeps, AUTH, { hostname: "drjane.com" });
    expect(outcome.status).toBe(403);
    expect(outcome.body.code).toBe("PRO_REQUIRED");
    expect(world.domainRepo.rows.size).toBe(0);
  });

  it("404s when the user has no portfolio", async () => {
    const world = makeWorld();
    await world.userRepo.upsertUser({ id: AUTH.userId, email: AUTH.email, plan: "pro" });
    const outcome = await connectDomainForUser(world.domainDeps, AUTH, { hostname: "drjane.com" });
    expect(outcome.status).toBe(404);
  });

  it("400 INVALID_DOMAIN for app-host/IP/localhost values", async () => {
    const world = makeWorld();
    await seedUserWithPortfolio(world, "pro");
    for (const hostname of ["monogram-cv.pages.dev", "*.monogram-cv.pages.dev", "192.168.1.1", "localhost", "not a domain"]) {
      const outcome = await connectDomainForUser(world.domainDeps, AUTH, { hostname });
      expect(outcome.status, hostname).toBe(400);
      expect(outcome.body.code, hostname).toBe("INVALID_DOMAIN");
    }
    expect(world.saas.createCustomHostname).not.toHaveBeenCalled();
  });

  it("409 DOMAIN_TAKEN when another user owns the hostname", async () => {
    const world = makeWorld();
    const portfolioA = await seedUserWithPortfolio(world, "pro");
    await world.domainRepo.createDomain({
      id: "dom_a",
      portfolioId: portfolioA.id,
      userId: AUTH.userId,
      hostname: "shared.com",
    });
    // second pro user with own portfolio
    const authB = { userId: "user_bob", email: "bob@example.com" };
    await world.userRepo.upsertUser({ id: authB.userId, email: authB.email, plan: "pro" });
    await createPortfolioForUser(world.portfolioDeps, authB, {
      slug: "bob-md",
      draftJson: makeValidProfile(),
    });

    const outcome = await connectDomainForUser(world.domainDeps, authB, { hostname: "shared.com" });
    expect(outcome.status).toBe(409);
    expect(outcome.body.code).toBe("DOMAIN_TAKEN");
    expect(world.saas.createCustomHostname).not.toHaveBeenCalled();
  });

  it("409 DOMAIN_ALREADY_CONNECTED when the portfolio already has a domain", async () => {
    const world = makeWorld();
    await seedUserWithPortfolio(world, "pro");
    const first = await connectDomainForUser(world.domainDeps, AUTH, { hostname: "drjane.com" });
    expect(first.status).toBe(201);

    const outcome = await connectDomainForUser(world.domainDeps, AUTH, { hostname: "other.com" });
    expect(outcome.status).toBe(409);
    expect(outcome.body.code).toBe("DOMAIN_ALREADY_CONNECTED");
  });
});

// ---------------------------------------------------------------------------
// POST /api/domains/verify
// ---------------------------------------------------------------------------

async function seedConnectedPublished(plan: "free" | "pro" = "pro") {
  const world = makeWorld();
  const portfolio = await seedUserWithPortfolio(world, plan);
  const connected = await connectDomainForUser(world.domainDeps, AUTH, { hostname: "drjane.com" });
  expect(connected.status).toBe(201);
  const published = await publishPortfolioForUser(world.portfolioDeps, AUTH);
  expect(published.status).toBe(200);
  // publish with a pending domain syncs only the slug host
  expect(await world.cache.get("jane-doe.monogram-cv.pages.dev")).toMatchObject({ status: "published" });
  expect(await world.cache.get("drjane.com")).toBeNull();
  world.cache.deleted.length = 0;
  return { ...world, portfolio };
}

describe("verify domain (POST /api/domains/verify)", () => {
  it("pending Cloudflare status: updates D1, reports inactive, purges custom KV key, never syncs", async () => {
    const { domainDeps, cache, domainRepo, saas } = await seedConnectedPublished();
    vi.mocked(saas.getCustomHostname).mockResolvedValue({
      id: "cf_1",
      hostname: "drjane.com",
      status: "pending",
      sslStatus: "pending",
      lastError: "Waiting for DNS",
      raw: {},
    });

    const outcome = await verifyDomainForUser(domainDeps, AUTH);
    expect(outcome.status).toBe(200);
    expect(outcome.body).toMatchObject({ active: false, portfolioPublished: true });
    expect(outcome.body.domain).toMatchObject({ status: "pending", sslStatus: "pending", lastError: "Waiting for DNS" });
    expect(cache.deleted).toContain("drjane.com");
    expect(await cache.get("drjane.com")).toBeNull();
    expect((await domainRepo.getByHostname("drjane.com"))?.status).toBe("pending");
  });

  it("active + SSL active on a published portfolio syncs KV synchronously for both hosts", async () => {
    const { domainDeps, cache, saas } = await seedConnectedPublished();
    vi.mocked(saas.getCustomHostname).mockResolvedValue({
      id: "cf_1",
      hostname: "drjane.com",
      status: "active",
      sslStatus: "active",
      lastError: null,
      raw: {},
    });

    const outcome = await verifyDomainForUser(domainDeps, AUTH);
    expect(outcome.status).toBe(200);
    expect(outcome.body).toMatchObject({ active: true, portfolioPublished: true });

    const slugEntry = await cache.get("jane-doe.monogram-cv.pages.dev");
    const customEntry = await cache.get("drjane.com");
    expect(slugEntry?.status).toBe("published");
    expect(customEntry?.status).toBe("published");
    if (customEntry?.status === "published") expect(customEntry.slug).toBe("jane-doe");
  });

  it("active hostname but pending SSL never syncs nor resolves (sslStatus gating)", async () => {
    const { domainDeps, cache, domainRepo, saas } = await seedConnectedPublished();
    vi.mocked(saas.getCustomHostname).mockResolvedValue({
      id: "cf_1",
      hostname: "drjane.com",
      status: "active",
      sslStatus: "pending",
      lastError: null,
      raw: {},
    });

    const outcome = await verifyDomainForUser(domainDeps, AUTH);
    expect(outcome.body).toMatchObject({ active: false });
    expect(await cache.get("drjane.com")).toBeNull();
    expect(cache.deleted).toContain("drjane.com");
    // gated at the repo layer too
    expect(await domainRepo.getActiveByHostname("drjane.com")).toBeNull();
  });

  it("active domain on an unpublished portfolio does not sync KV", async () => {
    const world = makeWorld();
    await seedUserWithPortfolio(world, "pro");
    await connectDomainForUser(world.domainDeps, AUTH, { hostname: "drjane.com" });
    vi.mocked(world.saas.getCustomHostname).mockResolvedValue({
      id: "cf_1",
      hostname: "drjane.com",
      status: "active",
      sslStatus: "active",
      lastError: null,
      raw: {},
    });
    const outcome = await verifyDomainForUser(world.domainDeps, AUTH);
    expect(outcome.body).toMatchObject({ active: true, portfolioPublished: false });
    expect(world.cache.entries.size).toBe(0);
  });

  it("403s on Free and 404s without a connected domain", async () => {
    const free = makeWorld();
    await seedUserWithPortfolio(free, "free");
    expect((await verifyDomainForUser(free.domainDeps, AUTH)).status).toBe(403);

    const pro = makeWorld();
    await seedUserWithPortfolio(pro, "pro");
    expect((await verifyDomainForUser(pro.domainDeps, AUTH)).status).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/domains
// ---------------------------------------------------------------------------

describe("disconnect domain (DELETE /api/domains)", () => {
  it("purges KV, deletes the Cloudflare hostname, and removes the D1 row", async () => {
    const { domainDeps, cache, domainRepo, saas } = await seedConnectedPublished();
    vi.mocked(saas.getCustomHostname).mockResolvedValue({
      id: "cf_1",
      hostname: "drjane.com",
      status: "active",
      sslStatus: "active",
      lastError: null,
      raw: {},
    });
    await verifyDomainForUser(domainDeps, AUTH);
    expect(await cache.get("drjane.com")).toMatchObject({ status: "published" });
    cache.deleted.length = 0;

    const outcome = await deleteDomainForUser(domainDeps, AUTH);
    expect(outcome.status).toBe(200);
    expect(cache.deleted).toContain("drjane.com");
    expect(await cache.get("drjane.com")).toBeNull();
    expect(saas.deleteCustomHostname).toHaveBeenCalledWith("cf_1");
    expect(await domainRepo.getByHostname("drjane.com")).toBeNull();
  });

  it("tolerates a Cloudflare 404 on delete", async () => {
    const { domainDeps, domainRepo, saas } = await seedConnectedPublished();
    vi.mocked(saas.deleteCustomHostname).mockRejectedValue(
      Object.assign(new Error("Custom hostname not found (404)"), { status: 404 }),
    );
    const outcome = await deleteDomainForUser(domainDeps, AUTH);
    expect(outcome.status).toBe(200);
    expect(await domainRepo.getByHostname("drjane.com")).toBeNull();
  });

  it("allows disconnect after downgrade to Free", async () => {
    const world = makeWorld();
    const portfolio = await seedUserWithPortfolio(world, "pro");
    await world.domainRepo.createDomain({
      id: "dom_1",
      portfolioId: portfolio.id,
      userId: AUTH.userId,
      hostname: "drjane.com",
      cfCustomHostnameId: "cf_1",
      status: "active",
      sslStatus: "active",
    });
    await world.userRepo.updateEntitlements({ userId: AUTH.userId, plan: "free" });

    const outcome = await deleteDomainForUser(world.domainDeps, AUTH);
    expect(outcome.status).toBe(200);
    expect(await world.domainRepo.getByHostname("drjane.com")).toBeNull();
  });

  it("404s when nothing is connected", async () => {
    const world = makeWorld();
    await seedUserWithPortfolio(world, "pro");
    expect((await deleteDomainForUser(world.domainDeps, AUTH)).status).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// Dual-host KV sync across publish / unpublish / slug rename
// ---------------------------------------------------------------------------

describe("dual-host KV sync (publish/unpublish/slug rename)", () => {
  async function seedWithDomain(world: ReturnType<typeof makeWorld>, sslStatus: DomainSslStatus) {
    const portfolio = await seedUserWithPortfolio(world, "pro");
    await world.domainRepo.createDomain({
      id: "dom_1",
      portfolioId: portfolio.id,
      userId: AUTH.userId,
      hostname: "drjane.com",
      cfCustomHostnameId: "cf_1",
      status: "active",
      sslStatus,
    });
    return portfolio;
  }

  it("publish syncs both hosts; unpublish purges both; rename re-syncs both under the new slug", async () => {
    const world = makeWorld();
    await seedWithDomain(world, "active");

    const published = await publishPortfolioForUser(world.portfolioDeps, AUTH);
    expect(published.status).toBe(200);
    expect((await world.cache.get("jane-doe.monogram-cv.pages.dev"))?.status).toBe("published");
    expect((await world.cache.get("drjane.com"))?.status).toBe("published");

    const renamed = await updatePortfolioForUser(world.portfolioDeps, AUTH, { slug: "jane-md" });
    expect(renamed.status).toBe(200);
    expect(await world.cache.get("jane-doe.monogram-cv.pages.dev")).toBeNull();
    const newSlugEntry = await world.cache.get("jane-md.monogram-cv.pages.dev");
    expect(newSlugEntry?.status).toBe("published");
    const customEntry = await world.cache.get("drjane.com");
    expect(customEntry?.status).toBe("published");
    if (customEntry?.status === "published") expect(customEntry.slug).toBe("jane-md");

    const unpublished = await unpublishPortfolioForUser(world.portfolioDeps, AUTH);
    expect(unpublished.status).toBe(200);
    expect(await world.cache.get("jane-md.monogram-cv.pages.dev")).toBeNull();
    expect(await world.cache.get("drjane.com")).toBeNull();
    expect(world.cache.deleted).toEqual(expect.arrayContaining(["jane-md.monogram-cv.pages.dev", "drjane.com"]));
  });

  it("publish with active hostname but pending SSL syncs only the slug host", async () => {
    const world = makeWorld();
    await seedWithDomain(world, "pending");
    const published = await publishPortfolioForUser(world.portfolioDeps, AUTH);
    expect(published.status).toBe(200);
    expect((await world.cache.get("jane-doe.monogram-cv.pages.dev"))?.status).toBe("published");
    expect(await world.cache.get("drjane.com")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Route-level auth + DomainSettings SSR
// ---------------------------------------------------------------------------

describe("domain routes auth", () => {
    const unauthLocals = { user: null } as never;

  it("POST /api/domains 401s unauthenticated", async () => {
    const res = await domainsPOST({
      request: new Request("https://monogram-cv.pages.dev/api/domains", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hostname: "drjane.com" }),
      }),
      locals: unauthLocals,
    } as never);
    expect(res.status).toBe(401);
  });

  it("DELETE /api/domains 401s unauthenticated", async () => {
    const res = await domainsDELETE({
      request: new Request("https://monogram-cv.pages.dev/api/domains", { method: "DELETE" }),
      locals: unauthLocals,
    } as never);
    expect(res.status).toBe(401);
  });
});

describe("DomainSettings SSR", () => {
  it("Free without a domain shows the connect form with zero Pro paywall lock", () => {
    const html = render(
      h(DomainSettings, { plan: "free", appHost: "monogram-cv.pages.dev", domain: null, isPublished: false }),
    );
    expect(html).toContain("Custom domain");
    expect(html).not.toContain("Custom domains are a Pro feature");
    expect(html).not.toContain("Upgrade to Pro");
    expect(html).toContain("Connect domain");
  });

  it("Pro without a domain shows the connect form and DNS instructions", () => {
    const html = render(
      h(DomainSettings, { plan: "pro", appHost: "monogram-cv.pages.dev", domain: null, isPublished: false }),
    );
    expect(html).toContain("Connect domain");
    expect(html).toContain("yourdomain.com");
    expect(html).toContain("fallback.monogram-cv.pages.dev");
    expect(html).toContain("CNAME");
  });

  it("Pro with a pending domain shows status/SSL pills, verify + disconnect, CNAME target and lastError", () => {
    const html = render(
      h(DomainSettings, {
        plan: "pro",
        appHost: "monogram-cv.pages.dev",
        domain: {
          hostname: "drjane.com",
          status: "pending",
          sslStatus: "pending",
          lastError: "Waiting for DNS propagation",
          cfCustomHostnameId: "cf_1",
        },
        isPublished: false,
      }),
    );
    expect(html).toContain("drjane.com");
    expect(html).toContain("Pending");
    expect(html).toContain("SSL pending");
    expect(html).toContain("Verify DNS &amp; SSL");
    expect(html).toContain("Disconnect");
    expect(html).toContain("fallback.monogram-cv.pages.dev");
    expect(html).toContain("Waiting for DNS propagation");
    // draft-publish reminder
    expect(html).toContain("publish your site");
  });

  it("active domain on an unpublished portfolio reminds to publish; Free still offers disconnect", () => {
    const html = render(
      h(DomainSettings, {
        plan: "free",
        appHost: "monogram-cv.pages.dev",
        domain: { hostname: "drjane.com", status: "active", sslStatus: "active", lastError: null },
        isPublished: false,
      }),
    );
    expect(html).toContain("Active");
    expect(html).toContain("SSL active");
    expect(html).toContain("publish your site");
    expect(html).toContain("Disconnect");
  });
});
