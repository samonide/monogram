import type { APIRoute } from "astro";
import { startBillingCheckoutForUser } from "../../../lib/api/billing-service";
import {
  authenticatedUser,
  buildBillingServiceDeps,
  isBillingConfigured,
  readOptionalJsonBody,
  runtimeEnv,
  resolveSameOriginReturnUrl,
  serviceUnavailableJson,
  unauthorizedJson,
} from "../../../lib/api/runtime";

export const prerender = false;

/** POST /api/billing/checkout — start Polar (or stub) checkout for the signed-in user. */
export const POST: APIRoute = async (context) => {
  const auth = authenticatedUser(context.locals);
  if (!auth) return unauthorizedJson();
  const deps = buildBillingServiceDeps(context.locals);
  if (!deps) return serviceUnavailableJson();
  if (!isBillingConfigured(runtimeEnv(context.locals))) {
    return Response.json(
      { error: "Paid plans are coming soon.", code: "BILLING_COMING_SOON" },
      { status: 503 },
    );
  }
  const parsed = await readOptionalJsonBody(context.request);
  if (!parsed.ok) {
    return Response.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, { status: 400 });
  }
  const resolved = resolveSameOriginReturnUrl(context.request.url, parsed.body.returnUrl);
  if (!resolved.ok) {
    return Response.json(
      { error: "returnUrl must be on the same origin", code: "INVALID_RETURN_URL" },
      { status: 400 },
    );
  }
  try {
    const outcome = await startBillingCheckoutForUser(deps, auth, {
      returnUrl: resolved.returnUrl,
    });
    return Response.json(outcome.body, { status: outcome.status });
  } catch {
    return Response.json({ error: "Failed to start checkout" }, { status: 500 });
  }
};
