import { useEffect, useRef, useState } from "preact/hooks";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import { buildPortfolioPath } from "../../lib/routing/host";
import type { EditorSection } from "../../lib/dashboard/state";
import { CURATED_ACCENT_COLORS } from "../../lib/presets/roles";
import { THEME_LIST, THEME_REGISTRY } from "../../themes/registry";
import {
  FOOTER_BADGE_LOCK_NOTICE,
  moveSectionOrder,
  REORDERABLE_SECTIONS,
  studioSections,
  themeIsLocked,
  themeLockNotice,
} from "../../lib/studio";
import { DashboardPreview } from "./DashboardPreview";
import { EditorForm } from "./EditorForm";
import { useModalA11y } from "./useModalA11y";

export interface DashboardEditorProps {
  profile: PortfolioProfile;
  plan: Plan;
  appHost: string;
  slug: string;
  liveUrl: string;
  isPublished: boolean;
  dirty: boolean;
  saving: boolean;
  publishing: boolean;
  saved: boolean;
  offline?: boolean;
  activeSection: EditorSection;
  fieldErrors: Record<string, string>;
  notice?: string | null;
  error?: string | null;
  onRetryError?: () => void;
  publishedUrl?: string | null;
  billingAvailable?: boolean;
  onSectionChange: (section: EditorSection) => void;
  onProfileChange: (next: PortfolioProfile) => void;
  onSave: () => void | Promise<void>;
  onPublish: () => void | Promise<void>;
  onUnpublish: () => void | Promise<void>;
  onOpenQr?: () => void;
  onSeePro?: () => void;
  initialFocus?: "theme" | "publish" | null;
  onInitialFocusHandled?: () => void;
  /** Test/SSR overrides; the live page derives both from the URL. */
  initialMode?: StudioMode;
  initialDetail?: EditorSection | null;
}

type StudioMode = "content" | "design";

function initialMode(): StudioMode {
  if (typeof window === "undefined") return "content";
  return new URLSearchParams(window.location.search).get("mode") === "design" ? "design" : "content";
}

function initialDetail(activeSection: EditorSection): EditorSection | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).has("section") ? activeSection : null;
}

