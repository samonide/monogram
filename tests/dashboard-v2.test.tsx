import { describe, expect, it, vi } from "vitest";
import { render } from "preact-render-to-string";

vi.mock("astro:middleware", () => ({
  defineMiddleware: (fn: unknown) => fn,
}));

import {
  decideProtectedAppAccess,
  isProtectedAppRoute,
} from "../src/middleware";
import { GET as getAnalyticsRoute } from "../src/pages/api/analytics";
import {
  aggregateAnalytics,
  extractReferrerHost,
  parseAnalyticsRange,
  readPortfolioAnalytics,
  recordPortfolioView,
  shouldSkipViewTracking,
  type D1Like,
} from "../src/lib/api/analytics-service";
import {
  computeLaunchChecklist,
  DashboardOverview,
} from "../src/components/dashboard/DashboardOverview";
import { ThemeGallery } from "../src/components/dashboard/ThemeGallery";
import { AnalyticsSeoPanel } from "../src/components/dashboard/AnalyticsSeoPanel";
import { OnboardingFlow } from "../src/components/dashboard/OnboardingFlow";
import {
  DASHBOARD_TABS,
  DashboardApp,
  UNREAD_INQUIRIES_POLL_MS,
  subscribeUnreadInquiriesRefresh,
} from "../src/components/dashboard/DashboardApp";
import { makeValidProfile, makeWorkItems } from "./fixtures";

const noop = () => undefined;

describe("Slice 2 first-party analytics service", () => {
  it("aggregates daily views, computes delta %, zero-fills gaps, and ranks referrers", () => {
    const now = new Date("2026-12-23T12:00:00Z");
    const summary = aggregateAnalytics(
      [
        { day: "2026-12-23", views: 20, topReferrer: "x.com" },
        { day: "2026-12-22", views: 10, topReferrer: "github.com" },
        { day: "2026-12-10", views: 15, topReferrer: "linkedin.com" }, // previous 14d window
      ],
      { total: 4, unread: 2 },
      "14d",
      now,
    );

    expect(summary.range).toBe("14d");
    expect(summary.dailySeries).toHaveLength(14);
    expect(summary.totalViews).toBe(45);
    expect(summary.totalInquiries).toBe(4);
    expect(summary.unreadInquiries).toBe(2);
    expect(summary.topReferrers[0]).toEqual({ referrer: "x.com", views: 20 });
    expect(summary.dailySeries.every((p) => Number.isFinite(p.views) && p.views >= 0)).toBe(true);
  });

  it("returns clean zero-state fallback when D1 table is unmigrated or throws", async () => {
    const brokenDb: D1Like = {
      prepare() {
        return {
          bind() {
            return {
              async run() {
                throw new Error("no such table: portfolio_daily_views");
              },
              async all() {
                throw new Error("no such table: portfolio_daily_views");
              },
              async first() {
                throw new Error("no such table: inquiries");
              },
            };
          },
        };
      },
    };

    const summary = await readPortfolioAnalytics(brokenDb, "pf_1", "7d", new Date("2026-12-23T00:00:00Z"));
    expect(summary.dailySeries).toHaveLength(7);
    expect(summary.totalViews).toBe(0);
    expect(summary.viewsDeltaPct).toBeNull();
    expect(summary.totalInquiries).toBe(0);

    // recordPortfolioView must never throw on missing table
    const req = new Request("https://monogram-cv.pages.dev/p/jane", {
      headers: { "user-agent": "Mozilla/5.0" },
    });
    await expect(
      recordPortfolioView(brokenDb, "pf_1", req, "monogram-cv.pages.dev"),
    ).resolves.toBeUndefined();
  });

  it("skips bots/prefetch and parses external referrers cleanly", () => {
    expect(parseAnalyticsRange("30d")).toBe("30d");
    expect(parseAnalyticsRange("invalid")).toBe("14d");

    const botReq = new Request("https://example.com/", {
      headers: { "user-agent": "Googlebot/2.1" },
    });
    expect(shouldSkipViewTracking(botReq)).toBe(true);

    const prefetchReq = new Request("https://example.com/", {
      headers: { "user-agent": "Mozilla/5.0", "sec-purpose": "prefetch" },
    });
    expect(shouldSkipViewTracking(prefetchReq)).toBe(true);

    const humanReq = new Request("https://monogram-cv.pages.dev/p/jane", {
      headers: {
        "user-agent": "Mozilla/5.0",
        referer: "https://www.linkedin.com/in/someone",
      },
    });
    expect(shouldSkipViewTracking(humanReq)).toBe(false);
    expect(extractReferrerHost(humanReq, "monogram-cv.pages.dev")).toBe("linkedin.com");

    const selfRef = new Request("https://monogram-cv.pages.dev/p/jane", {
      headers: { referer: "https://monogram-cv.pages.dev/dashboard" },
    });
    expect(extractReferrerHost(selfRef, "monogram-cv.pages.dev")).toBeNull();
  });
});

