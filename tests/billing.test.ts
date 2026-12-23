import { describe, expect, it, vi } from "vitest";
import {
  createPortfolioForUser,
  getPortfolioForUser,
  publishPortfolioForUser,
  updatePortfolioForUser,
  type PortfolioServiceDeps,
} from "../src/lib/api/portfolio-service";
import { syncPublishedPortfolioToCache } from "../src/lib/cache/tenant-resolver";
import {
  connectDomainForUser,
  verifyDomainForUser,
  type DomainServiceDeps,
} from "../src/lib/api/domain-service";
import { POST as checkoutPOST } from "../src/pages/api/billing/checkout";
import { POST as portalPOST } from "../src/pages/api/billing/portal";
import {
  handleBillingWebhook,
  openBillingPortalForUser,
  startBillingCheckoutForUser,
  syncUserEntitlements,
  type BillingServiceDeps,
} from "../src/lib/api/billing-service";
import type { CloudflareSaasClient } from "../src/lib/cloudflare/saas";
import type {
  DomainRecord,
  PortfolioRecord,
  UserRecord,
} from "../src/lib/db/schema";
import {
  PolarBillingGateway,
  WebhookVerificationError,
} from "../src/lib/repos/polar-billing-gateway";
import type {
  BillingEntitlementUpdate,
  BillingGateway,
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
  async updatePublishedJsonByUserId(
    userId: string,
    publishedJson: CreatePortfolioInput["draftJson"],
  ) {
    const existing = await this.getByUserId(userId);
    if (!existing) return null;
    const updated: PortfolioRecord = {
      ...existing,
      publishedJson: structuredClone(publishedJson),
      themeId: publishedJson.theme.id,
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
      lastError: input.lastError ?? null,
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

function makeWorld() {
  const userRepo = new FakeUserRepo();
  const portfolioRepo = new FakePortfolioRepo();
  const domainRepo = new FakeDomainRepo();
  const cache = new FakeCache();
  let seq = 0;
  const createId = () => `pf_${++seq}`;
  const portfolioDeps: PortfolioServiceDeps = {
    userRepo,
    portfolioRepo,
    domainRepo,
    cache,
    appHost: "monogram-cv.pages.dev",
    createId,
  };
  const saas: CloudflareSaasClient = {
    createCustomHostname: vi.fn(async (hostname: string | { hostname: string }) => {
      const name = typeof hostname === "string" ? hostname : hostname.hostname;
      return {
        id: "cf_1",
        hostname: name,
        status: "pending" as const,
        sslStatus: "pending" as const,
        lastError: null,
        raw: {},
      };
    }),
    getCustomHostname: vi.fn(async () => ({
      id: "cf_1",
      hostname: "drjane.com",
      status: "active" as const,
      sslStatus: "active" as const,
      lastError: null,
      raw: {},
    })),
    deleteCustomHostname: vi.fn(async () => {}),
  };
  const domainDeps: DomainServiceDeps = {
    userRepo,
    portfolioRepo,
    domainRepo,
    cache,
    saas,
    appHost: "monogram-cv.pages.dev",
    createId,
  };
  const billingDeps: BillingServiceDeps = {
    userRepo,
    portfolioRepo,
    domainRepo,
    cache,
    appHost: "monogram-cv.pages.dev",
  };
  return { userRepo, portfolioRepo, domainRepo, cache, saas, portfolioDeps, domainDeps, billingDeps };
}

const AUTH = { userId: "user_jane", email: "jane@example.com" };

function proProfile() {
  const profile = makeValidProfile({
    theme: { id: "nocturne", accentColor: "#0F172A", hideFooterBadge: true },
    work: { enabled: true, items: makeWorkItems(6) },
  });
  return profile;
}

function proUpdate(overrides: Partial<BillingEntitlementUpdate> = {}): BillingEntitlementUpdate {
  return {
    userId: "user_jane",
    plan: "pro",
    provider: "polar",
    externalCustomerId: "cus_123",
    externalSubscriptionId: "sub_123",
    status: "active",
    currentPeriodEnd: 1893456000,
    ...overrides,
  };
}

function freeUpdate(overrides: Partial<BillingEntitlementUpdate> = {}): BillingEntitlementUpdate {
  return proUpdate({ plan: "free", status: "canceled", ...overrides });
}

/** Seed a Pro user with a published Pro profile + active custom domain, KV synced. */
async function seedProPublished(world: ReturnType<typeof makeWorld>) {
  await world.userRepo.upsertUser({ id: AUTH.userId, email: AUTH.email, plan: "pro" });
  const created = await world.portfolioRepo.createPortfolio({
    id: "pf_1",
    userId: AUTH.userId,
    slug: "jane-doe",
    draftJson: proProfile(),
  });
  const portfolio = (await world.portfolioRepo.publishByUserId(AUTH.userId, proProfile()))!;
  await world.domainRepo.createDomain({
    id: "dom_1",
    portfolioId: created.id,
    userId: AUTH.userId,
    hostname: "drjane.com",
    cfCustomHostnameId: "cf_1",
    status: "active",
    sslStatus: "active",
  });
  await syncPublishedPortfolioToCache({
    cache: world.cache,
    domainRepo: world.domainRepo,
    userRepo: world.userRepo,
    appHost: "monogram-cv.pages.dev",
    portfolio,
  });
  return portfolio;
}

// ---------------------------------------------------------------------------
// PolarBillingGateway — checkout / portal request shapes
// ---------------------------------------------------------------------------

describe("PolarBillingGateway checkout + portal", () => {
  function polarWithFetch(responder: (call: { url: string; init?: RequestInit }) => Response) {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchFn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calls.push({ url, init });
      return responder({ url, init });
    });
    const gateway = new PolarBillingGateway({
      accessToken: "polar_tok",
      productId: "prod_pro",
      webhookSecret: "whsec_test",
      fetchFn: fetchFn as never,
    });
    return { gateway, calls, fetchFn };
  }

  it("createCheckoutUrl POSTs the spec body to /checkouts/ and returns data.url", async () => {
    const { gateway, calls } = polarWithFetch(() =>
      Response.json({ id: "chk_1", url: "https://checkout.polar.sh/chk_1" }),
    );

    const url = await gateway.createCheckoutUrl({
      userId: "user_jane",
      email: "jane@example.com",
      returnUrl: "https://monogram-cv.pages.dev/dashboard?billing=success",
    });

    expect(url).toBe("https://checkout.polar.sh/chk_1");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.polar.sh/v1/checkouts/");
    expect(calls[0].init?.method).toBe("POST");
    const headers = calls[0].init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer polar_tok");
    expect(headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({
      products: ["prod_pro"],
      external_customer_id: "user_jane",
      customer_email: "jane@example.com",
      metadata: { user_id: "user_jane" },
      success_url: "https://monogram-cv.pages.dev/dashboard?billing=success",
    });
  });

  it("createPortalUrl POSTs to /customer-sessions/ and prefers customer_portal_url", async () => {
    const { gateway, calls } = polarWithFetch(() =>
      Response.json({
        customer_portal_url: "https://polar.sh/portal/session_1",
        url: "https://polar.sh/other",
      }),
    );

    const url = await gateway.createPortalUrl({
      externalCustomerId: "cus_123",
      returnUrl: "https://monogram-cv.pages.dev/dashboard",
    });

    expect(url).toBe("https://polar.sh/portal/session_1");
    expect(calls[0].url).toBe("https://api.polar.sh/v1/customer-sessions/");
    expect(calls[0].init?.method).toBe("POST");
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({
      customer_id: "cus_123",
      return_url: "https://monogram-cv.pages.dev/dashboard",
    });
  });

  it("createPortalUrl falls back to data.url and honors a custom apiBaseUrl", async () => {
    const calls: Array<{ url: string }> = [];
    const gateway = new PolarBillingGateway({
      accessToken: "polar_tok",
      productId: "prod_pro",
      webhookSecret: "whsec_test",
      apiBaseUrl: "https://sandbox.polar.sh/v1/",
      fetchFn: (async (input: string) => {
        calls.push({ url: String(input) });
        return Response.json({ url: "https://polar.sh/portal/fallback" });
      }) as never,
    });

    const url = await gateway.createPortalUrl({
      externalCustomerId: "cus_9",
      returnUrl: "https://monogram-cv.pages.dev/dashboard",
    });

    expect(url).toBe("https://polar.sh/portal/fallback");
    expect(calls[0].url).toBe("https://sandbox.polar.sh/v1/customer-sessions/");
  });
});

// ---------------------------------------------------------------------------
// PolarBillingGateway — Standard Webhooks verification + event mapping
// ---------------------------------------------------------------------------

const NOW = 1_800_000_000;
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function encodeBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64[b0 >> 2];
    out += B64[((b0 & 0x03) << 4) | (b1 >> 4)];
    out += i + 1 < bytes.length ? B64[((b1 & 0x0f) << 2) | (b2 >> 6)] : "=";
    out += i + 2 < bytes.length ? B64[b2 & 0x3f] : "=";
  }
  return out;
}

