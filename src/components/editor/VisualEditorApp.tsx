import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import {
  isSectionVisible,
  setSectionVisibility,
  type DensityScale,
  type FontPairing,
  type PortfolioSchemaV1 as PortfolioProfile,
  type RadiusScale,
  type SectionKey,
  type ThemeId,
} from "../../lib/schema/portfolio";
import { THEME_REGISTRY } from "../../themes/registry";
import { buildPortfolioUrl, DEFAULT_APP_HOST } from "../../lib/routing/host";
import { cleanPortfolioDraft, type DraftValidationError } from "../console/portfolio-draft";
import {
  canRedo,
  canUndo,
  createHistoryState,
  pushHistory,
  redoHistory,
  undoHistory,
  type EditorHistoryState,
} from "./editor-history";
import {
  EditorTopBar,
  type EditorBreakpoint,
  type EditorZoomMode,
} from "./EditorTopBar";
import {
  EditorLeftRail,
  type LeftRailTab,
  type SelectedNode,
} from "./EditorLeftRail";
import { EditorCanvas } from "./EditorCanvas";
import { EditorInspector } from "./EditorInspector";
import { PublishReviewModal } from "./PublishReviewModal";

interface ApiPortfolioPayload {
  portfolio: {
    id: string;
    slug: string;
    draftJson: PortfolioProfile;
    publishedJson: PortfolioProfile | null;
    isPublished: boolean;
  } | null;
  domain?: {
    hostname: string;
    status: string;
    sslStatus: string;
  } | null;
}

export interface VisualEditorAppProps {
  appHost?: string;
  initialSelect?: string | null;
}

type MobileDrawer = "none" | "layers" | "inspector" | "styles";

