import { describe, expect, it, vi } from "vitest";

vi.mock("astro:middleware", () => ({
  defineMiddleware: (fn: unknown) => fn,
}));

import {
  createOnRequest,
  decideProtectedAppAccess,
  isAdminAppRoute,
  isOwnerInquiryRoute,
  isProtectedAppRoute,
  onRequest,
  stripTenantScriptTags,
} from "../src/middleware";
import type { AuthUser } from "../src/lib/auth/auth-service";

interface MockContext {
  request: Request;
  locals: Record<string, unknown>;
}

function makeContext(
  url: string,
  host: string,
  method = "GET",
  appHost = "monogram-cv.pages.dev",
): MockContext {
  return {
    request: new Request(url, { method, headers: { host } }),
    locals: { runtime: { env: { APP_HOST: appHost } } },
  };
}

function makeAuthContext(url: string, host = "monogram-cv.pages.dev", method = "GET"): MockContext {
  return {
    request: new Request(url, { method, headers: { host } }),
    locals: { runtime: { env: { APP_HOST: "monogram-cv.pages.dev" } } },
  };
}

type Handler = (c: unknown, n: unknown) => Promise<Response>;

/** Injectable fake session resolver: counts invocations and returns the signed-in user. */
function fakeSessionResolver(
  userId: string | null,
  counter: { calls: number },
  role?: AuthUser["role"],
): () => Promise<AuthUser | null> {
  return async () => {
    counter.calls += 1;
    return userId
      ? { id: userId, name: "Test User", email: "test@example.com", ...(role ? { role } : {}) }
      : null;
  };
}

