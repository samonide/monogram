import type { APIRoute } from "astro";
import { connectDomainForUser, deleteDomainForUser } from "../../../lib/api/domain-service";
import {
  authenticatedUser,
  buildDomainServiceDeps,
  isRecord,
  readJsonBody,
  serviceUnavailableJson,
  unauthorizedJson,
} from "../../../lib/api/runtime";

export const prerender = false;

/** POST /api/domains — connect a custom domain (Pro only). */
export const POST: APIRoute = async (context) => {
  const auth = authenticatedUser(context.locals);
  if (!auth) return unauthorizedJson();
  const deps = buildDomainServiceDeps(context.locals);
  if (!deps) return serviceUnavailableJson();
  const parsed = await readJsonBody(context.request);
  if (!parsed.ok || !isRecord(parsed.body)) {
    return Response.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, { status: 400 });
  }
  try {
    const outcome = await connectDomainForUser(deps, auth, {
      hostname: typeof parsed.body.hostname === "string" ? parsed.body.hostname : "",
    });
    return Response.json(outcome.body, { status: outcome.status });
  } catch {
    return Response.json({ error: "Failed to connect domain" }, { status: 500 });
  }
};

/** DELETE /api/domains — disconnect (allowed even after downgrade to Free). */
export const DELETE: APIRoute = async (context) => {
  const auth = authenticatedUser(context.locals);
  if (!auth) return unauthorizedJson();
  const deps = buildDomainServiceDeps(context.locals);
  if (!deps) return serviceUnavailableJson();
  try {
    const outcome = await deleteDomainForUser(deps, auth);
    return Response.json(outcome.body, { status: outcome.status });
  } catch {
    return Response.json({ error: "Failed to disconnect domain" }, { status: 500 });
  }
};
