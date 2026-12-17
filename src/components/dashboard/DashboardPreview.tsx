import { useEffect, useRef, useState } from "preact/hooks";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import { THEME_LIST, THEME_REGISTRY } from "../../themes/registry";
import { initPortfolioInteractive } from "../../themes/tenant-interactive";

type Viewport = "desktop" | "mobile";

export interface DashboardPreviewProps {
  profile: PortfolioProfile;
  plan: Plan;
  onChange: (next: PortfolioProfile) => void;
  onSeePro?: () => void;
}

export function DashboardPreview({
  profile,
  plan,
  onChange,
  onSeePro,
}: DashboardPreviewProps) {
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const [themeNotice, setThemeNotice] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    return initPortfolioInteractive(containerRef.current);
  }, [profile, viewport]);

  const ThemeComponent = THEME_REGISTRY[profile.theme.id].Component;
  const showBadge = plan === "pro" ? !profile.theme.hideFooterBadge : true;

  const selectTheme = (themeId: PortfolioProfile["theme"]["id"]) => {
    const meta = THEME_REGISTRY[themeId];
    if (plan === "free" && meta.tier === "pro") {
      setThemeNotice(`${meta.name} is a Pro theme. Upgrade to Pro to use it.`);
      return;
    }
    setThemeNotice(null);
    onChange({
      ...profile,
      theme: {
        ...profile.theme,
        id: themeId,
        accentColor: meta.defaultAccent,
      },
    });
  };

  const toggleBadge = (checked: boolean) => {
    if (plan === "free") return;
    onChange({ ...profile, theme: { ...profile.theme, hideFooterBadge: !checked } });
  };

  return (
    <div class="preview">
      <div class="preview__bar">
        <div class="preview__themes" role="group" aria-label="Theme">
          {THEME_LIST.map((theme) => {
            const selected = theme.id === profile.theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                data-theme-option
                class={`chip ${selected ? "chip--soft" : "chip--draft"} preview__theme`}
                aria-pressed={selected}
                onClick={() => selectTheme(theme.id)}
              >
                {theme.name}
                <span class="preview__tier">{theme.tier === "pro" ? "Pro" : "Free"}</span>
              </button>
            );
          })}
        </div>
        <div class="row preview__controls">
          <div role="group" aria-label="Viewport" class="preview__viewport">
            {(["desktop", "mobile"] as Viewport[]).map((mode) => (
              <button
                key={mode}
                type="button"
                class="chip"
                aria-pressed={viewport === mode}
                onClick={() => setViewport(mode)}
              >
                {mode === "desktop" ? "Desktop" : "Mobile"}
              </button>
            ))}
          </div>
          <label class="row small preview__badge">
            <input
              type="checkbox"
              checked={showBadge}
              disabled={plan === "free"}
              onChange={(event) => toggleBadge((event.currentTarget as HTMLInputElement).checked)}
            />
            Show badge
            {plan === "free" && <span class="chip chip--pro">Pro</span>}
          </label>
        </div>
      </div>
      {themeNotice && (
        <div class="notice notice--pro preview__notice" role="alert">
          <div>
            <p>{themeNotice}</p>
            <div class="actions">
              {onSeePro && (
                <button type="button" class="btn btn--secondary btn--sm" onClick={onSeePro}>
                  See Pro themes
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <div class="preview__stage" data-viewport={viewport}>
        <div
          class={`preview__page preview__page--real ${
            viewport === "mobile" ? "preview__page--mobile" : ""
          }`}
        >
          <div ref={containerRef}>
            <ThemeComponent profile={profile} showBadge={showBadge} headingAs="h2" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardPreview;