async function hmacBase64(keyBytes: Uint8Array, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(data) as BufferSource,
  );
  return encodeBase64(new Uint8Array(sig));
}

interface SignedWebhookOptions {
  secret: string;
  keyBytes: Uint8Array;
  body: string;
  id?: string;
  timestamp?: number;
  signatureHeader?: string;
}

async function signedWebhookRequest(options: SignedWebhookOptions): Promise<Request> {
  const id = options.id ?? "msg_test_1";
  const timestamp = options.timestamp ?? NOW;
  const signature =
    options.signatureHeader ??
    `v1,${await hmacBase64(options.keyBytes, `${id}.${timestamp}.${options.body}`)}`;
  return new Request("https://monogram-cv.pages.dev/api/webhooks/billing", {
    method: "POST",
    headers: {
      "webhook-id": id,
      "webhook-timestamp": String(timestamp),
      "webhook-signature": signature,
      "content-type": "application/json",
    },
    body: options.body,
  });
}

function whsecGateway(keyBytes: Uint8Array) {
  return new PolarBillingGateway({
    webhookSecret: `whsec_${encodeBase64(keyBytes)}`,
    nowSeconds: NOW,
  });
}

function subscriptionBody(type: string, dataOverrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    type,
    data: {
      id: "sub_123",
      status: "active",
      customer_id: "cus_123",
      current_period_end: "2030-01-01T00:00:00Z",
      metadata: { user_id: "user_jane" },
      customer: { id: "cus_123", external_id: "user_jane" },
      ...dataOverrides,
    },
  });
}

