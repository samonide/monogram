import type { APIRoute } from "astro";
import { MAX_UPLOAD_BYTES, UPLOAD_CONTENT_TYPE } from "../../../lib/api/media-service";
import { authenticatedUser, unauthorizedJson } from "../../../lib/api/runtime";
import {
  assertSafeMediaObjectKey,
  putKvMediaObject,
  verifyMediaUploadToken,
} from "../../../lib/repos/kv-media-store";

export const prerender = false;

interface RuntimeEnvLocals {
  runtime?: { env?: Partial<Env> };
}

/**
 * PUT /api/media/upload — free-tier Workers KV upload endpoint used when
 * R2 is not configured (no credit card required). Verifies the 60s HMAC
 * signature, enforces WebP + 250 KB cap, and stores the object in KV.
 */
export const PUT: APIRoute = async (context) => {
  const auth = authenticatedUser(context.locals);
  if (!auth) return unauthorizedJson();

  const url = new URL(context.request.url);
  const rawKey = url.searchParams.get("key") ?? "";
  const expires = url.searchParams.get("expires");
  const sig = url.searchParams.get("sig");

  let key: string;
  try {
    key = assertSafeMediaObjectKey(rawKey);
  } catch {
    return Response.json({ error: "Invalid media key", code: "INVALID_KEY" }, { status: 400 });
  }

  if (!key.startsWith(`users/${auth.userId}/`)) {
    return Response.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  const env = (context.locals as RuntimeEnvLocals).runtime?.env;
  const validToken = await verifyMediaUploadToken({
    key,
    expires,
    sig,
    signingSecret: env?.MEDIA_SIGNING_SECRET,
  });
  if (!validToken) {
    return Response.json(
      { error: "Upload URL expired or invalid", code: "INVALID_SIGNATURE" },
      { status: 403 },
    );
  }

  const contentType = context.request.headers.get("content-type")?.split(";")[0]?.trim();
  if (contentType !== UPLOAD_CONTENT_TYPE) {
    return Response.json(
      { error: "Only image/webp uploads are accepted", code: "INVALID_CONTENT_TYPE" },
      { status: 400 },
    );
  }

  const bytes = await context.request.arrayBuffer();
  if (bytes.byteLength < 1 || bytes.byteLength > MAX_UPLOAD_BYTES) {
    return Response.json(
      { error: `Image must be between 1 and ${MAX_UPLOAD_BYTES} bytes`, code: "INVALID_SIZE" },
      { status: 400 },
    );
  }

  await putKvMediaObject(env?.KV, key, bytes);
  return Response.json({ ok: true, key }, { status: 200 });
};
