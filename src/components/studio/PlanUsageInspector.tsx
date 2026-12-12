import { useEffect } from "preact/hooks";
import type { EditorialMediaAsset } from "../../data/personas";
import {
  STUDIO_THEME_CATALOG,
  type PortfolioDocument,
} from "../../schema/portfolio";

interface PlanUsageInspectorProps {
  doc: PortfolioDocument;
  customMedia: EditorialMediaAsset[];
  onUpdate: (updater: (prev: PortfolioDocument) => PortfolioDocument) => void;
  onOpenUpgradeModal: () => void;
  onNotify: (message: string) => void;
}

export function PlanUsageInspector({
  doc,
  customMedia,
  onUpdate,
  onOpenUpgradeModal,
  onNotify,
}: PlanUsageInspectorProps) {
  const isPro = doc.plan === "pro";
  const projectsCount = doc.work.length;
  const projectsLimit = isPro ? 25 : 3;
  const projectsPct = Math.min(100, Math.round((projectsCount / projectsLimit) * 100));

  const mediaMb = Number((1.8 + customMedia.length * 1.4 + doc.work.length * 0.6).toFixed(1));
  const mediaLimitMb = isPro ? 2048 : 25;
  const mediaPct = Math.min(100, Math.max(6, Math.round((mediaMb / mediaLimitMb) * 100)));

  const domainActive = Boolean(doc.domain?.customDomain?.trim()) && isPro;
  const activeTheme = STUDIO_THEME_CATALOG[doc.themeId];

  const handleTogglePlan = () => {
    const nextPlan = isPro ? "free" : "pro";
    onUpdate((prev) => ({
      ...prev,
      plan: nextPlan,
      themeOptions: {
        ...prev.themeOptions,
        hideFooterBadge: nextPlan === "pro" ? prev.themeOptions.hideFooterBadge : false,
      },
    }));
    onNotify(
      nextPlan === "pro"
        ? "Preview plan switched to Pro — all 6 themes & unbranded mode unlocked"
        : "Preview plan switched to Free tier",
    );
  };

  return (
    <div class="space-y-5">
      {/* Current Tier Card */}
      <div class="rounded-[6px] border border-white/[0.08] bg-[#0E1015] p-4">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">
              Active Edition
            </div>
            <div class="mt-1 flex items-baseline gap-2">
              <span class="text-[18px] font-semibold tracking-[-0.02em] text-[#F3F2EE]">
                {isPro ? "Pro Edition" : "Free Edition"}
              </span>
              <span
                class={`font-mono text-[10px] uppercase tracking-[0.12em] ${
                  isPro ? "text-[#B88B4A]" : "text-white/50"
                }`}
              >
                {isPro ? "$9/mo" : "$0"}
              </span>
            </div>
          </div>

          <span
            class={`shrink-0 rounded-[2px] border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] ${
              isPro
                ? "border-[#B88B4A]/50 bg-[#B88B4A]/12 text-[#B88B4A]"
                : "border-white/15 text-white/60"
            }`}
          >
            {isPro ? "Pro" : "Free"}
          </span>
        </div>

        <p class="mt-2.5 text-[12px] leading-[1.55] text-white/60">
          {isPro
            ? "All 6 editorial themes, custom domain SSL, expanded media storage, and footer attribution removal are active in Studio."
            : "Includes Monograph & Obsidian themes, instant subdomain publishing, and QR calling cards. Upgrade to unlock Pro themes and custom domains."}
        </p>

        <div class="mt-4 grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={onOpenUpgradeModal}
            class="marketing-press w-full whitespace-nowrap rounded-[4px] bg-[#B88B4A] px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0A0B0E] hover:bg-[#CCA160]"
          >
            {isPro ? "Inspect Pro Benefits" : "Preview Pro Upgrade"}
          </button>
          <button
            type="button"
            onClick={handleTogglePlan}
            class="marketing-press w-full whitespace-nowrap rounded-[4px] border border-white/[0.12] bg-[#13151A] px-3 py-2 font-mono text-[10.5px] uppercase tracking-[0.09em] text-white/80 hover:border-white/30 hover:text-white"
          >
            Switch to {isPro ? "Free" : "Pro"}
          </button>
        </div>
      </div>

      {/* Crisp Hairline Usage Meters */}
      <div class="rounded-[6px] border border-white/[0.08] bg-[#0E1015] p-4">
        <div class="mb-3.5 flex items-center justify-between">
          <h2 class="font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">
            Workspace Usage
          </h2>
          <span class="font-mono text-[10px] text-white/40 studio-tabular">
            {doc.slug}.monogram.cv
          </span>
        </div>

        <div class="space-y-4">
          {/* Projects Bar */}
          <div>
            <div class="flex items-baseline justify-between text-[12px]">
              <span class="text-white/75">Projects & Dossiers</span>
              <span class="font-mono text-[11px] text-white/65 studio-tabular">
                {projectsCount} / {isPro ? "Unlimited" : projectsLimit}
              </span>
            </div>
            <div class="mt-2 h-[3px] w-full overflow-hidden bg-white/[0.08]">
              <div
                class="h-full transition-all duration-200"
                style={{
                  width: `${projectsPct}%`,
                  backgroundColor: isPro ? "#B88B4A" : "#F3F2EE",
                }}
              />
            </div>
          </div>

          {/* Media Storage Bar */}
          <div>
            <div class="flex items-baseline justify-between text-[12px]">
              <span class="text-white/75">Media Storage</span>
              <span class="font-mono text-[11px] text-white/65 studio-tabular">
                {mediaMb} MB / {isPro ? "2 GB" : "25 MB"}
              </span>
            </div>
            <div class="mt-2 h-[3px] w-full overflow-hidden bg-white/[0.08]">
              <div
                class="h-full transition-all duration-200"
                style={{
                  width: `${mediaPct}%`,
                  backgroundColor: isPro ? "#B88B4A" : "#F3F2EE",
                }}
              />
            </div>
          </div>

          {/* Custom Domain Status */}
          <div class="flex items-center justify-between border-t border-white/[0.08] pt-3.5">
            <div>
              <div class="text-[12px] text-white/75">Custom Domain</div>
              <div class="mt-0.5 font-mono text-[10.5px] text-white/45">
                {doc.domain?.customDomain?.trim()
                  ? doc.domain.customDomain
                  : "No custom hostname attached"}
              </div>
            </div>
            <span
              class={`font-mono text-[10px] uppercase tracking-[0.12em] ${
                domainActive
                  ? "text-emerald-400"
                  : isPro
                    ? "text-[#B88B4A]"
                    : "text-white/45"
              }`}
            >
              {domainActive ? "SSL Active" : isPro ? "Ready" : "Pro Only"}
            </span>
          </div>

          {/* Active Theme Tier Check */}
          <div class="flex items-center justify-between border-t border-white/[0.08] pt-3.5">
            <div>
              <div class="text-[12px] text-white/75">Active Theme</div>
              <div class="mt-0.5 font-mono text-[10.5px] text-white/45">
                {activeTheme.name} · {activeTheme.subtitle}
              </div>
            </div>
            <span
              class={`font-mono text-[10px] uppercase tracking-[0.12em] ${
                activeTheme.tier === "pro" ? "text-[#B88B4A]" : "text-white/55"
              }`}
            >
              {activeTheme.tier === "pro" ? "Pro" : "Free"}
            </span>
          </div>
        </div>
      </div>

      {/* Attribution Control */}
      <div class="rounded-[6px] border border-white/[0.08] bg-[#0E1015] p-4">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="text-[12.5px] font-medium text-[#F3F2EE]">
              Remove Footer Attribution
            </div>
            <div class="mt-0.5 text-[11px] text-white/50">
              {isPro
                ? "Hide monogram.cv colophon on your published portfolio."
                : "Switch Preview Plan to Pro to unlock unbranded publishing."}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(doc.themeOptions.hideFooterBadge && isPro)}
            disabled={!isPro}
            onClick={() => {
              onUpdate((prev) => ({
                ...prev,
                themeOptions: {
                  ...prev.themeOptions,
                  hideFooterBadge: !prev.themeOptions.hideFooterBadge,
                },
              }));
            }}
            class={`marketing-press relative h-5 w-9 shrink-0 rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              doc.themeOptions.hideFooterBadge && isPro
                ? "border-[#B88B4A] bg-[#B88B4A]"
                : "border-white/20 bg-[#0A0B0E]"
            }`}
            aria-label="Remove footer attribution"
          >
            <span
              class={`block h-3.5 w-3.5 rounded-full transition-transform ${
                doc.themeOptions.hideFooterBadge && isPro
                  ? "translate-x-[17px] bg-[#0A0B0E]"
                  : "translate-x-[2px] bg-white/60"
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}

interface ProUpgradeModalProps {
  open: boolean;
  doc: PortfolioDocument;
  onClose: () => void;
  onTogglePreviewPlan: () => void;
}

export function ProUpgradeModal({
  open,
  doc,
  onClose,
  onTogglePreviewPlan,
}: ProUpgradeModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isPro = doc.plan === "pro";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-upgrade-modal-title"
      class="studio-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="studio-popover-in w-full max-w-[540px] rounded-[6px] border border-white/[0.12] bg-[#13151A] text-[#F3F2EE]">
        <div class="flex items-start justify-between gap-4 border-b border-white/[0.08] px-6 py-5">
          <div>
            <div class="font-mono text-[10px] uppercase tracking-[0.16em] text-[#B88B4A]">
              Monogram.cv Pro Preview
            </div>
            <h2
              id="pro-upgrade-modal-title"
              class="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[#F3F2EE]"
            >
              All six editorial themes & private custom domain.
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pro upgrade modal"
            class="marketing-press rounded-[4px] border border-white/[0.12] px-2.5 py-1 font-mono text-[11px] text-white/65 hover:border-white/30 hover:text-white"
          >
            Esc
          </button>
        </div>

        <div class="space-y-5 px-6 py-5">
          <div class="grid grid-cols-2 gap-3">
            <div class="rounded-[4px] border border-white/[0.08] bg-[#0A0B0E] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-[0.14em] text-white/50">
                Free Tier
              </div>
              <div class="mt-1 font-mono text-[22px] text-[#F3F2EE] studio-tabular">$0</div>
              <ul class="mt-2.5 space-y-1.5 text-[12px] text-white/60">
                <li>— Monograph & Obsidian themes</li>
                <li>— Subdomain (.monogram.cv)</li>
                <li>— 3 projects · 25 MB media</li>
              </ul>
            </div>

            <div class="rounded-[4px] border border-[#B88B4A]/45 bg-[#0A0B0E] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-[0.14em] text-[#B88B4A]">
                Pro Edition
              </div>
              <div class="mt-1 flex items-baseline gap-1.5 studio-tabular">
                <span class="font-mono text-[22px] text-[#F3F2EE]">$9</span>
                <span class="font-mono text-[11px] text-white/50">/mo · $79/yr</span>
              </div>
              <ul class="mt-2.5 space-y-1.5 text-[12px] text-white/85">
                <li>+ Atelier, Broadsheet, Galleria, Archival</li>
                <li>+ Custom domain + automatic TLS</li>
                <li>+ Remove attribution · 2 GB media</li>
              </ul>
            </div>
          </div>

          <div class="flex items-center justify-between gap-4 rounded-[4px] border border-white/[0.08] bg-[#0A0B0E] px-4 py-3.5">
            <div>
              <div class="text-[12.5px] font-medium text-[#F3F2EE]">
                Demo Preview Plan Status:{" "}
                <span class={isPro ? "text-[#B88B4A]" : "text-white/70"}>
                  {isPro ? "Pro Unlocked" : "Free Tier"}
                </span>
              </div>
              <div class="mt-0.5 text-[11.5px] text-white/50">
                Test unlocking Pro themes and attribution removal immediately in demo mode.
              </div>
            </div>
            <button
              type="button"
              onClick={onTogglePreviewPlan}
              class="marketing-press shrink-0 whitespace-nowrap rounded-[4px] bg-[#B88B4A] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0A0B0E] hover:bg-[#CCA160]"
            >
              Toggle Preview Plan
            </button>
          </div>
        </div>

        <div class="flex items-center justify-between border-t border-white/[0.08] px-6 py-3.5 text-[11.5px] text-white/50">
          <span>Saved automatically to local demo store</span>
          <button
            type="button"
            onClick={onClose}
            class="marketing-press rounded-[4px] border border-white/[0.12] px-3.5 py-1.5 text-[11.5px] font-medium text-[#F3F2EE] hover:border-white/30"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
