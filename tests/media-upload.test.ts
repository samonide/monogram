import { afterEach, describe, expect, it, vi } from "vitest";
import {
  reconcileOnboardingClaim,
  type OnboardingClaimDeps,
} from "../src/components/console/onboarding-claim";
import {
  createMediaUploadUrl,
  validateMediaUploadRequest,
} from "../src/lib/api/media-service";
import { uploadCompressedWebp } from "../src/components/console/SectionEditor";
import { isAllowedAssetUrl } from "../src/lib/schema/portfolio";
import { createKvSignedUploadUrl, verifyMediaUploadToken } from "../src/lib/repos/kv-media-store";
import {
  MAX_COMPRESSED_THUMBNAIL_BYTES,
  compressAvatarToWebp,
  compressThumbnailToWebp,
  validateImageFile,
} from "../src/lib/media/client-webp";
import {
  createR2PresignedUploadUrl,
  DEFAULT_ASSETS_BASE_URL,
  projectGalleryObjectKey,
  R2_IMMUTABLE_CACHE_CONTROL,
  R2_WEBP_CONTENT_TYPE,
} from "../src/lib/repos/r2-media-store";
import { getAssetsBaseUrl } from "../src/lib/api/runtime";
import { POST as uploadUrlPOST } from "../src/pages/api/media/upload-url";
import { PUT as uploadPUT } from "../src/pages/api/media/upload";
import { GET as mediaFileGET } from "../src/pages/media/[...key]";
import { makeValidProfile } from "./fixtures";

const CREDS = {
  accountId: "acct123",
  accessKeyId: "AKIAEXAMPLE",
  secretAccessKey: "secretsecretsecret",
  bucketName: "monogram-assets",
  assetsBaseUrl: "https://monogram-cv.pages.dev/media",
};

describe("media assets base configuration", () => {
  it("defaults to the Pages host /media path and honors overrides", () => {
    expect(DEFAULT_ASSETS_BASE_URL).toBe("https://monogram-cv.pages.dev/media");
    expect(getAssetsBaseUrl({})).toBe("https://monogram-cv.pages.dev/media");
    expect(getAssetsBaseUrl({ APP_HOST: "custom.example.com" })).toBe(
      "https://custom.example.com/media",
    );
    expect(getAssetsBaseUrl({ ASSETS_BASE_URL: " https://cdn.example.com/assets/ " })).toBe(
      "https://cdn.example.com/assets",
    );
  });
});

function fakeSigner() {
  const calls: Array<{ url: string; method: string; headers: Record<string, string> }> = [];
  return {
    calls,
    client: {
      sign: vi.fn(async (request: Request) => {
        const headers: Record<string, string> = {};
        request.headers.forEach((value, name) => {
          headers[name] = value;
        });
        calls.push({ url: request.url, method: request.method, headers });
        const url = new URL(request.url);
        url.searchParams.set("X-Amz-Signature", "fakesig");
        url.searchParams.set("X-Amz-Credential", "AKIAEXAMPLE/20260101/auto/s3/aws4_request");
        return new Request(url.toString(), { method: request.method, headers: request.headers });
      }),
    },
  };
}

