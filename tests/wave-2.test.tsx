import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { render } from "preact-render-to-string";

vi.mock("astro:middleware", () => ({
  defineMiddleware: (fn: unknown) => fn,
}));
import { resolvePostAuthRedirect } from "../src/lib/auth/auth-flow";
import { GET as getRobots } from "../src/pages/robots.txt";
import { GET as getSitemap } from "../src/pages/sitemap.xml";
import { PreSignupPreview } from "../src/components/wizard/PreSignupPreview";
import { AnalyticsSeoPanel } from "../src/components/dashboard/AnalyticsSeoPanel";
import { QrModal } from "../src/components/console/QrModal";
import { subscribeUnreadInquiriesRefresh } from "../src/components/dashboard/DashboardApp";
import {
  THEME_LIST,
  buildDefaultPreviewProfile,
} from "../src/themes/registry";
import { computeProfileDiff } from "../src/components/editor/editor-history";
import { resolveMissingSlug } from "../src/lib/cache/tenant-resolver";
import { createOnRequest } from "../src/middleware";
import { makeValidProfile } from "./fixtures";

describe("Wave 2 post-auth redirect & next=/dashboard/editor handoff", () => {
  it("honors next=/dashboard/editor with and without handle and blocks open redirects", () => {
    expect(
      resolvePostAuthRedirect("?handle=alex-reed&next=%2Fdashboard%2Feditor"),
    ).toBe(
      `/dashboard?onboarding=1&handle=alex-reed&next=${encodeURIComponent("/dashboard/editor")}`,
    );

    expect(resolvePostAuthRedirect("?next=%2Fdashboard%2Feditor")).toBe(
      "/dashboard/editor",
    );

    expect(
      resolvePostAuthRedirect("?next=https%3A%2F%2Fevil.example%2Fphish"),
    ).toBe("/dashboard");

    expect(resolvePostAuthRedirect("?next=//evil.example/path")).toBe(
      "/dashboard",
    );

    expect(resolvePostAuthRedirect("?next=javascript:alert(1)")).toBe(
      "/dashboard",
    );
  });
});

