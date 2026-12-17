import { useEffect, useRef, useState } from "preact/hooks";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import { THEME_LIST, THEME_REGISTRY } from "../../themes/registry";
import { initPortfolioInteractive } from "../../themes/tenant-interactive";
import { redirectToBillingCheckout } from "./BillingSettings";

export interface LivePreviewProps {
  profile: PortfolioProfile;
  plan: Plan;
  onChange: (next: PortfolioProfile) => void;
  onUpgrade?: () => void | Promise<void | string>;
  billingAvailable?: boolean;
}

type Viewport = "desktop" | "mobile";

/**
 * Console live preview: renders the pure Preact theme components with
 * the current draft (unsaved edits included). Pro themes / badge
 * hiding on Free show an upgrade prompt instead of mutating state.
 */
export function LivePreview({ profile, plan, onChange, onUpgrade, billingAvailable = true }: LivePreviewProps) {
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const [upgradeNotice, setUpgradeNotice] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    return initPortfolioInteractive(containerRef.current);
  }, [profile, viewport]);

  const ThemeComponent = THEME_REGISTRY[profile.theme.id].Component;
  const showBadge = plan === "pro" ? !profile.theme.hideFooterBadge : true;

  const selectTheme = (themeId: PortfolioProfile["theme"]["id"], tier: Plan) => {
    if (plan === "free" && tier === "pro") {
      const name = THEME_REGISTRY[themeId].name;
      setUpgradeNotice(
        billingAvailable
          ? `${name} is a Pro theme. Upgrade to use it — Free includes Aurelia, Meridian, and Monograph.`
          : `${name} is a Pro theme. Pro upgrades are coming soon — Free includes Aurelia, Meridian, and Monograph.`,
      );
      return;
    }
    setUpgradeNotice(null);
    onChange({ ...profile, theme: { ...profile.theme, id: themeId } });
  };

  const handleUpgrade = async () => {
    if (!billingAvailable) {
      setUpgradeNotice("Pro upgrades are coming soon. Your Free page works now.");
      return;
    }
    try {
      const result = onUpgrade ? await onUpgrade() : await redirectToBillingCheckout();
      if (typeof result === "string" && result && typeof window !== "undefined") {
        window.location.href = result;
      }
    } catch (err) {
      setUpgradeNotice(err instanceof Error ? err.message : "Could not start checkout. Please try again.");
    }
  };

  const toggleBadge = (hide: boolean) => {
    if (plan === "free") {
      setUpgradeNotice(
        billingAvailable
          ? "Hiding the “Built with monogram-cv.pages.dev” footer badge is a Pro feature."
          : "Hiding the “Built with monogram-cv.pages.dev” footer badge is a Pro feature. Pro upgrades are coming soon.",
      );
      return;
    }
    setUpgradeNotice(null);
    onChange({ ...profile, theme: { ...profile.theme, hideFooterBadge: hide } });
  };

  return (
    <div>
      <div class="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Theme">
          {THEME_LIST.map((theme) => {
            const selected = theme.id === profile.theme.id;
            const locked = plan === "free" && theme.tier === "pro";
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={selected}
                onClick={() => selectTheme(theme.id, theme.tier)}
                class={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                  selected ? "bg-[var(--mk-accent)] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {theme.name}
                {theme.tier === "pro" && (
                  <span
                    class={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                      selected ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {locked ? "Pro 🔒" : "Pro"}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div class="flex flex-wrap items-center gap-4">
          <div class="flex rounded-full bg-slate-100 p-1" role="group" aria-label="Viewport">
            {(["desktop", "mobile"] as Viewport[]).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={viewport === mode}
                onClick={() => setViewport(mode)}
                class={`min-h-[40px] rounded-full px-3.5 py-1.5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                  viewport === mode ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                {mode === "desktop" ? "Desktop" : "Mobile"}
              </button>
            ))}
          </div>
          <label class="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              class="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              checked={profile.theme.hideFooterBadge}
              aria-label="Hide footer badge"
              onChange={(e) => toggleBadge((e.target as HTMLInputElement).checked)}
            />
            Hide footer badge
            {plan === "free" && <span class="text-xs font-semibold text-amber-700">Pro</span>}
          </label>
        </div>

        {upgradeNotice && (
          <div
            role="alert"
            class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <p>{upgradeNotice}</p>
            {billingAvailable && (
              <span class="mt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleUpgrade}
                  class="min-h-[44px] rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                >
                  Upgrade to Pro
                </button>
              </span>
            )}
          </div>
        )}
      </div>

      <div
        class={`mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 ${
          viewport === "mobile" ? "mx-auto w-full max-w-[390px]" : "w-full"
        }`}
        data-viewport={viewport}
      >
        <div ref={containerRef} class={viewport === "mobile" ? "max-h-[80vh] overflow-y-auto" : undefined}>
          <ThemeComponent profile={profile} showBadge={showBadge} />
        </div>
      </div>
      <p class="mt-3 text-center text-sm text-slate-400">
        Live preview of your draft — publish to push it to your public site.
      </p>
    </div>
  );
}

export default LivePreview;