describe("host-first middleware", () => {
  it("redirects www.monogram-cv.pages.dev to https://monogram-cv.pages.dev preserving path and query", async () => {
    const next = vi.fn(async () => new Response("app-ok"));
    const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://www.monogram-cv.pages.dev/pricing?ref=bio", "www.monogram-cv.pages.dev"),
      next,
    ))!;

    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("https://monogram-cv.pages.dev/pricing?ref=bio");
    expect(next).not.toHaveBeenCalled();
  });

  it("blocks direct /tenant and /_tenant including encoded and double-slash variants on app host", async () => {
    const paths = ["/tenant", "/tenant/foo", "/_tenant", "/%74enant", "//tenant", "//_tenant"];
    for (const p of paths) {
      const next = vi.fn(async () => new Response("should-not-run"));
      const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
        makeContext(`https://monogram-cv.pages.dev${p}`, "monogram-cv.pages.dev"),
        next,
      ))!;
      expect(res.status, `Expected 404 for ${p}`).toBe(404);
      expect(next).not.toHaveBeenCalled();
    }
  });

  it("passes normal app routes through", async () => {
    const next = vi.fn(async () => new Response("app-home", { status: 200 }));
    const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://monogram-cv.pages.dev/", "monogram-cv.pages.dev"),
      next,
    ))!;

    expect(res.status).toBe(200);
    expect(next).toHaveBeenCalledWith();
  });

  it("serves app routes on Pages branch preview hosts without tenant interception", async () => {
    const previewHost = "feature-pages-dev-migration.monogram-cv.pages.dev";
    const next = vi.fn(async () => new Response("app-home", { status: 200 }));
    const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext(`https://${previewHost}/wizard`, previewHost),
      next,
    ))!;
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("app-home");
    expect(next).toHaveBeenCalledWith();
    expect(res.headers.get("x-frame-options")).toBe("DENY");

    const previewCtx = makeContext(`https://${previewHost}/p/jane-doe`, previewHost);
    const previewNext = vi.fn(async (target?: string) => new Response(`rewrote:${target}`));
    const previewRes = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      previewCtx,
      previewNext,
    ))!;
    expect(previewRes.status).toBe(200);
    expect(previewNext).toHaveBeenCalledWith("/tenant");
    expect((previewCtx.locals.tenant as { slug?: string })?.slug).toBe("jane-doe");
  });

  it("keeps optional subdomain tenant routing for non-Pages app hosts", async () => {
    const ctx = makeContext("https://jane.example.com/", "jane.example.com", "GET", "example.com");
    const next = vi.fn(async (target?: string) => new Response(`rewrote:${target}`));
    const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      ctx,
      next,
    ))!;
    expect(res.status).toBe(200);
    expect(next).toHaveBeenCalledWith("/tenant");
    expect((ctx.locals.tenant as { status?: string; hostname?: string })?.status).toBe("not_found");
    expect((ctx.locals.tenant as { hostname?: string })?.hostname).toBe("jane.example.com");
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
      makeContext("https://jane.example.com/", "jane.example.com", "POST"),
      next,
    ))!;

    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("GET, HEAD");
    expect(next).not.toHaveBeenCalled();
  });

  it("serves /robots.txt on tenant hosts and 404s unknown paths", async () => {
    const next = vi.fn(async () => new Response("ok"));
    const robotsRes = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://jane.example.com/robots.txt", "jane.example.com"),
      next,
    ))!;
    expect(robotsRes.status).toBe(200);
    expect(await robotsRes.text()).toContain("Allow: /");

    const subPathRes = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://jane.example.com/about", "jane.example.com"),
      next,
    ))!;
    expect(subPathRes.status).toBe(404);
    expect(next).not.toHaveBeenCalled();
  });

  it("rewrites tenant root / to /tenant and populates locals.tenant", async () => {
    const ctx = makeContext("https://jane.example.com/", "jane.example.com");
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
      const ctx = makeContext(`https://jane.example.com/${search}`, "jane.example.com");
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
      makeContext("https://jane.example.com/?inquiry=sent&ref=ABC12345", "jane.example.com", "POST"),
      postNext,
    ))!;
    expect(postRes.status).toBe(405);
    expect(postNext).not.toHaveBeenCalled();
  });

  it("rewrites GET /p/jane-doe to /tenant preserving query and sets locals.tenant", async () => {
    const ctx = makeContext(
      "https://monogram-cv.pages.dev/p/jane-doe?inquiry=sent&ref=ABC12345",
      "monogram-cv.pages.dev",
    );
    const next = vi.fn(async (target?: string) => new Response(`rewrote:${target}`));
    const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      ctx,
      next,
    ))!;

    expect(res.status).toBe(200);
    expect(await res.text()).toBe("rewrote:/tenant?inquiry=sent&ref=ABC12345");
    expect(next).toHaveBeenCalledWith("/tenant?inquiry=sent&ref=ABC12345");
    expect(ctx.locals.tenant).toMatchObject({ status: "not_found", slug: "jane-doe" });
  });

  it("allows trailing slash on /p/<slug> and rejects malformed or extra path segments", async () => {
    const okCtx = makeContext("https://monogram-cv.pages.dev/p/jane-doe/", "monogram-cv.pages.dev");
    const okNext = vi.fn(async (target?: string) => new Response(`rewrote:${target}`));
    const okRes = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      okCtx,
      okNext,
    ))!;
    expect(okRes.status).toBe(200);
    expect(okNext).toHaveBeenCalledWith("/tenant");

    for (const p of ["/p", "/p/", "/p/Jane-Doe", "/p/jane%2Fdoe", "/p/jane-doe/extra", "/p/-bad"]) {
      const next = vi.fn(async () => new Response("should-not-run"));
      const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
        makeContext(`https://monogram-cv.pages.dev${p}`, "monogram-cv.pages.dev"),
        next,
      ))!;
      expect(res.status, p).toBe(404);
      expect(next, p).not.toHaveBeenCalled();
    }
  });

  it("rejects non-GET/HEAD requests on /p/<slug> with 405", async () => {
    const next = vi.fn(async () => new Response("should-not-run"));
    const res = (await (onRequest as unknown as (c: unknown, n: unknown) => Promise<Response>)(
      makeContext("https://monogram-cv.pages.dev/p/jane-doe", "monogram-cv.pages.dev", "POST"),
      next,
    ))!;
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("GET, HEAD");
    expect(next).not.toHaveBeenCalled();
  });
});

