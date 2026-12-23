import { useEffect, useRef, useState } from "preact/hooks";
import {
  isSectionVisible,
  type PortfolioSchemaV1 as PortfolioProfile,
  type SectionKey,
} from "../../lib/schema/portfolio";
import { THEME_REGISTRY } from "../../themes/registry";
import { BREAKPOINT_WIDTHS, type EditorBreakpoint, type EditorZoomMode } from "./EditorTopBar";
import type { SelectedNode } from "./EditorLeftRail";

type EditableField = "fullName" | "headline" | "bio";

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SECTION_TITLES: Record<string, string> = {
  identity: "Hero & Identity",
  about: "About",
  highlights: "Highlights",
  work: "Work",
  services: "Services",
  credentials: "Credentials",
  contact: "Contact",
};

export interface EditorCanvasProps {
  profile: PortfolioProfile;
  breakpoint: EditorBreakpoint;
  zoomMode: EditorZoomMode;
  effectiveZoom: number;
  previewMode: boolean;
  selectedNode: SelectedNode;
  onComputedFitZoom: (zoom: number) => void;
  onSelectNode: (node: SelectedNode) => void;
  onMoveSection: (key: SectionKey, delta: -1 | 1) => void;
  onHideSection: (key: SectionKey) => void;
  onResetSection: (key: "identity" | SectionKey) => void;
  onInlineFieldChange: (field: EditableField, value: string) => void;
}

function baseSectionOf(node: SelectedNode): "identity" | SectionKey | null {
  if (node === "page") return null;
  if (node.startsWith("work:")) return "work";
  return node as "identity" | SectionKey;
}

