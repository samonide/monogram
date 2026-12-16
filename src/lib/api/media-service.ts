import {
  assertSafePathSegment,
  createR2PresignedUploadUrl,
} from "../repos/r2-media-store";
import { createKvSignedUploadUrl } from "../repos/kv-media-store";
import type {
  CreateR2PresignedUploadUrlInput,
  PresignedUploadUrl,
} from "../repos/types";
import type { ServiceOutcome } from "./portfolio-service";

/**
 * Direct R2 upload service (Phase 5): validates an upload request for
 * `POST /api/media/upload-url` and returns a 60-second presigned PUT
 * URL. Bytes flow browser → R2 directly; only metadata touches the
 * Worker. DI-friendly (presigner injectable) for unit tests.
 */

export const MAX_UPLOAD_BYTES = 250_000;
export const UPLOAD_CONTENT_TYPE = "image/webp";

export type MediaUploadKind = "avatar" | "project" | "gallery";

export interface MediaUploadRequestInput {
  kind: unknown;
  itemId?: unknown;
  imageId?: unknown;
  contentType: unknown;
  sizeBytes: unknown;
}

export interface R2PresignConfig {
  accountId?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  bucketName?: string;
  assetsBaseUrl?: string;
}

export type PresignFn = (
  input: CreateR2PresignedUploadUrlInput,
) => Promise<PresignedUploadUrl>;

export interface KvMediaFallbackConfig {
  enabled: boolean;
  origin: string;
  signingSecret?: string;
}

export interface MediaServiceDeps {
  /** R2 S3 credentials/config; empty means R2 is not configured. */
  r2?: R2PresignConfig | null;
  /** Free-tier Workers KV fallback when R2 is not configured. */
  kvFallback?: KvMediaFallbackConfig | null;
  /** Convenience flat config (merged over `r2` when both are supplied). */
  assetsBaseUrl?: string;
  bucketName?: string;
  accountId?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  /** Injectable presigner (defaults to `createR2PresignedUploadUrl`). */
  presign?: PresignFn;
  createPresignedUploadUrl?: PresignFn;
  /** Cache-buster source for publicUrl `?v=` (defaults to Date.now()). */
  now?: () => number | Date;
  version?: string | number;
}

export interface MediaUploadUrlBody extends PresignedUploadUrl {}

function errorOutcome<TBody = Record<string, unknown>>(
  status: number,
  error: string,
  code: string,
): ServiceOutcome<TBody> {
  return { status, body: { error, code } as TBody };
}

export type MediaAuthInput = string | { userId?: unknown } | null | undefined;

function resolveUserId(auth: MediaAuthInput): string | null {
  if (typeof auth === "string") return auth.trim() ? auth : null;
  if (auth && typeof auth === "object" && typeof auth.userId === "string" && auth.userId.trim()) {
    return auth.userId;
  }
  return null;
}

export interface ValidatedMediaUpload {
  kind: MediaUploadKind;
  itemId?: string;
  imageId?: string;
  contentType: typeof UPLOAD_CONTENT_TYPE;
  sizeBytes: number;
}

/** Pure request validation shared by the route and unit tests. */
export function validateMediaUploadRequest(
  input: MediaUploadRequestInput,
): { ok: true; value: ValidatedMediaUpload } | { ok: false; outcome: ServiceOutcome } {
  const invalid = (error: string, code: string) => ({
    ok: false as const,
    outcome: errorOutcome(400, error, code),
  });

  if (input.kind !== "avatar" && input.kind !== "project" && input.kind !== "gallery") {
    return invalid('Upload kind must be "avatar", "project", or "gallery"', "INVALID_KIND");
  }

  let itemId: string | undefined;
  let imageId: string | undefined;
  if (input.kind === "project") {
    if (typeof input.itemId !== "string" || !input.itemId) {
      return invalid("itemId is required for project thumbnail uploads", "INVALID_ITEM_ID");
    }
    try {
      itemId = assertSafePathSegment(input.itemId, "itemId");
    } catch (error) {
      return invalid(
        error instanceof Error ? error.message : "Invalid itemId",
        "INVALID_ITEM_ID",
      );
    }
  }
  if (input.kind === "gallery") {
    if (typeof input.itemId !== "string" || !input.itemId) {
      return invalid("itemId is required for gallery uploads", "INVALID_ITEM_ID");
    }
    if (typeof input.imageId !== "string" || !input.imageId) {
      return invalid("imageId is required for gallery uploads", "INVALID_IMAGE_ID");
    }
    try {
      itemId = assertSafePathSegment(input.itemId, "itemId");
    } catch (error) {
      return invalid(
        error instanceof Error ? error.message : "Invalid itemId",
        "INVALID_ITEM_ID",
      );
    }
    try {
      imageId = assertSafePathSegment(input.imageId, "imageId");
    } catch (error) {
      return invalid(
        error instanceof Error ? error.message : "Invalid imageId",
        "INVALID_IMAGE_ID",
      );
    }
  }

  if (input.contentType !== UPLOAD_CONTENT_TYPE) {
    return invalid("Only image/webp uploads are accepted", "INVALID_CONTENT_TYPE");
  }

  const sizeBytes = input.sizeBytes;
  if (
    typeof sizeBytes !== "number" ||
    !Number.isInteger(sizeBytes) ||
    sizeBytes < 1 ||
    sizeBytes > MAX_UPLOAD_BYTES
  ) {
    return invalid(
      `sizeBytes must be an integer between 1 and ${MAX_UPLOAD_BYTES}`,
      "INVALID_SIZE",
    );
  }

  return {
    ok: true,
    value: {
      kind: input.kind,
      ...(itemId ? { itemId } : {}),
      ...(imageId ? { imageId } : {}),
      contentType: UPLOAD_CONTENT_TYPE,
      sizeBytes,
    },
  };
}