describe("Slice 2 Dashboard components SSR & zero billing/Pro leaks", () => {
  it("computes the 5-step launch completeness checklist accurately", () => {
    const profile = makeValidProfile({
      about: { enabled: true, bio: "Short" },
      work: { enabled: true, items: makeWorkItems(1) },
      seo: undefined,
    });
    const items = computeLaunchChecklist(profile, false);
    expect(items).toHaveLength(5);
    expect(items.find((i) => i.id === "portrait")?.done).toBe(true);
    expect(items.find((i) => i.id === "bio")?.done).toBe(false);
    expect(items.find((i) => i.id === "work")?.done).toBe(false);
    expect(items.find((i) => i.id === "seo")?.done).toBe(false);
    expect(items.find((i) => i.id === "publish")?.done).toBe(false);
  });

  it("renders DashboardOverview with live miniature preview, checklist, and zero billing copy", () => {
    const html = render(
      <DashboardOverview
        profile={makeValidProfile()}
        slug="jane-doe"
        appHost="monogram-cv.pages.dev"
        liveUrl="https://monogram-cv.pages.dev/p/jane-doe"
        isPublished={true}
        onCopyUrl={noop}
        copied={false}
        onOpenQr={noop}
        onNavigateTab={noop}
      />,
    );
    expect(html).toContain("Open Visual Editor");
    expect(html).toContain("Launch checklist");
    expect(html).toContain("30-Day Views");
    expect(html).toContain("Share &amp; QR");
    expect(html).not.toContain("Upgrade to Pro");
    expect(html).not.toContain("Subscription");
  });

  it("renders ThemeGallery with all 9 themes using real profile data and zero Pro locks", () => {
    const profile = makeValidProfile();
    const html = render(
      <ThemeGallery profile={profile} onApplyTheme={async () => undefined} />,
    );
    for (const name of [
      "Aurelia",
      "Meridian",
      "Monograph",
      "Nocturne",
      "Folio",
      "Salon",
      "Dossier",
      "Kinetic",
      "Signal",
    ]) {
      expect(html).toContain(name);
    }
    expect(html).toContain("Jane Doe");
    expect(html).not.toContain("Upgrade to Pro");
    expect(html).not.toContain("Pro only");
  });

  it("renders AnalyticsSeoPanel with SVG chart and Google + 1.91:1 OpenGraph previews", () => {
    const html = render(
      <AnalyticsSeoPanel
        profile={makeValidProfile()}
        slug="jane-doe"
        appHost="monogram-cv.pages.dev"
        isPublished={false}
        onSaveSeo={async () => undefined}
      />,
    );
    expect(html).toContain("First-party analytics");
    expect(html).toContain("Google Search Preview");
    expect(html).toContain("SEO &amp; OpenGraph preview");
    expect(html).toContain("<svg");
  });

  it("renders OnboardingFlow with zero Pro-lock badges or coming-soon locks", () => {
    const html = render(
      <OnboardingFlow
        open={true}
        plan="free"
        user={{ name: "Jane Doe", email: "jane@example.com" }}
        onClose={noop}
        onCreated={noop}
      />,
    );
    expect(html).not.toContain("Pro — coming soon");
    expect(html).not.toContain("Free themes are ready now");
  });

  it("exposes exactly 7 clean tabs in DashboardApp with zero Subscription/Billing UI", () => {
    expect(DASHBOARD_TABS).toHaveLength(7);
    const html = render(<DashboardApp appHost="monogram-cv.pages.dev" authenticated={true} />);
    expect(html).not.toContain("Subscription");
    expect(html).not.toContain("Upgrade to Pro");
  });
});