describe("host-first session auth isolation (Phase 4)", () => {
  it("never invokes session auth for path-based portfolios (/p/<slug>)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      resolveSessionUser: fakeSessionResolver(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async (target?: string) => new Response(`next:${target}`));

    const getRes = await handler(
      makeAuthContext("https://monogram-cv.pages.dev/p/jane-doe?inquiry=sent"),
      next,
    );
    expect(getRes.status).toBe(200);
    expect(next).toHaveBeenCalledWith("/tenant?inquiry=sent");

    const postRes = await handler(
      makeAuthContext("https://monogram-cv.pages.dev/p/jane-doe", "monogram-cv.pages.dev", "POST"),
      next,
    );
    expect(postRes.status).toBe(405);
    expect(counter.calls).toBe(0);
  });

  it("never invokes session auth for tenant hosts (subdomain, robots, invalid)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      resolveSessionUser: fakeSessionResolver("user_1", counter),
    }) as unknown as Handler;

    const next = vi.fn(async (target?: string) => new Response(`next:${target ?? "app"}`));

    const sub = await handler(
      makeAuthContext("https://jane.example.com/", "jane.example.com"),
      next,
    );
    expect(sub.status).toBe(200);

    const robots = await handler(
      makeAuthContext("https://jane.example.com/robots.txt", "jane.example.com"),
      next,
    );
    expect(robots.status).toBe(200);

    const custom = await handler(
      makeAuthContext("https://drrahman.com/", "drrahman.com"),
      next,
    );
    expect(custom.status).toBe(200);

    const invalid = await handler(
      makeAuthContext("https://192.0.2.1/", "192.0.2.1"),
      next,
    );
    expect(invalid.status).toBe(400);

    const post = await handler(
      makeAuthContext("https://jane.example.com/", "jane.example.com", "POST"),
      next,
    );
    expect(post.status).toBe(405);

    expect(counter.calls).toBe(0);
  });

  it("does not invoke session auth for public app routes", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      resolveSessionUser: fakeSessionResolver(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("public-ok"));

    for (const path of ["/", "/wizard", "/preview", "/sign-in", "/sign-up"]) {
      const res = await handler(makeAuthContext(`https://monogram-cv.pages.dev${path}`), next);
      expect(res.status, path).toBe(200);
    }
    expect(counter.calls).toBe(0);
    expect(next).toHaveBeenCalledTimes(5);
  });

  it("redirects unauthenticated /dashboard to /sign-in (session auth invoked on app plane)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      resolveSessionUser: fakeSessionResolver(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("dashboard"));

    const res = await handler(makeAuthContext("https://monogram-cv.pages.dev/dashboard"), next);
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
      resolveSessionUser: fakeSessionResolver(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("api"));

    for (const path of ["/api/portfolio", "/api/portfolio/publish", "/api/media/upload-url", "/api/domains"]) {
      const res = await handler(
        makeAuthContext(`https://monogram-cv.pages.dev${path}`, "monogram-cv.pages.dev", "POST"),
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

  it("allows authenticated app requests through session auth to next()", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      resolveSessionUser: fakeSessionResolver("user_42", counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("secret-ok"));

    const dash = await handler(makeAuthContext("https://monogram-cv.pages.dev/dashboard"), next);
    expect(dash.status).toBe(200);
    expect(await dash.text()).toBe("secret-ok");

    const api = await handler(makeAuthContext("https://monogram-cv.pages.dev/api/portfolio"), next);
    expect(api.status).toBe(200);
    expect(counter.calls).toBe(2);
  });

  it("enforces owner-console role in middleware for pages and API routes", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      resolveSessionUser: fakeSessionResolver("user_42", counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("admin-ok"));

    const page = await handler(makeAuthContext("https://monogram-cv.pages.dev/admin"), next);
    expect(page.status).toBe(302);
    expect(page.headers.get("location")).toBe("https://monogram-cv.pages.dev/dashboard");
    expect(next).not.toHaveBeenCalled();

    const api = await handler(makeAuthContext("https://monogram-cv.pages.dev/api/admin/clients"), next);
    expect(api.status).toBe(403);
    expect((await api.json()) as { code: string }).toMatchObject({ code: "FORBIDDEN" });
    expect(next).not.toHaveBeenCalled();
    expect(counter.calls).toBe(2);
  });

  it("lets admins through to owner-console pages and APIs", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      resolveSessionUser: fakeSessionResolver("admin_1", counter, "admin"),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("admin-ok"));

    const page = await handler(makeAuthContext("https://monogram-cv.pages.dev/admin"), next);
    expect(page.status).toBe(200);
    const api = await handler(makeAuthContext("https://monogram-cv.pages.dev/api/admin"), next);
    expect(api.status).toBe(200);
    expect(next).toHaveBeenCalledTimes(2);
  });

  it("fails closed with the default resolver when no D1 binding exists (public routes still work)", async () => {
    const handler = createOnRequest() as unknown as Handler;
    const next = vi.fn(async () => new Response("ok", { status: 200 }));

    // Public routes unaffected without a database binding.
    const home = await handler(makeContext("https://monogram-cv.pages.dev/", "monogram-cv.pages.dev"), next);
    expect(home.status).toBe(200);
    const health = await handler(
      makeContext("https://monogram-cv.pages.dev/api/health", "monogram-cv.pages.dev"),
      next,
    );
    expect(health.status).toBe(200);

    const dash = await handler(makeContext("https://monogram-cv.pages.dev/dashboard", "monogram-cv.pages.dev"), next);
    expect(dash.status).toBeGreaterThanOrEqual(300);
    expect(dash.status).toBeLessThan(400);
    expect(dash.headers.get("location")).toContain("/sign-in");

    const api = await handler(makeContext("https://monogram-cv.pages.dev/api/portfolio", "monogram-cv.pages.dev"), next);
    expect(api.status).toBe(401);
    expect(((await api.json()) as { code: string }).code).toBe("UNAUTHORIZED");

  });

  it("classifies protected routes segment-aware", () => {
    expect(isProtectedAppRoute("/dashboard")).toBe(true);
    expect(isProtectedAppRoute("/dashboard/onboarding")).toBe(true);
    expect(isProtectedAppRoute("/admin")).toBe(true);
    expect(isProtectedAppRoute("/admin/clients")).toBe(true);
    expect(isProtectedAppRoute("/api/admin")).toBe(true);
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
    expect(isProtectedAppRoute("/adminx")).toBe(false);
    expect(isProtectedAppRoute("/api/portfoliox")).toBe(false);
  });

  it("classifies owner-console routes segment-aware", () => {
    expect(isAdminAppRoute("/admin")).toBe(true);
    expect(isAdminAppRoute("/admin/clients")).toBe(true);
    expect(isAdminAppRoute("/api/admin")).toBe(true);
    expect(isAdminAppRoute("/api/admin/clients")).toBe(true);
    expect(isAdminAppRoute("/adminx")).toBe(false);
    expect(isAdminAppRoute("/api/adminx")).toBe(false);
    expect(isAdminAppRoute("/dashboard")).toBe(false);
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
      `<html><head><script type="application/ld+json">{"@type":"Person"}</script><script type="module">import "./app.js"</script><link rel="preload" as="script" href="/x.js"></head><body>Jane<script data-tenant-interactive>window.__tenantInteractive=1</script><script data-tenant-interactive src="/evil.js"></script><script src="/y.js"></script></body></html>`,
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

  it("requires session auth for /api/billing/checkout and /api/billing/portal (401 when unauthenticated)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      resolveSessionUser: fakeSessionResolver(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("billing"));

    for (const path of ["/api/billing/checkout", "/api/billing/portal"]) {
      const res = await handler(
        makeAuthContext(`https://monogram-cv.pages.dev${path}`, "monogram-cv.pages.dev", "POST"),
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

  it("bypasses session auth for POST /api/webhooks/billing (next() called, resolver NOT called)", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      resolveSessionUser: fakeSessionResolver(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("webhook-ok", { status: 200 }));

    const res = await handler(
      makeAuthContext("https://monogram-cv.pages.dev/api/webhooks/billing", "monogram-cv.pages.dev", "POST"),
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
      resolveSessionUser: fakeSessionResolver(null, counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response("app-home", { status: 200 }));

    const res = await handler(makeAuthContext("https://monogram-cv.pages.dev/"), next);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("x-frame-options")).toBe("DENY");

    // Auth-failure responses on the app plane carry the same headers.
    const unauth = await handler(
      makeAuthContext("https://monogram-cv.pages.dev/api/billing/checkout", "monogram-cv.pages.dev", "POST"),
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
      resolveSessionUser: fakeSessionResolver("user_1", counter),
    }) as unknown as Handler;
    const next = vi.fn(async (target?: string) => new Response(`rewrote:${target}`));

    const res = await handler(
      makeAuthContext("https://jane.example.com/", "jane.example.com"),
      next,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("x-frame-options")).toBeNull();

    const robots = await handler(
      makeAuthContext("https://jane.example.com/robots.txt", "jane.example.com"),
      next,
    );
    expect(robots.headers.get("x-content-type-options")).toBe("nosniff");
    expect(robots.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(counter.calls).toBe(0);
  });
});

describe("owner inquiry routes (public POST, session-context GET/PATCH/DELETE)", () => {
  it("classifies /api/inquiries and /api/inquiries/:id as owner inquiry routes only", () => {
    expect(isOwnerInquiryRoute("/api/inquiries")).toBe(true);
    expect(isOwnerInquiryRoute("/api/inquiries/abc")).toBe(true);
    expect(isOwnerInquiryRoute("/api/inquiriesfoo")).toBe(false);
    expect(isOwnerInquiryRoute("/api/portfolio")).toBe(false);
  });

  it("resolves the session for owner GET/PATCH/DELETE so locals.user is populated", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      resolveSessionUser: fakeSessionResolver("user_owner", counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response(JSON.stringify({ inquiries: [] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }));

    for (const method of ["GET", "PATCH", "DELETE"]) {
      const ctx = makeAuthContext(
        method === "GET" ? "https://monogram-cv.pages.dev/api/inquiries" : "https://monogram-cv.pages.dev/api/inquiries/inq1",
        "monogram-cv.pages.dev",
        method,
      );
      const res = await handler(ctx, next);
      expect(res.status, method).toBe(200);
      const user = ctx.locals.user as { id?: string } | null | undefined;
      expect(user?.id, method).toBe("user_owner");
    }
    expect(counter.calls).toBe(3);
  });

  it("keeps public POST /api/inquiries free of session auth and passes through", async () => {
    const counter = { calls: 0 };
    const handler = createOnRequest({
      resolveSessionUser: fakeSessionResolver("user_owner", counter),
    }) as unknown as Handler;
    const next = vi.fn(async () => new Response(null, { status: 303, headers: { Location: "https://jane.example.com/?inquiry=sent" } }));

    const res = await handler(
      makeAuthContext("https://monogram-cv.pages.dev/api/inquiries", "monogram-cv.pages.dev", "POST"),
      next,
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toContain("inquiry=sent");
    expect(counter.calls).toBe(0);
    expect(next).toHaveBeenCalledWith();
  });

  it("passes owner inquiry requests through with no D1 binding (handlers return 401)", async () => {
    const handler = createOnRequest() as unknown as Handler;
    const next = vi.fn(async () => new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }));
    const res = await handler(makeContext("https://monogram-cv.pages.dev/api/inquiries", "monogram-cv.pages.dev"), next);
    expect(res.status).toBe(401);
    expect(next).toHaveBeenCalledWith();
  });
});