function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export function VisualEditorApp({
  appHost = DEFAULT_APP_HOST,
  initialSelect = null,
}: VisualEditorAppProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [publishedJson, setPublishedJson] = useState<PortfolioProfile | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<string>("");
  const [history, setHistory] = useState<EditorHistoryState | null>(null);

  const [leftTab, setLeftTab] = useState<LeftRailTab>("layers");
  const [selectedNode, setSelectedNode] = useState<SelectedNode>(
    (initialSelect as SelectedNode) || "page",
  );
  const [breakpoint, setBreakpoint] = useState<EditorBreakpoint>("desktop");
  const [zoomMode, setZoomMode] = useState<EditorZoomMode>("fit");
  const [fitZoom, setFitZoom] = useState(0.75);
  const [previewMode, setPreviewMode] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [announcement, setAnnouncement] = useState("");
  const [mobileDrawer, setMobileDrawer] = useState<MobileDrawer>("none");
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const leaveDialogRef = useRef<HTMLDivElement>(null);
  const leaveKeepBtnRef = useRef<HTMLButtonElement>(null);
  const leaveTriggerRef = useRef<HTMLElement | null>(null);
  const prevLeaveOpenRef = useRef(false);

  const lastEditTimeRef = useRef<number>(0);
  const initialDraftRef = useRef<PortfolioProfile | null>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  const profile = history?.present ?? null;
  const dirty = profile ? JSON.stringify(profile) !== savedSnapshot : false;
  const effectiveZoom =
    zoomMode === "fit"
      ? fitZoom
      : zoomMode === "50"
        ? 0.5
        : zoomMode === "75"
          ? 0.75
          : 1;

  const devPort = typeof window !== "undefined" ? window.location.port : undefined;
  const liveUrl = buildPortfolioUrl(slug || "draft", appHost, devPort);

  useEffect(() => {
    const wasOpen = prevLeaveOpenRef.current;
    prevLeaveOpenRef.current = leaveModalOpen;
    if (!leaveModalOpen) {
      if (wasOpen) {
        leaveTriggerRef.current?.focus?.();
      }
      return;
    }
    leaveKeepBtnRef.current?.focus();
    if (typeof window === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setLeaveModalOpen(false);
        return;
      }
      if (event.key === "Tab" && leaveDialogRef.current) {
        const items = Array.prototype.slice.call(
          leaveDialogRef.current.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ) as HTMLElement[];
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !leaveDialogRef.current.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !leaveDialogRef.current.contains(active))) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [leaveModalOpen]);

  const loadPortfolio = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/portfolio");
      if (!res.ok) {
        throw new Error("Could not load your portfolio.");
      }
      const data = (await res.json()) as ApiPortfolioPayload;
      if (!data.portfolio) {
        window.location.href = "/dashboard";
        return;
      }
      setSlug(data.portfolio.slug);
      setIsPublished(data.portfolio.isPublished);
      setPublishedJson(data.portfolio.publishedJson);
      initialDraftRef.current = structuredClone(data.portfolio.draftJson);
      setSavedSnapshot(JSON.stringify(data.portfolio.draftJson));
      setHistory(createHistoryState(data.portfolio.draftJson));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load your portfolio.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortfolio();
  }, [loadPortfolio]);

  const commitChange = useCallback(
    (updater: (draft: PortfolioProfile) => void, coalesceTyping = false) => {
      setActionError(null);
      setHistory((prev) => {
        if (!prev) return prev;
        const next = structuredClone(prev.present);
        updater(next);
        const now = Date.now();
        const shouldCoalesce = coalesceTyping && now - lastEditTimeRef.current < 300;
        lastEditTimeRef.current = now;
        return pushHistory(prev, next, { coalesce: shouldCoalesce });
      });
    },
    [],
  );

  const handleSave = useCallback(async () => {
    if (!profile || saving) return;
    setSaving(true);
    setActionError(null);
    try {
      const cleaned = cleanPortfolioDraft(profile);
      const res = await fetch("/api/portfolio", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftJson: cleaned }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        portfolio?: { draftJson: PortfolioProfile };
        error?: string;
      };
      if (!res.ok || !body.portfolio) {
        throw new Error(body.error ?? "Could not save. Your changes are still here.");
      }
      setSavedSnapshot(JSON.stringify(profile));
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 3000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not save. Your changes are still here.");
    } finally {
      setSaving(false);
    }
  }, [profile, saving]);

  const handlePublish = useCallback(async () => {
    if (!profile || publishing) return;
    setPublishing(true);
    setActionError(null);
    try {
      const cleaned = cleanPortfolioDraft(profile);
      const saveRes = await fetch("/api/portfolio", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftJson: cleaned }),
      });
      if (!saveRes.ok) {
        const b = (await saveRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(b.error ?? "Could not save before publishing.");
      }
      const pubRes = await fetch("/api/portfolio/publish", { method: "POST" });
      const pubBody = (await pubRes.json().catch(() => ({}))) as {
        portfolio?: { publishedJson: PortfolioProfile; isPublished: boolean };
        error?: string;
      };
      if (!pubRes.ok || !pubBody.portfolio) {
        throw new Error(pubBody.error ?? "Could not publish.");
      }
      setSavedSnapshot(JSON.stringify(profile));
      setIsPublished(true);
      setPublishedJson(pubBody.portfolio.publishedJson);
      setPublishModalOpen(false);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 3000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not publish.");
    } finally {
      setPublishing(false);
    }
  }, [profile, publishing]);

  const handleUnpublish = useCallback(async () => {
    if (publishing) return;
    setPublishing(true);
    setActionError(null);
    try {
      const res = await fetch("/api/portfolio/unpublish", { method: "POST" });
      if (!res.ok) throw new Error("Could not unpublish.");
      setIsPublished(false);
      setPublishModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not unpublish.");
    } finally {
      setPublishing(false);
    }
  }, [publishing]);

  // Global keyboard shortcuts (guarded so native input undo is never hijacked)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const inInput = isEditableEventTarget(e.target);

      if (e.key === "Escape") {
        if (previewMode) {
          setPreviewMode(false);
        } else if (mobileDrawer !== "none") {
          setMobileDrawer("none");
          drawerTriggerRef.current?.focus();
        }
        return;
      }

      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSave();
        return;
      }

      if (inInput) return;

      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setHistory((prev) => {
          if (!prev) return prev;
          return e.shiftKey ? redoHistory(prev) : undoHistory(prev);
        });
        return;
      }

      if (e.shiftKey && !mod && e.key.toLowerCase() === "p") {
        e.preventDefault();
        setPreviewMode((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSave, previewMode, mobileDrawer]);

  // Focus trap for mobile bottom-sheet drawer (<1024px)
  useEffect(() => {
    if (mobileDrawer === "none") return;
    const container = drawerRef.current;
    if (!container) return;

    const getFocusable = () =>
      Array.from(
        container.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);

    const raf = requestAnimationFrame(() => {
      const items = getFocusable();
      items[0]?.focus();
    });

    const onTrapKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = getFocusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !container.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !container.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onTrapKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onTrapKey);
    };
  }, [mobileDrawer]);

  const handleReorderSection = (fromIdx: number, toIdx: number) => {
    commitChange((draft) => {
      const order = [...draft.sectionOrder];
      const [moved] = order.splice(fromIdx, 1);
      if (!moved) return;
      order.splice(toIdx, 0, moved);
      draft.sectionOrder = order;
      const neighbor = order[toIdx + 1] ?? order[toIdx - 1];
      setAnnouncement(
        neighbor ? `Moved ${moved} near ${neighbor}` : `Reordered ${moved}`,
      );
    });
  };

  const handleMoveSectionDelta = (key: SectionKey, delta: -1 | 1) => {
    if (!profile) return;
    const idx = profile.sectionOrder.indexOf(key);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= profile.sectionOrder.length) return;
    handleReorderSection(idx, nextIdx);
  };

  const handleToggleVisibility = (key: SectionKey) => {
    setHistory((prev) => {
      if (!prev) return prev;
      const nextVisible = !isSectionVisible(prev.present, key);
      const next = setSectionVisibility(prev.present, key, nextVisible);
      setAnnouncement(`${nextVisible ? "Shown" : "Hidden"} ${key} section`);
      return pushHistory(prev, next);
    });
  };

  const handleSelectValidationError = (err: DraftValidationError) => {
    setFieldErrors({ [err.fieldId]: err.message });
    setSelectedNode(err.section === "identity" && err.fieldId.startsWith("field-seo") ? "page" : err.section);
    requestAnimationFrame(() => {
      const el = document.getElementById(err.fieldId);
      el?.focus();
    });
  };

  if (loading) {
    return (
      <div data-studio="editor" aria-busy="true" aria-label="Loading visual editor">
        <div class="ve-topbar">
          <div class="ve-skeleton-bar" style={{ width: "160px", height: "24px" }} />
          <div class="ve-skeleton-bar" style={{ width: "220px", height: "24px" }} />
          <div class="ve-skeleton-bar" style={{ width: "140px", height: "24px" }} />
        </div>
        <div class="ve-workspace">
          <div class="ve-rail-left" style={{ padding: "12px", gap: "10px" }}>
            <div class="ve-skeleton-bar" style={{ height: "28px" }} />
            <div class="ve-skeleton-bar" style={{ height: "24px" }} />
            <div class="ve-skeleton-bar" style={{ height: "24px" }} />
            <div class="ve-skeleton-bar" style={{ height: "24px" }} />
          </div>
          <div class="ve-stage">
            <div class="ve-skeleton-bar" style={{ width: "min(760px, 100%)", height: "540px" }} />
          </div>
          <div class="ve-rail-right" style={{ padding: "12px", gap: "10px" }}>
            <div class="ve-skeleton-bar" style={{ height: "28px" }} />
            <div class="ve-skeleton-bar" style={{ height: "42px" }} />
            <div class="ve-skeleton-bar" style={{ height: "96px" }} />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !profile || !history) {
    return (
      <div data-studio="editor" style={{ alignItems: "center", justifyContent: "center", padding: "24px" }}>
        <div class="ve-card-box" style={{ maxWidth: "420px", textAlign: "center", padding: "24px" }}>
          <p style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: 600 }}>
            {loadError ?? "Could not open the visual editor."}
          </p>
          <div style={{ display: "flex", gap: "8px", justifyContent: "center" }}>
            <button type="button" class="ve-btn ve-btn--primary" onClick={() => void loadPortfolio()}>
              Retry
            </button>
            <a href="/dashboard" class="ve-btn ve-btn--surface">
              Back to Dashboard
            </a>
          </div>
        </div>
      </div>
    );
  }

  const leftRailElement = (
    <EditorLeftRail
      profile={profile}
      activeTab={leftTab}
      selectedNode={selectedNode}
      onTabChange={setLeftTab}
      onSelectNode={(node) => {
        setSelectedNode(node);
        if (mobileDrawer === "layers") setMobileDrawer("none");
      }}
      onToggleVisibility={handleToggleVisibility}
      onReorderSection={handleReorderSection}
      onAddWorkItem={() => {
        const id = `work-${Date.now()}`;
        commitChange((d) => {
          if (d.work.items.length < 8) {
            d.work.items.push({
              id,
              title: "New project",
              description: "Outline the scope, role, and measurable result.",
            });
          }
        });
        setSelectedNode(`work:${id}`);
      }}
      onDuplicateWorkItem={(id) => {
        commitChange((d) => {
          if (d.work.items.length >= 8) return;
          const idx = d.work.items.findIndex((w) => w.id === id);
          if (idx < 0) return;
          const copy = structuredClone(d.work.items[idx]);
          copy.id = `work-${Date.now()}`;
          copy.title = `${copy.title} (Copy)`.slice(0, 100);
          d.work.items.splice(idx + 1, 0, copy);
        });
      }}
      onDeleteWorkItem={(id) => {
        commitChange((d) => {
          d.work.items = d.work.items.filter((w) => w.id !== id);
        });
        if (selectedNode === `work:${id}`) setSelectedNode("work");
      }}
      onChangeTheme={(id: ThemeId) => {
        commitChange((d) => {
          d.theme.id = id;
          d.theme.accentColor = THEME_REGISTRY[id].defaultAccent;
        });
      }}
      onChangeAccent={(hex) => {
        commitChange((d) => {
          d.theme.accentColor = hex;
          d.identity.avatar.accentColor = hex;
        });
      }}
      onChangeStyleToken={(patch: {
        fontPairing?: FontPairing;
        density?: DensityScale;
        radius?: RadiusScale;
      }) => {
        commitChange((d) => {
          d.styleTokens = { ...(d.styleTokens ?? {}), ...patch };
        });
      }}
      onToggleFooterBadge={(hide) => {
        commitChange((d) => {
          d.theme.hideFooterBadge = hide;
        });
      }}
      onResetThemeDefaults={() => {
        commitChange((d) => {
          d.theme.accentColor = THEME_REGISTRY[d.theme.id].defaultAccent;
          d.styleTokens = undefined;
          d.theme.hideFooterBadge = false;
        });
      }}
      onApplyAsset={(url, target) => {
        commitChange((d) => {
          if (target === "avatar") {
            d.identity.avatar.mode = "image";
            d.identity.avatar.imageUrl = url;
          } else if (target === "og") {
            d.seo = { ...(d.seo ?? {}), ogImageUrl: url };
          } else if (target === "work" && d.work.items.length > 0) {
            const idx = selectedNode.startsWith("work:")
              ? d.work.items.findIndex((w) => w.id === selectedNode.slice(5))
              : 0;
            if (idx >= 0) d.work.items[idx].thumbnailUrl = url;
          }
        });
      }}
    />
  );

  const inspectorElement = (
    <EditorInspector
      profile={profile}
      slug={slug}
      appHost={appHost}
      selectedNode={selectedNode}
      fieldErrors={fieldErrors}
      onUpdateProfile={commitChange}
      onToggleVisibility={handleToggleVisibility}
      onMoveSection={handleMoveSectionDelta}
      onOpenStylesTab={() => {
        setLeftTab("styles");
        if (mobileDrawer !== "none") setMobileDrawer("styles");
      }}
      onSelectNode={setSelectedNode}
      onRenameSlug={async (nextSlug) => {
        const res = await fetch("/api/portfolio", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: nextSlug }),
        });
        if (!res.ok) throw new Error("Could not rename handle");
        setSlug(nextSlug);
      }}
    />
  );

  return (
    <div data-studio="editor">
      <div class="ve-sr-only" aria-live="polite">
        {announcement}
      </div>

      <EditorTopBar
        slug={slug}
        siteTitle={profile.identity.fullName}
        dirty={dirty}
        saving={saving}
        savedFlash={savedFlash}
        canUndo={canUndo(history)}
        canRedo={canRedo(history)}
        breakpoint={breakpoint}
        zoomMode={zoomMode}
        effectiveZoom={effectiveZoom}
        previewMode={previewMode}
        onUndo={() => setHistory((prev) => (prev ? undoHistory(prev) : prev))}
        onRedo={() => setHistory((prev) => (prev ? redoHistory(prev) : prev))}
        onBreakpointChange={setBreakpoint}
        onZoomModeChange={setZoomMode}
        onSave={() => void handleSave()}
        onTogglePreview={() => setPreviewMode((v) => !v)}
        onOpenPublishModal={() => setPublishModalOpen(true)}
        onBackToDashboard={() => {
          if (dirty) {
            leaveTriggerRef.current =
              typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null;
            setLeaveModalOpen(true);
            return;
          }
          window.location.href = "/dashboard";
        }}
      />

      {actionError && !previewMode && (
        <div class="ve-error-banner" role="alert">
          <span>{actionError}</span>
          <div style={{ display: "flex", gap: "6px" }}>
            <button type="button" class="ve-btn ve-btn--surface" style={{ height: "24px" }} onClick={() => void handleSave()}>
              Retry
            </button>
            <button type="button" class="ve-btn" style={{ height: "24px" }} onClick={() => setActionError(null)}>
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div class={`ve-workspace${previewMode ? " ve-workspace--preview" : ""}`}>
        {leftRailElement}

        <EditorCanvas
          profile={profile}
          breakpoint={breakpoint}
          zoomMode={zoomMode}
          effectiveZoom={effectiveZoom}
          previewMode={previewMode}
          selectedNode={selectedNode}
          onComputedFitZoom={setFitZoom}
          onSelectNode={setSelectedNode}
          onMoveSection={handleMoveSectionDelta}
          onHideSection={(key) => handleToggleVisibility(key)}
          onResetSection={(key) => {
            const orig = initialDraftRef.current;
            if (!orig) return;
            commitChange((d) => {
              if (key === "identity") d.identity = structuredClone(orig.identity);
              else if (key === "about") d.about = structuredClone(orig.about);
              else if (key === "highlights") d.highlights = structuredClone(orig.highlights);
              else if (key === "work") d.work = structuredClone(orig.work);
              else if (key === "services") d.services = structuredClone(orig.services);
              else if (key === "credentials") d.credentials = structuredClone(orig.credentials);
              else if (key === "contact") d.contact = structuredClone(orig.contact);
            });
          }}
          onInlineFieldChange={(field, value) => {
            commitChange((d) => {
              if (field === "fullName") d.identity.fullName = value;
              else if (field === "headline") d.identity.headline = value;
              else if (field === "bio") d.about.bio = value;
            }, true);
          }}
        />

        {inspectorElement}
      </div>

      {/* Mobile (<1024px) Bottom Studio Bar & Accessible Drawers */}
      {!previewMode && (
        <nav class="ve-mobile-bar" aria-label="Mobile studio panels">
          <button
            type="button"
            class="ve-seg-btn"
            aria-pressed={mobileDrawer === "layers"}
            onClick={(e) => {
              drawerTriggerRef.current = e.currentTarget as HTMLButtonElement;
              setLeftTab("layers");
              setMobileDrawer(mobileDrawer === "layers" ? "none" : "layers");
            }}
          >
            Layers
          </button>
          <button
            type="button"
            class="ve-seg-btn"
            aria-pressed={mobileDrawer === "none"}
            onClick={() => setMobileDrawer("none")}
          >
            Canvas
          </button>
          <button
            type="button"
            class="ve-seg-btn"
            aria-pressed={mobileDrawer === "inspector"}
            onClick={(e) => {
              drawerTriggerRef.current = e.currentTarget as HTMLButtonElement;
              setMobileDrawer(mobileDrawer === "inspector" ? "none" : "inspector");
            }}
          >
            Inspector
          </button>
          <button
            type="button"
            class="ve-seg-btn"
            aria-pressed={mobileDrawer === "styles"}
            onClick={(e) => {
              drawerTriggerRef.current = e.currentTarget as HTMLButtonElement;
              setLeftTab("styles");
              setMobileDrawer(mobileDrawer === "styles" ? "none" : "styles");
            }}
          >
            Styles
          </button>
        </nav>
      )}

      {!previewMode && mobileDrawer !== "none" && (
        <div
          class="ve-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${mobileDrawer} panel`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setMobileDrawer("none");
              drawerTriggerRef.current?.focus();
            }
          }}
        >
          <div ref={drawerRef} class="ve-drawer">
            <div class="ve-inspector-header">
              <strong style={{ textTransform: "capitalize" }}>{mobileDrawer}</strong>
              <button
                type="button"
                class="ve-btn ve-btn--icon"
                aria-label="Close drawer"
                onClick={() => {
                  setMobileDrawer("none");
                  drawerTriggerRef.current?.focus();
                }}
              >
                ✕
              </button>
            </div>
            <div class="ve-rail-scroll" style={{ padding: 0 }}>
              {mobileDrawer === "inspector" ? (
                <div style={{ display: "block" }}>{inspectorElement}</div>
              ) : (
                <div style={{ display: "block" }}>{leftRailElement}</div>
              )}
            </div>
          </div>
        </div>
      )}

      <PublishReviewModal
        open={publishModalOpen}
        draft={profile}
        published={publishedJson}
        isPublished={isPublished}
        liveUrl={liveUrl}
        publishing={publishing}
        onClose={() => setPublishModalOpen(false)}
        onConfirmPublish={handlePublish}
        onConfirmUnpublish={handleUnpublish}
        onSelectError={handleSelectValidationError}
      />

      {leaveModalOpen && (
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLeaveModalOpen(false);
          }}
        >
          <div
            ref={leaveDialogRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="ve-leave-title"
            class="ve-card-box"
            style={{
              width: "100%",
              maxWidth: "380px",
              margin: 0,
              padding: "20px",
              background: "#131316",
              borderColor: "rgba(255,255,255,0.12)",
            }}
          >
            <h2 id="ve-leave-title" style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: "#FAFAFA" }}>
              Discard unsaved changes?
            </h2>
            <p style={{ margin: "6px 0 0", fontSize: "13px", lineHeight: 1.5, color: "#A1A1AA" }}>
              Leaving the visual editor now will lose your unsaved edits.
            </p>
            <div style={{ marginTop: "16px", display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                ref={leaveKeepBtnRef}
                type="button"
                class="ve-btn ve-btn--surface"
                onClick={() => setLeaveModalOpen(false)}
              >
                Keep editing
              </button>
              <button
                type="button"
                class="ve-btn ve-btn--danger"
                onClick={() => {
                  window.location.href = "/dashboard";
                }}
              >
                Discard changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default VisualEditorApp;
