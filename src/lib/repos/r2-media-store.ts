import { AwsClient } from "aws4fetch";
import type {
  CreateR2PresignedUploadUrlInput,
  MediaStore,
  PresignedUploadUrl,
} from "./types";

/**
 * R2-backed MediaStore with deterministic, overwriting object keys:
 *   users/<userId>/avatar.webp
 *   users/<userId>/projects/<itemId>.webp
 * Fixed keys mean re-uploads overwrite in place (paired with immutable
 * caching on the media CDN, the console busts by re-publishing).
 *
 * Direct browser uploads (Phase 5) never flow through the Worker: the
 * console asks `POST /api/media/upload-url` for a 60-second presigned
 * PUT URL (see `createR2PresignedUploadUrl`) and uploads straight to R2.
 */

const SAFE_SEGMENT_RE = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Strict path-segment validation: a single segment only — no `/`, `\`,
 * `.`/`..` traversal, leading dots, whitespace, or empty values.
 */
export function assertSafePathSegment(segment: string, label: string): string {
  if (
    typeof segment !== "string" ||
    !SAFE_SEGMENT_RE.test(segment) ||
    segment === "." ||
    segment === ".."
  ) {
    throw new Error(`Unsafe ${label} path segment: ${JSON.stringify(segment)}`);
  }
  return segment;
}

export function isSafePathSegment(segment: unknown): segment is string {
  return (
    typeof segment === "string" &&
    SAFE_SEGMENT_RE.test(segment) &&
    segment !== "." &&
    segment !== ".."
  );
}

/** Deterministic avatar object key: `users/<userId>/avatar.webp`. */
export function avatarObjectKey(userId: string): string {
  return `users/${assertSafePathSegment(userId, "userId")}/avatar.webp`;
}

/** Deterministic project-thumbnail key: `users/<userId>/projects/<itemId>.webp`. */
export function projectThumbnailObjectKey(userId: string, itemId: string): string {
  const user = assertSafePathSegment(userId, "userId");
  const item = assertSafePathSegment(itemId, "itemId");
  return `users/${user}/projects/${item}.webp`;
}

/** Deterministic gallery-image key: `users/<userId>/projects/<itemId>/<imageId>.webp`. */
export function projectGalleryObjectKey(
  userId: string,
  itemId: string,
  imageId: string,
): string {
  const user = assertSafePathSegment(userId, "userId");
  const item = assertSafePathSegment(itemId, "itemId");
  const image = assertSafePathSegment(imageId, "imageId");
  return `users/${user}/projects/${item}/${image}.webp`;
}

// ---------------------------------------------------------------------------
// Presigned direct uploads (Phase 5)
// ---------------------------------------------------------------------------

export const R2_WEBP_CONTENT_TYPE = "image/webp";
export const R2_IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";
export const PRESIGNED_UPLOAD_EXPIRES_SECONDS = 60;
export const DEFAULT_R2_BUCKET_NAME = "monogram-assets";
export const DEFAULT_ASSETS_BASE_URL = "https://monogram-cv.pages.dev/media";

/** Minimal signer surface (AwsClient-compatible) for DI in tests. */
export interface AwsSignerLike {
  sign(
    input: Request,
    init?: { aws?: { signQuery?: boolean } },
  ): Promise<Request>;
}

export interface CreateR2PresignedUploadUrlOptions {
  /** Injectable AwsClient-compatible signer; defaults to a new AwsClient. */
  client?: AwsSignerLike;
}

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

/**
 * Validate an explicit key override: it must stay inside the caller's
 * own `users/<userId>/` tree with safe segments (zero path traversal).
 */
function assertSafeObjectKey(key: string, userId: string): string {
  const segments = key.split("/");
  if (segments.length < 3 || segments[0] !== "users" || segments[1] !== userId) {
    throw new Error(`Unsafe object key outside users/${userId}/: ${JSON.stringify(key)}`);
  }
  for (const [index, segment] of segments.entries()) {
    if (index === segments.length - 1) {
      // Filename segment (e.g. avatar.webp) — validate the stem.
      assertSafePathSegment(segment.replace(/\.webp$/, ""), "filename");
    } else {
      assertSafePathSegment(segment, "path");
    }
  }
  return key;
}

/**
 * Build a 60-second presigned R2 PUT URL for a deterministic media key.
 *
 * Endpoint: `https://<accountId>.r2.cloudflarestorage.com/<bucket>/<key>?X-Amz-Expires=60`,
 * signed with `aws4fetch` (service `s3`, region `auto`, `signQuery: true`)
 * over a PUT carrying `Content-Type: image/webp` and
 * `Cache-Control: public, max-age=31536000, immutable` — the browser must
 * replay those exact headers (`requiredHeaders`) or R2 rejects the PUT.
 *
 * `publicUrl` points at the immutable CDN (`assetsBaseUrl`) with a `?v=`
 * cache-buster so re-uploads to the fixed key are picked up immediately.
 */
