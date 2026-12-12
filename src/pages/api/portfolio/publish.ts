import type { APIRoute } from "astro";
import { publishPortfolioForUser } from "../../../lib/api/portfolio-service";
import {
  authenticatedUser,
  buildPortfolioServiceDeps,
  serviceUnavailableJson,
  unauthorizedJson,
} from "../../../lib/api/runtime";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const auth = authenticatedUser(context.locals);
  if (!auth) return unauthorizedJson();
  const deps = buildPortfolioServiceDeps(context.locals);
  if (!deps) return serviceUnavailableJson();
  try {
    const outcome = await publishPortfolioForUser(deps, auth);
    return Response.json(outcome.body, { status: outcome.status });
  } catch {
    return Response.json({ error: "Failed to publish portfolio" }, { status: 500 });
  }
};
