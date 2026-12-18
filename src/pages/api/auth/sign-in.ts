import type { APIRoute } from "astro";
import { signInUser } from "../../../lib/auth/auth-service";
import { isTrustedOrigin, resolvePostAuthRedirect } from "../../../lib/auth/auth-flow";
import {
  buildSessionCookie,
  requestIsSecure,
} from "../../../lib/auth/session";
import {
  authClientIp,
  clearSignInEmailAttempt,
  createAuthRateLimiter,
  rateLimitResponse,
  takeSignInAttempt,
} from "../../../lib/auth/rate-limit";
import {
  buildAuthServiceDeps,
  isRecord,
  readJsonBody,
  runtimeEnv,
} from "../../../lib/api/runtime";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  if (!isTrustedOrigin(context.request)) {
    return Response.json(
      { ok: false, error: "Invalid request origin.", code: "INVALID_ORIGIN" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const deps = buildAuthServiceDeps(context.locals);
  if (!deps) {
    return Response.json(
      { ok: false, error: "Accounts are temporarily unavailable.", code: "AUTH_UNAVAILABLE" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = await readJsonBody(context.request);
  if (!parsed.ok || !isRecord(parsed.body)) {
    return Response.json(
      { ok: false, error: "Invalid request body.", code: "INVALID_JSON" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const limiter = createAuthRateLimiter(runtimeEnv(context.locals).KV);
  const ip = authClientIp(context.request);
  const email = typeof parsed.body.email === "string" ? parsed.body.email : "";
  const attempt = await takeSignInAttempt(limiter, ip, email);
  if (!attempt.allowed) return rateLimitResponse(attempt);

  try {
    const outcome = await signInUser(deps, {
      email,
      password: typeof parsed.body.password === "string" ? parsed.body.password : "",
    });
    if (!outcome.ok) {
      return Response.json(
        { ok: false, error: outcome.error, code: outcome.code, errors: outcome.errors },
        { status: outcome.status, headers: { "Cache-Control": "no-store" } },
      );
    }

    await clearSignInEmailAttempt(limiter, ip, email);

    const origin = new URL(context.request.url).origin;
    const redirect = resolvePostAuthRedirect(new URL(context.request.url).searchParams, origin);
    return Response.json(
      { ok: true, user: outcome.user, redirect },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "Set-Cookie": buildSessionCookie(outcome.token, {
            secure: requestIsSecure(context.request),
          }),
        },
      },
    );
  } catch {
    return Response.json(
      { ok: false, error: "Could not sign you in right now.", code: "AUTH_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
};
