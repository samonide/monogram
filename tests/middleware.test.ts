import { describe, expect, it, vi } from "vitest";

vi.mock("astro:middleware", () => ({
  defineMiddleware: (fn: unknown) => fn,
}));

import {
  createOnRequest,
  decideProtectedAppAccess,
  isOwnerInquiryRoute,
  isProtectedAppRoute,
  onRequest,
  stripTenantScriptTags,
  type ClerkMiddlewareRunner,
} from "../src/middleware";

interface MockContext {
  request: Request;
  locals: Record<string, unknown>;
}

function makeContext(url: string, host: string, method = "GET"): MockContext {
  return {
    request: new Request(url, { method, headers: { host } }),
    locals: { runtime: { env: { APP_HOST: "monogram.cv" } } },
  };
}

const CLERK_ENV = {
  APP_HOST: "monogram.cv",
  PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_fake",
  CLERK_SECRET_KEY: "sk_test_fake",
};

function makeClerkContext(url: string, host = "monogram.cv", method = "GET"): MockContext {
  return {
    request: new Request(url, { method, headers: { host } }),
    locals: { runtime: { env: { ...CLERK_ENV } } },
  };
}

type Handler = (c: unknown, n: unknown) => Promise<Response>;

/** Injectable fake Clerk runner: counts invocations, sets locals.auth like the real one. */
function fakeClerkRunner(userId: string | null, counter: { calls: number }): ClerkMiddlewareRunner {
  return async (context, next, handler) => {
    counter.calls += 1;
    (context.locals as unknown as Record<string, unknown>).auth = () => ({ userId });
    return handler({ userId, next });
  };
}

describe("host-first middleware", () => {
  it("redirects www.monogram.cv to https://monogram.cv preserving path and query", async () => {
    const next = vi.fn(async () => new Response("app-ok"));
    const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://www.monogram.cv/pricing?ref=bio", "www.monogram.cv"),
      next,
    ))!;

    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("https://monogram.cv/pricing?ref=bio");
    expect(next).not.toHaveBeenCalled();
  });

  it("blocks direct /tenant and /_tenant including encoded and double-slash variants on app host", async () => {
    const paths = ["/tenant", "/tenant/foo", "/_tenant", "/%74enant", "//tenant", "//_tenant"];
    for (const p of paths) {
      const next = vi.fn(async () => new Response("should-not-run"));
      const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
        makeContext(`https://monogram.cv${p}`, "monogram.cv"),
        next,
      ))!;
      expect(res.status, `Expected 404 for ${p}`).toBe(404);
      expect(next).not.toHaveBeenCalled();
    }
  });

  it("passes normal app routes through", async () => {
    const next = vi.fn(async () => new Response("app-home", { status: 200 }));
    const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://monogram.cv/", "monogram.cv"),
      next,
    ))!;

    expect(res.status).toBe(200);
    expect(next).toHaveBeenCalledWith();
  });

  it("rejects invalid/raw-IP hosts with 400", async () => {
    const next = vi.fn(async () => new Response("ok"));
    const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://192.0.2.1/", "192.0.2.1"),
      next,
    ))!;

    expect(res.status).toBe(400);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects non-GET/HEAD requests on tenant hosts with 405", async () => {
    const next = vi.fn(async () => new Response("ok"));
    const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://jane.monogram.cv/", "jane.monogram.cv", "POST"),
      next,
    ))!;

    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("GET, HEAD");
    expect(next).not.toHaveBeenCalled();
  });

  it("serves /robots.txt on tenant hosts and 404s unknown paths", async () => {
    const next = vi.fn(async () => new Response("ok"));
    const robotsRes = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://jane.monogram.cv/robots.txt", "jane.monogram.cv"),
      next,
    ))!;
    expect(robotsRes.status).toBe(200);
    expect(await robotsRes.text()).toContain("Allow: /");

    const subPathRes = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://jane.monogram.cv/about", "jane.monogram.cv"),
      next,
    ))!;
    expect(subPathRes.status).toBe(404);
    expect(next).not.toHaveBeenCalled();
  });

  it("rewrites tenant root / to /tenant and populates locals.tenant", async () => {
    const ctx = makeContext("https://jane.monogram.cv/", "jane.monogram.cv");
    const next = vi.fn(async (target?: string) => new Response(`rewrote:${target}`));
    const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      ctx,
      next,
    ))!;

    expect(res.status).toBe(200);
    expect(await res.text()).toBe("rewrote:/tenant");
    expect(next).toHaveBeenCalledWith("/tenant");
    expect((ctx.locals.tenant as { status: string })?.status).toBe("not_found");
  });

  it("preserves tenant query params in the /tenant rewrite and still 405s POST", async () => {
    const searches = [
      "?inquiry=sent&ref=ABC12345",
      "?inquiry=error&field=email&token=tok123",
      "?inquiry=rate&retry=300",
      "?utm_source=bio&inquiry=sent&ref=XYZ98765",
    ];
    for (const search of searches) {
      const ctx = makeContext(`https://jane.monogram.cv/${search}`, "jane.monogram.cv");
      const next = vi.fn(async (target?: string) => new Response(`rewrote:${target}`));
      const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
        ctx,
        next,
      ))!;
      expect(res.status, search).toBe(200);
      expect(await res.text(), search).toBe(`rewrote:/tenant${search}`);
      expect(next, search).toHaveBeenCalledWith(`/tenant${search}`);
    }

    const postNext = vi.fn(async () => new Response("should-not-run"));
    const postRes = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://jane.monogram.cv/?inquiry=sent&ref=ABC12345", "jane.monogram.cv", "POST"),
      postNext,
    ))!;
    expect(postRes.status).toBe(405);
    expect(postNext).not.toHaveBeenCalled();
  });
});

