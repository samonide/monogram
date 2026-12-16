import { describe, expect, it, vi } from "vitest";
import { KvCacheStore } from "../src/lib/repos/kv-cache-store";
import {
  R2MediaStore,
  assertSafePathSegment,
  isSafePathSegment,
} from "../src/lib/repos/r2-media-store";
import { StubBillingGateway } from "../src/lib/repos/stub-billing-gateway";
import { evaluateSlug } from "../src/pages/api/slugs/check";
import { makeValidProfile } from "./fixtures";

describe("R2MediaStore — deterministic keys & traversal guard", () => {
  const bucket = {
    put: vi.fn(async () => ({})),
    delete: vi.fn(async () => {}),
  } as unknown as R2Bucket;
  const store = new R2MediaStore(bucket);

  it("builds the canonical keys", () => {
    expect(store.avatarKey("user_123")).toBe("users/user_123/avatar.webp");
    expect(store.projectThumbnailKey("user_123", "item-1_A")).toBe(
      "users/user_123/projects/item-1_A.webp",
    );
  });

  it("rejects traversal and malformed segments", () => {
    for (const bad of ["../etc", "..", ".", "a/b", "a\\b", "", "a b", "a.b", ".hidden"]) {
      expect(() => store.avatarKey(bad), bad).toThrow(/Unsafe/);
      expect(isSafePathSegment(bad)).toBe(false);
    }
    expect(() => store.projectThumbnailKey("user_1", "../../evil")).toThrow(/Unsafe/);
    expect(assertSafePathSegment("ok-id_1", "id")).toBe("ok-id_1");
  });

  it("putAvatar writes to the avatar key and returns it", async () => {
    const key = await store.putAvatar("user_9", new ArrayBuffer(4));
    expect(key).toBe("users/user_9/avatar.webp");
    expect(bucket.put).toHaveBeenCalledWith(
      "users/user_9/avatar.webp",
      expect.any(ArrayBuffer),
      { httpMetadata: { contentType: "image/webp" } },
    );
  });

  it("delete refuses keys outside users/", async () => {
    await expect(store.delete("secrets/x")).rejects.toThrow(/outside users/);
    await store.delete("users/user_9/avatar.webp");
    expect(bucket.delete).toHaveBeenCalledWith("users/user_9/avatar.webp");
  });
});

describe("KvCacheStore — key format", () => {
  it("uses host:<hostname> keys and round-trips entries", async () => {
    const data = new Map<string, string>();
    const options = new Map<string, unknown>();
    const kv = {
      get: vi.fn(async (key: string) => {
        const raw = data.get(key);
        return raw ? JSON.parse(raw) : null;
      }),
      put: vi.fn(async (key: string, value: string, opts?: unknown) => {
        data.set(key, value);
        options.set(key, opts);
      }),
      delete: vi.fn(async (key: string) => { data.delete(key); }),
    } as unknown as KVNamespace;
    const store = new KvCacheStore(kv);

    await store.putPublished("Jane-DOE.monogram-cv.pages.dev", {
      status: "published",
      slug: "jane-doe",
      hostname: "jane-doe.monogram-cv.pages.dev",
      profile: makeValidProfile(),
      publishedAt: null,
    });
    expect(data.has("host:jane-doe.monogram-cv.pages.dev")).toBe(true);
    expect((await store.get("jane-doe.monogram-cv.pages.dev"))?.status).toBe("published");

    await store.putTombstone("ghost.example.com");
    expect(options.get("host:ghost.example.com")).toEqual({ expirationTtl: 60 });
    expect((await store.get("ghost.example.com"))?.status).toBe("tombstone");

    await store.delete("ghost.example.com");
    expect(await store.get("ghost.example.com")).toBeNull();
  });

  it("treats corrupt KV values as misses", async () => {
    const kv = {
      get: vi.fn(async () => ({ nonsense: true })),
    } as unknown as KVNamespace;
    expect(await new KvCacheStore(kv).get("x.example.com")).toBeNull();
  });
});

describe("StubBillingGateway", () => {
  const gateway = new StubBillingGateway();

  it("builds checkout/portal URLs and ignores webhooks", async () => {
    const checkout = await gateway.createCheckoutUrl({
      userId: "user_1",
      email: "jane@example.com",
      returnUrl: "https://monogram-cv.pages.dev/dashboard",
    });
    expect(checkout).toContain("user_1");
    expect(checkout).toContain("jane%40example.com");

    const portal = await gateway.createPortalUrl({
      externalCustomerId: "cus_1",
      returnUrl: "https://monogram-cv.pages.dev/dashboard",
    });
    expect(portal).toContain("cus_1");

    expect(await gateway.parseWebhook(new Request("https://example.com/hook"))).toBeNull();
  });
});

describe("evaluateSlug — GET /api/slugs/check logic", () => {
  const takenRepo = { slugExists: async (slug: string) => slug === "taken-name" };

  it("reports invalid format without consulting the repo", async () => {
    const invalid = await evaluateSlug("Bad Slug!", takenRepo);
    expect(invalid.valid).toBe(false);
    expect(invalid.available).toBe(false);
    expect(invalid.checkedInDb).toBe(false);
  });

  it("reports reserved slugs", async () => {
    const reserved = await evaluateSlug("dashboard", takenRepo);
    expect(reserved.valid).toBe(false);
    expect(reserved.reserved).toBe(true);
  });

  it("reports taken slugs via the repo", async () => {
    const taken = await evaluateSlug("taken-name", takenRepo);
    expect(taken.valid).toBe(true);
    expect(taken.available).toBe(false);
    expect(taken.checkedInDb).toBe(true);
    expect(taken.error).toMatch(/taken/i);
  });

  it("reports available slugs", async () => {
    const free = await evaluateSlug("fresh-name", takenRepo);
    expect(free).toMatchObject({ valid: true, available: true, checkedInDb: true, error: null });
  });

  it("without a repo, valid slugs report available but unchecked", async () => {
    const result = await evaluateSlug("fresh-name", null);
    expect(result).toMatchObject({ valid: true, available: true, checkedInDb: false });
  });
});