describe("PolarBillingGateway.parseWebhook — Standard Webhooks verification", () => {
  const keyBytes = new TextEncoder().encode("polar-whsec-test-secret");

  it("verifies a valid whsec_ signature and maps subscription.active -> pro/active", async () => {
    const gateway = whsecGateway(keyBytes);
    const request = await signedWebhookRequest({
      secret: "whsec",
      keyBytes,
      body: subscriptionBody("subscription.active"),
    });

    const update = await gateway.parseWebhook(request);

    expect(update).toEqual({
      userId: "user_jane",
      plan: "pro",
      provider: "polar",
      externalCustomerId: "cus_123",
      externalSubscriptionId: "sub_123",
      status: "active",
      currentPeriodEnd: 1893456000,
    });
  });

  it("verifies a UTF-8 (unprefixed) secret", async () => {
    const plainKey = new TextEncoder().encode("plain-webhook-secret");
    const gateway = new PolarBillingGateway({
      webhookSecret: "plain-webhook-secret",
      nowSeconds: NOW,
    });
    const request = await signedWebhookRequest({
      secret: "plain",
      keyBytes: plainKey,
      body: subscriptionBody("subscription.active"),
    });

    const update = await gateway.parseWebhook(request);
    expect(update?.plan).toBe("pro");
    expect(update?.userId).toBe("user_jane");
  });

  it("accepts when any one of multiple space-separated v1 signatures matches (key rotation)", async () => {
    const gateway = whsecGateway(keyBytes);
    const body = subscriptionBody("subscription.active");
    const good = await hmacBase64(keyBytes, `msg_test_1.${NOW}.${body}`);
    const bad = await hmacBase64(new TextEncoder().encode("old-secret"), `msg_test_1.${NOW}.${body}`);
    const request = await signedWebhookRequest({
      secret: "whsec",
      keyBytes,
      body,
      signatureHeader: `v1,${bad} v1,${good}`,
    });

    const update = await gateway.parseWebhook(request);
    expect(update?.status).toBe("active");
  });

  it("rejects a tampered body with WebhookVerificationError (status 401)", async () => {
    const gateway = whsecGateway(keyBytes);
    const signedBody = subscriptionBody("subscription.active");
    const signature = `v1,${await hmacBase64(keyBytes, `msg_test_1.${NOW}.${signedBody}`)}`;
    const tampered = subscriptionBody("subscription.active", { customer_id: "cus_evil" });
    const request = await signedWebhookRequest({
      secret: "whsec",
      keyBytes,
      body: tampered,
      signatureHeader: signature,
    });

    const error = await gateway.parseWebhook(request).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(WebhookVerificationError);
    expect((error as WebhookVerificationError).status).toBe(401);
  });

  it("rejects an expired timestamp even with a valid signature", async () => {
    const gateway = whsecGateway(keyBytes);
    const request = await signedWebhookRequest({
      secret: "whsec",
      keyBytes,
      body: subscriptionBody("subscription.active"),
      timestamp: NOW - 3600,
    });

    await expect(gateway.parseWebhook(request)).rejects.toBeInstanceOf(WebhookVerificationError);
  });

  it("rejects missing/invalid headers", async () => {
    const gateway = whsecGateway(keyBytes);
    const noHeaders = new Request("https://monogram-cv.pages.dev/api/webhooks/billing", {
      method: "POST",
      body: subscriptionBody("subscription.active"),
    });
    await expect(gateway.parseWebhook(noHeaders)).rejects.toBeInstanceOf(WebhookVerificationError);

    const badTimestamp = await signedWebhookRequest({
      secret: "whsec",
      keyBytes,
      body: subscriptionBody("subscription.active"),
      timestamp: Number.NaN,
    }).catch(() => null);
    // NaN header stringifies to "NaN" via String(timestamp) in the helper's
    // caller path is avoided above; instead assert garbage timestamps reject:
    void badTimestamp;
    const garbage = new Request("https://monogram-cv.pages.dev/api/webhooks/billing", {
      method: "POST",
      headers: {
        "webhook-id": "msg_1",
        "webhook-timestamp": "not-a-number",
        "webhook-signature": "v1,AAAA",
      },
      body: subscriptionBody("subscription.active"),
    });
    await expect(gateway.parseWebhook(garbage)).rejects.toBeInstanceOf(WebhookVerificationError);
  });

  it("rejects invalid JSON bodies (after signature verification)", async () => {
    const gateway = whsecGateway(keyBytes);
    const request = await signedWebhookRequest({
      secret: "whsec",
      keyBytes,
      body: "{not-json",
    });
    await expect(gateway.parseWebhook(request)).rejects.toBeInstanceOf(WebhookVerificationError);
  });

  it.each([
    ["subscription.active", {}, "pro", "active"],
    ["subscription.uncanceled", {}, "pro", "active"],
    ["subscription.updated", { status: "active" }, "pro", "active"],
    ["subscription.updated", { status: "trialing" }, "pro", "active"],
    ["subscription.updated", { status: "past_due" }, "pro", "past_due"],
    ["subscription.updated", { status: "canceled" }, "free", "canceled"],
    ["subscription.updated", { status: "revoked" }, "free", "canceled"],
    ["subscription.canceled", {}, "free", "canceled"],
    ["subscription.revoked", {}, "free", "canceled"],
  ] as const)(
    "maps %s (%j) -> plan=%s status=%s",
    async (type, overrides, plan, status) => {
      const gateway = whsecGateway(keyBytes);
      const request = await signedWebhookRequest({
        secret: "whsec",
        keyBytes,
        body: subscriptionBody(type, overrides),
      });
      const update = await gateway.parseWebhook(request);
      expect(update?.plan).toBe(plan);
      expect(update?.status).toBe(status);
      expect(update?.provider).toBe("polar");
    },
  );

  it("ignores unmapped events such as order.paid (returns null)", async () => {
    const gateway = whsecGateway(keyBytes);
    const request = await signedWebhookRequest({
      secret: "whsec",
      keyBytes,
      body: subscriptionBody("order.paid"),
    });
    expect(await gateway.parseWebhook(request)).toBeNull();
  });

  it("extracts userId from customer.external_id and externalCustomerId from customer.id fallbacks", async () => {
    const gateway = whsecGateway(keyBytes);
    const body = JSON.stringify({
      type: "subscription.active",
      data: {
        id: "sub_9",
        status: "active",
        current_period_end: "2030-06-15T12:00:00Z",
        customer: { id: "cus_9", external_id: "user_fallback" },
      },
    });
    const request = await signedWebhookRequest({ secret: "whsec", keyBytes, body });
    const update = await gateway.parseWebhook(request);
    expect(update?.userId).toBe("user_fallback");
    expect(update?.externalCustomerId).toBe("cus_9");
    expect(update?.externalSubscriptionId).toBe("sub_9");
    expect(update?.currentPeriodEnd).toBe(Math.floor(Date.parse("2030-06-15T12:00:00Z") / 1000));
  });

  it("returns null for a mapped subscription event with no user id", async () => {
    const gateway = whsecGateway(keyBytes);
    const body = JSON.stringify({
      type: "subscription.active",
      data: { id: "sub_anon", status: "active", customer_id: "cus_anon" },
    });
    const request = await signedWebhookRequest({ secret: "whsec", keyBytes, body });
    expect(await gateway.parseWebhook(request)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// syncUserEntitlements — upgrade / downgrade enforcement
// ---------------------------------------------------------------------------

describe("syncUserEntitlements", () => {
  it("upgrade free -> pro updates the user and re-syncs KV with plan=pro + badge preference (both hosts)", async () => {
    const world = makeWorld();
    // Seed directly: a published Pro-shaped profile while still on Free,
    // KV synced as Free (badge forced visible in the payload).
    await world.userRepo.upsertUser({ id: AUTH.userId, email: AUTH.email });
    await world.portfolioRepo.createPortfolio({
      id: "pf_1",
      userId: AUTH.userId,
      slug: "jane-doe",
      draftJson: proProfile(),
    });
    const published = (await world.portfolioRepo.publishByUserId(AUTH.userId, proProfile()))!;
    await world.domainRepo.createDomain({
      id: "dom_1",
      portfolioId: published.id,
      userId: AUTH.userId,
      hostname: "drjane.com",
      cfCustomHostnameId: "cf_1",
      status: "active",
      sslStatus: "active",
    });
    await syncPublishedPortfolioToCache({
      cache: world.cache,
      domainRepo: world.domainRepo,
      userRepo: world.userRepo,
      appHost: "monogram-cv.pages.dev",
      portfolio: published,
    });
    const before = (await world.cache.get("jane-doe.monogram-cv.pages.dev")) as PublishedSitePayload;
    expect(before.plan).toBe("free");
    // Under openAccess=true, hideFooterBadge=true in profile is honored for all plans.
    expect(before.showBadge).toBe(false);

    const updated = await syncUserEntitlements(world.billingDeps, proUpdate());

    expect(updated?.plan).toBe("pro");
    expect(updated?.subscriptionStatus).toBe("active");
    expect(updated?.externalCustomerId).toBe("cus_123");
    expect(updated?.currentPeriodEnd).toEqual(new Date(1893456000 * 1000));

    for (const host of ["jane-doe.monogram-cv.pages.dev", "drjane.com"]) {
      const entry = (await world.cache.get(host)) as PublishedSitePayload;
      expect(entry.status, host).toBe("published");
      expect(entry.plan, host).toBe("pro");
      // hideFooterBadge=true in the profile is now honored.
      expect(entry.showBadge, host).toBe(false);
      expect(entry.profile.theme.hideFooterBadge, host).toBe(true);
    }
  });

  it("downgrade pro -> free suspends the domain, deletes its KV entry, and clamps publishedJson only", async () => {
    const world = makeWorld();
    const portfolio = await seedProPublished(world);
    const draftBefore = structuredClone(portfolio.draftJson);
    expect((await world.cache.get("drjane.com"))?.status).toBe("published");

    const updated = await syncUserEntitlements(world.billingDeps, freeUpdate());

    expect(updated?.plan).toBe("free");
    expect(updated?.subscriptionStatus).toBe("canceled");

    // Custom domain suspended + KV entry gone (synchronously, pre-return).
    const domain = await world.domainRepo.getByHostname("drjane.com");
    expect(domain?.status).toBe("suspended");
    expect(domain?.lastError).toBe("Paused on Free plan. Upgrade to Pro to reactivate.");
    expect(await world.cache.get("drjane.com")).toBeNull();
    expect(world.cache.deleted).toContain("drjane.com");
    expect(await world.domainRepo.getActiveByHostname("drjane.com")).toBeNull();

    // Published profile clamped + persisted; draft untouched.
    const stored = await world.portfolioRepo.getByUserId(AUTH.userId);
    expect(stored?.publishedJson?.theme.id).toBe("aurelia");
    expect(stored?.publishedJson?.theme.hideFooterBadge).toBe(false);
    expect(stored?.publishedJson?.work.items).toHaveLength(4);
    expect(stored?.draftJson).toEqual(draftBefore);
    expect(stored?.draftJson.theme.id).toBe("nocturne");
    expect(stored?.draftJson.work.items).toHaveLength(6);

    // KV subdomain payload is the clamped Free payload.
    const subdomain = (await world.cache.get("jane-doe.monogram-cv.pages.dev")) as PublishedSitePayload;
    expect(subdomain.status).toBe("published");
    expect(subdomain.plan).toBe("free");
    expect(subdomain.showBadge).toBe(true);
    expect(subdomain.profile.theme.id).toBe("aurelia");
    expect(subdomain.profile.theme.hideFooterBadge).toBe(false);
    expect(subdomain.profile.work.items).toHaveLength(4);
  });

  it("returns null (no throw) when the user does not exist", async () => {
    const world = makeWorld();
    const result = await syncUserEntitlements(world.billingDeps, proUpdate({ userId: "user_ghost" }));
    expect(result).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Billing service entry points: checkout / portal / webhook
// ---------------------------------------------------------------------------

describe("billing service entry points", () => {
  it("startBillingCheckoutForUser ensures the user and returns 200 { url }", async () => {
    const world = makeWorld();
    const gateway: BillingGateway = {
      createCheckoutUrl: vi.fn(async ({ userId, email, returnUrl }) =>
        `https://checkout.example/${userId}?email=${email}&return=${returnUrl}`,
      ),
      createPortalUrl: vi.fn(async () => "https://portal.example/unused"),
      parseWebhook: vi.fn(async () => null),
    };
    const deps = { ...world.billingDeps, gateway };

    const outcome = await startBillingCheckoutForUser(deps, AUTH, {
      returnUrl: "https://monogram-cv.pages.dev/dashboard?billing=success",
    });

    expect(outcome.status).toBe(200);
    expect(outcome.body.url).toContain("user_jane");
    expect(outcome.body.url).toContain("jane@example.com");
    // First-login upsert happened via ensureAuthenticatedUser.
    expect(await world.userRepo.getUserById("user_jane")).not.toBeNull();
  });

  it("openBillingPortalForUser returns 400 NO_BILLING_ACCOUNT without an external customer id", async () => {
    const world = makeWorld();
    await world.userRepo.upsertUser({ id: AUTH.userId, email: AUTH.email });
    const deps = { ...world.billingDeps, gateway: {
      createCheckoutUrl: vi.fn(async () => "https://checkout.example/x"),
      createPortalUrl: vi.fn(async () => "https://portal.example/x"),
      parseWebhook: vi.fn(async () => null),
    } satisfies BillingGateway };

    const outcome = await openBillingPortalForUser(deps, AUTH, {
      returnUrl: "https://monogram-cv.pages.dev/dashboard",
    });

    expect(outcome.status).toBe(400);
    expect(outcome.body.code).toBe("NO_BILLING_ACCOUNT");
  });

  it("openBillingPortalForUser returns 200 { url } with an external customer id", async () => {
    const world = makeWorld();
    await world.userRepo.upsertUser({ id: AUTH.userId, email: AUTH.email });
    await world.userRepo.updateEntitlements({
      userId: AUTH.userId,
      plan: "pro",
      provider: "polar",
      externalCustomerId: "cus_123",
      status: "active",
    });
    const createPortalUrl = vi.fn(async ({ externalCustomerId }: { externalCustomerId: string }) =>
      `https://portal.example/${externalCustomerId}`,
    );
    const deps = { ...world.billingDeps, gateway: {
      createCheckoutUrl: vi.fn(async () => "https://checkout.example/x"),
      createPortalUrl,
      parseWebhook: vi.fn(async () => null),
    } satisfies BillingGateway };

    const outcome = await openBillingPortalForUser(deps, AUTH, {
      returnUrl: "https://monogram-cv.pages.dev/dashboard",
    });

    expect(outcome.status).toBe(200);
    expect(outcome.body.url).toBe("https://portal.example/cus_123");
    expect(createPortalUrl).toHaveBeenCalledWith({
      externalCustomerId: "cus_123",
      returnUrl: "https://monogram-cv.pages.dev/dashboard",
    });
  });

  it("handleBillingWebhook: null parse -> 200 ignored; verification error -> 401; unknown user -> 200 ignored/user_not_found; known user -> 200 synced", async () => {
    const world = makeWorld();
    await world.userRepo.upsertUser({ id: AUTH.userId, email: AUTH.email });
    const request = () => new Request("https://monogram-cv.pages.dev/api/webhooks/billing", { method: "POST", body: "{}" });

    const nullGateway: BillingGateway = {
      createCheckoutUrl: vi.fn(async () => ""),
      createPortalUrl: vi.fn(async () => ""),
      parseWebhook: vi.fn(async () => null),
    };
    const ignored = await handleBillingWebhook({ ...world.billingDeps, gateway: nullGateway }, request());
    expect(ignored).toEqual({ status: 200, body: { received: true, ignored: true } });

    const failingGateway: BillingGateway = {
      ...nullGateway,
      parseWebhook: vi.fn(async () => {
        throw new WebhookVerificationError("bad signature");
      }),
    };
    const failed = await handleBillingWebhook({ ...world.billingDeps, gateway: failingGateway }, request());
    expect(failed.status).toBe(401);

    const ghostGateway: BillingGateway = {
      ...nullGateway,
      parseWebhook: vi.fn(async () => proUpdate({ userId: "user_ghost" })),
    };
    const ghost = await handleBillingWebhook({ ...world.billingDeps, gateway: ghostGateway }, request());
    expect(ghost).toEqual({
      status: 200,
      body: { received: true, ignored: true, reason: "user_not_found" },
    });

    const realGateway: BillingGateway = {
      ...nullGateway,
      parseWebhook: vi.fn(async () => proUpdate()),
    };
    const synced = await handleBillingWebhook({ ...world.billingDeps, gateway: realGateway }, request());
    expect(synced).toEqual({
      status: 200,
      body: { received: true, synced: true, plan: "pro", status: "active" },
    });
    expect((await world.userRepo.getUserById(AUTH.userId))?.plan).toBe("pro");
  });
});

// ---------------------------------------------------------------------------
// GET /api/portfolio user summary (service level)
// ---------------------------------------------------------------------------

describe("getPortfolioForUser billing summary", () => {
  it("omits raw external ids and exposes hasCustomerPortal + billing fields", async () => {
    const world = makeWorld();
    await world.userRepo.upsertUser({ id: AUTH.userId, email: AUTH.email });
    await world.userRepo.updateEntitlements({
      userId: AUTH.userId,
      plan: "pro",
      provider: "polar",
      externalCustomerId: "cus_secret",
      externalSubscriptionId: "sub_secret",
      status: "active",
      currentPeriodEnd: new Date(1893456000 * 1000),
    });

    const outcome = await getPortfolioForUser(world.portfolioDeps, AUTH);

    expect(outcome.status).toBe(200);
    expect(outcome.body.user.email).toBe("jane@example.com");
    expect(outcome.body.user.plan).toBe("pro");
    expect(outcome.body.user.billingProvider).toBe("polar");
    expect(outcome.body.user.subscriptionStatus).toBe("active");
    expect(outcome.body.user.currentPeriodEnd).toEqual(new Date(1893456000 * 1000));
    expect(outcome.body.user.hasCustomerPortal).toBe(true);
    expect("externalCustomerId" in outcome.body.user).toBe(false);
    expect("externalSubscriptionId" in outcome.body.user).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Full lifecycle: wizard claim -> publish -> Pro -> domain -> downgrade -> re-upgrade + re-verify
// ---------------------------------------------------------------------------

describe("billing lifecycle (claim -> publish -> upgrade -> domain -> downgrade -> re-upgrade + re-verify)", () => {
  it("enforces Free on downgrade and reactivates the suspended domain on Pro re-verify", async () => {
    const world = makeWorld();

    // 1. Wizard claim on Free (Pro preview normalized to Free entitlements).
    const claimed = await createPortfolioForUser(world.portfolioDeps, AUTH, {
      slug: "jane-doe",
      draftJson: proProfile(),
      normalizeForPlan: true,
    });
    expect(claimed.status).toBe(201);
    const publishedFree = await publishPortfolioForUser(world.portfolioDeps, AUTH);
    expect(publishedFree.status).toBe(200);
    expect((await world.cache.get("jane-doe.monogram-cv.pages.dev"))?.status).toBe("published");

    // 2. Pro upgrade via webhook entitlement sync.
    await syncUserEntitlements(world.billingDeps, proUpdate());
    expect((await world.userRepo.getUserById(AUTH.userId))?.plan).toBe("pro");

    // 3. Pro draft edits + publish, then connect + activate custom domain.
    const drafted = await updatePortfolioForUser(world.portfolioDeps, AUTH, {
      draftJson: proProfile(),
    });
    expect(drafted.status).toBe(200);
    expect((await publishPortfolioForUser(world.portfolioDeps, AUTH)).status).toBe(200);

    const connected = await connectDomainForUser(world.domainDeps, AUTH, {
      hostname: "drjane.com",
    });
    expect(connected.status).toBe(201);
    const verified = await verifyDomainForUser(world.domainDeps, AUTH);
    expect(verified.status).toBe(200);
    expect(verified.body).toMatchObject({ active: true });
    const customBefore = (await world.cache.get("drjane.com")) as PublishedSitePayload;
    expect(customBefore.status).toBe("published");
    expect(customBefore.plan).toBe("pro");
    expect(customBefore.showBadge).toBe(false);
    expect(await world.domainRepo.getActiveByHostname("drjane.com")).not.toBeNull();

    // 4. Free downgrade: domain suspended + KV purged, published clamped.
    await syncUserEntitlements(world.billingDeps, freeUpdate());
    expect((await world.userRepo.getUserById(AUTH.userId))?.plan).toBe("free");
    expect((await world.domainRepo.getByHostname("drjane.com"))?.status).toBe("suspended");
    expect(await world.cache.get("drjane.com")).toBeNull();
    expect(await world.domainRepo.getActiveByHostname("drjane.com")).toBeNull();

    const clampedSub = (await world.cache.get("jane-doe.monogram-cv.pages.dev")) as PublishedSitePayload;
    expect(clampedSub.plan).toBe("free");
    expect(clampedSub.showBadge).toBe(true);
    expect(clampedSub.profile.theme.id).toBe("aurelia");
    expect(clampedSub.profile.work.items).toHaveLength(4);

    // Draft still holds the full Pro profile.
    const afterDowngrade = await world.portfolioRepo.getByUserId(AUTH.userId);
    expect(afterDowngrade?.draftJson.theme.id).toBe("nocturne");
    expect(afterDowngrade?.draftJson.work.items).toHaveLength(6);
    expect(afterDowngrade?.draftJson.theme.hideFooterBadge).toBe(true);

    // Free users cannot re-verify the suspended domain.
    expect((await verifyDomainForUser(world.domainDeps, AUTH)).status).toBe(403);

    // 5. Pro re-upgrade: domain stays suspended until re-verified.
    await syncUserEntitlements(world.billingDeps, proUpdate({ externalSubscriptionId: "sub_124" }));
    expect((await world.userRepo.getUserById(AUTH.userId))?.plan).toBe("pro");
    expect((await world.domainRepo.getByHostname("drjane.com"))?.status).toBe("suspended");
    expect(await world.cache.get("drjane.com")).toBeNull();

    // 6. Re-verify reactivates the suspended domain (Cloudflare active/active).
    const reverified = await verifyDomainForUser(world.domainDeps, AUTH);
    expect(reverified.status).toBe(200);
    expect(reverified.body).toMatchObject({ active: true });
    expect((await world.domainRepo.getByHostname("drjane.com"))?.status).toBe("active");
    const customAfter = (await world.cache.get("drjane.com")) as PublishedSitePayload;
    expect(customAfter.status).toBe("published");
    expect(customAfter.plan).toBe("pro");

    // 7. Re-publishing the intact Pro draft restores Pro presentation everywhere.
    expect((await publishPortfolioForUser(world.portfolioDeps, AUTH)).status).toBe(200);
    const restored = (await world.cache.get("drjane.com")) as PublishedSitePayload;
    expect(restored.profile.theme.id).toBe("nocturne");
    expect(restored.profile.work.items).toHaveLength(6);
    expect(restored.showBadge).toBe(false);
  });
});

describe("billing API routes — graceful disable", () => {
  function routeContext(path: string) {
    const env = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      APP_HOST: "monogram-cv.pages.dev",
      BILLING_PROVIDER: "stub",
      // Credentials are present but provider=stub must still disable paid APIs.
      POLAR_ACCESS_TOKEN: "polar_token",
      POLAR_PRO_PRODUCT_ID: "prod_123",
      POLAR_WEBHOOK_SECRET: "whsec_test",
    };
    return {
      request: new Request(`https://monogram-cv.pages.dev${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }),
      locals: {
        user: { id: "user_jane", name: "Jane", email: "jane@example.com" },
        runtime: { env },
      },
    } as unknown as Parameters<typeof checkoutPOST>[0];
  }

  it("checkout returns 503 BILLING_COMING_SOON when the billing provider is stub", async () => {
    const res = await checkoutPOST(routeContext("/api/billing/checkout"));
    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toEqual({
      error: "Paid plans are coming soon.",
      code: "BILLING_COMING_SOON",
    });
  });

  it("portal returns 503 BILLING_COMING_SOON when the billing provider is stub", async () => {
    const res = await portalPOST(routeContext("/api/billing/portal"));
    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toEqual({
      error: "Paid plans are coming soon.",
      code: "BILLING_COMING_SOON",
    });
  });
});