describe("host-first Clerk isolation (Phase 4)", () => {
  it("never invokes Clerk for tenant hosts (subdomain, robots, invalid)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner("user_1", counter),
    }) as unknown as Handler;

    const next = vi.fn(async (target?: string) => new Response(`next:${target ?? "app"}`));

    const sub = await handler(
      makeClerkContext("https://jane.monogram.cv/", "jane.monogram.cv"),
      next,
    );
    expect(sub.status).toBe(200);

    const robots = await handler(
      makeClerkContext("https://jane.monogram.cv/robots.txt", "jane.monogram.cv"),
      next,
    );
    expect(robots.status).toBe(200);

    const custom = await handler(
      makeClerkContext("https://drrahman.com/", "drrahman.com"),
      next,
    );
    expect(custom.status).toBe(200);

    const invalid = await handler(
      makeClerkContext("https://192.0.2.1/", "192.0.2.1"),
      next,
    );
    expect(invalid.status).toBe(400);

    const post = await handler(
      makeClerkContext("https://jane.monogram.cv/", "jane.monogram.cv", "POST"),
      next,
    );
    expect(post.status).toBe(405);

    expect(counter.calls).toBe(0);
  });

  it("does not invoke Clerk for public app routes", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("public-ok"));

    for (const path of ["/", "/wizard", "/preview", "/sign-in", "/sign-up"]) {
      const res = await handler(makeClerkContext(`https://monogram.cv${path}`), next);
      expect(res.status, path).toBe(200);
    }
    expect(counter.calls).toBe(0);
    expect(next).toHaveBeenCalledTimes(5);
  });

  it("redirects unauthenticated /dashboard to /sign-in (Clerk invoked on app plane)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("dashboard"));

    const res = await handler(makeClerkContext("https://monogram.cv/dashboard"), next);
    expect(counter.calls).toBe(1);
    expect(res.status).toBeGreaterThanOrEqual(300);
    expect(res.status).toBeLessThan(400);
    expect(res.headers.get("location")).toContain("/sign-in");
    expect(res.headers.get("location")).toContain("redirect_url=%2Fdashboard");
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 401 JSON (never HTML redirect) for unauthenticated /api/portfolio*", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("api"));

    for (const path of ["/api/portfolio", "/api/portfolio/publish", "/api/media/upload-url", "/api/domains"]) {
      const res = await handler(
        makeClerkContext(`https://monogram.cv${path}`, "monogram.cv", "POST"),
        next,
      );
      expect(res.status, path).toBe(401);
      expect(res.headers.get("content-type")).toContain("application/json");
      const body = (await res.json()) as { code?: string; error?: string };
      expect(body.code).toBe("UNAUTHORIZED");
      expect(res.headers.get("location")).toBeNull();
    }
    expect(counter.calls).toBe(4);
    expect(next).not.toHaveBeenCalled();
  });

  it("allows authenticated app requests through Clerk to next()", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner("user_42", counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("secret-ok"));

    const dash = await handler(makeClerkContext("https://monogram.cv/dashboard"), next);
    expect(dash.status).toBe(200);
    expect(await dash.text()).toBe("secret-ok");

    const api = await handler(makeClerkContext("https://monogram.cv/api/portfolio"), next);
    expect(api.status).toBe(200);
    expect(counter.calls).toBe(2);
  });

  it("fails closed without invoking Clerk when keys are missing (public routes still work)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner("user_1", counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("ok", { status: 200 }));

    // Public routes unaffected with no Clerk keys.
    const home = await handler(makeContext("https://monogram.cv/", "monogram.cv"), next);
    expect(home.status).toBe(200);
    const health = await handler(
      makeContext("https://monogram.cv/api/health", "monogram.cv"),
      next,
    );
    expect(health.status).toBe(200);

    const dash = await handler(makeContext("https://monogram.cv/dashboard", "monogram.cv"), next);
    expect(dash.status).toBeGreaterThanOrEqual(300);
    expect(dash.status).toBeLessThan(400);
    expect(dash.headers.get("location")).toContain("/sign-in");

    const api = await handler(makeContext("https://monogram.cv/api/portfolio", "monogram.cv"), next);
    expect(api.status).toBe(401);
    expect(((await api.json()) as { code: string }).code).toBe("UNAUTHORIZED");

    expect(counter.calls).toBe(0);
  });

  it("classifies protected routes segment-aware", () => {
    expect(isProtectedAppRoute("/dashboard")).toBe(true);
    expect(isProtectedAppRoute("/dashboard/onboarding")).toBe(true);
    expect(isProtectedAppRoute("/api/portfolio")).toBe(true);
    expect(isProtectedAppRoute("/api/portfolio/publish")).toBe(true);
    expect(isProtectedAppRoute("/api/media/upload-url")).toBe(true);
    expect(isProtectedAppRoute("/api/domains")).toBe(true);
    expect(isProtectedAppRoute("/api/billing")).toBe(true);
    expect(isProtectedAppRoute("/api/billing/checkout")).toBe(true);
    expect(isProtectedAppRoute("/api/billing/portal")).toBe(true);
    expect(isProtectedAppRoute("/api/webhooks/billing")).toBe(false);
    expect(isProtectedAppRoute("/api/webhooks")).toBe(false);
    expect(isProtectedAppRoute("/")).toBe(false);
    expect(isProtectedAppRoute("/api/health")).toBe(false);
    expect(isProtectedAppRoute("/api/slugs/check")).toBe(false);
    expect(isProtectedAppRoute("/dashboardx")).toBe(false);
    expect(isProtectedAppRoute("/api/portfoliox")).toBe(false);
  });

  it("decideProtectedAppAccess: api -> unauthorized, page -> redirect, authed -> allow", () => {
    expect(decideProtectedAppAccess({ pathname: "/api/portfolio", userId: null })).toEqual({
      kind: "unauthorized",
    });
    const redirect = decideProtectedAppAccess({
      pathname: "/dashboard",
      search: "?onboarding=claim",
      userId: null,
    });
    expect(redirect.kind).toBe("redirect");
    if (redirect.kind === "redirect") {
      expect(redirect.location).toContain("/sign-in");
      expect(redirect.location).toContain("%2Fdashboard%3Fonboarding%3Dclaim");
    }
    expect(decideProtectedAppAccess({ pathname: "/dashboard", userId: "user_1" })).toEqual({
      kind: "allow",
    });
    expect(decideProtectedAppAccess({ pathname: "/", userId: null })).toEqual({ kind: "allow" });
  });

  it("stripTenantScriptTags removes executable script tags from HTML while preserving JSON-LD", async () => {
    const html = new Response(
      `<html><head><script type="application/ld+json">{"@type":"Person"}</script><script type="module">import "./clerk.js"</script><link rel="preload" as="script" href="/x.js"></head><body>Jane<script data-tenant-interactive>window.__tenantInteractive=1</script><script data-tenant-interactive src="/evil.js"></script><script src="/y.js"></script></body></html>`,
      { headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
    const cleaned = await stripTenantScriptTags(html);
    const text = await cleaned.text();
    expect(text).toContain('type="application/ld+json"');
    expect(text).toContain("data-tenant-interactive");
    expect(text).toContain("window.__tenantInteractive=1");
    expect(text).not.toContain("/evil.js");
    expect(text).not.toContain('type="module"');
    expect(text).not.toContain("/y.js");
    expect(text).not.toContain('as="script"');
    expect(text).toContain("Jane");

    const plain = await stripTenantScriptTags(new Response("rewrote:/tenant"));
    expect(await plain.text()).toBe("rewrote:/tenant");
  });

  it("requires Clerk auth for /api/billing/checkout and /api/billing/portal (401 when unauthenticated)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("billing"));

    for (const path of ["/api/billing/checkout", "/api/billing/portal"]) {
      const res = await handler(
        makeClerkContext(`https://monogram.cv${path}`, "monogram.cv", "POST"),
        next,
      );
      expect(res.status, path).toBe(401);
      expect(res.headers.get("content-type")).toContain("application/json");
      expect(((await res.json()) as { code?: string }).code).toBe("UNAUTHORIZED");
      expect(res.headers.get("location")).toBeNull();
    }
    expect(counter.calls).toBe(2);
    expect(next).not.toHaveBeenCalled();
  });

  it("bypasses Clerk for POST /api/webhooks/billing (next() called, Clerk NOT called)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("webhook-ok", { status: 200 }));

    const res = await handler(
      makeClerkContext("https://monogram.cv/api/webhooks/billing", "monogram.cv", "POST"),
      next,
    );

    expect(counter.calls).toBe(0);
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("webhook-ok");
  });

  it("sets security headers on app-plane responses (incl. X-Frame-Options: DENY)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("app-home", { status: 200 }));

    const res = await handler(makeClerkContext("https://monogram.cv/"), next);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("x-frame-options")).toBe("DENY");

    // Auth-failure responses on the app plane carry the same headers.
    const unauth = await handler(
      makeClerkContext("https://monogram.cv/api/billing/checkout", "monogram.cv", "POST"),
      next,
    );
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get("x-content-type-options")).toBe("nosniff");
    expect(unauth.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(unauth.headers.get("x-frame-options")).toBe("DENY");
  });

  it("sets tenant security headers (nosniff + referrer, no DENY)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner("user_1", counter),
    }) as unknown as Handler;
    const next = vi.fn(async (target?: string) => new Response(`rewrote:${target}`));

    const res = await handler(
      makeClerkContext("https://jane.monogram.cv/", "jane.monogram.cv"),
      next,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("x-frame-options")).toBeNull();

    const robots = await handler(
      makeClerkContext("https://jane.monogram.cv/robots.txt", "jane.monogram.cv"),
      next,
    );
    expect(robots.headers.get("x-content-type-options")).toBe("nosniff");
    expect(robots.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(counter.calls).toBe(0);
  });
});