export function EditorCanvas({
  profile,
  breakpoint,
  zoomMode,
  effectiveZoom,
  previewMode,
  selectedNode,
  onComputedFitZoom,
  onSelectNode,
  onMoveSection,
  onHideSection,
  onResetSection,
  onInlineFieldChange,
}: EditorCanvasProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const [contentHeight, setContentHeight] = useState(960);
  const [hoveredSection, setHoveredSection] = useState<string | null>(null);
  const [hoverRect, setHoverRect] = useState<RectBox | null>(null);
  const [selectRect, setSelectRect] = useState<RectBox | null>(null);
  const [inlineEdit, setInlineEdit] = useState<{
    field: EditableField;
    rect: RectBox;
    value: string;
    fontStyle: {
      fontFamily: string;
      fontSize: string;
      fontWeight: string;
      lineHeight: string;
      color: string;
    };
  } | null>(null);

  const logicalWidth = BREAKPOINT_WIDTHS[breakpoint];
  const ThemeComponent = THEME_REGISTRY[profile.theme.id].Component;
  const activeSection = baseSectionOf(selectedNode);

  // Measure stage width for Fit zoom and content height for scaled scroll box
  useEffect(() => {
    const stageEl = stageRef.current;
    const contentEl = contentRef.current;
    if (!stageEl || !contentEl || typeof ResizeObserver === "undefined") return;

    const updateSizes = () => {
      const available = Math.max(280, stageEl.clientWidth - 64);
      const fit = Math.min(1, Math.max(0.25, available / logicalWidth));
      onComputedFitZoom(fit);
      const nextH = Math.max(540, Math.ceil(contentEl.scrollHeight));
      setContentHeight(nextH);
    };

    updateSizes();
    const ro = new ResizeObserver(updateSizes);
    ro.observe(stageEl);
    ro.observe(contentEl);
    return () => ro.disconnect();
  }, [logicalWidth, onComputedFitZoom, profile.theme.id]);

  // Project section bounding boxes into unscaled sibling overlay coordinates
  const measureSectionRect = (sectionKey: string | null): RectBox | null => {
    if (!sectionKey || !shellRef.current || !contentRef.current) return null;
    const target = contentRef.current.querySelector(
      `[data-editor-section="${sectionKey}"]`,
    ) as HTMLElement | null;
    if (!target) return null;
    const shellBounds = shellRef.current.getBoundingClientRect();
    const targetBounds = target.getBoundingClientRect();
    return {
      top: targetBounds.top - shellBounds.top,
      left: targetBounds.left - shellBounds.left,
      width: targetBounds.width,
      height: targetBounds.height,
    };
  };

  useEffect(() => {
    if (previewMode) {
      setSelectRect(null);
      setHoverRect(null);
      setInlineEdit(null);
      return;
    }
    const raf = requestAnimationFrame(() => {
      setSelectRect(measureSectionRect(activeSection));
      setHoverRect(
        hoveredSection && hoveredSection !== activeSection
          ? measureSectionRect(hoveredSection)
          : null,
      );
    });
    return () => cancelAnimationFrame(raf);
  }, [
    activeSection,
    hoveredSection,
    effectiveZoom,
    breakpoint,
    contentHeight,
    previewMode,
    profile,
  ]);

  // Scroll selected section into view when selection changes from left rail
  useEffect(() => {
    if (previewMode || !activeSection || !contentRef.current) return;
    const el = contentRef.current.querySelector(
      `[data-editor-section="${activeSection}"]`,
    ) as HTMLElement | null;
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeSection, previewMode]);

  const handleCanvasClick = (e: MouseEvent) => {
    if (previewMode) return;
    const target = e.target as HTMLElement | null;
    if (!target) return;
    // Prevent navigating away on anchor clicks inside the edit canvas
    const anchor = target.closest("a");
    if (anchor) e.preventDefault();

    const sectionEl = target.closest("[data-editor-section]") as HTMLElement | null;
    if (sectionEl) {
      const key = sectionEl.getAttribute("data-editor-section");
      if (key) {
        e.stopPropagation();
        onSelectNode(key as SelectedNode);
      }
    }
  };

  const handleCanvasDoubleClick = (e: MouseEvent) => {
    if (previewMode) return;
    const target = e.target as HTMLElement | null;
    const fieldEl = target?.closest("[data-editor-field]") as HTMLElement | null;
    if (!fieldEl || !shellRef.current) return;
    const field = fieldEl.getAttribute("data-editor-field") as EditableField | null;
    if (!field || !["fullName", "headline", "bio"].includes(field)) return;

    e.preventDefault();
    e.stopPropagation();
    const shellBounds = shellRef.current.getBoundingClientRect();
    const fieldBounds = fieldEl.getBoundingClientRect();
    const initialValue =
      field === "fullName"
        ? profile.identity.fullName
        : field === "headline"
          ? profile.identity.headline
          : profile.about.bio;

    const computed = window.getComputedStyle(fieldEl);
    setInlineEdit({
      field,
      rect: {
        top: fieldBounds.top - shellBounds.top,
        left: fieldBounds.left - shellBounds.left,
        width: Math.max(220, fieldBounds.width),
        height: Math.max(36, fieldBounds.height),
      },
      value: initialValue,
      fontStyle: {
        fontFamily: computed.fontFamily,
        fontSize: computed.fontSize,
        fontWeight: computed.fontWeight,
        lineHeight: computed.lineHeight,
        color: computed.color,
      },
    });
  };

  const handleCanvasPointerMove = (e: PointerEvent) => {
    if (previewMode) return;
    const target = e.target as HTMLElement | null;
    const sectionEl = target?.closest("[data-editor-section]") as HTMLElement | null;
    const key = sectionEl?.getAttribute("data-editor-section") ?? null;
    if (key !== hoveredSection) {
      setHoveredSection(key);
    }
  };

  const emptyVisibleSections: Array<{ key: SectionKey; label: string }> = [];
  if (!previewMode) {
    if (isSectionVisible(profile, "work") && profile.work.items.length === 0) {
      emptyVisibleSections.push({ key: "work", label: "Work" });
    }
    if (isSectionVisible(profile, "highlights") && profile.highlights.items.length === 0) {
      emptyVisibleSections.push({ key: "highlights", label: "Highlights" });
    }
    if (isSectionVisible(profile, "services") && profile.services.items.length === 0) {
      emptyVisibleSections.push({ key: "services", label: "Services" });
    }
    if (isSectionVisible(profile, "credentials") && profile.credentials.items.length === 0) {
      emptyVisibleSections.push({ key: "credentials", label: "Credentials" });
    }
  }

  const scaledWidth = Math.round(logicalWidth * effectiveZoom);
  const scaledHeight = Math.round(contentHeight * effectiveZoom);

  const canReorderActive = activeSection !== null && activeSection !== "identity";
  const sectionIdx = canReorderActive
    ? profile.sectionOrder.indexOf(activeSection as SectionKey)
    : -1;

  return (
    <main
      ref={stageRef}
      class="ve-stage"
      aria-label="Portfolio live canvas"
      onClick={(e) => {
        if (!previewMode && e.target === e.currentTarget) {
          setInlineEdit(null);
          onSelectNode("page");
        }
      }}
    >
      <div
        ref={shellRef}
        class="ve-canvas-shell"
        style={{
          width: `${scaledWidth}px`,
          height: `${scaledHeight}px`,
        }}
        onPointerLeave={() => setHoveredSection(null)}
      >
        <div
          ref={contentRef}
          class="ve-canvas-viewport"
          style={{
            width: `${logicalWidth}px`,
            transform: `scale(${effectiveZoom})`,
          }}
          onClick={handleCanvasClick}
          onDblClick={handleCanvasDoubleClick}
          onPointerMove={handleCanvasPointerMove}
        >
          <ThemeComponent
            profile={profile}
            showBadge={!profile.theme.hideFooterBadge}
          />

          {emptyVisibleSections.map((sec) => (
            <div
              key={sec.key}
              class="ve-empty-section-placeholder"
              data-editor-section={sec.key}
            >
              <span>No {sec.label.toLowerCase()} items yet. Add one in the inspector.</span>
              <button
                type="button"
                class="ve-btn ve-btn--surface"
                style={{ color: "#f4f4f5", background: "#18181b" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectNode(sec.key);
                }}
              >
                Edit {sec.label}
              </button>
            </div>
          ))}
        </div>

        {/* Unscaled sibling overlay layer for crisp 1px/2px selection & floating quick bar */}
        {!previewMode && (
          <div class="ve-overlay-layer">
            {hoverRect && (
              <div
                class="ve-overlay-hover"
                aria-hidden="true"
                style={{
                  top: `${hoverRect.top}px`,
                  left: `${hoverRect.left}px`,
                  width: `${hoverRect.width}px`,
                  height: `${hoverRect.height}px`,
                }}
              />
            )}

            {selectRect && activeSection && (
              <>
                <div
                  class="ve-overlay-select"
                  aria-hidden="true"
                  style={{
                    top: `${selectRect.top}px`,
                    left: `${selectRect.left}px`,
                    width: `${selectRect.width}px`,
                    height: `${selectRect.height}px`,
                  }}
                >
                  <span class="ve-overlay-tag">
                    {SECTION_TITLES[activeSection] ?? activeSection}
                  </span>
                </div>

                <div
                  class="ve-quick-bar"
                  role="toolbar"
                  aria-label="Selected section actions"
                  style={{
                    top: `${Math.max(4, selectRect.top - 36)}px`,
                    left: `${Math.max(0, Math.min(scaledWidth - 220, selectRect.left + selectRect.width - 210))}px`,
                  }}
                >
                  <span style={{ fontSize: "11px", fontWeight: 600, padding: "0 4px", color: "var(--text-1)" }}>
                    {SECTION_TITLES[activeSection] ?? activeSection}
                  </span>
                  {canReorderActive && (
                    <>
                      <button
                        type="button"
                        class="ve-mini-icon-btn"
                        title="Move section up"
                        aria-label="Move section up"
                        disabled={sectionIdx <= 0}
                        onClick={() => onMoveSection(activeSection as SectionKey, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        class="ve-mini-icon-btn"
                        title="Move section down"
                        aria-label="Move section down"
                        disabled={sectionIdx < 0 || sectionIdx >= profile.sectionOrder.length - 1}
                        onClick={() => onMoveSection(activeSection as SectionKey, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        class="ve-mini-icon-btn"
                        title="Hide section"
                        aria-label="Hide section"
                        onClick={() => onHideSection(activeSection as SectionKey)}
                      >
                        ◌
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    class="ve-mini-icon-btn"
                    title="Reset section"
                    aria-label="Reset section"
                    onClick={() => onResetSection(activeSection)}
                  >
                    ↺
                  </button>
                </div>
              </>
            )}

            {/* Zoom-aware inline text editor: borderless in-place when zoom >= 0.85, 100% popover when zoom < 0.85 */}
            {inlineEdit && effectiveZoom >= 0.85 && (
              <div
                style={{
                  position: "absolute",
                  zIndex: 35,
                  top: `${Math.max(0, inlineEdit.rect.top)}px`,
                  left: `${Math.max(0, inlineEdit.rect.left)}px`,
                  width: `${Math.min(scaledWidth - Math.max(0, inlineEdit.rect.left), Math.max(200, inlineEdit.rect.width))}px`,
                  pointerEvents: "auto",
                }}
              >
                {inlineEdit.field === "bio" ? (
                  <textarea
                    autoFocus
                    aria-label={`Inline edit ${inlineEdit.field}`}
                    value={inlineEdit.value}
                    style={{
                      width: "100%",
                      minHeight: `${Math.max(80, inlineEdit.rect.height)}px`,
                      padding: "2px 4px",
                      border: "1.5px solid var(--ed-select)",
                      borderRadius: "4px",
                      background: "rgba(255, 255, 255, 0.92)",
                      color: "#111113",
                      fontFamily: inlineEdit.fontStyle.fontFamily,
                      fontSize: inlineEdit.fontStyle.fontSize,
                      fontWeight: inlineEdit.fontStyle.fontWeight,
                      lineHeight: inlineEdit.fontStyle.lineHeight,
                      outline: "none",
                      resize: "vertical",
                    }}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLTextAreaElement).value;
                      setInlineEdit((prev) => (prev ? { ...prev, value: val } : null));
                      onInlineFieldChange(inlineEdit.field, val);
                    }}
                    onBlur={() => setInlineEdit(null)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setInlineEdit(null);
                    }}
                  />
                ) : (
                  <input
                    type="text"
                    autoFocus
                    aria-label={`Inline edit ${inlineEdit.field}`}
                    value={inlineEdit.value}
                    style={{
                      width: "100%",
                      height: `${Math.max(32, inlineEdit.rect.height)}px`,
                      padding: "0 4px",
                      border: "1.5px solid var(--ed-select)",
                      borderRadius: "4px",
                      background: "rgba(255, 255, 255, 0.92)",
                      color: "#111113",
                      fontFamily: inlineEdit.fontStyle.fontFamily,
                      fontSize: inlineEdit.fontStyle.fontSize,
                      fontWeight: inlineEdit.fontStyle.fontWeight,
                      lineHeight: inlineEdit.fontStyle.lineHeight,
                      outline: "none",
                    }}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      setInlineEdit((prev) => (prev ? { ...prev, value: val } : null));
                      onInlineFieldChange(inlineEdit.field, val);
                    }}
                    onBlur={() => setInlineEdit(null)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === "Escape") setInlineEdit(null);
                    }}
                  />
                )}
              </div>
            )}

            {inlineEdit && effectiveZoom < 0.85 && (
              <div
                class="ve-inline-popover"
                style={{
                  top: `${Math.max(8, inlineEdit.rect.top)}px`,
                  left: `${Math.max(8, Math.min(scaledWidth - 328, inlineEdit.rect.left))}px`,
                  width: "320px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "10.5px", color: "var(--ed-select)", textTransform: "uppercase" }}>
                    Editing {inlineEdit.field} {zoomMode !== "100" ? "(100% popover)" : ""}
                  </span>
                  <button
                    type="button"
                    class="ve-mini-icon-btn"
                    onClick={() => setInlineEdit(null)}
                    aria-label="Close inline editor"
                  >
                    ✕
                  </button>
                </div>
                {inlineEdit.field === "bio" ? (
                  <textarea
                    class="ve-textarea"
                    autoFocus
                    value={inlineEdit.value}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLTextAreaElement).value;
                      setInlineEdit((prev) => (prev ? { ...prev, value: val } : null));
                      onInlineFieldChange(inlineEdit.field, val);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setInlineEdit(null);
                    }}
                  />
                ) : (
                  <input
                    type="text"
                    class="ve-input"
                    autoFocus
                    value={inlineEdit.value}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      setInlineEdit((prev) => (prev ? { ...prev, value: val } : null));
                      onInlineFieldChange(inlineEdit.field, val);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === "Escape") setInlineEdit(null);
                    }}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