export function DashboardEditor({
  profile,
  plan,
  appHost,
  slug,
  liveUrl,
  isPublished,
  dirty,
  saving,
  publishing,
  saved,
  offline = false,
  activeSection,
  fieldErrors,
  notice,
  error,
  onRetryError,
  publishedUrl,
  billingAvailable = false,
  onSectionChange,
  onProfileChange,
  onSave,
  onPublish,
  onUnpublish,
  onOpenQr,
  onSeePro,
  initialFocus,
  onInitialFocusHandled,
  initialMode: initialModeProp,
  initialDetail: initialDetailProp,
}: DashboardEditorProps) {
  const [mode, setMode] = useState<StudioMode>(() => initialModeProp ?? initialMode());
  const [detail, setDetail] = useState<EditorSection | null>(() =>
    initialDetailProp !== undefined ? initialDetailProp : initialDetail(activeSection),
  );
  const [focusIndex, setFocusIndex] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const [proNotice, setProNotice] = useState<string | null>(null);
  const [previewProfile, setPreviewProfile] = useState(profile);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const unpublishDialogRef = useModalA11y(confirmUnpublish, () => setConfirmUnpublish(false));
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previewTriggerRef = useRef<HTMLButtonElement>(null);
  const previewCloseRef = useRef<HTMLButtonElement>(null);
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const detailRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const pendingDetailFocusRef = useRef(false);
  const pendingCloseFocusRef = useRef<EditorSection | null>(null);
  const modeRefs = useRef<Record<StudioMode, HTMLButtonElement | null>>({ content: null, design: null });
  const busy = saving || publishing;
  const pagePath = `${appHost}${buildPortfolioPath(slug)}`;
  const displayUrl = liveUrl || pagePath;
  const statusLabel = isPublished ? "Live" : "Draft";
  const saveStatus = saving
    ? "Saving..."
    : publishing
      ? "Publishing..."
      : dirty
        ? "Unsaved changes"
        : saved
          ? "Saved"
          : "No changes yet";
  const saveStatusClass =
    dirty || saving || publishing ? "chip--warn" : saved ? "chip--live" : "chip--draft";
  const rows = studioSections(profile, plan);
  const selectedRow = detail ? rows.find((row) => row.id === detail) ?? null : null;

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      for (const store of [window.localStorage, window.sessionStorage]) {
        store.setItem("__monogram_probe", "1");
        store.removeItem("__monogram_probe");
      }
    } catch {
      setStorageUnavailable(true);
    }
  }, []);

  // Text edits reach the preview after 150ms; design controls apply immediately.
  useEffect(() => {
    if (typeof window === "undefined") {
      setPreviewProfile(profile);
      return;
    }
    const timer = window.setTimeout(() => setPreviewProfile(profile), 150);
    return () => window.clearTimeout(timer);
  }, [profile]);

  const applyImmediately = (next: PortfolioProfile) => {
    onProfileChange(next);
    setPreviewProfile(next);
  };

  const setUrl = (nextMode: StudioMode, nextSection: EditorSection | null) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextMode === "design") url.searchParams.set("mode", "design");
    else url.searchParams.delete("mode");
    if (nextSection) url.searchParams.set("section", nextSection);
    else url.searchParams.delete("section");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const switchMode = (next: StudioMode, focus = false) => {
    setMode(next);
    setProNotice(null);
    setUrl(next, next === "content" ? detail : null);
    if (focus) modeRefs.current[next]?.focus();
  };

  const openSection = (section: EditorSection) => {
    pendingDetailFocusRef.current = true;
    setDetail(section);
    onSectionChange(section);
    setUrl("content", section);
  };

  // Opening a section unmounts the focused row; move focus into the detail
  // so Escape works immediately. Closing remounts the list, so refocus the
  // row after the render that restores it.
  useEffect(() => {
    if (detail && pendingDetailFocusRef.current) {
      pendingDetailFocusRef.current = false;
      (backRef.current ?? detailRef.current)?.focus();
    }
    if (!detail && pendingCloseFocusRef.current) {
      const previous = pendingCloseFocusRef.current;
      pendingCloseFocusRef.current = null;
      rowRefs.current[previous]?.focus();
    }
  }, [detail]);

  const closeSection = () => {
    pendingCloseFocusRef.current = detail;
    setDetail(null);
    setUrl("content", null);
  };

  const moveSection = (section: EditorSection, direction: -1 | 1) => {
    const next = moveSectionOrder(profile.sectionOrder, section, direction);
    if (!next) return;
    onProfileChange({ ...profile, sectionOrder: next as PortfolioProfile["sectionOrder"] });
    const position = next.indexOf(section) + 1;
    setAnnouncement(
      `${section.charAt(0).toUpperCase() + section.slice(1)} moved to position ${position} of ${next.length}.`,
    );
  };

  const selectTheme = (themeId: PortfolioProfile["theme"]["id"]) => {
    if (themeIsLocked(themeId, plan)) {
      setProNotice(themeLockNotice(themeId, billingAvailable));
      return;
    }
    setProNotice(null);
    const meta = THEME_REGISTRY[themeId];
    applyImmediately({
      ...profile,
      theme: { ...profile.theme, id: themeId, accentColor: meta.defaultAccent },
    });
  };

  const toggleBadge = (hide: boolean) => {
    if (plan === "free" && hide) {
      setProNotice(FOOTER_BADGE_LOCK_NOTICE);
      return;
    }
    setProNotice(null);
    applyImmediately({ ...profile, theme: { ...profile.theme, hideFooterBadge: hide } });
  };

  const pickAccent = (color: string) => {
    setProNotice(null);
    applyImmediately({
      ...profile,
      theme: { ...profile.theme, accentColor: color },
      identity: {
        ...profile.identity,
        avatar: { ...profile.identity.avatar, accentColor: color },
      },
    });
  };

  const moveFocus = (index: number, key: string) => {
    let nextIndex = index;
    if (key === "ArrowDown") nextIndex = Math.min(rows.length - 1, index + 1);
    else if (key === "ArrowUp") nextIndex = Math.max(0, index - 1);
    else if (key === "Home") nextIndex = 0;
    else if (key === "End") nextIndex = rows.length - 1;
    else return;
    const next = rows[nextIndex];
    if (!next) return;
    setFocusIndex(nextIndex);
    rowRefs.current[next.id]?.focus();
  };

  const moveModeFocus = (current: StudioMode, key: string) => {
    if (key !== "ArrowLeft" && key !== "ArrowRight") return;
    const next: StudioMode = current === "content" ? "design" : "content";
    switchMode(next, true);
  };

  useEffect(() => {
    if (!initialFocus) return;
    const selector =
      initialFocus === "theme" ? "[data-theme-option]" : "[data-publish-btn]";
    const target = document.querySelector<HTMLElement>(selector);
    const visible = Boolean(target && target.getClientRects().length > 0);
    if (visible && target) {
      target.focus();
    } else if (initialFocus === "theme") {
      setMode("design");
      setUrl("design", null);
      window.setTimeout(() => {
        document.querySelector<HTMLElement>("[data-theme-option]")?.focus();
      }, 0);
    }
    onInitialFocusHandled?.();
  }, [initialFocus]);

  const closePreview = () => {
    const dialog = dialogRef.current;
    if (dialog?.open && typeof dialog.close === "function") dialog.close();
    setPreviewOpen(false);
    previewTriggerRef.current?.focus();
  };

  useEffect(() => {
    if (!previewOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    previewCloseRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog.open && typeof dialog.close === "function") dialog.close();
    };
  }, [previewOpen]);

  return (
    <div class="editor-wrap">
      <div class="actionbar" aria-label="Editor actions">
        <div class="actionbar__status">
          <span class={`chip ${isPublished ? "chip--live" : "chip--draft"}`}>{statusLabel}</span>
          <span class="actionbar__url">{displayUrl}</span>
          <span class={`chip ${saveStatusClass}`} role="status">{saveStatus}</span>
          {offline && <span class="chip chip--warn">Offline</span>}
        </div>
        <div class="actionbar__actions">
          <button
            ref={previewTriggerRef}
            type="button"
            class="btn btn--secondary btn--sm preview-trigger"
            onClick={() => setPreviewOpen(true)}
          >
            Preview
          </button>
          <details class="menu">
            <summary class="btn btn--ghost btn--sm">More</summary>
            <div class="menu__panel">
              {isPublished && liveUrl && (
                <a href={liveUrl} target="_blank" rel="noopener" class="menu__link">
                  View site ↗
                </a>
              )}
              {onOpenQr && <button type="button" onClick={onOpenQr}>QR code</button>}
              {isPublished && (
                <button type="button" onClick={() => setConfirmUnpublish(true)} disabled={busy}>
                  Unpublish page
                </button>
              )}
            </div>
          </details>
          <button
            type="button"
            class="btn btn--secondary btn--sm"
            disabled={!dirty || busy || offline}
            onClick={() => void onSave()}
          >
            {saving ? "Saving..." : "Save draft"}
          </button>
          <button
            type="button"
            class="btn btn--primary btn--sm"
            data-publish-btn
            disabled={busy || offline}
            onClick={() => void onPublish()}
          >
            {publishing ? "Publishing..." : isPublished ? "Publish updates" : "Publish"}
          </button>
        </div>
      </div>

      {publishedUrl && (
        <div class="notice notice--info" role="status" style="margin-bottom:16px">
          <div>
            Your page is live at <span class="mono">{publishedUrl}</span>.{" "}
            <a href={publishedUrl} target="_blank" rel="noopener">View site</a>
          </div>
        </div>
      )}
      {notice && (
        <div class="notice notice--info" role="status" style="margin-bottom:16px">
          <p>{notice}</p>
        </div>
      )}
      {error && (
        <div class="notice notice--danger" role="alert" style="margin-bottom:16px">
          <div>
            <b>{error}</b>
            {onRetryError && (
              <div class="actions">
                <button type="button" class="btn btn--secondary btn--sm" onClick={onRetryError}>
                  Try again
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div class="studio-topmenu">
        <details class="menu">
          <summary class="btn btn--ghost btn--sm">More</summary>
          <div class="menu__panel">
            {isPublished && liveUrl && (
              <a href={liveUrl} target="_blank" rel="noopener" class="menu__link">View site ↗</a>
            )}
            {onOpenQr && <button type="button" onClick={onOpenQr}>QR code</button>}
            {isPublished && (
              <button type="button" onClick={() => setConfirmUnpublish(true)} disabled={busy}>Unpublish page</button>
            )}
          </div>
        </details>
      </div>

      {storageUnavailable && (
        <div class="notice notice--warn" role="status" style="margin-bottom:12px">
          Browser storage is unavailable. Your draft stays active in this tab until you close it.
        </div>
      )}

      <div class="studio">
        <section class="studio__rail" aria-label="Studio">
          <div class="seg" role="tablist" aria-label="Studio mode">
            {(["content", "design"] as StudioMode[]).map((item) => (
              <button
                key={item}
                ref={(el) => { modeRefs.current[item] = el; }}
                type="button"
                role="tab"
                id={`studio-tab-${item}`}
                class="seg__btn"
                aria-selected={mode === item}
                aria-controls="studio-rail-panel"
                tabindex={mode === item ? 0 : -1}
                onClick={() => switchMode(item)}
                onKeyDown={(event) => moveModeFocus(item, event.key)}
              >
                {item === "content" ? "Content" : "Design"}
              </button>
            ))}
          </div>

          <div id="studio-rail-panel" role="tabpanel" aria-labelledby={`studio-tab-${mode}`} class="studio__rail-body">
            {mode === "content" && !detail && (
              <div>
                <p class="eyebrow" style="margin:0 0 8px">Sections</p>
                <ul class="rail-list" role="list">
                  {rows.map((row, index) => {
                    const reorderable = REORDERABLE_SECTIONS.includes(row.id);
                    const orderIndex = reorderable
                      ? profile.sectionOrder.indexOf(row.id as (typeof profile.sectionOrder)[number])
                      : -1;
                    return (
                      <li key={row.id} class="rail-row">
                        <button
                          ref={(el) => { rowRefs.current[row.id] = el; }}
                          type="button"
                          class="rail-row__btn"
                          tabindex={index === focusIndex ? 0 : -1}
                          onClick={() => openSection(row.id)}
                          onFocus={() => setFocusIndex(index)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              openSection(row.id);
                              return;
                            }
                            moveFocus(index, event.key);
                          }}
                        >
                          <span class="rail-row__label">{row.label}</span>
                          <span class={`chip ${row.status === "Off" ? "chip--draft" : row.status === "Empty" ? "chip--free" : "chip--soft"}`}>{row.status}</span>
                        </button>
                        {reorderable && (
                          <span class="rail-row__move">
                            <button
                              type="button"
                              class="rail-move"
                              aria-label={`Move ${row.label} up`}
                              disabled={orderIndex <= 0}
                              onClick={() => moveSection(row.id, -1)}
                            >↑</button>
                            <button
                              type="button"
                              class="rail-move"
                              aria-label={`Move ${row.label} down`}
                              disabled={orderIndex < 0 || orderIndex >= profile.sectionOrder.length - 1}
                              onClick={() => moveSection(row.id, 1)}
                            >↓</button>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <p class="sr-only" role="status" aria-live="polite">{announcement}</p>
              </div>
            )}

            {mode === "content" && detail && selectedRow && (
              <div
                ref={detailRef}
                tabIndex={-1}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    closeSection();
                  }
                }}
              >
                <div class="studio-detail__head">
                  <button ref={backRef} type="button" class="btn btn--ghost btn--sm rail-back" onClick={closeSection}>
                    ← All sections
                  </button>
                  <b class="ink-item-title" style="flex:1">{selectedRow.label}</b>
                  {selectedRow.toggleable && (
                    <label class="switch">
                      <input
                        type="checkbox"
                        role="switch"
                        checked={selectedRow.enabled}
                        aria-checked={selectedRow.enabled}
                        onChange={(event) => {
                          const enabled = (event.currentTarget as HTMLInputElement).checked;
                          onProfileChange({
                            ...profile,
                            [detail]: { ...(profile[detail] as { enabled: boolean }), enabled },
                          } as PortfolioProfile);
                        }}
                      />
                      <span class="ink-small">Enabled</span>
                    </label>
                  )}
                </div>
                <EditorForm
                  profile={profile}
                  plan={plan}
                  activeSection={detail}
                  fieldErrors={fieldErrors}
                  onChange={onProfileChange}
                  onSeePro={onSeePro}
                />
              </div>
            )}

            {mode === "design" && (
              <div class="stack" style="gap:18px">
                {proNotice && (
                  <div class="notice notice--pro" role="status">{proNotice}</div>
                )}
                <div>
                  <p class="eyebrow" style="margin:0 0 8px">Theme</p>
                  <div class="theme-grid" role="group" aria-label="Theme">
                    {THEME_LIST.map((theme) => {
                      const pressed = theme.id === profile.theme.id;
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          data-theme-option
                          class="theme-opt"
                          aria-pressed={pressed}
                          onClick={() => selectTheme(theme.id)}
                        >
                          <span class="theme-opt__name">{theme.name}</span>
                          <span class={`chip ${theme.tier === "pro" ? "chip--pro" : "chip--free"}`}>{theme.tier === "pro" ? "Pro" : "Free"}</span>
                          <span class="theme-opt__tag">{theme.tagline}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p class="eyebrow" style="margin:0 0 8px">Accent color</p>
                  <div class="row" role="group" aria-label="Accent color">
                    {CURATED_ACCENT_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        class="swatch"
                        style={`background:${color}`}
                        aria-label={color}
                        aria-pressed={profile.theme.accentColor === color}
                        onClick={() => pickAccent(color)}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <p class="eyebrow" style="margin:0 0 8px">Publishing</p>
                  <label class="row" style="min-height:40px">
                    <input
                      type="checkbox"
                      checked={profile.theme.hideFooterBadge}
                      onChange={(event) => toggleBadge((event.currentTarget as HTMLInputElement).checked)}
                    />
                    <span class="ink-small">Hide “Built with monogram-cv.pages.dev” badge</span>
                    {plan === "free" && <span class="chip chip--pro">Pro</span>}
                  </label>
                  <p class="meta" style="margin:6px 0 0">Section order is adjusted in Content mode.</p>
                  <button type="button" class="btn btn--link" onClick={() => { switchMode("content"); setDetail(null); setUrl("content", null); }}>
                    Edit section order
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        <aside class="studio__stage" aria-label="Live preview">
          <DashboardPreview
            profile={previewProfile}
            plan={plan}
            onChange={applyImmediately}
            onSeePro={onSeePro}
          />
        </aside>
      </div>

      {previewOpen && (
        <dialog
          ref={dialogRef}
          aria-labelledby="pv-dialog-title"
          class="preview-dialog"
          onCancel={(event) => {
            event.preventDefault();
            closePreview();
          }}
        >
          <div class="preview-dialog__bar">
            <button
              ref={previewCloseRef}
              type="button"
              class="btn btn--secondary btn--sm"
              onClick={closePreview}
            >
              Close
            </button>
            <b id="pv-dialog-title" class="small">Preview</b>
          </div>
          <div class="preview-dialog__body">
            <DashboardPreview
              profile={previewProfile}
              plan={plan}
              onChange={applyImmediately}
              onSeePro={onSeePro}
            />
          </div>
        </dialog>
      )}

      {confirmUnpublish && (
        <div class="modal-backdrop">
          <div ref={unpublishDialogRef} role="dialog" aria-modal="true" aria-labelledby="unpublish-h" class="modal">
            <h2 id="unpublish-h">Unpublish your page?</h2>
            <p>
              Your content stays saved, but <span class="mono">{displayUrl}</span> will stop working.
            </p>
            <div class="row" style="justify-content:flex-end;margin-top:16px">
              <button type="button" class="btn btn--secondary" onClick={() => setConfirmUnpublish(false)}>
                Cancel
              </button>
              <button
                type="button"
                class="btn btn--danger"
                disabled={busy}
                onClick={() => {
                  setConfirmUnpublish(false);
                  void onUnpublish();
                }}
              >
                {busy ? "Unpublishing..." : "Unpublish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardEditor;
