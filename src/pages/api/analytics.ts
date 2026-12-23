import type { APIRoute } from "astro";
import {
  parseAnalyticsRange,
  readPortfolioAnalytics,
  type D1Like,
} from "../../lib/api/analytics-service";
import {
  authenticatedUser,
  buildOwnedInquiryService,
  serviceUnavailableJson,
  unauthorizedJson,
} from "../../lib/api/runtime";

export const prerender = false;

/**
 * Authenticated first-party analytics endpoint:
 * GET /api/analytics?range=7d|14d|30d
 * Gracefully returns zeroed series if portfolio_daily_views is not yet migrated.
 */
export const GET: APIRoute = async ({ url, locals }) => {
  const auth = authenticatedUser(locals);
  if (!auth) return unauthorizedJson();
  const owned = buildOwnedInquiryService(locals);
  if (!owned) return serviceUnavailableJson();

  const range = parseAnalyticsRange(url.searchParams.get("range"));
  const runtimeEnv = (
    locals as App.Locals & { runtime?: { env?: Partial<Env> } }
  ).runtime?.env;
  const d1 = runtimeEnv?.DB as unknown as D1Like | undefined;

  try {
    const portfolio = await owned.portfolioRepo.getByUserId(auth.userId);
    if (!portfolio) {
      const empty = await readPortfolioAnalytics(undefined, "", range);
      return Response.json(empty, { headers: { "Cache-Control": "no-store" } });
    }
    const summary = await readPortfolioAnalytics(d1, portfolio.id, range);
    return Response.json(summary, { headers: { "Cache-Control": "no-store" } });
  } catch {
    const empty = await readPortfolioAnalytics(undefined, "", range);
    return Response.json(empty, { headers: { "Cache-Control": "no-store" } });
  }
};