describe("GET /api/analytics auth & user scoping", () => {
  it("marks /api/analytics as a protected app route in middleware", () => {
    expect(isProtectedAppRoute("/api/analytics")).toBe(true);
    expect(
      decideProtectedAppAccess({ pathname: "/api/analytics", userId: null }),
    ).toEqual({ kind: "unauthorized" });
    expect(
      decideProtectedAppAccess({ pathname: "/api/analytics", userId: "user_1" }),
    ).toEqual({ kind: "allow" });
  });

  it("returns 401 when unauthenticated", async () => {
    const res = await getAnalyticsRoute({
      url: new URL("https://monogram-cv.pages.dev/api/analytics?range=30d"),
      locals: {},
    } as unknown as Parameters<typeof getAnalyticsRoute>[0]);
    expect(res.status).toBe(401);
  });

  it("scopes analytics queries strictly to auth.userId portfolio", async () => {
    const boundQueries: Array<{ sql: string; params: unknown[] }> = [];
    const fakeD1 = {
      prepare(sql: string) {
        return {
          bind(...params: unknown[]) {
            boundQueries.push({ sql, params });
            const isPortfolioLookup = sql.includes("portfolios");
            const isViewsLookup = sql.includes("portfolio_daily_views");
            const isInquiriesLookup = sql.includes("inquiries");
            return {
              async raw() {
                if (isPortfolioLookup) {
                  // Drizzle D1 select() calls .raw() for rows
                  return [];
                }
                return [];
              },
              async all() {
                if (isPortfolioLookup) {
                  return {
                    results: [
                      {
                        id: "pf_owner_1",
                        user_id: "user_owner",
                        slug: "owner-slug",
                        theme_id: "aurelia",
                        draft_json: JSON.stringify(makeValidProfile()),
                        published_json: null,
                        is_published: 0,
                        published_at: null,
                        created_at: 1700000000,
                        updated_at: 1700000000,
                      },
                    ],
                  };
                }
                if (isViewsLookup) {
                  return {
                    results: [
                      { day: new Date().toISOString().slice(0, 10), views: 12, top_referrer: "x.com" },
                    ],
                  };
                }
                return { results: [] };
              },
              async first() {
                if (isInquiriesLookup) return { total: 3, unread: 1 };
                return null;
              },
              async run() {
                return { success: true };
              },
            };
          },
        };
      },
    };

    const res = await getAnalyticsRoute({
      url: new URL("https://monogram-cv.pages.dev/api/analytics?range=30d"),
      locals: {
        user: { id: "user_owner", name: "Owner", email: "owner@example.com" },
        runtime: { env: { DB: fakeD1 } },
      },
    } as unknown as Parameters<typeof getAnalyticsRoute>[0]);

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      range: string;
      totalViews: number;
      dailySeries: unknown[];
    };
    expect(body.range).toBe("30d");
    expect(body.dailySeries).toHaveLength(30);
    // Verify the portfolio query was strictly bound to auth.userId ("user_owner")
    const portfolioQuery = boundQueries.find((q) => q.sql.includes("portfolios"));
    expect(portfolioQuery).toBeDefined();
    expect(portfolioQuery?.params).toContain("user_owner");
  });
});

