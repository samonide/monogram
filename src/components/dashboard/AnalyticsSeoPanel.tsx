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
  onDirtyChange?: (dirty: boolean) => void;
}

export function AnalyticsSeoPanel({
  profile,
  slug,
  appHost,
  isPublished,
  onSaveSeo,
  onDirtyChange,
}: AnalyticsSeoPanelProps) {
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [seoTitle, setSeoTitle] = useState(profile.seo?.title ?? "");
  const [seoDesc, setSeoDesc] = useState(profile.seo?.description ?? "");
  const [ogImageUrl, setOgImageUrl] = useState(profile.seo?.ogImageUrl ?? "");
  const [noIndex, setNoIndex] = useState(profile.seo?.noIndex === true);
  const [savedSeo, setSavedSeo] = useState({
    title: profile.seo?.title ?? "",
    desc: profile.seo?.description ?? "",
    ogImageUrl: profile.seo?.ogImageUrl ?? "",
    noIndex: profile.seo?.noIndex === true,
  });
  const [savingSeo, setSavingSeo] = useState(false);
  const [uploadingOg, setUploadingOg] = useState(false);
  const [seoNotice, setSeoNotice] = useState<string | null>(null);
  const [seoError, setSeoError] = useState<string | null>(null);
  const ogFileRef = useRef<HTMLInputElement>(null);

  const seoDirty =
    seoTitle !== savedSeo.title ||
    seoDesc !== savedSeo.desc ||
    ogImageUrl !== savedSeo.ogImageUrl ||
    noIndex !== savedSeo.noIndex;

  useEffect(() => {
    onDirtyChange?.(seoDirty);
  }, [seoDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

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
      setSavedSeo({
        title: seoTitle.trim(),
        desc: seoDesc.trim(),
        ogImageUrl: ogImageUrl.trim(),
        noIndex,
      });
      setSeoTitle(seoTitle.trim());
      setSeoDesc(seoDesc.trim());
      setOgImageUrl(ogImageUrl.trim());
      setSeoNotice("SEO and social preview settings saved to your draft.");
    } catch (err) {
      setSeoError(err instanceof Error ? err.message : "Could not save SEO settings.");
    } finally {
      setSavingSeo(false);
    }
  };

  return (
    <div class="space-y-5">
      {/* Header Row */}
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
        <div>
          <h1 class="text-[20px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
            Analytics &amp; SEO
          </h1>
          <p class="mt-0.5 text-[13px] text-[#A1A1AA]">
            First-party analytics, search metadata, and OpenGraph social card.
          </p>
        </div>
        <div
          class="inline-flex rounded-[8px] border border-white/[0.08] bg-[#131316] p-0.5"
          role="group"
          aria-label="Analytics range"
        >
          {(["7d", "14d", "30d"] as const).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => setRange(r)}
              class={`db-mono rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition ${
                range === r
                  ? "bg-[#1A1A1F] text-[#FAFAFA]"
                  : "text-[#8E8E98] hover:text-[#FAFAFA]"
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
          class="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-[13px] text-[#FCA5A5]"
        >
          <span>{analyticsError}</span>
          <div class="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              class="rounded-[6px] border border-[#EF4444]/40 bg-[#1A1A1F] px-2.5 py-1 text-xs font-medium text-[#FAFAFA] hover:bg-[#222229]"
            >
              Retry
            </button>
            <button
              type="button"
              aria-label="Dismiss analytics error"
              onClick={() => setAnalyticsError(null)}
              class="rounded-[6px] px-2 py-1 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/20"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {!isPublished && (
        <div class="rounded-[10px] border border-white/[0.08] bg-[#131316] px-4 py-3 text-[13px] text-[#A1A1AA]">
          Publish your page to start tracking privacy-friendly views. No cookies or third-party scripts are used.
        </div>
      )}

      {/* Top 3-Up Stat Strip */}
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div class="db-card p-4">
          <p class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
            Views ({range})
          </p>
          <p class="db-mono mt-2 text-[24px] font-semibold leading-none text-[#FAFAFA]">
            {loadingAnalytics ? "..." : (analytics?.totalViews ?? 0).toLocaleString()}
          </p>
          {analytics?.viewsDeltaPct !== null && analytics?.viewsDeltaPct !== undefined && (
            <p class="db-mono mt-2 text-[11.5px] text-[#A1A1AA]">
              {analytics.viewsDeltaPct >= 0 ? "+" : ""}
              {analytics.viewsDeltaPct}% vs prior {range}
            </p>
          )}
        </div>
        <div class="db-card p-4">
          <p class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
            Total inquiries
          </p>
          <p class="db-mono mt-2 text-[24px] font-semibold leading-none text-[#FAFAFA]">
            {analytics?.totalInquiries ?? 0}
          </p>
        </div>
        <div class="db-card p-4">
          <p class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
            Unread inquiries
          </p>
          <p class="db-mono mt-2 text-[24px] font-semibold leading-none text-[#3B82F6]">
            {analytics?.unreadInquiries ?? 0}
          </p>
        </div>
      </div>

      {/* Full-Width Chart Card */}
      <section class="db-card p-5">
        <div class="mb-3 flex items-center justify-between text-[12px] text-[#8E8E98]">
          <span class="font-medium text-[#FAFAFA]">Daily views</span>
          <span class="db-mono">
            Peak: {analytics && analytics.totalViews > 0 ? maxViews : 0}
          </span>
        </div>

        <div class="relative rounded-[10px] border border-white/[0.06] bg-[#0C0C0F] p-4">
          <svg
            viewBox="0 0 600 150"
            class="h-40 w-full overflow-visible"
            role="img"
            aria-label={`Daily views over the last ${range}`}
          >
            <defs>
              <linearGradient id="db-bar-glow" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#3B82F6" stop-opacity="1" />
                <stop offset="100%" stop-color="#3B82F6" stop-opacity="0.18" />
              </linearGradient>
            </defs>
            {/* 3 horizontal dashed gridlines */}
            <line x1="0" y1="26" x2="600" y2="26" stroke="rgba(255,255,255,0.06)" stroke-dasharray="4 4" stroke-width="1" />
            <line x1="0" y1="76" x2="600" y2="76" stroke="rgba(255,255,255,0.06)" stroke-dasharray="4 4" stroke-width="1" />
            <line x1="0" y1="126" x2="600" y2="126" stroke="rgba(255,255,255,0.08)" stroke-width="1" />

            {series.length > 0 && (analytics?.totalViews ?? 0) > 0 &&
              series.map((pt, idx) => {
                const slot = 600 / series.length;
                const barW = Math.max(4, slot * 0.58);
                const h = pt.views > 0 ? Math.max(4, Math.round((pt.views / maxViews) * 100)) : 2;
                const x = idx * slot + (slot - barW) / 2;
                const y = 126 - h;
                return (
                  <g key={pt.day}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx="3"
                      fill={pt.views > 0 ? "url(#db-bar-glow)" : "rgba(255,255,255,0.08)"}
                    >
                      <title>{`${pt.day}: ${pt.views} views`}</title>
                    </rect>
                  </g>
                );
              })}
          </svg>
          {!loadingAnalytics && (series.length === 0 || (analytics?.totalViews ?? 0) === 0) && (
            <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              <span
                class="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-[#131316] text-[#8E8E98]"
                aria-hidden="true"
              >
                <svg viewBox="0 0 16 16" fill="none" class="h-3.5 w-3.5">
                  <path d="M3 13V8.5M8 13V4M13 13V6.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                </svg>
              </span>
              <p class="mt-2 text-[13px] font-medium text-[#FAFAFA]">
                No views yet in the last {range}
              </p>
              <p class="mt-0.5 text-[12px] text-[#8E8E98]">
                Daily views appear here after your first visitors.
              </p>
            </div>
          )}
          {series.length > 0 && (
            <div class="db-mono mt-1.5 flex justify-between text-[11px] text-[#8E8E98]">
              <span>{series[0]?.day}</span>
              <span>{series[Math.floor(series.length / 2)]?.day}</span>
              <span>{series[series.length - 1]?.day}</span>
            </div>
          )}
        </div>

        {/* Top referrers */}
        <div class="mt-4 border-t border-white/[0.08] pt-4">
          <h2 class="text-[13px] font-semibold text-[#FAFAFA]">Top referrers</h2>
          {analytics && analytics.topReferrers.length > 0 ? (
            <ul class="mt-2 divide-y divide-white/[0.06] rounded-[8px] border border-white/[0.08] bg-[#0C0C0F]">
              {analytics.topReferrers.map((ref) => (
                <li key={ref.referrer} class="flex items-center justify-between px-3.5 py-2 text-[12.5px]">
                  <span class="db-mono text-[#FAFAFA]">{ref.referrer}</span>
                  <span class="db-mono text-[#A1A1AA]">{ref.views}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p class="mt-1.5 text-[12.5px] text-[#8E8E98]">
              No external referrers recorded yet. Direct visits and shared links will appear here.
            </p>
          )}
        </div>
      </section>

      {/* Locked 12-Column SEO & OpenGraph Row */}
      <section class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 6-Col Form */}
        <div class="db-card p-5 lg:col-span-6">
          <h2 class="text-[15px] font-semibold tracking-[-0.01em] text-[#FAFAFA]">
            SEO &amp; OpenGraph preview
          </h2>
          <p class="mt-0.5 text-[12.5px] text-[#8E8E98]">
            Customize how your page appears on Google, X, LinkedIn, and Slack.
          </p>

          {seoNotice && (
            <div role="status" class="mt-3 rounded-[8px] border border-[#22C55E]/30 bg-[#22C55E]/10 px-3.5 py-2 text-[12.5px] text-[#86EFAC]">
              {seoNotice}
            </div>
          )}
          {seoError && (
            <div role="alert" class="mt-3 rounded-[8px] border border-[#EF4444]/30 bg-[#EF4444]/10 px-3.5 py-2 text-[12.5px] text-[#FCA5A5]">
              {seoError}
            </div>
          )}

          <div class="mt-4 space-y-3.5">
            <label class="block">
              <span class="flex items-center justify-between text-[12px] font-medium text-[#A1A1AA]">
                <span>SEO Title</span>
                <span
                  class={`db-mono text-[11px] ${
                    seoTitle.trim().length === 0
                      ? "text-[#8E8E98]"
                      : seoTitle.length > 60
                        ? "text-[#FCA5A5]"
                        : "text-[#A1A1AA]"
                  }`}
                >
                  {seoTitle.trim().length === 0
                    ? `Auto (${previewTitle.length}/60)`
                    : `${seoTitle.length}/60`}
                </span>
              </span>
              <input
                type="text"
                value={seoTitle}
                placeholder={`e.g. ${previewTitle}`}
                onInput={(e) => setSeoTitle((e.currentTarget as HTMLInputElement).value)}
                class="db-input mt-1.5 w-full px-3 py-2"
              />
            </label>

            <label class="block">
              <span class="flex items-center justify-between text-[12px] font-medium text-[#A1A1AA]">
                <span>Meta Description</span>
                <span
                  class={`db-mono text-[11px] ${
                    seoDesc.trim().length === 0
                      ? "text-[#8E8E98]"
                      : seoDesc.length > 160
                        ? "text-[#FCA5A5]"
                        : "text-[#A1A1AA]"
                  }`}
                >
                  {seoDesc.trim().length === 0
                    ? `Auto (${previewDesc.length}/160)`
                    : `${seoDesc.length}/160`}
                </span>
              </span>
              <textarea
                rows={3}
                value={seoDesc}
                placeholder={`e.g. ${previewDesc}`}
                onInput={(e) => setSeoDesc((e.currentTarget as HTMLTextAreaElement).value)}
                class="db-input mt-1.5 w-full px-3 py-2"
              />
            </label>

            <div>
              <label class="block text-[12px] font-medium text-[#A1A1AA]" for="dash-seo-og">
                Social OG Image (1.91:1)
              </label>
              <div class="mt-1.5 flex gap-2">
                <input
                  id="dash-seo-og"
                  type="url"
                  value={ogImageUrl}
                  placeholder="https://..."
                  onInput={(e) => setOgImageUrl((e.currentTarget as HTMLInputElement).value)}
                  class="db-input min-w-0 flex-1 px-3 py-2"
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
                  class="db-btn-secondary shrink-0"
                >
                  {uploadingOg ? "Uploading..." : "Upload image"}
                </button>
              </div>
            </div>

            <label class="flex cursor-pointer items-center justify-between gap-3 rounded-[8px] border border-white/[0.08] bg-[#0C0C0F] px-3 py-2.5">
              <span class="text-[12.5px] font-medium text-[#FAFAFA]">
                Hide from search engines (noindex)
              </span>
              <input
                type="checkbox"
                checked={noIndex}
                onChange={(e) => setNoIndex((e.currentTarget as HTMLInputElement).checked)}
                class="db-switch"
              />
            </label>

            <button
              type="button"
              disabled={savingSeo}
              onClick={() => void handleSaveSeo()}
              class="db-btn-primary"
            >
              {savingSeo ? "Saving..." : "Save SEO settings"}
            </button>
          </div>
        </div>

        {/* 6-Col Previews */}
        <div class="flex flex-col gap-4 lg:col-span-6">
          <div class="db-card p-4">
            <p class="db-mono text-[10.5px] uppercase tracking-[0.06em] text-[#8E8E98]">
              Google Search Preview
            </p>
            <p class="db-mono mt-2 truncate text-[12px] text-[#8E8E98]">https://{displayUrl}</p>
            <p class="mt-0.5 text-[15px] font-medium text-[#60A5FA]">{previewTitle}</p>
            <p class="mt-1 line-clamp-2 text-[12.5px] text-[#A1A1AA]">{previewDesc}</p>
          </div>

          <div class="db-card overflow-hidden">
            <div class="flex aspect-[1.91/1] w-full items-center justify-center overflow-hidden bg-[#0C0C0F]">
              {previewImg ? (
                <img src={previewImg} alt="OpenGraph preview" class="h-full w-full object-cover" />
              ) : (
                <span class="text-3xl font-semibold tracking-tight text-[#FAFAFA]">
                  {profile.identity.avatar.initials}
                </span>
              )}
            </div>
            <div class="border-t border-white/[0.08] p-3.5">
              <p class="db-mono text-[10.5px] uppercase text-[#8E8E98]">{displayUrl}</p>
              <p class="mt-0.5 text-[13.5px] font-semibold text-[#FAFAFA]">{previewTitle}</p>
              <p class="mt-0.5 line-clamp-2 text-[12px] text-[#A1A1AA]">{previewDesc}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
