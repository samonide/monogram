import type { APIRoute } from "astro";
import type { PortfolioRecord } from "../../../lib/db/schema";
import type { D1InquiryRepo } from "../../../lib/repos/d1-inquiry-repo";
import type { D1PortfolioRepo } from "../../../lib/repos/d1-portfolio-repo";
import {
  authenticatedUser,
  buildOwnedInquiryService,
  serviceUnavailableJson,
  unauthorizedJson,
} from "../../../lib/api/runtime";

export const prerender = false;

type OwnedContext =
  | { error: Response }
  | {
      error?: undefined;
      portfolio: PortfolioRecord;
      owned: { portfolioRepo: D1PortfolioRepo; inquiryRepo: D1InquiryRepo; appHost: string };
    };

async function ownedContext(locals: App.Locals): Promise<OwnedContext> {
  const auth = authenticatedUser(locals);
  if (!auth) return { error: unauthorizedJson() };
  const owned = buildOwnedInquiryService(locals);
  if (!owned) return { error: serviceUnavailableJson() };
  const portfolio = await owned.portfolioRepo.getByUserId(auth.userId);
  if (!portfolio) return { error: Response.json({ error: "Not found" }, { status: 404 }) };
  return { portfolio, owned };
}

/** PATCH /api/inquiries/:id — mark read/unread/archived (owner only). */
export const PATCH: APIRoute = async ({ request, params, locals }) => {
  const ctx = await ownedContext(locals);
  if (ctx.error) return ctx.error;
  const id = params.id?.trim() ?? "";
  if (!id) return Response.json({ error: "Missing inquiry id" }, { status: 400 });
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const status = body.status;
  if (status !== "unread" && status !== "read" && status !== "archived") {
    return Response.json({ error: "Invalid status" }, { status: 400 });
  }
  const updated = await ctx.owned.inquiryRepo.updateStatusForPortfolio(ctx.portfolio.id, id, status);
  if (!updated) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ inquiry: { id: updated.id, status: updated.status } });
};

/** DELETE /api/inquiries/:id — delete an inquiry (owner only). */
export const DELETE: APIRoute = async ({ params, locals }) => {
  const ctx = await ownedContext(locals);
  if (ctx.error) return ctx.error;
  const id = params.id?.trim() ?? "";
  if (!id) return Response.json({ error: "Missing inquiry id" }, { status: 400 });
  const deleted = await ctx.owned.inquiryRepo.deleteForPortfolio(ctx.portfolio.id, id);
  if (!deleted) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ deleted: true });
};
