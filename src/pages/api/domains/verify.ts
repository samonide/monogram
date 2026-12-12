import type { APIRoute } from "astro";
import { verifyDomainForUser } from "../../../lib/api/domain-service";
import {
  authenticatedUser,
  buildDomainServiceDeps,
  serviceUnavailableJson,
  unauthorizedJson,
} from "../../../lib/api/runtime";

export const prerender = false;

/** POST /api/domains/verify — poll Cloudflare DCV/TLS status and sync KV. */
export const POST: APIRoute = async (context) => {
  const auth = authenticatedUser(context.locals);
  if (!auth) return unauthorizedJson();
  const deps = buildDomainServiceDeps(context.locals);
  if (!deps) return serviceUnavailableJson();
  try {
    const outcome = await verifyDomainForUser(deps, auth);
    return Response.json(outcome.body, { status: outcome.status });
  } catch {
    return Response.json({ error: "Failed to verify domain" }, { status: 500 });
  }
};
