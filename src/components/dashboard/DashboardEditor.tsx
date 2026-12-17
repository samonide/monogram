import { useEffect, useRef, useState } from "preact/hooks";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import { buildPortfolioPath } from "../../lib/routing/host";
import {
  EDITOR_SECTIONS,
  type EditorSection,
} from "../../lib/dashboard/state";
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
  onSectionChange: (section: EditorSection) => void;
  onProfileChange: (next: PortfolioProfile) => void;
  onSave: () => void | Promise<void>;
  onPublish: () => void | Promise<void>;
  onUnpublish: () => void | Promise<void>;
  onOpenQr?: () => void;
  onSeePro?: () => void;
  initialFocus?: "theme" | "publish" | null;
  onInitialFocusHandled?: () => void;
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
  onSectionChange,
  onProfileChange,
  onSave,
  onPublish,
  onUnpublish,
  onOpenQr,
  onSeePro,
  initialFocus,
  onInitialFocusHandled,
}: DashboardEditorProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const unpublishDialogRef = useModalA11y(confirmUnpublish, () => setConfirmUnpublish(false));
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingDialogFocusRef = useRef<"theme" | null>(null);
  const previewTriggerRef = useRef<HTMLButtonElement>(null);
  const previewCloseRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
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

  useEffect(() => {
    if (!initialFocus) return;
    const selector =
      initialFocus === "theme" ? "[data-theme-option]" : "[data-publish-btn]";
    const target = document.querySelector<HTMLElement>(selector);
    const visible = Boolean(target && target.getClientRects().length > 0);
    if (visible && target) {
      target.focus();
    } else if (initialFocus === "theme") {
      // The inline preview (and its theme picker) is hidden on narrow screens.
      pendingDialogFocusRef.current = "theme";
      setPreviewOpen(true);
    }
    onInitialFocusHandled?.();
  }, [initialFocus]);

  const closePreview = () => {
    const dialog = dialogRef.current;
    if (dialog?.open && typeof dialog.close === "function") {
      dialog.close();
    }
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
    if (pendingDialogFocusRef.current === "theme") {
      pendingDialogFocusRef.current = null;
      const themeOption = dialog.querySelector<HTMLElement>("[data-theme-option]");
      if (themeOption) themeOption.focus();
      else previewCloseRef.current?.focus();
    } else {
      previewCloseRef.current?.focus();
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog.open && typeof dialog.close === "function") {
        dialog.close();
      }
    };
  }, [previewOpen]);

  const moveTabFocus = (currentIndex: number, key: string) => {
    let nextIndex = currentIndex;
    if (key === "ArrowRight") nextIndex = (currentIndex + 1) % EDITOR_SECTIONS.length;
    else if (key === "ArrowLeft") nextIndex = (currentIndex - 1 + EDITOR_SECTIONS.length) % EDITOR_SECTIONS.length;
    else if (key === "Home") nextIndex = 0;
    else if (key === "End") nextIndex = EDITOR_SECTIONS.length - 1;
    else return;
    const next = EDITOR_SECTIONS[nextIndex];
    if (!next) return;
    onSectionChange(next.id);
    tabRefs.current[next.id]?.focus();
  };

  const workLimit = plan === "pro" ? 8 : 4;

  return (
    <div class="editor-wrap">
      <div class="actionbar" aria-label="Editor actions">
        <div class="actionbar__status">
          <span class={`chip ${isPublished ? "chip--live" : "chip--draft"}`}>{statusLabel}</span>
          <span class="actionbar__url">{displayUrl}</span>
          <span class={`chip ${saveStatusClass}`} role="status">
            {saveStatus}
          </span>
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
              {onOpenQr && (
                <button type="button" onClick={onOpenQr}>
                  QR code
                </button>
              )}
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

      <div
        class="tabs"
        role="tablist"
        aria-label="Page sections"
      >
        {EDITOR_SECTIONS.map((section, index) => {
          const active = activeSection === section.id;
          const sectionData =
            section.id === "identity" || section.id === "contact"
              ? null
              : (profile[section.id] as { enabled: boolean });
          return (
            <button
              key={section.id}
              ref={(el) => {
                tabRefs.current[section.id] = el as HTMLButtonElement | null;
              }}
              id={`editor-tab-${section.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={active ? `editor-panel-${section.id}` : undefined}
              tabindex={active ? 0 : -1}
              onClick={() => onSectionChange(section.id)}
              onKeyDown={(event) => moveTabFocus(index, event.key)}
            >
              {section.label}
              {sectionData && !sectionData.enabled && <span class="chip chip--draft">Off</span>}
              {section.id === "work" && (
                <span class="chip chip--free">
                  {profile.work.items.length}/{workLimit}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div class="editor">
        <div class="editor__form">
          <div
            role="tabpanel"
            id={`editor-panel-${activeSection}`}
            aria-labelledby={`editor-tab-${activeSection}`}
            tabindex={0}
          >
            <EditorForm
              profile={profile}
              plan={plan}
              activeSection={activeSection}
              fieldErrors={fieldErrors}
              onChange={onProfileChange}
              onSeePro={onSeePro}
            />
          </div>
        </div>
        <aside class="editor__preview" aria-label="Live preview">
          <DashboardPreview
            profile={profile}
            plan={plan}
            onChange={onProfileChange}
            onSeePro={onSeePro}
          />
        </aside>
      </div>

      {previewOpen && (
        <dialog
          ref={dialogRef}
          aria-label="Live preview"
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
            <b class="small">Preview</b>
          </div>
          <div class="preview-dialog__body">
            <DashboardPreview
              profile={profile}
              plan={plan}
              onChange={onProfileChange}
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
              <button
                type="button"
                class="btn btn--secondary"
                onClick={() => setConfirmUnpublish(false)}
              >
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