describe("Wave 2 SEO endpoints & BaseLayout/Dashboard meta", () => {
  it("serves /robots.txt with 200 text/plain, Disallow rules, and Sitemap URL", async () => {
    const res = await getRobots({
      locals: { runtime: { env: { APP_HOST: "monogram-cv.pages.dev" } } },
    } as unknown as Parameters<typeof getRobots>[0]);

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/plain");
    const body = await res.text();
    expect(body).toContain("Disallow: /dashboard");
    expect(body).toContain("Disallow: /admin");
    expect(body).toContain("Disallow: /api/");
    expect(body).toContain("Sitemap: https://monogram-cv.pages.dev/sitemap.xml");
  });

  it("serves /sitemap.xml with public URLs, excludes noIndex portfolios, and handles missing DB", async () => {
    const fallbackRes = await getSitemap({
      locals: { runtime: { env: { APP_HOST: "monogram-cv.pages.dev" } } },
    } as unknown as Parameters<typeof getSitemap>[0]);
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.headers.get("Content-Type")).toContain("application/xml");
    const fallbackXml = await fallbackRes.text();
    expect(fallbackXml).toContain("https://monogram-cv.pages.dev/");
    expect(fallbackXml).toContain("https://monogram-cv.pages.dev/wizard");

    const fakeDb = {
      prepare() {
        return {
          async all() {
            return {
              results: [
                {
                  slug: "public-doc",
                  published_json: JSON.stringify({ seo: { noIndex: false } }),
                  updated_at: "2026-12-20T00:00:00Z",
                },
                {
                  slug: "hidden-doc",
                  published_json: JSON.stringify({ seo: { noIndex: true } }),
                  updated_at: "2026-12-21T00:00:00Z",
                },
              ],
            };
          },
        };
      },
    };
    const res = await getSitemap({
      locals: { runtime: { env: { APP_HOST: "monogram-cv.pages.dev", DB: fakeDb } } },
    } as unknown as Parameters<typeof getSitemap>[0]);
    const xml = await res.text();
    expect(xml).toContain("https://monogram-cv.pages.dev/p/public-doc");
    expect(xml).toContain("<lastmod>2026-12-20</lastmod>");
    expect(xml).not.toContain("hidden-doc");
  });

  it("configures OG/Twitter/canonical on /, noindex on /dashboard & /404, and Dark Precision 404 surfaces", () => {
    const indexSrc = readFileSync(new URL("../src/pages/index.astro", import.meta.url), "utf8");
    expect(indexSrc).toContain("ogImage={`https://${appHost}/og-image.png`}");
    expect(indexSrc).toContain("canonical={`https://${appHost}/`}");
    expect(indexSrc).toContain("hidden sm:inline");

    const dashSrc = readFileSync(new URL("../src/pages/dashboard/index.astro", import.meta.url), "utf8");
    expect(dashSrc).toContain("noindex={true}");

    const global404 = readFileSync(new URL("../src/pages/404.astro", import.meta.url), "utf8");
    expect(global404).toContain("Astro.response.status = 404");
    expect(global404).toContain("noindex={true}");
    expect(global404).toContain("#09090B");
    expect(global404).toContain("404 · Not found");

    const tenantSrc = readFileSync(new URL("../src/pages/_tenant.astro", import.meta.url), "utf8");
    expect(tenantSrc).toContain("#09090B");
    expect(tenantSrc).toContain("Claim this handle");
    expect(tenantSrc).toContain("resolveMissingSlug(tenant, Astro.url.pathname)");
  });

  it("resolves missingSlug after middleware /tenant rewrite and rejects invalid/reserved slugs", async () => {
    const mw = createOnRequest();

    let rewrittenPath = "";
    let capturedTenant: Parameters<typeof resolveMissingSlug>[0];
    const locals: Record<string, unknown> = {
      runtime: { env: { APP_HOST: "monogram-cv.pages.dev" } },
    };
    const res = await mw(
      {
        request: new Request("https://monogram-cv.pages.dev/p/nonexistent-handle-w2", {
          headers: { host: "monogram-cv.pages.dev" },
        }),
        url: new URL("https://monogram-cv.pages.dev/p/nonexistent-handle-w2"),
        locals,
      } as unknown as Parameters<typeof mw>[0],
      (async (path?: string) => {
        rewrittenPath = path ?? "";
        capturedTenant = locals.tenant as Parameters<typeof resolveMissingSlug>[0];
        return new Response("ok", { status: 404 });
      }) as unknown as Parameters<typeof mw>[1],
    );

    expect(res).toBeInstanceOf(Response);
    expect((res as Response).status).toBe(404);
    expect(rewrittenPath).toBe("/tenant");
    // Post-rewrite Astro.url.pathname is "/tenant", NOT "/p/<slug>"
    expect(resolveMissingSlug(capturedTenant, rewrittenPath)).toBe("nonexistent-handle-w2");

    // Subdomain 404 also preserves valid slug
    expect(
      resolveMissingSlug(
        { status: "not_found", source: "kv-tombstone", hostname: "alice-smith.monogram-cv.pages.dev", slug: "alice-smith" },
        "/tenant",
      ),
    ).toBe("alice-smith");

    // Reserved & invalid slugs fall back to null ("Create your page" -> /wizard)
    for (const bad of ["admin", "dashboard", "api", "a--", "-lead", "trail-", "a".repeat(40), "../etc"]) {
      expect(
        resolveMissingSlug(
          { status: "not_found", source: "d1", hostname: "monogram-cv.pages.dev", slug: bad },
          "/tenant",
        ),
      ).toBeNull();
    }
    expect(resolveMissingSlug(undefined, "/tenant")).toBeNull();
  });
});

