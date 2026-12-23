import { useEffect, useState } from "preact/hooks";
import type { PortfolioSchemaV1 as PortfolioProfile } from "../../lib/schema/portfolio";
import { THEME_REGISTRY } from "../../themes/registry";
import { buildPortfolioPath } from "../../lib/routing/host";
import type { AnalyticsSummary } from "../../lib/api/analytics-service";

export interface LaunchChecklistItem {
  id: string;
  label: string;
  done: boolean;
  href: string;
}

export function computeLaunchChecklist(
  profile: PortfolioProfile,
  isPublished: boolean,
): LaunchChecklistItem[] {
  const hasPortraitOrMonogram =
    (profile.identity.avatar.mode === "image" && Boolean(profile.identity.avatar.imageUrl)) ||
    profile.identity.avatar.initials.trim().length > 0;
  const hasBio = profile.about.bio.trim().length >= 20;
  const hasWork = profile.work.items.length >= 2;
  const hasSeo = Boolean(
    profile.seo?.title?.trim() || profile.seo?.description?.trim() || profile.seo?.ogImageUrl?.trim(),
  );

  return [
    {
      id: "portrait",
      label: "Add portrait or monogram",
      done: hasPortraitOrMonogram,
      href: "/dashboard/editor?select=identity",
    },
    {
      id: "bio",
      label: "Write biography",
      done: hasBio,
      href: "/dashboard/editor?select=about",
    },
    {
      id: "work",
      label: "Add at least 2 work items",
      done: hasWork,
      href: "/dashboard/editor?select=work",
    },
    {
      id: "seo",
      label: "Configure SEO title & social preview",
      done: hasSeo,
      href: "/dashboard/editor?select=page",
    },
    {
      id: "publish",
      label: "Publish your page",
      done: isPublished,
      href: "/dashboard/editor",
    },
  ];
}

interface InquiryPreviewItem {
  id: string;
  name: string;
  email: string;
  topic: string | null;
  message: string;
  status: string;
  createdAt: string;
}

export interface DashboardOverviewProps {
  profile: PortfolioProfile;
  slug: string;
  appHost: string;
  liveUrl: string;
  isPublished: boolean;
  customDomain?: string | null;
  onCopyUrl: () => void;
  copied: boolean;
  onOpenQr: () => void;
  onNavigateTab: (tab: "themes" | "inquiries" | "analytics" | "domains") => void;
}