export async function createR2PresignedUploadUrl(
  input: CreateR2PresignedUploadUrlInput & CreateR2PresignedUploadUrlOptions,
): Promise<PresignedUploadUrl> {
  const accountId = input.accountId?.trim();
  const accessKeyId = input.accessKeyId?.trim();
  const secretAccessKey = input.secretAccessKey?.trim();
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("R2 presign credentials are not configured");
  }

  const userId = assertSafePathSegment(input.userId, "userId");
  let key: string;
  if (input.key) {
    key = assertSafeObjectKey(input.key, userId);
  } else if (input.kind === "avatar") {
    key = avatarObjectKey(userId);
  } else if (input.kind === "project") {
    if (!input.itemId) throw new Error("itemId is required for project uploads");
    key = projectThumbnailObjectKey(userId, input.itemId);
  } else if (input.kind === "gallery") {
    if (!input.itemId) throw new Error("itemId is required for gallery uploads");
    if (!input.imageId) throw new Error("imageId is required for gallery uploads");
    key = projectGalleryObjectKey(userId, input.itemId, input.imageId);
  } else {
    throw new Error(`Unknown upload kind: ${JSON.stringify(input.kind)}`);
  }

  const bucketName = input.bucketName?.trim() || DEFAULT_R2_BUCKET_NAME;
  const assetsBaseUrl = stripTrailingSlashes(
    input.assetsBaseUrl?.trim() || DEFAULT_ASSETS_BASE_URL,
  );

  const expiresInSeconds = input.expiresInSeconds ?? PRESIGNED_UPLOAD_EXPIRES_SECONDS;
  if (!Number.isInteger(expiresInSeconds) || expiresInSeconds < 1 || expiresInSeconds > 604800) {
    throw new Error(`Invalid expiresInSeconds: ${expiresInSeconds}`);
  }

  const requiredHeaders = {
    "Content-Type": R2_WEBP_CONTENT_TYPE,
    "Cache-Control": R2_IMMUTABLE_CACHE_CONTROL,
  } as const;

  const endpoint =
    `https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${key}` +
    `?X-Amz-Expires=${expiresInSeconds}`;

  const request = new Request(endpoint, { method: "PUT", headers: { ...requiredHeaders } });

  const signer: AwsSignerLike =
    input.client ??
    new AwsClient({
      accessKeyId,
      secretAccessKey,
      service: "s3",
      region: "auto",
    });

  const signed = await signer.sign(request, { aws: { signQuery: true } });
  const uploadUrl = signed.url;

  const version = input.version ?? (input.now ? input.now.getTime() : Date.now());
  const publicUrl = `${assetsBaseUrl}/${key}?v=${encodeURIComponent(String(version))}`;

  return {
    uploadUrl,
    publicUrl,
    key,
    expiresInSeconds,
    requiredHeaders: { ...requiredHeaders },
  };
}

type PutBody = ArrayBuffer | ReadableStream | Blob | string;

export interface R2MediaStoreConfig {
  accountId?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  bucketName?: string;
  assetsBaseUrl?: string;
}

export class R2MediaStore implements MediaStore {
  constructor(
    private readonly bucket: R2Bucket,
    private readonly config: R2MediaStoreConfig = {},
  ) {}

  avatarKey(userId: string): string {
    return avatarObjectKey(userId);
  }

  projectThumbnailKey(userId: string, itemId: string): string {
    return projectThumbnailObjectKey(userId, itemId);
  }

  projectGalleryKey(userId: string, itemId: string, imageId: string): string {
    return projectGalleryObjectKey(userId, itemId, imageId);
  }

  async createPresignedUploadUrl(
    input: CreateR2PresignedUploadUrlInput,
  ): Promise<PresignedUploadUrl> {
    return createR2PresignedUploadUrl({
      accountId: input.accountId || this.config.accountId || "",
      accessKeyId: input.accessKeyId || this.config.accessKeyId || "",
      secretAccessKey: input.secretAccessKey || this.config.secretAccessKey || "",
      bucketName: input.bucketName || this.config.bucketName,
      assetsBaseUrl: input.assetsBaseUrl || this.config.assetsBaseUrl,
      userId: input.userId,
      kind: input.kind,
      itemId: input.itemId,
      imageId: input.imageId,
      key: input.key,
      expiresInSeconds: input.expiresInSeconds,
      version: input.version,
      now: input.now,
    });
  }

  async putAvatar(userId: string, data: PutBody, contentType = "image/webp"): Promise<string> {
    const key = this.avatarKey(userId);
    await this.bucket.put(key, data, { httpMetadata: { contentType } });
    return key;
  }

  async putProjectThumbnail(
    userId: string,
    itemId: string,
    data: PutBody,
    contentType = "image/webp",
  ): Promise<string> {
    const key = this.projectThumbnailKey(userId, itemId);
    await this.bucket.put(key, data, { httpMetadata: { contentType } });
    return key;
  }

  async delete(key: string): Promise<void> {
    // Refuse to delete anything outside the users/ tree.
    if (!key.startsWith("users/")) {
      throw new Error(`Refusing to delete key outside users/: ${key}`);
    }
    for (const segment of key.split("/")) {
      if (segment.includes(".")) {
        // Filename segment (e.g. avatar.webp) — validate the stem.
        assertSafePathSegment(segment.replace(/\.webp$/, ""), "filename");
      } else {
        assertSafePathSegment(segment, "path");
      }
    }
    await this.bucket.delete(key);
  }
}