describe("Wave 2 Dark Precision Auth, Analytics, Inquiries, PreSignupPreview, Editor & QR", () => {
  it("unifies AuthPage and AuthForm on Dark Precision tokens with zero legacy Pro copy", () => {
    const authPage = readFileSync(new URL("../src/components/auth/AuthPage.astro", import.meta.url), "utf8");
    expect(authPage).toContain("db-shell bg-[#09090B]");
    expect(authPage).not.toContain("#9f1d2c");
    expect(authPage).not.toContain("Free forever starter plan");
    expect(authPage).toContain("All 9 editorial themes unlocked free");

    const authForm = readFileSync(new URL("../src/components/auth/AuthForm.tsx", import.meta.url), "utf8");
    expect(authForm).toContain("db-input");
    expect(authForm).not.toContain("mk-input");
  });

  it("renders AnalyticsSeoPanel with 30d default, Auto counters, e.g. placeholders, Upload image, and db-switch", () => {
    const html = render(
      <AnalyticsSeoPanel
        profile={makeValidProfile({ seo: undefined })}
        slug="jane-doe"
        appHost="monogram-cv.pages.dev"
        isPublished={true}
        onSaveSeo={async () => undefined}
      />,
    );
    expect(html).toContain("Views (30d)");
    expect(html).toContain("Auto (");
    expect(html).toContain('placeholder="e.g. ');
    expect(html).toContain("Upload image");
    expect(html).toContain("db-switch");
    expect(html).toContain("No views yet in the last 30d");
  });

  it("removes window.confirm from DashboardInquiries and uses inline delete confirmation", () => {
    const src = readFileSync(
      new URL("../src/components/dashboard/DashboardInquiries.tsx", import.meta.url),
      "utf8",
    );
    expect(src).not.toContain("window.confirm");
    expect(src).toContain("Confirm delete");
    expect(src).toContain("Delete permanently?");
  });

  it("removes destructive Start over button from PreSignupPreview empty state", () => {
    const html = render(<PreSignupPreview draft={null} />);
    expect(html).toContain("Build yours →");
    expect(html).not.toContain("Start over");
  });

  it("keeps EditorLeftRail accentInput synced, 3x3 theme grid, PublishReviewModal contrast, devPort, and Unicode arrows", () => {
    const railSrc = readFileSync(
      new URL("../src/components/editor/EditorLeftRail.tsx", import.meta.url),
      "utf8",
    );
    expect(railSrc).toContain("setAccentInput(profile.theme.accentColor.toUpperCase())");
    expect(railSrc).toContain("ve-switch");
    expect(railSrc).toContain('"Upload image"');

    const veCss = readFileSync(new URL("../src/styles/visual-editor.css", import.meta.url), "utf8");
    expect(veCss).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");
    expect(veCss).toContain(".ve-switch");

    const appSrc = readFileSync(
      new URL("../src/components/editor/VisualEditorApp.tsx", import.meta.url),
      "utf8",
    );
    expect(appSrc).toContain("buildPortfolioUrl(slug || \"draft\", appHost, devPort)");

    const pubSrc = readFileSync(
      new URL("../src/components/editor/PublishReviewModal.tsx", import.meta.url),
      "utf8",
    );
    expect(pubSrc).toContain("#93C5FD");

    const diff = computeProfileDiff(
      makeValidProfile({ theme: { id: "aurelia", accentColor: "#9F1D2C", hideFooterBadge: false } }),
      makeValidProfile({ theme: { id: "nocturne", accentColor: "#3B82F6", hideFooterBadge: false } }),
    );
    expect(diff.some((d) => d.summary.includes("→"))).toBe(true);
    expect(diff.some((d) => d.summary.includes("->"))).toBe(false);
  });

  it("QrModal renders accessible dialog and wires Escape, focus trap, restore focus, and backdrop close", () => {
    const html = render(
      <QrModal url="https://monogram-cv.pages.dev/p/jane" slug="jane" onClose={() => undefined} />,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');

    const src = readFileSync(new URL("../src/components/console/QrModal.tsx", import.meta.url), "utf8");
    expect(src).toContain('event.key === "Escape"');
    expect(src).toContain('event.key === "Tab"');
    expect(src).toContain("prevFocus?.focus?.()");
    expect(src).toContain("e.target === e.currentTarget");
  });

  it("renders all 9 themes with disableIds={true} producing zero duplicate DOM IDs", () => {
    const allIds: string[] = [];
    for (const theme of THEME_LIST) {
      const ThemeComponent = theme.Component;
      const html = render(
        <ThemeComponent
          profile={buildDefaultPreviewProfile("doctor", theme.id)}
          showBadge={true}
          disableIds={true}
        />,
      );
      for (const m of html.matchAll(/\sid="([^"]+)"/g)) {
        allIds.push(m[1]);
      }
    }
    expect(allIds).toHaveLength(0);
  });

  it("dedupes back-to-back visibilitychange + focus events in subscribeUnreadInquiriesRefresh", async () => {
    const winListeners = new Map<string, Set<EventListener>>();
    const docListeners = new Map<string, Set<EventListener>>();
    const win = {
      addEventListener: (t: string, fn: EventListener) => {
        if (!winListeners.has(t)) winListeners.set(t, new Set());
        winListeners.get(t)!.add(fn);
      },
      removeEventListener: (t: string, fn: EventListener) => winListeners.get(t)?.delete(fn),
      setInterval: () => 1 as unknown as number,
      clearInterval: () => undefined,
    };
    const doc = {
      visibilityState: "visible" as DocumentVisibilityState,
      addEventListener: (t: string, fn: EventListener) => {
        if (!docListeners.has(t)) docListeners.set(t, new Set());
        docListeners.get(t)!.add(fn);
      },
      removeEventListener: (t: string, fn: EventListener) => docListeners.get(t)?.delete(fn),
    };
    const fetchSpy = vi.fn(async () => ({
      ok: true,
      json: async () => ({ inquiries: [{ status: "unread" }] }),
    }));
    const stop = subscribeUnreadInquiriesRefresh({
      fetchImpl: fetchSpy as unknown as typeof fetch,
      win: win as unknown as Window,
      doc: doc as unknown as Document,
      onCount: () => undefined,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    for (const fn of docListeners.get("visibilitychange") ?? []) fn(new Event("visibilitychange"));
    for (const fn of winListeners.get("focus") ?? []) fn(new Event("focus"));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    stop();
  });
});
