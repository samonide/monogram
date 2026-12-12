import type { APIRoute } from "astro";
import {
  createPortfolioForUser,
  getPortfolioForUser,
  updatePortfolioForUser,
  type CreatePortfolioInput,
  type UpdatePortfolioInput,
} from "../../../lib/api/portfolio-service";
import {
  authenticatedUser,
  buildPortfolioServiceDeps,
  isRecord,
  readJsonBody,
  serviceUnavailableJson,
  unauthorizedJson,
} from "../../../lib/api/runtime";

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const auth = authenticatedUser(context.locals);
  if (!auth) return unauthorizedJson();
  const deps = buildPortfolioServiceDeps(context.locals);
  if (!deps) return serviceUnavailableJson();
  try {
    const outcome = await getPortfolioForUser(deps, auth);
    return Response.json(outcome.body, { status: outcome.status });
  } catch {
    return Response.json({ error: "Failed to load portfolio" }, { status: 500 });
  }
};

export const POST: APIRoute = async (context) => {
  const auth = authenticatedUser(context.locals);
  if (!auth) return unauthorizedJson();
  const deps = buildPortfolioServiceDeps(context.locals);
  if (!deps) return serviceUnavailableJson();
  const parsed = await readJsonBody(context.request);
  if (!parsed.ok || !isRecord(parsed.body)) {
    return Response.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, { status: 400 });
  }
  const input: CreatePortfolioInput = {
    slug: typeof parsed.body.slug === "string" ? parsed.body.slug : "",
    draftJson: parsed.body.draftJson,
    publishNow: parsed.body.publishNow === true,
    normalizeForPlan: parsed.body.normalizeForPlan === true,
  };
  try {
    const outcome = await createPortfolioForUser(deps, auth, input);
    return Response.json(outcome.body, { status: outcome.status });
  } catch {
    return Response.json({ error: "Failed to create portfolio" }, { status: 500 });
  }
};

export const PATCH: APIRoute = async (context) => {
  const auth = authenticatedUser(context.locals);
  if (!auth) return unauthorizedJson();
  const deps = buildPortfolioServiceDeps(context.locals);
  if (!deps) return serviceUnavailableJson();
  const parsed = await readJsonBody(context.request);
  if (!parsed.ok || !isRecord(parsed.body)) {
    return Response.json({ error: "Invalid JSON body", code: "INVALID_JSON" }, { status: 400 });
  }
  const input: UpdatePortfolioInput = {
    ...(parsed.body.draftJson !== undefined ? { draftJson: parsed.body.draftJson } : {}),
    ...(typeof parsed.body.slug === "string" ? { slug: parsed.body.slug } : {}),
  };
  try {
    const outcome = await updatePortfolioForUser(deps, auth, input);
    return Response.json(outcome.body, { status: outcome.status });
  } catch {
    return Response.json({ error: "Failed to update portfolio" }, { status: 500 });
  }
};
