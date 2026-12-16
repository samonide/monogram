import {
  assertSafePathSegment,
  avatarObjectKey,
  PRESIGNED_UPLOAD_EXPIRES_SECONDS,
  projectGalleryObjectKey,
  projectThumbnailObjectKey,
  R2_IMMUTABLE_CACHE_CONTROL,
  R2_WEBP_CONTENT_TYPE,
} from "./r2-media-store";
import type { PresignedUploadUrl } from "./types";

/**
 * Free-tier media storage backed by Cloudflare Workers KV (no R2 or
 * credit card required). Uploaded images are client-compressed WebP
 * capped at 250 KB, well within KV's 25 MB value limit.
 *
 * Keys are stored in KV under `media:<objectKey>` and served publicly
 * from `/media/<objectKey>?v=<version>` with immutable cache headers.
 */

export const KV_MEDIA_PREFIX = "media:";
const DEFAULT_DEV_SIGNING_SECRET = "monogram-local-dev-media-secret";

const memoryMediaStore = new Map<string, ArrayBuffer>();

export function assertSafeMediaObjectKey(key: string): string {
  const segments = key.split("/");
  if (segments.length < 3 || segments[0] !== "users") {
    throw new Error(`Unsafe media object key: ${JSON.stringify(key)}`);
  }
  const userId = assertSafePathSegment(segments[1] ?? "", "userId");
  for (let i = 2; i < segments.length; i += 1) {
    const segment = segments[i] ?? "";
    if (i === segments.length - 1) {
      if (!segment.endsWith(".webp")) {
        throw new Error(`Unsafe media filename: ${JSON.stringify(segment)}`);
      }
      assertSafePathSegment(segment.slice(0, -".webp".length), "filename");
    } else {
      assertSafePathSegment(segment, "path");
    }
  }
  return `users/${userId}/${segments.slice(2).join("/")}`;
}

function resolveSigningSecret(secret?: string): string {
  const trimmed = secret?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : DEFAULT_DEV_SIGNING_SECRET;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const data = new TextEncoder().encode(secret);
  return crypto.subtle.importKey(
    "raw",
    data,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function signMediaUploadToken(
  key: string,
  expiresAtMs: number,
  signingSecret?: string,
): Promise<string> {
  const cryptoKey = await importHmacKey(resolveSigningSecret(signingSecret));
  const payload = new TextEncoder().encode(`${key}:${expiresAtMs}`);
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, payload);
  return toHex(sig);
}

export async function verifyMediaUploadToken(input: {
  key: string;
  expires: string | null;
  sig: string | null;
  signingSecret?: string;
  nowMs?: number;
}): Promise<boolean> {
  if (!input.expires || !input.sig) return false;
  const expiresAtMs = Number(input.expires);
  if (!Number.isFinite(expiresAtMs)) return false;
  const nowMs = input.nowMs ?? Date.now();
  if (nowMs > expiresAtMs) return false;

  const sigBytes = fromHex(input.sig);
  if (!sigBytes) return false;

  const cryptoKey = await importHmacKey(resolveSigningSecret(input.signingSecret));
  const payload = new TextEncoder().encode(`${input.key}:${expiresAtMs}`);
  return crypto.subtle.verify("HMAC", cryptoKey, sigBytes.buffer as ArrayBuffer, payload);
}

export interface CreateKvSignedUploadUrlInput {
  origin: string;
  userId: string;
  kind: "avatar" | "project" | "gallery";
  itemId?: string;
  imageId?: string;
  signingSecret?: string;
  version?: string | number;
  now?: Date;
}

/** Build a 60-second HMAC-signed upload URL targeting `/api/media/upload`. */
export async function createKvSignedUploadUrl(
  input: CreateKvSignedUploadUrlInput,
): Promise<PresignedUploadUrl> {
  let key: string;
  if (input.kind === "avatar") {
    key = avatarObjectKey(input.userId);
  } else if (input.kind === "project") {
    key = projectThumbnailObjectKey(input.userId, input.itemId ?? "");
  } else if (input.kind === "gallery") {
    if (!input.itemId) throw new Error("itemId is required for gallery uploads");
    if (!input.imageId) throw new Error("imageId is required for gallery uploads");
    key = projectGalleryObjectKey(input.userId, input.itemId, input.imageId);
  } else {
    throw new Error(`Unknown upload kind: ${JSON.stringify(input.kind)}`);
  }

  const origin = input.origin.replace(/\/+$/, "");
  const nowMs = (input.now ?? new Date()).getTime();
  const expiresAtMs = nowMs + PRESIGNED_UPLOAD_EXPIRES_SECONDS * 1000;
  const sig = await signMediaUploadToken(key, expiresAtMs, input.signingSecret);
  const version = input.version !== undefined ? String(input.version) : String(nowMs);

  const uploadUrl =
    `${origin}/api/media/upload` +
    `?key=${encodeURIComponent(key)}` +
    `&expires=${encodeURIComponent(String(expiresAtMs))}` +
    `&sig=${encodeURIComponent(sig)}`;

  const publicUrl = `${origin}/media/${key}?v=${encodeURIComponent(version)}`;

  return {
    uploadUrl,
    publicUrl,
    key,
    expiresInSeconds: PRESIGNED_UPLOAD_EXPIRES_SECONDS,
    requiredHeaders: {
      "Content-Type": R2_WEBP_CONTENT_TYPE,
      "Cache-Control": R2_IMMUTABLE_CACHE_CONTROL,
    },
  };
}

export async function putKvMediaObject(
  kv: KVNamespace | undefined,
  key: string,
  bytes: ArrayBuffer,
): Promise<void> {
  const safeKey = assertSafeMediaObjectKey(key);
  if (kv) {
    await kv.put(`${KV_MEDIA_PREFIX}${safeKey}`, bytes);
    return;
  }
  memoryMediaStore.set(safeKey, bytes);
}

export async function getKvMediaObject(
  kv: KVNamespace | undefined,
  key: string,
): Promise<ArrayBuffer | null> {
  const safeKey = assertSafeMediaObjectKey(key);
  if (kv) {
    return kv.get(`${KV_MEDIA_PREFIX}${safeKey}`, "arrayBuffer");
  }
  return memoryMediaStore.get(safeKey) ?? null;
}