function resolveConfig(deps: MediaServiceDeps): Required<
  Pick<R2PresignConfig, "accountId" | "accessKeyId" | "secretAccessKey">
> &
  R2PresignConfig {
  const r2 = deps.r2 ?? {};
  return {
    accountId: deps.accountId ?? r2.accountId ?? "",
    accessKeyId: deps.accessKeyId ?? r2.accessKeyId ?? "",
    secretAccessKey: deps.secretAccessKey ?? r2.secretAccessKey ?? "",
    bucketName: deps.bucketName ?? r2.bucketName,
    assetsBaseUrl: deps.assetsBaseUrl ?? r2.assetsBaseUrl,
  };
}

/**
 * `POST /api/media/upload-url` core:
 * - 401 when unauthenticated
 * - 400 on invalid kind/itemId/contentType/sizeBytes (incl. traversal)
 * - 503 when R2 presign credentials are not configured
 * - 200 `{ uploadUrl, publicUrl, key, expiresInSeconds, requiredHeaders }`
 */
export async function createMediaUploadUrl(
  deps: MediaServiceDeps,
  auth: MediaAuthInput,
  input: MediaUploadRequestInput,
): Promise<ServiceOutcome<MediaUploadUrlBody>> {
  const userId = resolveUserId(auth);
  if (!userId) {
    return errorOutcome(401, "Unauthorized", "UNAUTHORIZED");
  }

  try {
    assertSafePathSegment(userId, "userId");
  } catch (error) {
    return errorOutcome(
      400,
      error instanceof Error ? error.message : "Invalid userId",
      "INVALID_USER_ID",
    );
  }

  const validated = validateMediaUploadRequest(input);
  if (!validated.ok) return validated.outcome as unknown as ServiceOutcome<MediaUploadUrlBody>;

  const config = resolveConfig(deps);
  const presign = deps.presign ?? deps.createPresignedUploadUrl;
  const r2Configured =
    Boolean(presign) ||
    Boolean(config.accountId && config.accessKeyId && config.secretAccessKey);
  const kvConfigured = Boolean(deps.kvFallback?.enabled && deps.kvFallback.origin);
  if (!r2Configured && !kvConfigured) {
    return errorOutcome(
      503,
      "Media uploads are not configured",
      "MEDIA_NOT_CONFIGURED",
    );
  }

  const nowValue = deps.now?.();
  const resolvedNow = nowValue instanceof Date ? nowValue : undefined;
  const resolvedVersion =
    deps.version ??
    (nowValue !== undefined ? (nowValue instanceof Date ? nowValue.getTime() : nowValue) : undefined);

  if (!r2Configured && deps.kvFallback?.enabled) {
    try {
      const result = await createKvSignedUploadUrl({
        origin: deps.kvFallback.origin,
        userId,
        kind: validated.value.kind,
        itemId: validated.value.itemId,
        imageId: validated.value.imageId,
        signingSecret: deps.kvFallback.signingSecret,
        version: resolvedVersion,
        now: resolvedNow,
      });
      return { status: 200, body: result };
    } catch (error) {
      return errorOutcome(
        400,
        error instanceof Error ? error.message : "Could not create upload URL",
        "INVALID_UPLOAD_REQUEST",
      );
    }
  }

  const presignInput: CreateR2PresignedUploadUrlInput = {
    accountId: config.accountId ?? "",
    accessKeyId: config.accessKeyId ?? "",
    secretAccessKey: config.secretAccessKey ?? "",
    bucketName: config.bucketName,
    assetsBaseUrl: config.assetsBaseUrl,
    userId,
    kind: validated.value.kind,
    itemId: validated.value.itemId,
    imageId: validated.value.imageId,
    version: resolvedVersion,
    now: resolvedNow,
  };

  try {
    const result = presign ? await presign(presignInput) : await createR2PresignedUploadUrl(presignInput);
    return { status: 200, body: result };
  } catch (error) {
    if (error instanceof Error && /not configured/i.test(error.message)) {
      return errorOutcome(
        503,
        "Media uploads are not configured",
        "MEDIA_NOT_CONFIGURED",
      );
    }
    return errorOutcome(
      400,
      error instanceof Error ? error.message : "Could not create upload URL",
      "INVALID_UPLOAD_REQUEST",
    );
  }
}

/** Alias matching the route name. */
export const createMediaUploadUrlForUser = createMediaUploadUrl;
