import type { APIRoute } from "astro";
import { submitInquiry } from "../../lib/api/inquiry-service";
import {
  authenticatedUser,
  buildInquiryServiceDeps,
  buildOwnedInquiryService,
  serviceUnavailableJson,
  unauthorizedJson,
} from "../../lib/api/runtime";

export const prerender = false;

/** Public, not session-protected: tenant inquiry forms POST cross-origin here. */
export const POST: APIRoute = async ({ request, locals }) => {
  const deps = buildInquiryServiceDeps(locals);
  if (!deps) return serviceUnavailableJson();
  try {
    const outcome = await submitInquiry(deps, request);
    if (outcome.redirect) {
      return new Response(null, {
        status: 303,
        headers: { Location: outcome.redirect, "Cache-Control": "no-store" },
      });
    }
    return Response.json(outcome.json ?? { error: "Inquiry failed" }, {
      status: outcome.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ error: "Could not send inquiry" }, { status: 500 });
  }
};

/** Authenticated owner inbox: GET /api/inquiries → { inquiries } for this user's portfolio. */
export const GET: APIRoute = async ({ locals }) => {
  const auth = authenticatedUser(locals);
  if (!auth) return unauthorizedJson();
  const owned = buildOwnedInquiryService(locals);
  if (!owned) return serviceUnavailableJson();
  try {
    const portfolio = await owned.portfolioRepo.getByUserId(auth.userId);
    if (!portfolio) return Response.json({ inquiries: [] });
    const rows = await owned.inquiryRepo.listByPortfolioId(portfolio.id);
    return Response.json({
      inquiries: rows.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        organisation: row.organisation,
        phone: row.phone,
        topic: row.topic,
        message: row.message,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
      })),
    });
  } catch {
    return Response.json({ error: "Failed to load inquiries" }, { status: 500 });
  }
};
