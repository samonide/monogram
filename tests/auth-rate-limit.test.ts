import { describe, expect, it } from "vitest";
import {
  AUTH_RATE_LIMITS,
  KvAuthRateLimiter,
  MemoryAuthRateLimiter,
  authClientIp,
  clearSignInEmailAttempt,
  createAuthRateLimiter,
  rateLimitResponse,
  signInEmailKey,
  takeSignInAttempt,
} from "../src/lib/auth/rate-limit";

class FakeKv {
  store = new Map<string, string>();
  putOptions: Array<{ key: string; expirationTtl?: number }> = [];

  async get(key: string): Promise<unknown> {
    return this.store.get(key) ?? null;
  }

  async put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void> {
    this.store.set(key, value);
    this.putOptions.push({ key, ...(options?.expirationTtl !== undefined ? { expirationTtl: options.expirationTtl } : {}) });
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }
}

describe("auth rate limiters", () => {
  it("blocks an in-memory bucket at its limit and reopens after the window", async () => {
    let now = 1_700_000_000_000;
    const limiter = new MemoryAuthRateLimiter(() => now);
    const { limit, windowSeconds } = AUTH_RATE_LIMITS["sign-in-email"];

    for (let attempt = 0; attempt < limit; attempt += 1) {
      expect(await limiter.hit("sign-in-email", "ip:person@example.com")).toEqual({
        allowed: true,
        retryAfterSeconds: 0,
      });
    }
    const blocked = await limiter.hit("sign-in-email", "ip:person@example.com");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    now += windowSeconds * 1000 + 1;
    expect(await limiter.hit("sign-in-email", "ip:person@example.com")).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
    });
  });

  it("keeps independent buckets per scope and key, and supports reset", async () => {
    const limiter = new MemoryAuthRateLimiter();
    const limit = AUTH_RATE_LIMITS["sign-up-ip"].limit;
    for (let attempt = 0; attempt < limit; attempt += 1) {
      expect((await limiter.hit("sign-up-ip", "1.1.1.1")).allowed).toBe(true);
    }
    expect((await limiter.hit("sign-up-ip", "1.1.1.1")).allowed).toBe(false);
    expect((await limiter.hit("sign-up-ip", "2.2.2.2")).allowed).toBe(true);
    expect((await limiter.hit("sign-in-ip", "1.1.1.1")).allowed).toBe(true);

    await limiter.reset("sign-up-ip", "1.1.1.1");
    expect((await limiter.hit("sign-up-ip", "1.1.1.1")).allowed).toBe(true);
  });

  it("blocks with the KV limiter, sets a TTL, and reopens after the window", async () => {
    let now = 1_700_000_000_000;
    const kv = new FakeKv();
    const limiter = new KvAuthRateLimiter(kv, () => now);
    const { limit, windowSeconds } = AUTH_RATE_LIMITS["sign-in-ip"];

    for (let attempt = 0; attempt < limit; attempt += 1) {
      expect((await limiter.hit("sign-in-ip", "203.0.113.7")).allowed).toBe(true);
    }
    const blocked = await limiter.hit("sign-in-ip", "203.0.113.7");
    expect(blocked.allowed).toBe(false);
    expect(kv.putOptions.at(-1)?.expirationTtl).toBeGreaterThanOrEqual(60);

    now += windowSeconds * 1000 + 1;
    expect((await limiter.hit("sign-in-ip", "203.0.113.7")).allowed).toBe(true);
  });

  it("uses KV when available and memory otherwise", () => {
    expect(createAuthRateLimiter(null)).toBeInstanceOf(MemoryAuthRateLimiter);
    expect(createAuthRateLimiter(new FakeKv())).toBeInstanceOf(KvAuthRateLimiter);
  });

  it("fails open when KV cannot be read", async () => {
    const failingKv = {
      get: async () => {
        throw new Error("KV unavailable");
      },
      put: async () => undefined,
      delete: async () => undefined,
    };
    const limiter = new KvAuthRateLimiter(failingKv);
    expect((await limiter.hit("sign-in-ip", "203.0.113.8")).allowed).toBe(true);
  });
});

describe("sign-in attempt buckets", () => {
  it("limits email plus IP attempts and clears only the account bucket on success", async () => {
    const limiter = new MemoryAuthRateLimiter();
    const ip = "203.0.113.9";
    const email = "person@example.com";
    const limit = AUTH_RATE_LIMITS["sign-in-email"].limit;

    for (let attempt = 0; attempt < limit; attempt += 1) {
      expect((await takeSignInAttempt(limiter, ip, email)).allowed).toBe(true);
    }
    expect((await takeSignInAttempt(limiter, ip, email)).allowed).toBe(false);
    await clearSignInEmailAttempt(limiter, ip, email);
    expect((await takeSignInAttempt(limiter, ip, email)).allowed).toBe(true);
  });

  it("normalises the account key", () => {
    expect(signInEmailKey("1.2.3.4", "  Person@Example.com ")).toBe("1.2.3.4:person@example.com");
  });
});

describe("auth request helpers", () => {
  it("prefers Cloudflare's client IP header and falls back to forwarding", () => {
    expect(
      authClientIp(
        new Request("https://example.com", {
          headers: { "cf-connecting-ip": "203.0.113.1", "x-forwarded-for": "198.51.100.2" },
        }),
      ),
    ).toBe("203.0.113.1");
    expect(
      authClientIp(
        new Request("https://example.com", { headers: { "x-forwarded-for": "198.51.100.2, 203.0.113.1" } }),
      ),
    ).toBe("198.51.100.2");
    expect(authClientIp(new Request("https://example.com"))).toBe("unknown");
  });

  it("returns a no-store 429 with Retry-After", async () => {
    const response = rateLimitResponse({ allowed: false, retryAfterSeconds: 42 });
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ ok: false, code: "RATE_LIMITED" });
  });
});
