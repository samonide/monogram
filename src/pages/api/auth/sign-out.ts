import type { APIRoute } from "astro";
import { signOutUser } from "../../../lib/auth/auth-service";
import { isTrustedOrigin } from "../../../lib/auth/auth-flow";
import {
  buildClearSessionCookie,
  readSessionToken,
  requestIsSecure,
} from "../../../lib/auth/session";
import { buildAuthServiceDeps } from "../../../lib/api/runtime";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  if (!isTrustedOrigin(context.request)) {
    return Response.json(
      { ok: false, error: "Invalid request origin.", code: "INVALID_ORIGIN" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const token = readSessionToken(context.request);
  const deps = buildAuthServiceDeps(context.locals);
  if (deps && token) {
    try {
      await signOutUser(deps, token);
    } catch {
      // Always clear the cookie even if the session row cannot be deleted.
    }
  }

  return Response.json(
    { ok: true, redirect: "/" },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Set-Cookie": buildClearSessionCookie({
          secure: requestIsSecure(context.request),
        }),
      },
    },
  );
};
