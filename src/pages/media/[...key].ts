import type { APIRoute } from "astro";
import {
  assertSafeMediaObjectKey,
  getKvMediaObject,
} from "../../lib/repos/kv-media-store";
import {
  R2_IMMUTABLE_CACHE_CONTROL,
  R2_WEBP_CONTENT_TYPE,
} from "../../lib/repos/r2-media-store";

export const prerender = false;

interface RuntimeEnvLocals {
  runtime?: { env?: Partial<Env> };
}

/**
 * GET /media/<key> — serves WebP avatars, thumbnails and gallery images
 * stored in Cloudflare Workers KV (free tier, no R2 credit card required).
 * R2 presigned uploads are only issued when ASSETS_BASE_URL is an R2-served
 * origin, never for this KV-backed route.
 */
export const GET: APIRoute = async (context) => {
  const rawKey = context.params.key ?? "";
  let key: string;
  try {
    key = assertSafeMediaObjectKey(rawKey);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const env = (context.locals as RuntimeEnvLocals).runtime?.env;
  const bytes = await getKvMediaObject(env?.KV, key);
  if (!bytes) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": R2_WEBP_CONTENT_TYPE,
      "Cache-Control": R2_IMMUTABLE_CACHE_CONTROL,
      "X-Content-Type-Options": "nosniff",
    },
  });
};
