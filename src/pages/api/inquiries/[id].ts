import type { APIRoute } from "astro";
import {
  authenticatedUser,
  buildOwnedInquiryService,
  serviceUnavailableJson,
  unauthorizedJson,
} from "../../../lib/api/runtime";

export const prerender = false;

async function ownedContext(locals: App.Locals) {
  const auth = authenticatedUser(locals);
  if (!auth) return { error: unauthorizedJson() } as const;
  const owned = buildOwnedInquiryService(locals);
  if (!owned) return { error: serviceUnavailableJson() } as const;
  const portfolio = await owned.portfolioRepo.getByUserId(auth.userId);
  if (!portfolio) return { error: Response.json({ error: "Not found" }, { status: 404 }) } as const;
  return { portfolio, owned } as const;
}

/** PATCH /api/inquiries/:id — mark read/unread/archived (owner only). */
export const PATCH: APIRoute = async ({ request, params, locals }) => {
  const ctx = await ownedContext(locals);
  if ("error" in ctx) return ctx.error;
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
  if ("error" in ctx) return ctx.error;
  const id = params.id?.trim() ?? "";
  if (!id) return Response.json({ error: "Missing inquiry id" }, { status: 400 });
  const deleted = await ctx.owned.inquiryRepo.deleteForPortfolio(ctx.portfolio.id, id);
  if (!deleted) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ deleted: true });
};