export function DashboardOverview({
  profile,
  slug,
  appHost,
  liveUrl,
  isPublished,
  customDomain,
  onCopyUrl,
  copied,
  onOpenQr,
  onNavigateTab,
}: DashboardOverviewProps) {
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [recentInquiries, setRecentInquiries] = useState<InquiryPreviewItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadError(null);

    const loadAnalytics = fetch("/api/analytics?range=30d", { credentials: "same-origin" })
      .then(async (r) => {
        if (!r.ok) throw new Error(`Analytics unavailable (${r.status})`);
        return (await r.json()) as AnalyticsSummary;
      })
      .then((data) => {
        if (active) setAnalytics(data);
        return null;
      })
      .catch(() => "Could not load recent page views.");

    const loadInquiries = fetch("/api/inquiries", { credentials: "same-origin" })
      .then(async (r) => {
        if (!r.ok) throw new Error(`Inquiries unavailable (${r.status})`);
        return (await r.json()) as { inquiries?: InquiryPreviewItem[] };
      })
      .then((data) => {
        if (active && Array.isArray(data?.inquiries)) {
          setRecentInquiries(data.inquiries.slice(0, 3));
        }
        return null;
      })
      .catch(() => "Could not load recent inquiries.");

    void Promise.all([loadAnalytics, loadInquiries]).then(([analyticsErr, inquiriesErr]) => {
      if (!active) return;
      if (analyticsErr && inquiriesErr) {
        setLoadError("Could not load overview metrics and inquiries.");
      } else if (analyticsErr) {
        setLoadError(analyticsErr);
      } else if (inquiriesErr) {
        setLoadError(inquiriesErr);
      }
    });

    return () => {
      active = false;
    };
  }, [reloadTick]);

  const theme = THEME_REGISTRY[profile.theme.id];
  const ThemeComponent = theme.Component;
  const checklist = computeLaunchChecklist(profile, isPublished);
  const completedCount = checklist.filter((i) => i.done).length;
  const displayUrl = customDomain || `${appHost}${buildPortfolioPath(slug)}`;

  return (
    <div class="space-y-6">
      {loadError && (
        <div
          role="alert"
          class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
        >
          <span>{loadError}</span>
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
              aria-label="Dismiss error"
              onClick={() => setLoadError(null)}
              class="rounded-lg px-2 py-1 text-xs font-semibold text-[#B91C1C] hover:bg-red-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      {/* Hero Live Site Card (2-column split) */}
      <section class="rounded-[24px] border border-[#E7E1D8] bg-white p-5 shadow-[0_1px_2px_rgb(26_23_20/0.04)] sm:p-7">
        <div class="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
          {/* Left: Live miniature portfolio render + actions */}
          <div class="min-w-0">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span
                  class={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isPublished
                      ? "bg-[#ECFDF5] text-[#047857]"
                      : "bg-[#F6F2EC] text-[#57534E]"
                  }`}
                >
                  <span
                    class={`h-1.5 w-1.5 rounded-full ${
                      isPublished ? "bg-[#047857]" : "bg-[#6F665D]"
                    }`}
                    aria-hidden="true"
                  />
                  {isPublished ? "Live" : "Draft"}
                </span>
                <span class="truncate font-mono text-xs text-[#6F665D]" title={liveUrl}>
                  {displayUrl}
                </span>
              </div>
              <a
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                class="text-xs font-medium text-[#9F1D2C] hover:underline"
              >
                Visit page ↗
              </a>
            </div>

            <div class="mt-3 overflow-hidden rounded-2xl border border-[#E7E1D8] bg-[#FAF8F5]">
              <div class="relative aspect-[16/10] w-full overflow-hidden">
                <div
                  class="pointer-events-none select-none origin-top-left"
                  style={{
                    width: "1280px",
                    height: "800px",
                    transform: "scale(0.32)",
                  }}
                  aria-hidden="true"
                >
                  <ThemeComponent
                    profile={profile}
                    showBadge={!profile.theme.hideFooterBadge}
                  />
                </div>
              </div>
            </div>

            <div class="mt-4 flex flex-wrap items-center gap-2.5">
              <a
                href="/dashboard/editor"
                class="inline-flex min-h-[42px] items-center justify-center rounded-full bg-[#9F1D2C] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#7F1522] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1714]"
              >
                Open Visual Editor →
              </a>
              <button
                type="button"
                onClick={onCopyUrl}
                class="inline-flex min-h-[42px] items-center justify-center rounded-full border border-[#D6CEC2] bg-white px-4 py-2 text-sm font-semibold text-[#1A1714] transition hover:bg-[#F6F2EC]"
              >
                {copied ? "Copied URL" : "Copy URL"}
              </button>
              <button
                type="button"
                onClick={onOpenQr}
                class="inline-flex min-h-[42px] items-center justify-center rounded-full border border-[#D6CEC2] bg-white px-4 py-2 text-sm font-semibold text-[#1A1714] transition hover:bg-[#F6F2EC]"
              >
                Share &amp; QR
              </button>
            </div>
          </div>

          {/* Right: 5-step Launch Completeness Checklist */}
          <div class="rounded-2xl border border-[#E7E1D8] bg-[#FAF8F5] p-5">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-semibold text-[#1A1714]">Launch checklist</h2>
              <span class="font-mono text-xs text-[#6F665D]">
                {completedCount}/{checklist.length} complete
              </span>
            </div>
            <div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E7E1D8]">
              <div
                class="h-full rounded-full bg-[#9F1D2C] transition-all"
                style={{ width: `${Math.round((completedCount / checklist.length) * 100)}%` }}
              />
            </div>

            <ul class="mt-4 space-y-2">
              {checklist.map((item) => (
                <li key={item.id}>
                  <a
                    href={item.href}
                    class="flex items-center justify-between gap-3 rounded-xl border border-transparent bg-white px-3 py-2.5 text-sm transition hover:border-[#D6CEC2]"
                  >
                    <span class="flex items-center gap-2.5 min-w-0">
                      <span
                        class={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          item.done
                            ? "bg-[#ECFDF5] text-[#047857]"
                            : "border border-[#D6CEC2] text-[#6F665D]"
                        }`}
                        aria-hidden="true"
                      >
                        {item.done ? "✓" : ""}
                      </span>
                      <span
                        class={`truncate ${
                          item.done ? "text-[#6F665D] line-through" : "font-medium text-[#1A1714]"
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
                    {!item.done && (
                      <span class="shrink-0 font-mono text-xs text-[#9F1D2C]">Fix →</span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Quick Metrics Strip (3 equal cards) */}
      <div class="grid gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigateTab("analytics")}
          class="rounded-2xl border border-[#E7E1D8] bg-white p-5 text-left transition hover:border-[#D6CEC2]"
        >
          <p class="font-mono text-[11px] uppercase tracking-wider text-[#6F665D]">30-Day Views</p>
          <p class="mt-2 font-mono text-2xl font-semibold text-[#1A1714]">
            {analytics ? analytics.totalViews.toLocaleString() : "0"}
          </p>
          <p class="mt-1 text-xs text-[#57534E]">
            {isPublished ? "First-party privacy-friendly views" : "Publish to start tracking"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("inquiries")}
          class="rounded-2xl border border-[#E7E1D8] bg-white p-5 text-left transition hover:border-[#D6CEC2]"
        >
          <p class="font-mono text-[11px] uppercase tracking-wider text-[#6F665D]">Inquiries</p>
          <p class="mt-2 flex items-baseline gap-2 font-mono text-2xl font-semibold text-[#1A1714]">
            <span>{analytics ? analytics.totalInquiries : recentInquiries.length}</span>
            {analytics && analytics.unreadInquiries > 0 && (
              <span class="rounded-full bg-[#FBF1F2] px-2 py-0.5 font-sans text-xs font-semibold text-[#9F1D2C]">
                {analytics.unreadInquiries} unread
              </span>
            )}
          </p>
          <p class="mt-1 text-xs text-[#57534E]">Direct messages from your page</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("themes")}
          class="rounded-2xl border border-[#E7E1D8] bg-white p-5 text-left transition hover:border-[#D6CEC2]"
        >
          <p class="font-mono text-[11px] uppercase tracking-wider text-[#6F665D]">
            Active Theme
          </p>
          <p class="mt-2 flex items-center gap-2 text-xl font-bold text-[#1A1714]">
            <span
              class="inline-block h-3.5 w-3.5 rounded-full border border-black/10"
              style={{ backgroundColor: profile.theme.accentColor }}
              aria-hidden="true"
            />
            <span>{theme.name}</span>
          </p>
          <p class="mt-1 text-xs text-[#57534E]">All 9 editorial themes unlocked</p>
        </button>
      </div>

      {/* Recent Inquiries Preview */}
      <section class="rounded-2xl border border-[#E7E1D8] bg-white p-5 sm:p-6">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-base font-bold text-[#1A1714]">Recent inquiries</h2>
          <button
            type="button"
            onClick={() => onNavigateTab("inquiries")}
            class="text-xs font-semibold text-[#9F1D2C] hover:underline"
          >
            View all →
          </button>
        </div>

        {recentInquiries.length === 0 ? (
          <p class="mt-3 rounded-xl border border-dashed border-[#E7E1D8] bg-[#FAF8F5] px-4 py-5 text-sm text-[#57534E]">
            No messages yet. Share your link or QR code to start receiving inquiries.
          </p>
        ) : (
          <ul class="mt-3 divide-y divide-[#E7E1D8]">
            {recentInquiries.map((msg) => (
              <li key={msg.id} class="py-3 first:pt-1 last:pb-0">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="font-semibold text-sm text-[#1A1714] truncate">{msg.name}</span>
                    {msg.status === "unread" && (
                      <span class="rounded-full bg-[#FBF1F2] px-2 py-0.5 text-[10.5px] font-semibold text-[#9F1D2C]">
                        Unread
                      </span>
                    )}
                  </div>
                  <span class="font-mono text-[11px] text-[#6F665D]">
                    {msg.createdAt.slice(0, 10)}
                  </span>
                </div>
                <p class="mt-1 line-clamp-2 break-words text-sm text-[#57534E]">{msg.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