describe("owner inquiry routes (public POST, Clerk-context GET/PATCH/DELETE)", () => {
  it("classifies /api/inquiries and /api/inquiries/:id as owner inquiry routes only", () => {
    expect(isOwnerInquiryRoute("/api/inquiries")).toBe(true);
    expect(isOwnerInquiryRoute("/api/inquiries/abc")).toBe(true);
    expect(isOwnerInquiryRoute("/api/inquiriesfoo")).toBe(false);
    expect(isOwnerInquiryRoute("/api/portfolio")).toBe(false);
  });

  it("runs Clerk for owner GET/PATCH/DELETE so locals.auth is populated", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner("user_owner", counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response(JSON.stringify({ inquiries: [] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }));

    for (const method of ["GET", "PATCH", "DELETE"]) {
      const ctx = makeClerkContext(
        method === "GET" ? "https://monogram.cv/api/inquiries" : "https://monogram.cv/api/inquiries/inq1",
        "monogram.cv",
        method,
      );
      const res = await handler(ctx, next);
      expect(res.status, method).toBe(200);
      const auth = ctx.locals.auth as (() => { userId: string | null }) | undefined;
      expect(auth?.().userId, method).toBe("user_owner");
    }
    expect(counter.calls).toBe(3);
  });

  it("keeps public POST /api/inquiries free of Clerk and passes through", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner("user_owner", counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response(null, { status: 303, headers: { Location: "https://jane.monogram.cv/?inquiry=sent" } }));

    const res = await handler(
      makeClerkContext("https://monogram.cv/api/inquiries", "monogram.cv", "POST"),
      next,
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toContain("inquiry=sent");
    expect(counter.calls).toBe(0);
    expect(next).toHaveBeenCalledWith();
  });

  it("passes owner inquiry requests through without Clerk when keys are missing (handlers return 401)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      runClerkMiddleware: fakeClerkRunner("user_owner", counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }));
    const res = await handler(makeContext("https://monogram.cv/api/inquiries", "monogram.cv"), next);
    expect(res.status).toBe(401);
    expect(counter.calls).toBe(0);
    expect(next).toHaveBeenCalledWith();
  });
});
