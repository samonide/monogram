import { useEffect, useRef, useState } from "preact/hooks";
import type { PortfolioSchemaV1 as PortfolioProfile } from "../../lib/schema/portfolio";
import type { AnalyticsRange, AnalyticsSummary } from "../../lib/api/analytics-service";
import { buildPortfolioPath } from "../../lib/routing/host";
import { compressThumbnailToWebp } from "../../lib/media/client-webp";
import { uploadWebpBlob } from "../../lib/media/upload-webp";

export interface AnalyticsSeoPanelProps {
  profile: PortfolioProfile;
  slug: string;
  appHost: string;
  isPublished: boolean;
  onSaveSeo: (seo: PortfolioProfile["seo"]) => Promise<void>;
}

export function AnalyticsSeoPanel({
  profile,
  slug,
  appHost,
  isPublished,
  onSaveSeo,
}: AnalyticsSeoPanelProps) {
  const [range, setRange] = useState<AnalyticsRange>("14d");
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [seoTitle, setSeoTitle] = useState(profile.seo?.title ?? "");
  const [seoDesc, setSeoDesc] = useState(profile.seo?.description ?? "");
  const [ogImageUrl, setOgImageUrl] = useState(profile.seo?.ogImageUrl ?? "");
  const [noIndex, setNoIndex] = useState(profile.seo?.noIndex === true);
  const [savingSeo, setSavingSeo] = useState(false);
  const [uploadingOg, setUploadingOg] = useState(false);
  const [seoNotice, setSeoNotice] = useState<string | null>(null);
  const [seoError, setSeoError] = useState<string | null>(null);
  const ogFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setLoadingAnalytics(true);
    setAnalyticsError(null);
    void fetch(`/api/analytics?range=${range}`, { credentials: "same-origin" })
      .then(async (r) => {
        if (!r.ok) throw new Error(`Could not load analytics (${r.status}).`);
        return (await r.json()) as AnalyticsSummary;
      })
      .then((data) => {
        if (active) setAnalytics(data);
      })
      .catch((err) => {
        if (active) {
          setAnalyticsError(
            err instanceof Error ? err.message : "Could not load analytics data.",
          );
        }
      })
      .finally(() => {
        if (active) setLoadingAnalytics(false);
      });
    return () => {
      active = false;
    };
  }, [range, reloadTick]);

  const series = analytics?.dailySeries ?? [];
  const maxViews = Math.max(1, ...series.map((d) => d.views));

  const previewTitle =
    seoTitle.trim() || `${profile.identity.fullName} - ${profile.identity.headline}`;
  const previewDesc = seoDesc.trim() || profile.identity.headline;
  const previewImg =
    ogImageUrl.trim() ||
    (profile.identity.avatar.mode === "image" ? profile.identity.avatar.imageUrl : undefined);
  const displayUrl = `${appHost}${buildPortfolioPath(slug || "your-name")}`;

  const handleUploadOg = async (file: File) => {
    setUploadingOg(true);
    setSeoError(null);
    try {
      const { blob } = await compressThumbnailToWebp(file);
      const url = await uploadWebpBlob(blob, "project", "seo-og-image");
      setOgImageUrl(url);
    } catch (err) {
      setSeoError(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setUploadingOg(false);
    }
  };

  const handleSaveSeo = async () => {
    setSavingSeo(true);
    setSeoError(null);
    setSeoNotice(null);
    try {
      const nextSeo: PortfolioProfile["seo"] = {
        title: seoTitle.trim() || undefined,
        description: seoDesc.trim() || undefined,
        ogImageUrl: ogImageUrl.trim() || undefined,
        noIndex: noIndex ? true : undefined,
      };
      await onSaveSeo(
        nextSeo.title || nextSeo.description || nextSeo.ogImageUrl || nextSeo.noIndex
          ? nextSeo
          : undefined,
      );
      setSeoNotice("SEO and social preview settings saved to your draft.");
    } catch (err) {
      setSeoError(err instanceof Error ? err.message : "Could not save SEO settings.");
    } finally {
      setSavingSeo(false);
    }
  };

  return (
    <div class="space-y-6">
      {/* First-Party Analytics Card */}
      <section class="rounded-2xl border border-[#E7E1D8] bg-white p-5 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p class="font-mono text-[11px] uppercase tracking-wider text-[#6F665D]">
              First-party analytics
            </p>
            <h1 class="mk-display mt-1 text-2xl font-bold text-[#1A1714]">
              Page views &amp; inquiries
            </h1>
          </div>
          <div class="inline-flex rounded-full border border-[#E7E1D8] bg-[#FAF8F5] p-1" role="group" aria-label="Analytics range">
            {(["7d", "14d", "30d"] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={range === r}
                onClick={() => setRange(r)}
                class={`rounded-full px-3 py-1 font-mono text-xs font-medium transition ${
                  range === r ? "bg-[#1A1714] text-white" : "text-[#57534E] hover:text-[#1A1714]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {analyticsError && (
          <div
            role="alert"
            class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
          >
            <span>{analyticsError}</span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReloadTick((n) => n + 1)}
                class="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-[#B91C1C] hover:bg-red-50"
              >
                Retry
              </button>
              <button
                type="button"
                aria-label="Dismiss analytics error"
                onClick={() => setAnalyticsError(null)}
                class="rounded-lg px-2 py-1 text-xs font-semibold text-[#B91C1C] hover:bg-red-100"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {!isPublished && (
          <div class="mt-4 rounded-xl border border-[#E7E1D8] bg-[#FAF8F5] px-4 py-3 text-sm text-[#57534E]">
            Publish your page to start tracking privacy-friendly views. No cookies or third-party scripts are used.
          </div>
        )}

        <div class="mt-4 grid gap-4 sm:grid-cols-3">
          <div class="rounded-xl border border-[#E7E1D8] bg-[#FAF8F5] p-4">
            <p class="font-mono text-[11px] uppercase text-[#6F665D]">Views ({range})</p>
            <p class="mt-1 font-mono text-2xl font-semibold text-[#1A1714]">
              {loadingAnalytics ? "..." : (analytics?.totalViews ?? 0).toLocaleString()}
            </p>
            {analytics?.viewsDeltaPct !== null && analytics?.viewsDeltaPct !== undefined && (
              <p class="mt-0.5 font-mono text-xs text-[#57534E]">
                {analytics.viewsDeltaPct >= 0 ? "+" : ""}
                {analytics.viewsDeltaPct}% vs prior {range}
              </p>
            )}
          </div>
          <div class="rounded-xl border border-[#E7E1D8] bg-[#FAF8F5] p-4">
            <p class="font-mono text-[11px] uppercase text-[#6F665D]">Total inquiries</p>
            <p class="mt-1 font-mono text-2xl font-semibold text-[#1A1714]">
              {analytics?.totalInquiries ?? 0}
            </p>
          </div>
          <div class="rounded-xl border border-[#E7E1D8] bg-[#FAF8F5] p-4">
            <p class="font-mono text-[11px] uppercase text-[#6F665D]">Unread inquiries</p>
            <p class="mt-1 font-mono text-2xl font-semibold text-[#9F1D2C]">
              {analytics?.unreadInquiries ?? 0}
            </p>
          </div>
        </div>

        {/* Inline Preact SVG bar chart */}
        <div class="mt-5">
          <div class="flex items-center justify-between text-xs text-[#6F665D] font-mono mb-2">
            <span>Daily views</span>
            <span>Peak: {analytics && analytics.totalViews > 0 ? maxViews : 0}</span>
          </div>
          <div class="rounded-xl border border-[#E7E1D8] bg-[#FAF8F5] p-4">
            <svg
              viewBox="0 0 600 140"
              class="h-36 w-full overflow-visible"
              role="img"
              aria-label={`Daily views over the last ${range}`}
            >
              <line x1="0" y1="120" x2="600" y2="120" stroke="#D6CEC2" stroke-width="1" />
              {series.length > 0 ? (
                series.map((pt, idx) => {
                  const slot = 600 / series.length;
                  const barW = Math.max(4, slot * 0.62);
                  const h = pt.views > 0 ? Math.max(4, Math.round((pt.views / maxViews) * 104)) : 2;
                  const x = idx * slot + (slot - barW) / 2;
                  const y = 120 - h;
                  return (
                    <g key={pt.day}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx="3"
                        fill={pt.views > 0 ? "#9F1D2C" : "#E7E1D8"}
                      >
                        <title>{`${pt.day}: ${pt.views} views`}</title>
                      </rect>
                    </g>
                  );
                })
              ) : (
                <text x="300" y="72" text-anchor="middle" fill="#6F665D" font-size="12">
                  No view data yet
                </text>
              )}
            </svg>
            {series.length > 0 && (
              <div class="mt-1 flex justify-between font-mono text-[10.5px] text-[#6F665D]">
                <span>{series[0]?.day}</span>
                <span>{series[Math.floor(series.length / 2)]?.day}</span>
                <span>{series[series.length - 1]?.day}</span>
              </div>
            )}
          </div>
        </div>

        {/* Top referrers */}
        <div class="mt-5">
          <h2 class="text-sm font-semibold text-[#1A1714]">Top referrers</h2>
          {analytics && analytics.topReferrers.length > 0 ? (
            <ul class="mt-2 divide-y divide-[#E7E1D8] rounded-xl border border-[#E7E1D8]">
              {analytics.topReferrers.map((ref) => (
                <li key={ref.referrer} class="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span class="font-mono text-xs text-[#1A1714]">{ref.referrer}</span>
                  <span class="font-mono text-xs text-[#57534E]">{ref.views}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p class="mt-2 text-xs text-[#6F665D]">
              No external referrers recorded yet. Direct visits and shared links will appear here.
            </p>
          )}
        </div>
      </section>

      {/* SEO & Live OpenGraph Editor */}
      <section class="rounded-2xl border border-[#E7E1D8] bg-white p-5 sm:p-6">
        <p class="font-mono text-[11px] uppercase tracking-wider text-[#6F665D]">
          Search &amp; Social
        </p>
        <h2 class="mk-display mt-1 text-2xl font-bold text-[#1A1714]">
          SEO &amp; OpenGraph preview
        </h2>

        {seoNotice && (
          <div role="status" class="mt-3 rounded-xl border border-emerald-200 bg-[#ECFDF5] px-4 py-2.5 text-sm text-[#047857]">
            {seoNotice}
          </div>
        )}
        {seoError && (
          <div role="alert" class="mt-3 rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">
            {seoError}
          </div>
        )}

        <div class="mt-5 grid gap-6 lg:grid-cols-2">
          {/* Left: Form */}
          <div class="space-y-4">
            <label class="block">
              <span class="flex items-center justify-between text-xs font-semibold text-[#57534E]">
                <span>SEO Title</span>
                <span class={`font-mono ${seoTitle.length > 60 ? "text-[#9A4D0A]" : "text-[#6F665D]"}`}>
                  {seoTitle.length}/60
                </span>
              </span>
              <input
                type="text"
                value={seoTitle}
                placeholder={previewTitle}
                onInput={(e) => setSeoTitle((e.currentTarget as HTMLInputElement).value)}
                class="mt-1.5 w-full rounded-xl border border-[#D6CEC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1A1714] focus:border-[#1A1714] focus:outline-none"
              />
            </label>

            <label class="block">
              <span class="flex items-center justify-between text-xs font-semibold text-[#57534E]">
                <span>Meta Description</span>
                <span class={`font-mono ${seoDesc.length > 160 ? "text-[#9A4D0A]" : "text-[#6F665D]"}`}>
                  {seoDesc.length}/160
                </span>
              </span>
              <textarea
                rows={3}
                value={seoDesc}
                placeholder={previewDesc}
                onInput={(e) => setSeoDesc((e.currentTarget as HTMLTextAreaElement).value)}
                class="mt-1.5 w-full rounded-xl border border-[#D6CEC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1A1714] focus:border-[#1A1714] focus:outline-none"
              />
            </label>

            <div>
              <label class="block text-xs font-semibold text-[#57534E]" for="dash-seo-og">
                Social OG Image (1.91:1)
              </label>
              <div class="mt-1.5 flex gap-2">
                <input
                  id="dash-seo-og"
                  type="url"
                  value={ogImageUrl}
                  placeholder="https://..."
                  onInput={(e) => setOgImageUrl((e.currentTarget as HTMLInputElement).value)}
                  class="min-w-0 flex-1 rounded-xl border border-[#D6CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#1A1714] focus:border-[#1A1714] focus:outline-none"
                />
                <input
                  ref={ogFileRef}
                  type="file"
                  accept="image/*"
                  class="hidden"
                  onChange={(e) => {
                    const f = (e.currentTarget as HTMLInputElement).files?.[0];
                    if (f) void handleUploadOg(f);
                    (e.currentTarget as HTMLInputElement).value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingOg}
                  onClick={() => ogFileRef.current?.click()}
                  class="rounded-xl border border-[#D6CEC2] bg-white px-3.5 py-2 text-xs font-semibold text-[#1A1714] hover:bg-[#F6F2EC] disabled:opacity-40"
                >
                  {uploadingOg ? "Uploading..." : "Upload WebP"}
                </button>
              </div>
            </div>

            <label class="flex items-center justify-between gap-3 rounded-xl border border-[#E7E1D8] bg-[#FAF8F5] px-3.5 py-2.5 cursor-pointer">
              <span class="text-xs font-medium text-[#1A1714]">
                Hide from search engines (noindex)
              </span>
              <input
                type="checkbox"
                checked={noIndex}
                onChange={(e) => setNoIndex((e.currentTarget as HTMLInputElement).checked)}
              />
            </label>

            <button
              type="button"
              disabled={savingSeo}
              onClick={() => void handleSaveSeo()}
              class="inline-flex min-h-[42px] items-center justify-center rounded-full bg-[#9F1D2C] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#7F1522] disabled:opacity-40"
            >
              {savingSeo ? "Saving..." : "Save SEO settings"}
            </button>
          </div>

          {/* Right: Live Google Snippet + 1.91:1 OpenGraph Card */}
          <div class="space-y-4">
            <div class="rounded-xl border border-[#E7E1D8] bg-[#FAF8F5] p-4">
              <p class="font-mono text-[10.5px] uppercase tracking-wider text-[#6F665D]">
                Google Search Preview
              </p>
              <p class="mt-2 truncate font-mono text-xs text-[#57534E]">https://{displayUrl}</p>
              <p class="mt-0.5 text-base font-semibold text-[#1A0DAB]">{previewTitle}</p>
              <p class="mt-1 line-clamp-2 text-xs text-[#57534E]">{previewDesc}</p>
            </div>

            <div class="overflow-hidden rounded-xl border border-[#E7E1D8] bg-[#FAF8F5]">
              <div class="aspect-[1.91/1] w-full bg-[#18181B] flex items-center justify-center overflow-hidden">
                {previewImg ? (
                  <img src={previewImg} alt="OpenGraph preview" class="h-full w-full object-cover" />
                ) : (
                  <span class="mk-display text-4xl font-semibold text-[#F4F4F5]">
                    {profile.identity.avatar.initials}
                  </span>
                )}
              </div>
              <div class="p-3.5">
                <p class="font-mono text-[10.5px] uppercase text-[#6F665D]">{displayUrl}</p>
                <p class="mt-0.5 text-sm font-bold text-[#1A1714]">{previewTitle}</p>
                <p class="mt-0.5 line-clamp-2 text-xs text-[#57534E]">{previewDesc}</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
