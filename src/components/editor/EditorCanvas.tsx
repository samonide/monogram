import { render } from "preact";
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

function syncHeadIntoFrame(frameDoc: Document): void {
  if (!frameDoc.head || frameDoc.head.getAttribute("data-ve-synced") === "true") return;
  frameDoc.head.setAttribute("data-ve-synced", "true");

  if (typeof window !== "undefined") {
    const base = frameDoc.createElement("base");
    base.href = `${window.location.origin}/`;
    frameDoc.head.appendChild(base);
  }

  document.head
    .querySelectorAll('link[rel="stylesheet"], style')
    .forEach((node) => {
      frameDoc.head.appendChild(node.cloneNode(true));
    });

  const reset = frameDoc.createElement("style");
  reset.textContent =
    "html, body { margin: 0; padding: 0; overflow-x: hidden; background: #fff; } #ve-frame-root { width: 100%; }";
  frameDoc.head.appendChild(reset);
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
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const frameRootRef = useRef<HTMLDivElement | null>(null);
  const latestCallbacksRef = useRef({
    previewMode,
    profile,
    effectiveZoom,
    onSelectNode,
    onComputedFitZoom,
    setHoveredSection: (_key: string | null) => {},
    setInlineEdit: (_val: {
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
    } | null) => {},
  });

  const [contentHeight, setContentHeight] = useState(960);
  const [frameReady, setFrameReady] = useState(false);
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

  latestCallbacksRef.current = {
    previewMode,
    profile,
    effectiveZoom,
    onSelectNode,
    onComputedFitZoom,
    setHoveredSection,
    setInlineEdit,
  };

  const logicalWidth = BREAKPOINT_WIDTHS[breakpoint];
  const ThemeComponent = THEME_REGISTRY[profile.theme.id].Component;
  const activeSection = baseSectionOf(selectedNode);

  // Initialize same-origin iframe so theme @media queries, vw, and clamp()
  // evaluate against the true breakpoint width (390px / 768px / 1280px).
  const initFrame = () => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const frameDoc = iframe.contentDocument;
    if (!frameDoc || !frameDoc.body) return;

    syncHeadIntoFrame(frameDoc);
    let root = frameDoc.getElementById("ve-frame-root") as HTMLDivElement | null;
    if (!root) {
      root = frameDoc.createElement("div");
      root.id = "ve-frame-root";
      frameDoc.body.appendChild(root);
    }
    frameRootRef.current = root;
    setFrameReady(true);
  };

  useEffect(() => {
    initFrame();
    const mount = frameRootRef.current;
    return () => {
      if (mount) {
        try {
          render(null, mount);
        } catch {
          // Frame may already be detached on route navigation.
        }
      }
      frameRootRef.current = null;
    };
  }, []);

  // Measure outer stage width for Fit zoom and iframe content height
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl || typeof ResizeObserver === "undefined") return;

    const updateStage = () => {
      const available = Math.max(280, stageEl.clientWidth - 64);
      const fit = Math.min(1, Math.max(0.25, available / logicalWidth));
      onComputedFitZoom(fit);
    };

    updateStage();
    const ro = new ResizeObserver(updateStage);
    ro.observe(stageEl);
    return () => ro.disconnect();
  }, [logicalWidth, onComputedFitZoom]);

  useEffect(() => {
    const mount = frameRootRef.current;
    if (!frameReady || !mount || typeof ResizeObserver === "undefined") return;

    const updateHeight = () => {
      const nextH = Math.max(540, Math.ceil(mount.scrollHeight));
      setContentHeight(nextH);
    };

    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(mount);
    return () => ro.disconnect();
  }, [frameReady, logicalWidth, profile.theme.id]);

  // Wire canvas selection, hover, and double-click inline editing inside the iframe
  useEffect(() => {
    const iframe = iframeRef.current;
    const frameDoc = iframe?.contentDocument;
    const frameWin = iframe?.contentWindow;
    if (!frameReady || !frameDoc || !frameWin) return;

    const onClick = (e: MouseEvent) => {
      const { previewMode: isPreview, onSelectNode: select } = latestCallbacksRef.current;
      if (isPreview) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const anchor = target.closest("a");
      if (anchor) e.preventDefault();
      const sectionEl = target.closest("[data-editor-section]") as HTMLElement | null;
      if (sectionEl) {
        const key = sectionEl.getAttribute("data-editor-section");
        if (key) {
          e.stopPropagation();
          select(key as SelectedNode);
        }
      }
    };

    const onDblClick = (e: MouseEvent) => {
      const {
        previewMode: isPreview,
        profile: currentProfile,
        effectiveZoom: zoom,
        setInlineEdit: openInline,
      } = latestCallbacksRef.current;
      if (isPreview) return;
      const target = e.target as HTMLElement | null;
      const fieldEl = target?.closest("[data-editor-field]") as HTMLElement | null;
      if (!fieldEl) return;
      const field = fieldEl.getAttribute("data-editor-field") as EditableField | null;
      if (!field || !["fullName", "headline", "bio"].includes(field)) return;

      e.preventDefault();
      e.stopPropagation();
      const bounds = fieldEl.getBoundingClientRect();
      const initialValue =
        field === "fullName"
          ? currentProfile.identity.fullName
          : field === "headline"
            ? currentProfile.identity.headline
            : currentProfile.about.bio;

      const computed = frameWin.getComputedStyle(fieldEl);
      openInline({
        field,
        rect: {
          top: bounds.top * zoom,
          left: bounds.left * zoom,
          width: Math.max(220, bounds.width * zoom),
          height: Math.max(36, bounds.height * zoom),
        },
        value: initialValue,
        fontStyle: {
          fontFamily: computed.fontFamily,
          fontSize: `${(parseFloat(computed.fontSize) || 16) * zoom}px`,
          fontWeight: computed.fontWeight,
          lineHeight: computed.lineHeight,
          color: computed.color,
        },
      });
    };

    let lastHover: string | null = null;
    const onPointerMove = (e: PointerEvent) => {
      const { previewMode: isPreview, setHoveredSection: setHover } = latestCallbacksRef.current;
      if (isPreview) return;
      const target = e.target as HTMLElement | null;
      const sectionEl = target?.closest("[data-editor-section]") as HTMLElement | null;
      const key = sectionEl?.getAttribute("data-editor-section") ?? null;
      if (key !== lastHover) {
        lastHover = key;
        setHover(key);
      }
    };

    const onPointerLeave = () => {
      lastHover = null;
      latestCallbacksRef.current.setHoveredSection(null);
    };

    frameDoc.addEventListener("click", onClick);
    frameDoc.addEventListener("dblclick", onDblClick);
    frameDoc.addEventListener("pointermove", onPointerMove);
    frameDoc.addEventListener("pointerleave", onPointerLeave);
    return () => {
      frameDoc.removeEventListener("click", onClick);
      frameDoc.removeEventListener("dblclick", onDblClick);
      frameDoc.removeEventListener("pointermove", onPointerMove);
      frameDoc.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [frameReady]);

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

  // Render live Preact theme directly into the isolated breakpoint iframe
  useEffect(() => {
    const mount = frameRootRef.current;
    if (!frameReady || !mount) return;

    render(
      <>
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
      </>,
      mount,
    );

    const raf = requestAnimationFrame(() => {
      const nextH = Math.max(540, Math.ceil(mount.scrollHeight));
      setContentHeight(nextH);
    });
    return () => cancelAnimationFrame(raf);
  }, [frameReady, profile, previewMode, breakpoint, ThemeComponent, onSelectNode]);

  // Project section bounding boxes from iframe coordinates to outer scaled overlay
  const measureSectionRect = (sectionKey: string | null): RectBox | null => {
    const mount = frameRootRef.current;
    if (!sectionKey || !mount) return null;
    const target = mount.querySelector(
      `[data-editor-section="${sectionKey}"]`,
    ) as HTMLElement | null;
    if (!target) return null;
    const targetBounds = target.getBoundingClientRect();
    return {
      top: targetBounds.top * effectiveZoom,
      left: targetBounds.left * effectiveZoom,
      width: targetBounds.width * effectiveZoom,
      height: targetBounds.height * effectiveZoom,
    };
  };

  useEffect(() => {
    if (previewMode || !frameReady) {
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
    frameReady,
    activeSection,
    hoveredSection,
    effectiveZoom,
    breakpoint,
    contentHeight,
    previewMode,
    profile,
  ]);

  // Scroll outer stage to selected section when selection changes from left rail
  useEffect(() => {
    if (previewMode || !frameReady || !activeSection || !stageRef.current) return;
    const raf = requestAnimationFrame(() => {
      const rect = measureSectionRect(activeSection);
      if (rect && stageRef.current && typeof stageRef.current.scrollTo === "function") {
        stageRef.current.scrollTo({
          top: Math.max(0, rect.top - 48),
          behavior: "smooth",
        });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [activeSection, frameReady, previewMode]);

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
          class="ve-canvas-viewport"
          style={{
            width: `${scaledWidth}px`,
            height: `${scaledHeight}px`,
          }}
        >
          <iframe
            ref={iframeRef}
            title="Portfolio breakpoint preview"
            onLoad={initFrame}
            data-editor-breakpoint={breakpoint}
            style={{
              border: "0",
              display: "block",
              width: `${logicalWidth}px`,
              height: `${contentHeight}px`,
              transform: `scale(${effectiveZoom})`,
              transformOrigin: "top left",
              background: "#ffffff",
            }}
          />
        </div>

        {/* Unscaled sibling overlay layer for crisp 1px/2px selection & floating quick bar */}
        {!previewMode && (
          <div class="ve-overlay-layer">
            {hoverRect && (() => {
              const pad = 2;
              const top = Math.max(-pad, hoverRect.top - pad);
              const left = Math.max(-pad, hoverRect.left - pad);
              const width = Math.min(scaledWidth + pad - left, hoverRect.width + pad * 2);
              const height = hoverRect.height + pad * 2;
              return (
                <div
                  class="ve-overlay-hover"
                  aria-hidden="true"
                  style={{
                    top: `${top}px`,
                    left: `${left}px`,
                    width: `${width}px`,
                    height: `${height}px`,
                  }}
                />
              );
            })()}

            {selectRect && activeSection && (() => {
              const pad = 4;
              const boxTop = Math.max(-pad, selectRect.top - pad);
              const boxLeft = Math.max(-pad, selectRect.left - pad);
              const boxWidth = Math.min(scaledWidth + pad - boxLeft, selectRect.width + pad * 2);
              const boxHeight = selectRect.height + pad * 2;
              const quickBarTop = boxTop >= 38 ? boxTop - 36 : Math.max(4, boxTop + 6);
              const quickBarLeft = Math.max(
                0,
                Math.min(scaledWidth - 224, boxLeft + boxWidth - 220),
              );
              return (
                <>
                  <div
                    class="ve-overlay-select"
                    aria-hidden="true"
                    style={{
                      top: `${boxTop}px`,
                      left: `${boxLeft}px`,
                      width: `${boxWidth}px`,
                      height: `${boxHeight}px`,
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
                      top: `${quickBarTop}px`,
                      left: `${quickBarLeft}px`,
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
              );
            })()}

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
