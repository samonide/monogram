import type { APIRoute } from "astro";
import { createMediaUploadUrl } from "../../../lib/api/media-service";
import {
  authenticatedUser,
  buildMediaServiceDeps,
  isRecord,
  readJsonBody,
  unauthorizedJson,
} from "../../../lib/api/runtime";

export const prerender = false;

/**
 * POST /api/media/upload-url — returns a 60-second upload URL for a
 * client-compressed WebP (avatar, thumbnail or gallery image). When
 * ASSETS_BASE_URL is the Pages /media route it returns a signed KV upload
 * URL; otherwise it presigns a direct R2 PUT URL for an R2-served origin.
 */
export const POST: APIRoute = async (context) => {
  const auth = authenticatedUser(context.locals);
  if (!auth) return unauthorizedJson();
  const parsed = await readJsonBody(context.request);
  if (!parsed.ok || !isRecord(parsed.body)) {
    return Response.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, { status: 400 });
  }
  try {
    const origin = new URL(context.request.url).origin;
    const outcome = await createMediaUploadUrl(buildMediaServiceDeps(context.locals, origin), auth, {
      kind: parsed.body.kind,
      itemId: parsed.body.itemId,
      imageId: parsed.body.imageId,
      contentType: parsed.body.contentType,
      sizeBytes: parsed.body.sizeBytes,
    });
    return Response.json(outcome.body, { status: outcome.status });
  } catch {
    return Response.json({ error: "Failed to create upload URL" }, { status: 500 });
  }
};
