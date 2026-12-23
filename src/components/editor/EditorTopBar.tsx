export type EditorBreakpoint = "desktop" | "tablet" | "mobile";
export type EditorZoomMode = "fit" | "50" | "75" | "100";

export const BREAKPOINT_WIDTHS: Record<EditorBreakpoint, number> = {
  desktop: 1440,
  tablet: 768,
  mobile: 390,
};

export interface EditorTopBarProps {
  slug: string;
  siteTitle: string;
  dirty: boolean;
  saving: boolean;
  savedFlash: boolean;
  canUndo: boolean;
  canRedo: boolean;
  breakpoint: EditorBreakpoint;
  zoomMode: EditorZoomMode;
  effectiveZoom: number;
  previewMode: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onBreakpointChange: (bp: EditorBreakpoint) => void;
  onZoomModeChange: (mode: EditorZoomMode) => void;
  onSave: () => void;
  onTogglePreview: () => void;
  onOpenPublishModal: () => void;
  onBackToDashboard: () => void;
}

export function EditorTopBar({
  slug,
  siteTitle,
  dirty,
  saving,
  savedFlash,
  canUndo,
  canRedo,
  breakpoint,
  zoomMode,
  effectiveZoom,
  previewMode,
  onUndo,
  onRedo,
  onBreakpointChange,
  onZoomModeChange,
  onSave,
  onTogglePreview,
  onOpenPublishModal,
  onBackToDashboard,
}: EditorTopBarProps) {
  const pct = Math.round(effectiveZoom * 100);

  if (previewMode) {
    return (
      <div class="ve-preview-bar" role="toolbar" aria-label="Preview controls">
        <button
          type="button"
          class="ve-btn ve-btn--surface"
          onClick={onTogglePreview}
        >
          Exit Preview (Esc)
        </button>
        <div class="ve-divider" aria-hidden="true" />
        <div class="ve-segmented" role="group" aria-label="Preview viewport">
          {(["desktop", "tablet", "mobile"] as const).map((bp) => (
            <button
              key={bp}
              type="button"
              class="ve-seg-btn"
              aria-pressed={breakpoint === bp}
              onClick={() => onBreakpointChange(bp)}
            >
              {bp === "desktop" ? "1440" : bp === "tablet" ? "768" : "390"}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <header class="ve-topbar" aria-label="Studio toolbar">
      <div class="ve-topbar-cluster">
        <button
          type="button"
          class="ve-btn"
          onClick={onBackToDashboard}
          title="Back to Dashboard"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M10 3L5 8l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span>Dashboard</span>
        </button>
        <div class="ve-divider ve-topbar-hide-mobile" aria-hidden="true" />
        <span class="ve-handle-pill ve-topbar-hide-mobile" title={siteTitle}>
          /p/{slug || "draft"}
        </span>
      </div>

      <div class="ve-topbar-cluster">
        <div class="ve-segmented" role="group" aria-label="History">
          <button
            type="button"
            class="ve-btn ve-btn--icon"
            style={{ height: "26px", width: "26px" }}
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Cmd+Z)"
            aria-label="Undo"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M5.5 4.5L2.5 7.5l3 3M3 7.5h7a3 3 0 1 1 0 6H8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            class="ve-btn ve-btn--icon"
            style={{ height: "26px", width: "26px" }}
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Cmd+Shift+Z)"
            aria-label="Redo"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M10.5 4.5l3 3-3 3M13 7.5H6a3 3 0 1 0 0 6h2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>

        <div class="ve-segmented ve-topbar-hide-mobile" role="group" aria-label="Viewport breakpoint">
          <button
            type="button"
            class="ve-seg-btn"
            aria-pressed={breakpoint === "desktop"}
            onClick={() => onBreakpointChange("desktop")}
            title="Desktop (1440px)"
            aria-label="Desktop 1440px"
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="2" y="3" width="12" height="8" rx="1.2" stroke="currentColor" stroke-width="1.4" />
              <path d="M5.5 13.5h5M8 11v2.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
          </button>
          <button
            type="button"
            class="ve-seg-btn"
            aria-pressed={breakpoint === "tablet"}
            onClick={() => onBreakpointChange("tablet")}
            title="Tablet (768px)"
            aria-label="Tablet 768px"
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="3" y="2" width="10" height="12" rx="1.4" stroke="currentColor" stroke-width="1.4" />
              <circle cx="8" cy="11.8" r="0.7" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            class="ve-seg-btn"
            aria-pressed={breakpoint === "mobile"}
            onClick={() => onBreakpointChange("mobile")}
            title="Mobile (390px)"
            aria-label="Mobile 390px"
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="4.5" y="1.8" width="7" height="12.4" rx="1.4" stroke="currentColor" stroke-width="1.4" />
              <path d="M7 12.2h2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
          </button>
        </div>

        <select
          class="ve-select ve-topbar-hide-mobile"
          aria-label="Canvas zoom"
          value={zoomMode}
          onChange={(e) => onZoomModeChange((e.currentTarget as HTMLSelectElement).value as EditorZoomMode)}
        >
          <option value="fit">Fit ({pct}%)</option>
          <option value="50">50%</option>
          <option value="75">75%</option>
          <option value="100">100%</option>
        </select>
      </div>

      <div class="ve-topbar-cluster">
        {saving ? (
          <span class="ve-status-pill" aria-live="polite">
            Saving...
          </span>
        ) : dirty ? (
          <button
            type="button"
            class="ve-status-pill ve-status-pill--dirty"
            onClick={onSave}
            title="Save draft (Cmd+S)"
          >
            <span class="ve-dot" aria-hidden="true" />
            <span>Unsaved · Save</span>
          </button>
        ) : savedFlash ? (
          <span class="ve-status-pill ve-status-pill--saved" aria-live="polite">
            <span class="ve-dot" aria-hidden="true" />
            <span>Saved</span>
          </span>
        ) : (
          <span class="ve-status-pill ve-topbar-hide-mobile">
            <span class="ve-dot" style={{ background: "var(--state-live)" }} aria-hidden="true" />
            <span>Saved</span>
          </span>
        )}

        <button
          type="button"
          class="ve-btn ve-btn--surface ve-topbar-hide-mobile"
          onClick={onTogglePreview}
          title="Preview (Shift+P)"
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M4.5 3.2L13 8l-8.5 4.8V3.2z" />
          </svg>
          <span>Preview</span>
        </button>

        <button
          type="button"
          class="ve-btn ve-btn--primary"
          onClick={onOpenPublishModal}
        >
          Publish
        </button>
      </div>
    </header>
  );
}
