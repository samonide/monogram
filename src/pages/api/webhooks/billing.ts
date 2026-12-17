import type { APIRoute } from "astro";
import { handleBillingWebhook } from "../../../lib/api/billing-service";
import {
  buildBillingServiceDeps,
  serviceUnavailableJson,
} from "../../../lib/api/runtime";

export const prerender = false;

/**
 * POST /api/webhooks/billing — provider webhook endpoint.
 * Deliberately NOT behind session auth (not in PROTECTED_PREFIXES):
 * authenticity comes from Standard Webhooks signature verification
 * inside the gateway. Always ack ignored/unknown-user events with 200
 * so the provider does not retry forever.
 */
export const POST: APIRoute = async (context) => {
  const deps = buildBillingServiceDeps(context.locals);
  if (!deps) return serviceUnavailableJson();
  try {
    const outcome = await handleBillingWebhook(deps, context.request);
    return Response.json(outcome.body, { status: outcome.status });
  } catch {
    return Response.json({ error: "Failed to process webhook" }, { status: 500 });
  }
};
