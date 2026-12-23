export type AnalyticsRange = "7d" | "14d" | "30d";

export interface DailyViewRow {
  day: string; // YYYY-MM-DD (UTC)
  views: number;
  topReferrer?: string | null;
}

export interface AnalyticsSummary {
  range: AnalyticsRange;
  totalViews: number;
  viewsDeltaPct: number | null;
  dailySeries: Array<{ day: string; views: number }>;
  topReferrers: Array<{ referrer: string; views: number }>;
  totalInquiries: number;
  unreadInquiries: number;
}

export function parseAnalyticsRange(raw: string | null | undefined): AnalyticsRange {
  if (raw === "7d" || raw === "14d" || raw === "30d") return raw;
  return "14d";
}

function rangeDays(range: AnalyticsRange): number {
  if (range === "7d") return 7;
  if (range === "30d") return 30;
  return 14;
}

function utcDayString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Pure aggregation for first-party daily view buckets + inquiry counts.
 * Zero-fills missing days, never emits NaN, and handles empty tables cleanly.
 */
export function aggregateAnalytics(
  rows: ReadonlyArray<DailyViewRow>,
  inquiries: { total: number; unread: number },
  range: AnalyticsRange = "14d",
  now: Date = new Date(),
): AnalyticsSummary {
  const days = rangeDays(range);
  const byDay = new Map<string, { views: number; topReferrer: string | null }>();
  for (const row of rows) {
    const cleanViews = Number.isFinite(row.views) ? Math.max(0, Math.floor(row.views)) : 0;
    const prev = byDay.get(row.day);
    byDay.set(row.day, {
      views: (prev?.views ?? 0) + cleanViews,
      topReferrer: row.topReferrer?.trim() || prev?.topReferrer || null,
    });
  }

  const dailySeries: Array<{ day: string; views: number }> = [];
  const referrerTotals = new Map<string, number>();
  let totalViews = 0;

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const key = utcDayString(d);
    const entry = byDay.get(key);
    const count = entry?.views ?? 0;
    dailySeries.push({ day: key, views: count });
    totalViews += count;
    if (count > 0 && entry?.topReferrer) {
      referrerTotals.set(
        entry.topReferrer,
        (referrerTotals.get(entry.topReferrer) ?? 0) + count,
      );
    }
  }

  // Previous window for delta %
  let prevWindowViews = 0;
  for (let i = days * 2 - 1; i >= days; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const entry = byDay.get(utcDayString(d));
    prevWindowViews += entry?.views ?? 0;
  }

  const viewsDeltaPct =
    prevWindowViews > 0
      ? Math.round(((totalViews - prevWindowViews) / prevWindowViews) * 100)
      : null;

  const topReferrers = [...referrerTotals.entries()]
    .map(([referrer, views]) => ({ referrer, views }))
    .sort((a, b) => b.views - a.views || a.referrer.localeCompare(b.referrer))
    .slice(0, 5);

  return {
    range,
    totalViews,
    viewsDeltaPct,
    dailySeries,
    topReferrers,
    totalInquiries: Math.max(0, Math.floor(inquiries.total || 0)),
    unreadInquiries: Math.max(0, Math.floor(inquiries.unread || 0)),
  };
}

const BOT_UA_RE =
  /bot|crawler|spider|slurp|facebookexternalhit|twitterbot|discordbot|linkedinbot|whatsapp|telegrambot|headless|lighthouse|curl|wget/i;

export function shouldSkipViewTracking(request: Request): boolean {
  if (request.method !== "GET") return true;
  const purpose = (
    request.headers.get("sec-purpose") ||
    request.headers.get("purpose") ||
    ""
  ).toLowerCase();
  if (purpose.includes("prefetch") || purpose.includes("preview")) return true;
  const ua = request.headers.get("user-agent") || "";
  if (!ua || BOT_UA_RE.test(ua)) return true;
  return false;
}

export function extractReferrerHost(request: Request, ownHost: string): string | null {
  const raw = request.headers.get("referer")?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const own = ownHost.toLowerCase().replace(/^www\./, "").replace(/:\d+$/, "");
    if (!host || host === own) return null;
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

export interface D1Like {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      run(): Promise<unknown>;
      all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
      first<T = Record<string, unknown>>(): Promise<T | null>;
    };
  };
}

/**
 * Fire-and-forget view increment for tenant page renders.
 * Never throws if D1 is unavailable or the table has not been migrated yet.
 */
export async function recordPortfolioView(
  d1: D1Like | undefined,
  portfolioId: string,
  request: Request,
  ownHost: string,
  now: Date = new Date(),
): Promise<void> {
  if (!d1 || !portfolioId || shouldSkipViewTracking(request)) return;
  const day = utcDayString(now);
  const referrer = extractReferrerHost(request, ownHost);
  const updatedAt = Math.floor(now.getTime() / 1000);
  try {
    await d1
      .prepare(
        `INSERT INTO portfolio_daily_views (portfolio_id, day, views, top_referrer, updated_at)
         VALUES (?1, ?2, 1, ?3, ?4)
         ON CONFLICT(portfolio_id, day) DO UPDATE SET
           views = views + 1,
           top_referrer = COALESCE(excluded.top_referrer, portfolio_daily_views.top_referrer),
           updated_at = excluded.updated_at`,
      )
      .bind(portfolioId, day, referrer, updatedAt)
      .run();
  } catch {
    // Graceful no-op when migration 0004 has not run yet
  }
}

/**
 * Read daily view buckets + inquiry totals from D1 with graceful empty fallback.
 */
export async function readPortfolioAnalytics(
  d1: D1Like | undefined,
  portfolioId: string,
  range: AnalyticsRange = "14d",
  now: Date = new Date(),
): Promise<AnalyticsSummary> {
  const days = rangeDays(range);
  const lookbackStart = utcDayString(
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days * 2))),
  );

  let rows: DailyViewRow[] = [];
  if (d1) {
    try {
      const res = await d1
        .prepare(
          `SELECT day, views, top_referrer AS topReferrer
           FROM portfolio_daily_views
           WHERE portfolio_id = ?1 AND day >= ?2
           ORDER BY day ASC`,
        )
        .bind(portfolioId, lookbackStart)
        .all<DailyViewRow>();
      rows = res.results ?? [];
    } catch {
      rows = [];
    }
  }

  let totalInquiries = 0;
  let unreadInquiries = 0;
  if (d1) {
    try {
      const counts = await d1
        .prepare(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN status = 'unread' THEN 1 ELSE 0 END) AS unread
           FROM inquiries
           WHERE portfolio_id = ?1`,
        )
        .bind(portfolioId)
        .first<{ total?: number; unread?: number }>();
      totalInquiries = Number(counts?.total ?? 0);
      unreadInquiries = Number(counts?.unread ?? 0);
    } catch {
      totalInquiries = 0;
      unreadInquiries = 0;
    }
  }

  return aggregateAnalytics(
    rows,
    { total: totalInquiries, unread: unreadInquiries },
    range,
    now,
  );
}