describe("createR2PresignedUploadUrl — signature & deterministic keys", () => {
  it("signs a PUT for the avatar key with webp + immutable-cache headers", async () => {
    const { client, calls } = fakeSigner();
    const result = await createR2PresignedUploadUrl({
      ...CREDS,
      client,
      userId: "user_123",
      kind: "avatar",
      version: "v42",
    });

    expect(result.key).toBe("users/user_123/avatar.webp");
    expect(result.expiresInSeconds).toBe(60);
    expect(result.publicUrl).toBe("https://monogram-cv.pages.dev/media/users/user_123/avatar.webp?v=v42");
    expect(result.requiredHeaders).toEqual({
      "Content-Type": R2_WEBP_CONTENT_TYPE,
      "Cache-Control": R2_IMMUTABLE_CACHE_CONTROL,
    });

    expect(client.sign).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe("PUT");
    expect(calls[0].url).toContain(
      "https://acct123.r2.cloudflarestorage.com/monogram-assets/users/user_123/avatar.webp?X-Amz-Expires=60",
    );
    expect(calls[0].headers["content-type"]).toBe("image/webp");
    expect(calls[0].headers["cache-control"]).toBe(R2_IMMUTABLE_CACHE_CONTROL);
    expect(result.uploadUrl).toContain("X-Amz-Signature=fakesig");
  });

  it("derives the project-thumbnail key from itemId", async () => {
    const { client } = fakeSigner();
    const result = await createR2PresignedUploadUrl({
      ...CREDS,
      client,
      userId: "user_123",
      kind: "project",
      itemId: "w1",
      version: 7,
    });
    expect(result.key).toBe("users/user_123/projects/w1.webp");
    expect(result.publicUrl).toBe(
      "https://monogram-cv.pages.dev/media/users/user_123/projects/w1.webp?v=7",
    );
  });

  it("derives the gallery key under the work item folder and accepts nested key overrides", async () => {
    const { client } = fakeSigner();
    expect(projectGalleryObjectKey("user_123", "w1", "gabc123")).toBe(
      "users/user_123/projects/w1/gabc123.webp",
    );
    const result = await createR2PresignedUploadUrl({
      ...CREDS,
      client,
      userId: "user_123",
      kind: "gallery",
      itemId: "w1",
      imageId: "gabc123",
      version: 9,
    });
    expect(result.key).toBe("users/user_123/projects/w1/gabc123.webp");
    expect(result.publicUrl).toBe(
      "https://monogram-cv.pages.dev/media/users/user_123/projects/w1/gabc123.webp?v=9",
    );
    const overridden = await createR2PresignedUploadUrl({
      ...CREDS,
      client,
      userId: "user_123",
      kind: "gallery",
      itemId: "w1",
      imageId: "gabc123",
      key: "users/user_123/projects/w1/custom.webp",
    });
    expect(overridden.key).toBe("users/user_123/projects/w1/custom.webp");
  });

  it("rejects missing or unsafe gallery itemId/imageId", async () => {
    const base = { ...CREDS, client: fakeSigner().client, userId: "user_1", kind: "gallery" as const };
    await expect(
      createR2PresignedUploadUrl({ ...base, itemId: "w1" }),
    ).rejects.toThrow(/imageId/);
    await expect(
      createR2PresignedUploadUrl({ ...base, itemId: "w1", imageId: "" }),
    ).rejects.toThrow(/imageId/);
    await expect(
      createR2PresignedUploadUrl({ ...base, imageId: "g1" }),
    ).rejects.toThrow(/itemId/);
    await expect(
      createR2PresignedUploadUrl({ ...base, itemId: "../evil", imageId: "g1" }),
    ).rejects.toThrow(/Unsafe/);
    await expect(
      createR2PresignedUploadUrl({ ...base, itemId: "w1", imageId: "a/b" }),
    ).rejects.toThrow(/Unsafe/);
    await expect(
      createR2PresignedUploadUrl({ ...base, itemId: "w1", imageId: ".." }),
    ).rejects.toThrow(/Unsafe/);
  });

  it("real AwsClient produces a query-signed URL with X-Amz params", async () => {
    const result = await createR2PresignedUploadUrl({
      ...CREDS,
      userId: "user_123",
      kind: "avatar",
      version: "v1",
    });
    const url = new URL(result.uploadUrl);
    expect(url.origin).toBe("https://acct123.r2.cloudflarestorage.com");
    expect(url.pathname).toBe("/monogram-assets/users/user_123/avatar.webp");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("60");
    expect(url.searchParams.get("X-Amz-Signature")).toBeTruthy();
    expect(url.searchParams.get("X-Amz-Credential")).toContain("auto/s3/aws4_request");
    expect(result.publicUrl).toMatch(/\?v=v1$/);
  });

  it("defaults ?v= to a numeric cache-buster", async () => {
    const { client } = fakeSigner();
    const result = await createR2PresignedUploadUrl({
      ...CREDS,
      client,
      userId: "user_9",
      kind: "avatar",
    });
    expect(result.publicUrl).toMatch(/^https:\/\/monogram-cv\.pages\.dev\/media\/users\/user_9\/avatar\.webp\?v=\d+$/);
  });

  it("rejects path traversal in userId/itemId and foreign key overrides", async () => {
    const base = { ...CREDS, client: fakeSigner().client };
    await expect(
      createR2PresignedUploadUrl({ ...base, userId: "../evil", kind: "avatar" }),
    ).rejects.toThrow(/Unsafe/);
    await expect(
      createR2PresignedUploadUrl({ ...base, userId: "user_1", kind: "project", itemId: "../../evil" }),
    ).rejects.toThrow(/Unsafe/);
    await expect(
      createR2PresignedUploadUrl({ ...base, userId: "user_1", kind: "project", itemId: "a/b" }),
    ).rejects.toThrow(/Unsafe/);
    await expect(
      createR2PresignedUploadUrl({
        ...base,
        userId: "user_1",
        kind: "avatar",
        key: "users/someone-else/avatar.webp",
      }),
    ).rejects.toThrow(/Unsafe/);
    await expect(
      createR2PresignedUploadUrl({ ...base, userId: "user_1", kind: "project" }),
    ).rejects.toThrow(/itemId/);
  });

  it("throws when credentials are missing", async () => {
    await expect(
      createR2PresignedUploadUrl({
        accountId: "",
        accessKeyId: "",
        secretAccessKey: "",
        userId: "user_1",
        kind: "avatar",
      }),
    ).rejects.toThrow(/not configured/);
  });
});

// ---------------------------------------------------------------------------
// createMediaUploadUrl service
// ---------------------------------------------------------------------------

function fakePresign() {
  return vi.fn(async (_input: Parameters<typeof createR2PresignedUploadUrl>[0]) => ({
    uploadUrl: "https://acct123.r2.cloudflarestorage.com/monogram-assets/x?X-Amz-Signature=s",
    publicUrl: `https://monogram-cv.pages.dev/media/users/fake/avatar.webp?v=1`,
    key: "users/fake/avatar.webp",
    expiresInSeconds: 60,
    requiredHeaders: {
      "Content-Type": "image/webp",
      "Cache-Control": R2_IMMUTABLE_CACHE_CONTROL,
    },
  }));
}

