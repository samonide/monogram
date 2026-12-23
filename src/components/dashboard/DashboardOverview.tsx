import { useEffect, useState } from "preact/hooks";
import type { PortfolioSchemaV1 as PortfolioProfile } from "../../lib/schema/portfolio";
import { THEME_REGISTRY } from "../../themes/registry";
import { buildPortfolioPath } from "../../lib/routing/host";
import type { AnalyticsSummary } from "../../lib/api/analytics-service";
import { LiveThumbnail } from "./LiveThumbnail";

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
  const checklist = computeLaunchChecklist(profile, isPublished);
  const completedCount = checklist.filter((i) => i.done).length;
  const displayUrl = customDomain || `${appHost}${buildPortfolioPath(slug)}`;

  return (
    <div>
      {loadError && (
        <div
          role="alert"
          class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-[13px] text-[#FCA5A5]"
        >
          <span>{loadError}</span>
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
              aria-label="Dismiss error"
              onClick={() => setLoadError(null)}
              class="rounded-[6px] px-2 py-1 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/20"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* 1. Header Bar */}
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
        <div class="flex flex-wrap items-center gap-2.5 min-w-0">
          <h1 class="text-[20px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
            Overview
          </h1>
          <span
            class={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${
              isPublished
                ? "bg-[#22C55E]/[0.12] text-[#86EFAC]"
                : "bg-white/[0.06] text-[#A1A1AA]"
            }`}
          >
            <span
              class={`h-1.5 w-1.5 rounded-full ${
                isPublished ? "bg-[#22C55E]" : "bg-[#8E8E98]"
              }`}
              aria-hidden="true"
            />
            {isPublished ? "Live" : "Draft"}
          </span>
          <a
            href={liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            class="db-mono truncate text-[12px] text-[#8E8E98] transition hover:text-[#FAFAFA]"
            title={liveUrl}
          >
            {displayUrl} ↗
          </a>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onCopyUrl} class="db-btn-secondary">
            {copied ? "Copied" : "Copy URL"}
          </button>
          <button type="button" onClick={onOpenQr} class="db-btn-secondary">
            Share &amp; QR
          </button>
          <a href="/dashboard/editor" class="db-btn-primary">
            Open Visual Editor →
          </a>
        </div>
      </div>

      {/* 2. KPI Strip (3 equal cards) */}
      <div class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigateTab("analytics")}
          class="db-card-interactive p-4 text-left"
        >
          <p class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
            30-Day Views
          </p>
          <p class="db-mono mt-2 text-[24px] font-semibold leading-none text-[#FAFAFA]">
            {analytics ? analytics.totalViews.toLocaleString() : "0"}
          </p>
          <p class="mt-2 text-[12px] text-[#8E8E98]">
            {isPublished ? "First-party privacy-friendly views" : "Publish to start tracking"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("inquiries")}
          class="db-card-interactive p-4 text-left"
        >
          <p class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
            Inquiries
          </p>
          <p class="db-mono mt-2 flex items-baseline gap-2 text-[24px] font-semibold leading-none text-[#FAFAFA]">
            <span>{analytics ? analytics.totalInquiries : recentInquiries.length}</span>
            {analytics && analytics.unreadInquiries > 0 && (
              <span class="rounded-full bg-[#3B82F6]/15 px-2 py-0.5 font-sans text-[11px] font-medium text-[#93C5FD]">
                {analytics.unreadInquiries} unread
              </span>
            )}
          </p>
          <p class="mt-2 text-[12px] text-[#8E8E98]">Direct messages from your page</p>
        </button>

        <div class="db-card flex flex-col justify-between p-4">
          <div class="flex items-center justify-between gap-2">
            <p class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
              Active Theme
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab("themes")}
              class="text-[12px] font-medium text-[#93C5FD] hover:underline"
            >
              Change
            </button>
          </div>
          <p class="mt-2 flex items-center gap-2 text-[18px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
            <span
              class="inline-block h-3 w-3 rounded-full border border-white/20"
              style={{ backgroundColor: profile.theme.accentColor }}
              aria-hidden="true"
            />
            <span>{theme.name}</span>
          </p>
          <p class="mt-2 text-[12px] text-[#8E8E98]">All 9 editorial themes unlocked</p>
        </div>
      </div>

      {/* 3. Locked 12-Column Bento Row */}
      <div class="mt-4 grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        {/* 7-Col Browser-Chrome Live Site Preview */}
        <section class="db-card flex flex-col overflow-hidden lg:col-span-7">
          <div class="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0E0E11] px-3">
            <span class="flex items-center gap-1.5" aria-hidden="true">
              <span class="h-2 w-2 rounded-full bg-white/20" />
              <span class="h-2 w-2 rounded-full bg-white/20" />
              <span class="h-2 w-2 rounded-full bg-white/20" />
            </span>
            <span class="db-mono max-w-[65%] truncate rounded bg-[#1A1A1F] px-2.5 py-0.5 text-[11px] text-[#A1A1AA]">
              {displayUrl}
            </span>
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              class="text-[11px] font-medium text-[#A1A1AA] transition hover:text-[#FAFAFA]"
            >
              Visit ↗
            </a>
          </div>
          <div class="flex-1 bg-[#0C0C0F]">
            <LiveThumbnail profile={profile} />
          </div>
        </section>

        {/* 5-Col Launch Checklist & Recent Inquiries */}
        <section class="db-card flex flex-col justify-between gap-4 p-4 lg:col-span-5">
          <div>
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-[13.5px] font-semibold tracking-[-0.01em] text-[#FAFAFA]">
                Launch checklist
              </h2>
              <span class="db-mono rounded bg-[#1A1A1F] px-2 py-0.5 text-[11px] text-[#A1A1AA]">
                {completedCount}/{checklist.length}
              </span>
            </div>

            <div class="mt-2.5 h-[3px] w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                class="h-full rounded-full bg-[#3B82F6] transition-all"
                style={{ width: `${Math.round((completedCount / checklist.length) * 100)}%` }}
              />
            </div>

            <ul class="mt-3 space-y-0.5">
              {checklist.map((item) => (
                <li key={item.id}>
                  <a
                    href={item.href}
                    class="flex h-[34px] items-center justify-between gap-2 rounded-[8px] px-2 text-[13px] transition hover:bg-[#1A1A1F]"
                  >
                    <span class="flex min-w-0 items-center gap-2.5">
                      <span
                        class={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                          item.done
                            ? "bg-[#22C55E]/15 text-[#86EFAC]"
                            : "border border-white/20 text-transparent"
                        }`}
                        aria-hidden="true"
                      >
                        ✓
                      </span>
                      <span
                        class={`truncate ${
                          item.done ? "text-[#A1A1AA]" : "font-medium text-[#FAFAFA]"
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
                    {!item.done && (
                      <span class="db-mono shrink-0 text-[11px] text-[#93C5FD]">Fix →</span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div class="border-t border-white/[0.08] pt-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-[13px] font-semibold text-[#FAFAFA]">Recent inquiries</h2>
              <button
                type="button"
                onClick={() => onNavigateTab("inquiries")}
                class="text-[11.5px] font-medium text-[#93C5FD] hover:underline"
              >
                View all →
              </button>
            </div>

            {recentInquiries.length === 0 ? (
              <p class="mt-2 text-[12.5px] text-[#8E8E98]">
                No messages yet. Share your link or QR code to receive inquiries.
              </p>
            ) : (
              <ul class="mt-2 space-y-1.5">
                {recentInquiries.map((msg) => (
                  <li
                    key={msg.id}
                    class="flex items-center justify-between gap-2 rounded-[8px] bg-[#0C0C0F] px-2.5 py-1.5 text-[12.5px]"
                  >
                    <div class="min-w-0 flex-1 truncate">
                      <span class="font-medium text-[#FAFAFA]">{msg.name}</span>
                      <span class="mx-1.5 text-[#8E8E98]">·</span>
                      <span class="text-[#A1A1AA]">{msg.message}</span>
                    </div>
                    <span class="db-mono shrink-0 text-[11px] text-[#8E8E98]">
                      {msg.createdAt.slice(5, 10)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