describe("DashboardApp live unread inquiries badge refresh", () => {
  it("refreshes on mount, window focus, visible visibilitychange, and 30s polling, and cleans up on unmount", async () => {
    vi.useFakeTimers();
    try {
      const winListeners = new Map<string, Set<EventListener>>();
      const docListeners = new Map<string, Set<EventListener>>();
      let visibilityState: DocumentVisibilityState = "visible";

      const win = {
        addEventListener(type: string, fn: EventListener) {
          if (!winListeners.has(type)) winListeners.set(type, new Set());
          winListeners.get(type)!.add(fn);
        },
        removeEventListener(type: string, fn: EventListener) {
          winListeners.get(type)?.delete(fn);
        },
        setInterval: (fn: TimerHandler, ms?: number) => setInterval(fn, ms),
        clearInterval: (id: ReturnType<typeof setInterval>) => clearInterval(id),
      };
      const doc = {
        get visibilityState() {
          return visibilityState;
        },
        addEventListener(type: string, fn: EventListener) {
          if (!docListeners.has(type)) docListeners.set(type, new Set());
          docListeners.get(type)!.add(fn);
        },
        removeEventListener(type: string, fn: EventListener) {
          docListeners.get(type)?.delete(fn);
        },
      };

      let unreadCount = 0;
      const fetchSpy = vi.fn(async () => ({
        ok: true,
        json: async () => ({
          inquiries: Array.from({ length: unreadCount }, () => ({ status: "unread" })),
        }),
      }));
      const seenCounts: number[] = [];

      const flush = async () => {
        for (let i = 0; i < 6; i += 1) await Promise.resolve();
      };

      const stop = subscribeUnreadInquiriesRefresh({
        fetchImpl: fetchSpy as unknown as typeof fetch,
        win: win as unknown as Window,
        doc: doc as unknown as Document,
        onCount: (n) => seenCounts.push(n),
      });
      await flush();
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(seenCounts).toEqual([0]);

      // Window focus triggers refresh after dedupe cooldown
      unreadCount = 1;
      await vi.advanceTimersByTimeAsync(600);
      for (const fn of winListeners.get("focus") ?? []) fn(new Event("focus"));
      await flush();
      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(seenCounts).toEqual([0, 1]);

      // Hidden stops polling and skips refetch
      visibilityState = "hidden";
      for (const fn of docListeners.get("visibilitychange") ?? []) fn(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(UNREAD_INQUIRIES_POLL_MS * 2);
      expect(fetchSpy).toHaveBeenCalledTimes(2);

      // Returning visible refetches and resumes 30s polling
      unreadCount = 2;
      visibilityState = "visible";
      for (const fn of docListeners.get("visibilitychange") ?? []) fn(new Event("visibilitychange"));
      await flush();
      expect(fetchSpy).toHaveBeenCalledTimes(3);
      expect(seenCounts).toEqual([0, 1, 2]);

      unreadCount = 3;
      await vi.advanceTimersByTimeAsync(UNREAD_INQUIRIES_POLL_MS);
      await flush();
      expect(fetchSpy).toHaveBeenCalledTimes(4);
      expect(seenCounts).toEqual([0, 1, 2, 3]);

      // Cleanup removes listeners and clears polling interval
      stop();
      expect(winListeners.get("focus")?.size ?? 0).toBe(0);
      expect(docListeners.get("visibilitychange")?.size ?? 0).toBe(0);
      await vi.advanceTimersByTimeAsync(UNREAD_INQUIRIES_POLL_MS * 2);
      expect(fetchSpy).toHaveBeenCalledTimes(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it("ignores stale in-flight responses when local onUnreadChange updates the epoch", async () => {
    let epoch = 0;
    let resolveStale!: (value: unknown) => void;
    const seenCounts: number[] = [];

    const fetchSpy = vi.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise((resolve) => {
          resolveStale = () => resolve({
            ok: true,
            json: async () => ({
              inquiries: [{ status: "unread" }, { status: "unread" }, { status: "unread" }],
            }),
          });
          void init?.signal;
        }),
    );

    const stop = subscribeUnreadInquiriesRefresh({
      fetchImpl: fetchSpy as unknown as typeof fetch,
      getEpoch: () => epoch,
      onCount: (n) => seenCounts.push(n),
    });

    // Simulate DashboardInquiries updating live count while fetch is still in flight
    epoch += 1;
    resolveStale(undefined);
    await Promise.resolve();
    await Promise.resolve();
    expect(seenCounts).toEqual([]);
    stop();
  });
});
