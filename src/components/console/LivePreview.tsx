import { useEffect, useRef, useState } from "preact/hooks";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import { THEME_LIST, THEME_REGISTRY } from "../../themes/registry";
import { initPortfolioInteractive } from "../../themes/tenant-interactive";
import "../../styles/editor.css";

export interface LivePreviewProps {
  profile: PortfolioProfile;
  plan?: Plan;
  onChange: (next: PortfolioProfile) => void;
  onUpgrade?: () => void | Promise<void | string>;
  billingAvailable?: boolean;
}

type Viewport = "desktop" | "mobile";

/**
 * Console live preview: renders the pure Preact theme components with
 * the current draft (unsaved edits included). All 9 themes and footer
 * badge visibility are unlocked free for every plan.
 */
export function LivePreview({ profile, onChange }: LivePreviewProps) {
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    return initPortfolioInteractive(containerRef.current);
  }, [profile, viewport]);

  const ThemeComponent = THEME_REGISTRY[profile.theme.id].Component;
  const showBadge = !profile.theme.hideFooterBadge;

  const selectTheme = (themeId: PortfolioProfile["theme"]["id"]) => {
    onChange({ ...profile, theme: { ...profile.theme, id: themeId } });
  };

  const toggleBadge = (hide: boolean) => {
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
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={selected}
                onClick={() => selectTheme(theme.id)}
                class={`lp-theme${selected ? " is-active" : ""}`}
              >
                <span class={`lp-theme__dot lp-theme__dot--${theme.id}`} aria-hidden="true" />
                {theme.name}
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
          </label>
        </div>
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
