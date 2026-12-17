import { useEffect, useRef, useState } from "preact/hooks";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import { THEME_LIST, THEME_REGISTRY } from "../../themes/registry";
import { initPortfolioInteractive } from "../../themes/tenant-interactive";
import { redirectToBillingCheckout } from "./BillingSettings";
import "../../styles/editor.css";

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
    <div class="lp">
      <div class="lp-controls">
        <div class="lp-controls__head">
          <span class="lp-label">Theme</span>
          <span class="lp-count">{THEME_LIST.length} themes</span>
        </div>

        <div class="lp-themes" role="group" aria-label="Theme">
          {THEME_LIST.map((theme) => {
            const selected = theme.id === profile.theme.id;
            const locked = plan === "free" && theme.tier === "pro";
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={selected}
                onClick={() => selectTheme(theme.id, theme.tier)}
                class={`lp-theme${selected ? " is-active" : ""}`}
              >
                <span class={`lp-theme__dot lp-theme__dot--${theme.id}`} aria-hidden="true" />
                {theme.name}
                {theme.tier === "pro" && (
                  <span class="lp-theme__badge">{locked ? "Pro 🔒" : "Pro"}</span>
                )}
              </button>
            );
          })}
        </div>

        <div class="lp-tools">
          <div class="lp-seg" role="group" aria-label="Viewport">
            {(["desktop", "mobile"] as Viewport[]).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={viewport === mode}
                onClick={() => setViewport(mode)}
                class={`lp-seg__btn${viewport === mode ? " is-active" : ""}`}
              >
                {mode === "desktop" ? "Desktop" : "Mobile"}
              </button>
            ))}
          </div>
          <label class="lp-toggle">
            <input
              type="checkbox"
              checked={profile.theme.hideFooterBadge}
              aria-label="Hide footer badge"
              onChange={(e) => toggleBadge((e.target as HTMLInputElement).checked)}
            />
            <span>Hide footer badge</span>
            {plan === "free" && <span class="lp-toggle__pro">Pro</span>}
          </label>
        </div>

        {upgradeNotice && (
          <div role="alert" class="lp-alert">
            <p>{upgradeNotice}</p>
            {billingAvailable && (
              <button type="button" onClick={handleUpgrade} class="de-btn de-btn--primary">
                Upgrade to Pro
              </button>
            )}
          </div>
        )}
      </div>

      <div
        class={`lp-window${viewport === "mobile" ? " lp-window--mobile" : ""}`}
        data-viewport={viewport}
      >
        <div class="lp-window__bar" aria-hidden="true">
          <span class="lp-dots"><i /><i /><i /></span>
          <span class="lp-window__label">Live preview</span>
          <span class="lp-window__viewport">{viewport}</span>
        </div>
        <div
          ref={containerRef}
          class={viewport === "mobile" ? "lp-stage lp-stage--mobile" : "lp-stage"}
        >
          <ThemeComponent profile={profile} showBadge={showBadge} />
        </div>
      </div>
      <p class="lp-footnote">
        Live preview of your draft — publish to push it to your public site.
      </p>
    </div>
  );
}

export default LivePreview;
