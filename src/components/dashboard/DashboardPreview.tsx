import { Component, type ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import { THEME_REGISTRY } from "../../themes/registry";
import { initPortfolioInteractive } from "../../themes/tenant-interactive";

type Viewport = "desktop" | "mobile";

export interface DashboardPreviewProps {
  profile: PortfolioProfile;
  plan: Plan;
  onChange: (next: PortfolioProfile) => void;
  onSeePro?: () => void;
}

class PreviewBoundary extends Component<
  { children: ComponentChildren; onReset: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  componentDidCatch() {
    this.setState({ failed: true });
  }

  render() {
    if (this.state.failed) {
      return (
        <div class="notice notice--danger" role="alert">
          <div>
            <b>We could not render the live preview.</b>
            <p>Your draft is safe - save or switch themes to continue.</p>
            <div class="actions">
              <button
                type="button"
                class="btn btn--secondary btn--sm"
                onClick={() => {
                  this.setState({ failed: false });
                  this.props.onReset();
                }}
              >
                Reset theme to Field Notes
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function DashboardPreview({
  profile,
  plan,
  onChange,
  onSeePro,
}: DashboardPreviewProps) {
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    return initPortfolioInteractive(containerRef.current);
  }, [profile, viewport]);

  const ThemeComponent = THEME_REGISTRY[profile.theme.id].Component;
  const showBadge = plan === "pro" ? !profile.theme.hideFooterBadge : true;

  return (
    <div class="preview">
      <div class="preview__bar">
        <div class="row preview__controls" style="margin:0">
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
          <span class="chip chip--free">{THEME_REGISTRY[profile.theme.id].name}</span>
        </div>
      </div>
      <div class="preview__stage" data-viewport={viewport}>
        <div
          class={`preview__page preview__page--real ${
            viewport === "mobile" ? "preview__page--mobile" : ""
          }`}
        >
          <PreviewBoundary
            key={profile.theme.id}
            onReset={() =>
              onChange({
                ...profile,
                theme: {
                  ...profile.theme,
                  id: "field-notes",
                  accentColor: THEME_REGISTRY["field-notes"].defaultAccent,
                },
              })
            }
          >
            <div ref={containerRef}>
              <ThemeComponent profile={profile} showBadge={showBadge} headingAs="h2" />
            </div>
          </PreviewBoundary>
        </div>
      </div>
      {plan === "free" && onSeePro && (
        <p class="meta" style="padding:8px 12px;margin:0">
          Pro themes are previewed here. <button type="button" class="btn btn--link" onClick={onSeePro}>See plans</button>
        </p>
      )}
    </div>
  );
}

export default DashboardPreview;