describe("createMediaUploadUrl — validation & status codes", () => {
  const auth = { userId: "user_123", email: "jane@example.com" };
  const validAvatar = { kind: "avatar", contentType: "image/webp", sizeBytes: 12_000 };

  it("401s without an authenticated user", async () => {
    const outcome = await createMediaUploadUrl({ presign: fakePresign() }, null, validAvatar);
    expect(outcome.status).toBe(401);
    const outcome2 = await createMediaUploadUrl({ presign: fakePresign() }, undefined, validAvatar);
    expect(outcome2.status).toBe(401);
    const outcome3 = await createMediaUploadUrl({ presign: fakePresign() }, { userId: "" }, validAvatar);
    expect(outcome3.status).toBe(401);
  });

  it("200s for a valid avatar upload and passes deterministic input to the presigner", async () => {
    const presign = fakePresign();
    const outcome = await createMediaUploadUrl({ presign, r2: CREDS }, auth, validAvatar);
    expect(outcome.status).toBe(200);
    expect(outcome.body).toMatchObject({
      key: "users/fake/avatar.webp",
      expiresInSeconds: 60,
    });
    const input = (presign.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(input.userId).toBe("user_123");
    expect(input.kind).toBe("avatar");
    expect(input.bucketName).toBe("monogram-assets");
  });

  it("200s for a project thumbnail with itemId", async () => {
    const presign = fakePresign();
    const outcome = await createMediaUploadUrl({ presign, r2: CREDS }, auth, {
      kind: "project",
      itemId: "w1",
      contentType: "image/webp",
      sizeBytes: 250_000,
    });
    expect(outcome.status).toBe(200);
    const input = (presign.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(input.kind).toBe("project");
    expect(input.itemId).toBe("w1");
  });

  it("200s for a gallery image with safe itemId and imageId", async () => {
    const presign = fakePresign();
    const outcome = await createMediaUploadUrl({ presign, r2: CREDS }, auth, {
      kind: "gallery",
      itemId: "w1",
      imageId: "g1",
      contentType: "image/webp",
      sizeBytes: 1000,
    });
    expect(outcome.status).toBe(200);
    const input = (presign.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(input.kind).toBe("gallery");
    expect(input.itemId).toBe("w1");
    expect(input.imageId).toBe("g1");
  });

  it("400s when gallery itemId or imageId is missing or unsafe", async () => {
    const deps = { presign: fakePresign(), r2: CREDS };
    const base = { kind: "gallery" as const, contentType: "image/webp", sizeBytes: 1000 };
    const cases = [
      { input: base, code: "INVALID_ITEM_ID" },
      { input: { ...base, itemId: "../evil", imageId: "g1" }, code: "INVALID_ITEM_ID" },
      { input: { ...base, itemId: "w1" }, code: "INVALID_IMAGE_ID" },
      { input: { ...base, itemId: "w1", imageId: "../evil" }, code: "INVALID_IMAGE_ID" },
      { input: { ...base, itemId: "w1", imageId: "a/b" }, code: "INVALID_IMAGE_ID" },
    ];
    for (const item of cases) {
      const outcome = await createMediaUploadUrl(deps, auth, item.input);
      expect(outcome.status).toBe(400);
      expect(outcome.body).toMatchObject({ code: item.code });
    }
    expect(
      validateMediaUploadRequest({ ...base, itemId: "w1", imageId: "g1" }).ok,
    ).toBe(true);
  });

  it("builds signed gallery upload URLs under the work item folder", async () => {
    const result = await createKvSignedUploadUrl({
      origin: "https://monogram-cv.pages.dev",
      userId: "user_kv1",
      kind: "gallery",
      itemId: "w1",
      imageId: "g1",
      version: "v1",
    });
    expect(result.key).toBe("users/user_kv1/projects/w1/g1.webp");
    expect(result.publicUrl).toBe(
      "https://monogram-cv.pages.dev/media/users/user_kv1/projects/w1/g1.webp?v=v1",
    );
    await expect(
      createKvSignedUploadUrl({
        origin: "https://monogram-cv.pages.dev",
        userId: "user_kv1",
        kind: "gallery",
        itemId: "w1",
      }),
    ).rejects.toThrow(/imageId/);
    await expect(
      createKvSignedUploadUrl({
        origin: "https://monogram-cv.pages.dev",
        userId: "user_kv1",
        kind: "gallery",
        imageId: "g1",
      }),
    ).rejects.toThrow(/itemId/);
  });

  it("400s on bad kind, MIME type, and size bounds", async () => {
    const deps = { presign: fakePresign(), r2: CREDS };
    expect((await createMediaUploadUrl(deps, auth, { ...validAvatar, kind: "video" })).status).toBe(400);
    expect(
      (await createMediaUploadUrl(deps, auth, { ...validAvatar, contentType: "image/png" })).status,
    ).toBe(400);
    for (const sizeBytes of [0, -1, 250_001, 1.5, "12000", undefined]) {
      const outcome = await createMediaUploadUrl(deps, auth, { ...validAvatar, sizeBytes });
      expect(outcome.status, `sizeBytes=${String(sizeBytes)}`).toBe(400);
    }
    // boundaries pass validation (pure validator)
    expect(validateMediaUploadRequest({ ...validAvatar, sizeBytes: 1 }).ok).toBe(true);
    expect(validateMediaUploadRequest({ ...validAvatar, sizeBytes: 250_000 }).ok).toBe(true);
  });

  it("400s when project itemId is missing or traverses", async () => {
    const deps = { presign: fakePresign(), r2: CREDS };
    const base = { kind: "project", contentType: "image/webp", sizeBytes: 1000 };
    expect((await createMediaUploadUrl(deps, auth, base)).status).toBe(400);
    expect((await createMediaUploadUrl(deps, auth, { ...base, itemId: "../evil" })).status).toBe(400);
    expect((await createMediaUploadUrl(deps, auth, { ...base, itemId: "a/b" })).status).toBe(400);
    expect((await createMediaUploadUrl(deps, auth, { ...base, itemId: ".." })).status).toBe(400);
    expect((await createMediaUploadUrl(deps, { userId: "../evil" }, validAvatar)).status).toBe(400);
  });

  it("503s when R2 credentials are not configured", async () => {
    const outcome = await createMediaUploadUrl({ r2: {} }, auth, validAvatar);
    expect(outcome.status).toBe(503);
    expect(outcome.body).toMatchObject({ code: "MEDIA_NOT_CONFIGURED" });
  });

  it("works end-to-end with real env creds through the service", async () => {
    const outcome = await createMediaUploadUrl({ r2: CREDS }, auth, validAvatar);
    expect(outcome.status).toBe(200);
    expect(outcome.body.key).toBe("users/user_123/avatar.webp");
    expect(outcome.body.uploadUrl).toContain("X-Amz-Signature");
    expect(outcome.body.publicUrl).toMatch(/\?v=\d+$/);
  });
});

// ---------------------------------------------------------------------------
// POST /api/media/upload-url route
// ---------------------------------------------------------------------------

function routeContext(body: unknown, locals: Record<string, unknown>) {
  return {
    request: new Request("https://monogram-cv.pages.dev/api/media/upload-url", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    locals,
  } as unknown as Parameters<typeof uploadUrlPOST>[0];
}

describe("POST /api/media/upload-url route", () => {
  it("401s when unauthenticated", async () => {
    const res = await uploadUrlPOST(
      routeContext(
        { kind: "avatar", contentType: "image/webp", sizeBytes: 1000 },
        { user: null },
      ),
    );
    expect(res.status).toBe(401);
  });

  it("503s JSON when R2 env is not configured", async () => {
    const res = await uploadUrlPOST(
      routeContext(
        { kind: "avatar", contentType: "image/webp", sizeBytes: 1000 },
        { user: { id: "user_123", name: "", email: "user@example.com" }, runtime: { env: {} } },
      ),
    );
    expect(res.status).toBe(503);
    const body = (await res.json()) as { code?: string };
    expect(body.code).toBe("MEDIA_NOT_CONFIGURED");
  });

  it("200s with a presigned R2 URL when ASSETS_BASE_URL is an R2-served origin", async () => {
    const res = await uploadUrlPOST(
      routeContext(
        { kind: "project", itemId: "w1", contentType: "image/webp", sizeBytes: 42_000 },
        {
          user: { id: "user_123", name: "", email: "user@example.com" },
          runtime: {
            env: {
              ASSETS_BASE_URL: "https://media.example.test",
              R2_ACCOUNT_ID: CREDS.accountId,
              R2_ACCESS_KEY_ID: CREDS.accessKeyId,
              R2_SECRET_ACCESS_KEY: CREDS.secretAccessKey,
            },
          },
        },
      ),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.key).toBe("users/user_123/projects/w1.webp");
    expect(String(body.uploadUrl)).toContain("r2.cloudflarestorage.com");
    expect(String(body.publicUrl)).toMatch(
      /^https:\/\/media\.example\.test\/users\/user_123\/projects\/w1\.webp\?v=/,
    );
    expect(body.requiredHeaders).toEqual({
      "Content-Type": "image/webp",
      "Cache-Control": R2_IMMUTABLE_CACHE_CONTROL,
    });
  });

  it("200s with a gallery presigned URL including imageId", async () => {
    const assetsBaseUrl = "https://media.example.test";
    const res = await uploadUrlPOST(
      routeContext(
        {
          kind: "gallery",
          itemId: "w1",
          imageId: "g1",
          contentType: "image/webp",
          sizeBytes: 42_000,
        },
        {
          user: { id: "user_123", name: "", email: "user@example.com" },
          runtime: {
            env: {
              ASSETS_BASE_URL: assetsBaseUrl,
              R2_ACCOUNT_ID: CREDS.accountId,
              R2_ACCESS_KEY_ID: CREDS.accessKeyId,
              R2_SECRET_ACCESS_KEY: CREDS.secretAccessKey,
            },
          },
        },
      ),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.key).toBe("users/user_123/projects/w1/g1.webp");
    expect(String(body.publicUrl)).toMatch(
      /^https:\/\/media\.example\.test\/users\/user_123\/projects\/w1\/g1\.webp\?v=/,
    );
    expect(isAllowedAssetUrl(String(body.publicUrl), assetsBaseUrl, "user_123")).toBe(true);
    expect(isAllowedAssetUrl(String(body.publicUrl), assetsBaseUrl, "user_other")).toBe(false);
  });

  it("uses the KV upload route when R2 is configured but ASSETS_BASE_URL is the Pages /media route", async () => {
    const { kv } = makeMemoryKv();
    const env = {
      APP_HOST: "monogram-cv.pages.dev",
      ASSETS_BASE_URL: "https://monogram-cv.pages.dev/media",
      R2_ACCOUNT_ID: CREDS.accountId,
      R2_ACCESS_KEY_ID: CREDS.accessKeyId,
      R2_SECRET_ACCESS_KEY: CREDS.secretAccessKey,
      KV: kv,
      MEDIA_SIGNING_SECRET: "test_secret",
    };
    const res = await uploadUrlPOST(
      routeContext(
        { kind: "avatar", contentType: "image/webp", sizeBytes: 1200 },
        { user: { id: "user_r2_kv", name: "", email: "user@example.com" }, runtime: { env } },
      ),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.key).toBe("users/user_r2_kv/avatar.webp");
    expect(String(body.uploadUrl)).toContain("https://monogram-cv.pages.dev/api/media/upload?");
    expect(String(body.uploadUrl)).not.toContain("r2.cloudflarestorage.com");
    expect(String(body.publicUrl)).toContain(
      "https://monogram-cv.pages.dev/media/users/user_r2_kv/avatar.webp?v=",
    );

    const payload = new Uint8Array([82, 73, 70, 70, 4, 5, 6]).buffer;
    const putRes = await uploadPUT({
      request: new Request(String(body.uploadUrl), {
        method: "PUT",
        headers: body.requiredHeaders as Record<string, string>,
        body: payload,
      }),
      locals: {
        user: { id: "user_r2_kv", name: "", email: "user@example.com" },
        runtime: { env: { KV: kv, MEDIA_SIGNING_SECRET: "test_secret" } },
      },
    } as unknown as Parameters<typeof uploadPUT>[0]);
    expect(putRes.status).toBe(200);

    const getRes = await mediaFileGET({
      params: { key: "users/user_r2_kv/avatar.webp" },
      locals: { runtime: { env: { KV: kv } } },
    } as unknown as Parameters<typeof mediaFileGET>[0]);
    expect(getRes.status).toBe(200);
    expect(new Uint8Array(await getRes.arrayBuffer())).toEqual(
      new Uint8Array([82, 73, 70, 70, 4, 5, 6]),
    );
  });

  it("503s when R2 is configured for the KV-only Pages /media route without KV bound", async () => {
    const res = await uploadUrlPOST(
      routeContext(
        { kind: "avatar", contentType: "image/webp", sizeBytes: 1200 },
        {
          user: { id: "user_123", name: "", email: "user@example.com" },
          runtime: {
            env: {
              APP_HOST: "monogram-cv.pages.dev",
              ASSETS_BASE_URL: "https://monogram-cv.pages.dev/media",
              R2_ACCOUNT_ID: CREDS.accountId,
              R2_ACCESS_KEY_ID: CREDS.accessKeyId,
              R2_SECRET_ACCESS_KEY: CREDS.secretAccessKey,
            },
          },
        },
      ),
    );
    expect(res.status).toBe(503);
    const body = (await res.json()) as { code?: string };
    expect(body.code).toBe("MEDIA_NOT_CONFIGURED");
  });

  it("400s on traversal without touching R2", async () => {
    const res = await uploadUrlPOST(
      routeContext(
        { kind: "project", itemId: "../evil", contentType: "image/webp", sizeBytes: 1000 },
        {
          user: { id: "user_123", name: "", email: "user@example.com" },
          runtime: {
            env: {
              R2_ACCOUNT_ID: CREDS.accountId,
              R2_ACCESS_KEY_ID: CREDS.accessKeyId,
              R2_SECRET_ACCESS_KEY: CREDS.secretAccessKey,
            },
          },
        },
      ),
    );
    expect(res.status).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// compressThumbnailToWebp / compressAvatarToWebp with canvas fakes
// ---------------------------------------------------------------------------

interface FakeBitmap {
  width: number;
  height: number;
  close: () => void;
}

interface DrawCall {
  args: unknown[];
}

const originals: Record<string, unknown> = {};
let drawCalls: DrawCall[] = [];
let canvasInstances: Array<{ width: number; height: number }> = [];

function installCanvasFakes(bitmapWidth: number, bitmapHeight: number, blobSizeForQuality: (q: number) => number) {
  for (const key of ["createImageBitmap", "OffscreenCanvas", "FileReader"]) {
    originals[key] = (globalThis as Record<string, unknown>)[key];
  }
  drawCalls = [];
  canvasInstances = [];

  const bitmap: FakeBitmap = { width: bitmapWidth, height: bitmapHeight, close: vi.fn() };
  (globalThis as Record<string, unknown>).createImageBitmap = vi.fn(async () => bitmap);

  class FakeOffscreenCanvas {
    width: number;
    height: number;
    constructor(width: number, height: number) {
      this.width = width;
      this.height = height;
      canvasInstances.push(this);
    }
    getContext() {
      return {
        drawImage: (...args: unknown[]) => {
          drawCalls.push({ args });
        },
      };
    }
    async convertToBlob(options: { type: string; quality: number }) {
      const size = blobSizeForQuality(options.quality);
      return new Blob(["x".repeat(size)], { type: "image/webp" });
    }
    toDataURL() {
      return "data:image/webp;base64,RkFLRQ==";
    }
  }
  (globalThis as Record<string, unknown>).OffscreenCanvas = FakeOffscreenCanvas;

  class FakeFileReader {
    result: string | null = null;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    readAsDataURL(_blob: Blob) {
      this.result = "data:image/webp;base64,RkFLRQ==";
      this.onload?.();
    }
  }
  (globalThis as Record<string, unknown>).FileReader = FakeFileReader;
  return bitmap;
}

afterEach(() => {
  for (const [key, value] of Object.entries(originals)) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else (globalThis as Record<string, unknown>)[key] = value;
  }
});

const fakeFile = { type: "image/jpeg", size: 12345, name: "photo.jpg" } as unknown as File;

describe("compressThumbnailToWebp", () => {
  it("caps the longest side at 800 preserving aspect ratio and steps quality under 250 KB", async () => {
    // quality 0.85 → oversized, 0.7 → oversized, 0.55 → fits
    installCanvasFakes(1600, 800, (q) => (q >= 0.7 ? 300_000 : 100_000));
    const result = await compressThumbnailToWebp(fakeFile, { maxDimension: 800, quality: 0.85 });
    expect(result.width).toBe(800);
    expect(result.height).toBe(400);
    expect(result.blob.size).toBeLessThanOrEqual(MAX_COMPRESSED_THUMBNAIL_BYTES);
    expect(result.blob.type).toBe("image/webp");
    expect(result.dataUrl).toContain("data:image/webp");
    expect(canvasInstances[0]).toMatchObject({ width: 800, height: 400 });
    // drawn scaled 1600x800 -> 800x400
    expect(drawCalls[0].args.slice(1)).toEqual(
      expect.arrayContaining([0, 0, 1600, 800, 0, 0, 800, 400]),
    );
  });

  it("handles portrait images (longest side is height)", async () => {
    installCanvasFakes(400, 1600, () => 50_000);
    const result = await compressThumbnailToWebp(fakeFile);
    expect(result.width).toBe(200);
    expect(result.height).toBe(800);
  });

  it("never upscales small images", async () => {
    installCanvasFakes(100, 50, () => 10_000);
    const result = await compressThumbnailToWebp(fakeFile, { maxDimension: 800 });
    expect(result.width).toBe(100);
    expect(result.height).toBe(50);
  });

  it("rejects invalid files via validateImageFile", async () => {
    installCanvasFakes(800, 800, () => 1000);
    await expect(
      compressThumbnailToWebp({ type: "image/gif", size: 100 } as unknown as File),
    ).rejects.toThrow(/JPEG, PNG, or WebP/);
    await expect(
      compressThumbnailToWebp({ type: "image/png", size: 6 * 1024 * 1024 } as unknown as File),
    ).rejects.toThrow(/under 5 MB/);
  });
});

describe("compressAvatarToWebp (shared encoder)", () => {
  it("center-crops to a square at the requested size", async () => {
    installCanvasFakes(1000, 500, () => 50_000);
    const result = await compressAvatarToWebp(fakeFile, { size: 400, quality: 0.85 });
    expect(result.width).toBe(400);
    expect(result.height).toBe(400);
    // center crop: sx=250, sy=0, side=500
    expect(drawCalls[0].args.slice(1)).toEqual([250, 0, 500, 500, 0, 0, 400, 400]);
  });
});

describe("validateImageFile", () => {
  it("accepts jpeg/png/webp and rejects gif/empty/oversized", () => {
    expect(validateImageFile({ type: "image/jpeg", size: 100 }).valid).toBe(true);
    expect(validateImageFile({ type: "image/png", size: 100 }).valid).toBe(true);
    expect(validateImageFile({ type: "image/webp", size: 100 }).valid).toBe(true);
    expect(validateImageFile({ type: "image/gif", size: 100 }).valid).toBe(false);
    expect(validateImageFile({ type: "image/png", size: 0 }).error).toMatch(/empty/);
    expect(validateImageFile({ type: "image/png", size: 5 * 1024 * 1024 + 1 }).valid).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// uploadCompressedWebp — multipart fields per upload kind
// ---------------------------------------------------------------------------

describe("uploadCompressedWebp", () => {
  it("sends gallery itemId and imageId to upload-url and PUTs with required headers", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, _init?: RequestInit) => {
      if (String(url).endsWith("/api/media/upload-url")) {
        return new Response(
          JSON.stringify({
            uploadUrl: "https://upload.example/put",
            publicUrl:
              "https://monogram-cv.pages.dev/media/users/user_123/projects/w1/g1.webp?v=1",
            requiredHeaders: {
              "Content-Type": R2_WEBP_CONTENT_TYPE,
              "Cache-Control": R2_IMMUTABLE_CACHE_CONTROL,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      const blob = new Blob(["webp-bytes"], { type: "image/webp" });
      const publicUrl = await uploadCompressedWebp(blob, "gallery", "w1", "g1");
      expect(publicUrl).toBe(
        "https://monogram-cv.pages.dev/media/users/user_123/projects/w1/g1.webp?v=1",
      );
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const [firstUrl, firstInit] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(firstUrl).toBe("/api/media/upload-url");
      expect(JSON.parse(String(firstInit.body))).toEqual({
        kind: "gallery",
        itemId: "w1",
        imageId: "g1",
        contentType: "image/webp",
        sizeBytes: blob.size,
      });
      const [putUrl, putInit] = fetchMock.mock.calls[1] as [string, RequestInit];
      expect(putUrl).toBe("https://upload.example/put");
      expect(putInit.method).toBe("PUT");
      expect(putInit.headers).toEqual({
        "Content-Type": R2_WEBP_CONTENT_TYPE,
        "Cache-Control": R2_IMMUTABLE_CACHE_CONTROL,
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

// ---------------------------------------------------------------------------
// onboarding-claim: pendingAvatarDataUrl → R2 upload + monogram fallback
// ---------------------------------------------------------------------------

describe("onboarding-claim pending avatar", () => {
  const profileWithDataAvatar = () =>
    makeValidProfile({
      identity: {
        ...makeValidProfile().identity,
        avatar: {
          mode: "image",
          initials: "JD",
          accentColor: "#0F172A",
          imageUrl: "data:image/webp;base64,RkFLRQ==",
        } as never,
      },
    });

  function depsWith(overrides: Partial<OnboardingClaimDeps>, captured: { draftJson?: never }) {
    const createPortfolio = vi.fn<OnboardingClaimDeps["createPortfolio"]>(async (input) => {
      captured.draftJson = input.draftJson as never;
      return { status: 201, body: { portfolio: { id: "pf_1", slug: input.slug } } };
    });
    const deps: OnboardingClaimDeps = {
      fetchCurrent: async () => ({ status: 200, body: { portfolio: null, user: { id: "user_j" } } }),
      createPortfolio,
      loadDraft: () => null,
      clearDraft: () => undefined,
      ...overrides,
    };
    return { deps, createPortfolio };
  }

  it("uploads the pending avatar and claims with the https R2 URL", async () => {
    const captured: { draftJson?: never } = {};
    const uploadPendingAvatar = vi.fn(async (_dataUrl: string) =>
      "https://monogram-cv.pages.dev/media/users/user_jane/avatar.webp?v=123",
    );
    const { deps } = depsWith({ uploadPendingAvatar }, captured);
    const draft = {
      slug: "jane-doe",
      profile: profileWithDataAvatar(),
      pendingAvatarDataUrl: "data:image/webp;base64,RkFLRQ==",
    };
    const result = await reconcileOnboardingClaim({
      ...deps,
      loadDraft: () => draft,
    });
    expect(result.kind).toBe("claimed");
    expect(uploadPendingAvatar).toHaveBeenCalledWith("data:image/webp;base64,RkFLRQ==");
    const claimed = captured.draftJson as unknown as ReturnType<typeof makeValidProfile>;
    expect(claimed.identity.avatar.mode).toBe("image");
    expect(claimed.identity.avatar.imageUrl).toBe(
      "https://monogram-cv.pages.dev/media/users/user_jane/avatar.webp?v=123",
    );
  });

  it("falls back to the monogram badge when upload returns null — claim still succeeds", async () => {
    const captured: { draftJson?: never } = {};
    const { deps } = depsWith({ uploadPendingAvatar: async () => null }, captured);
    const draft = {
      slug: "jane-doe",
      profile: profileWithDataAvatar(),
      pendingAvatarDataUrl: "data:image/webp;base64,RkFLRQ==",
    };
    const result = await reconcileOnboardingClaim({ ...deps, loadDraft: () => draft });
    expect(result.kind).toBe("claimed");
    const claimed = captured.draftJson as unknown as ReturnType<typeof makeValidProfile>;
    expect(claimed.identity.avatar.mode).toBe("monogram");
    expect(claimed.identity.avatar.imageUrl).toBeUndefined();
  });

  it("falls back cleanly when upload throws", async () => {
    const captured: { draftJson?: never } = {};
    const { deps } = depsWith(
      {
        uploadPendingAvatar: async () => {
          throw new Error("network down");
        },
      },
      captured,
    );
    const draft = {
      slug: "jane-doe",
      profile: profileWithDataAvatar(),
      pendingAvatarDataUrl: "data:image/webp;base64,RkFLRQ==",
    };
    const result = await reconcileOnboardingClaim({ ...deps, loadDraft: () => draft });
    expect(result.kind).toBe("claimed");
    const claimed = captured.draftJson as unknown as ReturnType<typeof makeValidProfile>;
    expect(claimed.identity.avatar.mode).toBe("monogram");
  });

  it("falls back when upload returns a non-https URL, and does not mutate the draft profile", async () => {
    const captured: { draftJson?: never } = {};
    const { deps } = depsWith({ uploadPendingAvatar: async () => "http://insecure.example/a.webp" }, captured);
    const profile = profileWithDataAvatar();
    const draft = { slug: "jane-doe", profile, pendingAvatarDataUrl: "data:image/webp;base64,RkFLRQ==" };
    const result = await reconcileOnboardingClaim({ ...deps, loadDraft: () => draft });
    expect(result.kind).toBe("claimed");
    const claimed = captured.draftJson as unknown as ReturnType<typeof makeValidProfile>;
    expect(claimed.identity.avatar.mode).toBe("monogram");
    // original draft untouched
    expect(profile.identity.avatar.mode).toBe("image");
    expect(profile.identity.avatar.imageUrl).toContain("data:");
  });

  it("does not call the uploader when there is no pending avatar", async () => {
    const captured: { draftJson?: never } = {};
    const uploadPendingAvatar = vi.fn(async () => "https://monogram-cv.pages.dev/media/x.webp");
    const { deps } = depsWith({ uploadPendingAvatar }, captured);
    const draft = { slug: "jane-doe", profile: makeValidProfile() };
    const result = await reconcileOnboardingClaim({ ...deps, loadDraft: () => draft });
    expect(result.kind).toBe("claimed");
    expect(uploadPendingAvatar).not.toHaveBeenCalled();
  });

  it("surfaces domain on the existing reconciliation", async () => {
    const domain = { id: "dom_1", hostname: "drjane.com", status: "active", sslStatus: "active" };
    const result = await reconcileOnboardingClaim({
      fetchCurrent: async () => ({
        status: 200,
        body: { portfolio: { id: "pf_1" }, user: { id: "user_j" }, domain },
      }),
      createPortfolio: async () => {
        throw new Error("must not be called");
      },
      loadDraft: () => null,
      clearDraft: () => undefined,
    });
    expect(result.kind).toBe("existing");
    if (result.kind === "existing") expect(result.domain).toEqual(domain);
  });
});

// ---------------------------------------------------------------------------
// Free-tier Workers KV media fallback (no R2 / credit card required)
// ---------------------------------------------------------------------------

function makeMemoryKv() {
  const store = new Map<string, ArrayBuffer>();
  return {
    store,
    kv: {
      put: vi.fn(async (key: string, value: ArrayBuffer) => {
        store.set(key, value);
      }),
      get: vi.fn(async (key: string) => store.get(key) ?? null),
    } as unknown as KVNamespace,
  };
}

describe("Free-tier Workers KV media fallback", () => {
  it("issues a signed /api/media/upload URL when KV is bound and R2 is unconfigured", async () => {
    const { kv } = makeMemoryKv();
    const res = await uploadUrlPOST(
      routeContext(
        { kind: "avatar", contentType: "image/webp", sizeBytes: 1200 },
        {
          user: { id: "user_kv1", name: "", email: "user@example.com" },
          runtime: { env: { KV: kv, MEDIA_SIGNING_SECRET: "test_secret" } },
        },
      ),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.key).toBe("users/user_kv1/avatar.webp");
    expect(String(body.uploadUrl)).toContain("https://monogram-cv.pages.dev/api/media/upload?");
    expect(String(body.publicUrl)).toContain("https://monogram-cv.pages.dev/media/users/user_kv1/avatar.webp?v=");

    // Upload bytes via PUT /api/media/upload
    const payload = new Uint8Array([82, 73, 70, 70, 1, 2, 3]).buffer;
    const putRes = await uploadPUT({
      request: new Request(String(body.uploadUrl), {
        method: "PUT",
        headers: body.requiredHeaders as Record<string, string>,
        body: payload,
      }),
      locals: {
        user: { id: "user_kv1", name: "", email: "user@example.com" },
        runtime: { env: { KV: kv, MEDIA_SIGNING_SECRET: "test_secret" } },
      },
    } as unknown as Parameters<typeof uploadPUT>[0]);
    expect(putRes.status).toBe(200);

    // Serve bytes publicly via GET /media/[...key]
    const getRes = await mediaFileGET({
      params: { key: "users/user_kv1/avatar.webp" },
      locals: { runtime: { env: { KV: kv } } },
    } as unknown as Parameters<typeof mediaFileGET>[0]);
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get("Content-Type")).toBe("image/webp");
    expect(getRes.headers.get("Cache-Control")).toBe(R2_IMMUTABLE_CACHE_CONTROL);
    const served = new Uint8Array(await getRes.arrayBuffer());
    expect(Array.from(served)).toEqual([82, 73, 70, 70, 1, 2, 3]);
  });

  it("issues and serves signed gallery uploads under the work item folder", async () => {
    const { kv } = makeMemoryKv();
    const res = await uploadUrlPOST(
      routeContext(
        {
          kind: "gallery",
          itemId: "w1",
          imageId: "g1",
          contentType: "image/webp",
          sizeBytes: 1200,
        },
        {
          user: { id: "user_kv1", name: "", email: "user@example.com" },
          runtime: { env: { KV: kv, MEDIA_SIGNING_SECRET: "test_secret" } },
        },
      ),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.key).toBe("users/user_kv1/projects/w1/g1.webp");
    expect(String(body.uploadUrl)).toContain("https://monogram-cv.pages.dev/api/media/upload?");
    expect(String(body.publicUrl)).toContain(
      "https://monogram-cv.pages.dev/media/users/user_kv1/projects/w1/g1.webp?v=",
    );
    const payload = new Uint8Array([82, 73, 70, 70, 9, 8, 7]).buffer;
    const putRes = await uploadPUT({
      request: new Request(String(body.uploadUrl), {
        method: "PUT",
        headers: body.requiredHeaders as Record<string, string>,
        body: payload,
      }),
      locals: {
        user: { id: "user_kv1", name: "", email: "user@example.com" },
        runtime: { env: { KV: kv, MEDIA_SIGNING_SECRET: "test_secret" } },
      },
    } as unknown as Parameters<typeof uploadPUT>[0]);
    expect(putRes.status).toBe(200);
    const getRes = await mediaFileGET({
      params: { key: "users/user_kv1/projects/w1/g1.webp" },
      locals: { runtime: { env: { KV: kv } } },
    } as unknown as Parameters<typeof mediaFileGET>[0]);
    expect(getRes.status).toBe(200);
    const served = new Uint8Array(await getRes.arrayBuffer());
    expect(Array.from(served)).toEqual([82, 73, 70, 70, 9, 8, 7]);
  });

  it("signs avatar, project, and gallery uploads whose publicUrls pass the production app-host allowlist", async () => {
    const origin = "https://monogram-cv.pages.dev";
    const appHost = "monogram-cv.pages.dev";
    const assets = "https://cdn.example.com/media";
    const userId = "user_kv1";
    const deps = {
      kvFallback: {
        enabled: true,
        origin,
        signingSecret: "test_secret",
      },
    };
    const cases = [
      { kind: "avatar" as const, expectedKey: "users/user_kv1/avatar.webp" },
      { kind: "project" as const, itemId: "w1", expectedKey: "users/user_kv1/projects/w1.webp" },
      {
        kind: "gallery" as const,
        itemId: "w1",
        imageId: "g1",
        expectedKey: "users/user_kv1/projects/w1/g1.webp",
      },
    ];
    for (const input of cases) {
      const outcome = await createMediaUploadUrl(deps, userId, {
        kind: input.kind,
        ...(input.itemId ? { itemId: input.itemId } : {}),
        ...(input.imageId ? { imageId: input.imageId } : {}),
        contentType: "image/webp",
        sizeBytes: 1200,
      });
      expect(outcome.status, input.kind).toBe(200);
      const body = outcome.body;
      expect(body.key).toBe(input.expectedKey);
      expect(String(body.publicUrl).startsWith(`${origin}/media/${input.expectedKey}?v=`)).toBe(true);
      expect(
        isAllowedAssetUrl(String(body.publicUrl), assets, userId, appHost),
        input.kind,
      ).toBe(true);
      expect(isAllowedAssetUrl(String(body.publicUrl), assets, "user_other", appHost)).toBe(false);
      expect(
        isAllowedAssetUrl(String(body.publicUrl), assets, userId, "other-app.pages.dev"),
      ).toBe(false);

      const upload = new URL(String(body.uploadUrl));
      expect(upload.origin).toBe(origin);
      expect(upload.pathname).toBe("/api/media/upload");
      expect(
        await verifyMediaUploadToken({
          key: upload.searchParams.get("key") ?? "",
          expires: upload.searchParams.get("expires"),
          sig: upload.searchParams.get("sig"),
          signingSecret: "test_secret",
        }),
      ).toBe(true);
    }
  });

  it("issues a preview-host KV upload URL that passes the production app-host allowlist", async () => {
    const previewOrigin = "https://feature-pages-dev-migration.monogram-cv.pages.dev";
    const { kv } = makeMemoryKv();
    const res = await uploadUrlPOST({
      request: new Request(`${previewOrigin}/api/media/upload-url`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "avatar", contentType: "image/webp", sizeBytes: 1200 }),
      }),
      locals: {
        user: { id: "user_preview", name: "", email: "user@example.com" },
        runtime: {
          env: {
            APP_HOST: "monogram-cv.pages.dev",
            KV: kv,
            MEDIA_SIGNING_SECRET: "test_secret",
          },
        },
      },
    } as unknown as Parameters<typeof uploadUrlPOST>[0]);
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(String(body.uploadUrl)).toContain(`${previewOrigin}/api/media/upload?`);
    expect(String(body.publicUrl)).toContain(
      `${previewOrigin}/media/users/user_preview/avatar.webp?v=`,
    );
    expect(
      isAllowedAssetUrl(
        String(body.publicUrl),
        "https://monogram-cv.pages.dev/media",
        "user_preview",
        "monogram-cv.pages.dev",
      ),
    ).toBe(true);
  });

  it("rejects tampered HMAC signatures on PUT /api/media/upload", async () => {
    const { kv } = makeMemoryKv();
    const putRes = await uploadPUT({
      request: new Request(
        "https://monogram-cv.pages.dev/api/media/upload?key=users%2Fuser_kv1%2Favatar.webp&expires=9999999999999&sig=deadbeef",
        {
          method: "PUT",
          headers: { "Content-Type": "image/webp" },
          body: new Uint8Array([1, 2, 3]),
        },
      ),
      locals: {
        user: { id: "user_kv1", name: "", email: "user@example.com" },
        runtime: { env: { KV: kv, MEDIA_SIGNING_SECRET: "test_secret" } },
      },
    } as unknown as Parameters<typeof uploadPUT>[0]);
    expect(putRes.status).toBe(403);
  });
});
