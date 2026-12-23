import type { APIRoute } from "astro";
import { getAppHost } from "../lib/api/runtime";
import { validateSlug } from "../lib/schema/portfolio";

export const prerender = false;

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function toIsoDate(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = value < 1e11 ? value * 1000 : value;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  if (typeof value === "string" && value.trim()) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  return null;
}

interface SitemapRow {
  slug?: string;
  published_json?: string | null;
  updated_at?: string | number | null;
}

interface SitemapD1Like {
  prepare(sql: string): {
    all<T>(): Promise<{ results?: T[] }>;
  };
}

export const GET: APIRoute = async ({ locals }) => {
  const runtimeEnv = (
    locals as App.Locals & { runtime?: { env?: Partial<Env> } }
  ).runtime?.env;
  const appHost = getAppHost(runtimeEnv ?? {});
  const urls: Array<{ loc: string; lastmod?: string }> = [
    { loc: `https://${appHost}/` },
    { loc: `https://${appHost}/wizard` },
  ];

  const db = runtimeEnv?.DB as unknown as SitemapD1Like | undefined;
  if (db && typeof db.prepare === "function") {
    try {
      const result = await db
        .prepare(
          "SELECT slug, published_json, updated_at FROM portfolios WHERE is_published = 1 ORDER BY updated_at DESC LIMIT 1000",
        )
        .all<SitemapRow>();
      for (const row of result?.results ?? []) {
        if (!row.slug) continue;
        const checked = validateSlug(row.slug);
        if (!checked.ok) continue;
        if (typeof row.published_json === "string" && row.published_json) {
          try {
            const parsed = JSON.parse(row.published_json) as { seo?: { noIndex?: boolean } };
            if (parsed?.seo?.noIndex === true) continue;
          } catch {
            // Skip malformed JSON only for noIndex detection.
          }
        }
        const lastmod = toIsoDate(row.updated_at) ?? undefined;
        urls.push({
          loc: `https://${appHost}/p/${encodeURIComponent(checked.slug)}`,
          lastmod,
        });
      }
    } catch {
      // Missing D1 table or transient error: serve static app URLs cleanly.
    }
  }

  const xmlEntries = urls
    .map((entry) => {
      const mod = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : "";
      return `  <url><loc>${escapeXml(entry.loc)}</loc>${mod}</url>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlEntries}\n</urlset>\n`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
