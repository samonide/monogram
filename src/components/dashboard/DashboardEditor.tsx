import { useEffect, useRef, useState } from "preact/hooks";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import { buildPortfolioPath } from "../../lib/routing/host";
import { THEME_REGISTRY } from "../../themes/registry";
import { LivePreview } from "../console/LivePreview";
import { SectionEditor } from "../console/SectionEditor";
import {
  EDITOR_SECTIONS,
  type EditorSection,
} from "../console/portfolio-draft";
import "../../styles/editor.css";

export interface DashboardEditorProps {
  profile: PortfolioProfile;
  plan: Plan;
  appHost: string;
  slug: string;
  liveUrl: string;
  billingAvailable?: boolean;
  isPublished: boolean;
  dirty: boolean;
  saving: boolean;
  publishing: boolean;
  saved: boolean;
  activeSection: EditorSection;
  fieldErrors: Record<string, string>;
  onSectionChange: (section: EditorSection) => void;
  onProfileChange: (next: PortfolioProfile) => void;
  onSave: () => void | Promise<void>;
  onDiscard: () => void;
  onPublish: () => void | Promise<void>;
  onUnpublish: () => void | Promise<void>;
  onOpenQr: () => void;
  onUpgrade: () => void | Promise<void>;
}

export function DashboardEditor({
  profile,
  plan,
  appHost,
  slug,
  liveUrl,
  billingAvailable = true,
  isPublished,
  dirty,
  saving,
  publishing,
  saved,
  activeSection,
  fieldErrors,
  onSectionChange,
  onProfileChange,
  onSave,
  onDiscard,
  onPublish,
  onUnpublish,
  onOpenQr,
  onUpgrade,
}: DashboardEditorProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previewTriggerRef = useRef<HTMLButtonElement>(null);
  const previewCloseRef = useRef<HTMLButtonElement>(null);
  const busy = saving || publishing;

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
    previewCloseRef.current?.focus();
    return () => {
      if (dialog.open && typeof dialog.close === "function") {
        dialog.close();
      }
    };
  }, [previewOpen]);

  const statusLabel = isPublished ? "Live" : "Draft";
  const themeMeta = THEME_REGISTRY[profile.theme.id];
  const themeName = themeMeta?.name ?? profile.theme.id;

  return (
    <div class="de-shell">
      <header class="de-head">
        <div class="de-head__copy">
          <p class="mk-eyebrow">Editor</p>
          <h1 class="de-title">Shape the page.</h1>
          <p class="de-lede">
            Edit your content on the left. The live preview updates as you type.
          </p>
        </div>

        <div class="de-head__actions">
          <span class={`de-status ${isPublished ? "de-status--live" : "de-status--draft"}`}>
            <span class="de-status__dot" aria-hidden="true" />
            {statusLabel}
          </span>
          {dirty && <span class="de-status de-status--dirty">Unsaved changes</span>}
          {saved && !dirty && (
            <span class="de-status de-status--saved" role="status">Saved</span>
          )}
          <button
            ref={previewTriggerRef}
            type="button"
            onClick={() => setPreviewOpen(true)}
            class="de-btn de-btn--preview xl:hidden"
          >
            Preview
          </button>
          <button type="button" onClick={onOpenQr} class="de-btn">
            QR code
          </button>
          {isPublished && liveUrl && (
            <a href={liveUrl} target="_blank" rel="noreferrer" class="de-btn">
              View site
            </a>
          )}
        </div>
      </header>

      <section class="de-address" aria-label="Page address and publishing">
        <div class="de-address__main">
          <p class="de-kicker">Page address</p>
          <p class="de-url">
            <span class="de-url__text">{appHost}{buildPortfolioPath(slug)}</span>
          </p>
          <p class="de-address__hint">
            {isPublished
              ? "Live. Edits stay in the preview until you publish."
              : "Draft. Publish when you are ready for it to go live."}
          </p>
        </div>

        <div class="de-actions">
          <button
            type="button"
            onClick={onSave}
            disabled={!dirty || busy}
            class="de-btn"
          >
            {saving ? "Saving…" : "Save draft"}
          </button>
          {dirty && (
            <button type="button" onClick={onDiscard} disabled={busy} class="de-btn">
              Discard
            </button>
          )}
          <button
            type="button"
            onClick={onPublish}
            disabled={busy}
            class="de-btn de-btn--primary"
          >
            {publishing ? "Publishing…" : isPublished ? "Publish updates" : "Publish"}
          </button>
          {isPublished && (
            <button
              type="button"
              onClick={onUnpublish}
              disabled={busy}
              class="de-btn de-btn--danger"
            >
              Unpublish
            </button>
          )}
        </div>
      </section>

      <div class="de-workspace">
        <div class="de-edit">
          <nav class="de-sections" role="tablist" aria-label="Editor sections">
            {EDITOR_SECTIONS.map((section, index) => {
              const active = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  id={`editor-tab-${section.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="editor-section-panel"
                  onClick={() => onSectionChange(section.id)}
                  class={`de-section${active ? " is-active" : ""}`}
                >
                  <span class="de-section__no">{String(index + 1).padStart(2, "0")}</span>
                  <span class="de-section__label">{section.label}</span>
                </button>
              );
            })}
          </nav>

          <div id="editor-section-panel" role="tabpanel" class="de-form">
            <SectionEditor
              profile={profile}
              plan={plan}
              activeSection={activeSection}
              fieldErrors={fieldErrors}
              onChange={onProfileChange}
            />
          </div>
        </div>

        <aside aria-label="Live preview" class="de-preview">
          <div class="de-preview__head">
            <div>
              <p class="mk-eyebrow">Live preview</p>
              <h2 class="de-preview__title">{themeName}</h2>
            </div>
            <span class="de-preview__label">Theme</span>
          </div>
          <LivePreview
            profile={profile}
            plan={plan}
            onChange={onProfileChange}
            onUpgrade={onUpgrade}
            billingAvailable={billingAvailable}
          />
        </aside>
      </div>

      {previewOpen && (
        <dialog
          ref={dialogRef}
          aria-label="Live preview"
          onCancel={(event) => {
            event.preventDefault();
            closePreview();
          }}
          class="de-dialog"
        >
          <div class="de-dialog__bar">
            <div>
              <p class="mk-eyebrow">Live preview</p>
              <h2 class="de-dialog__title">{themeName}</h2>
            </div>
            <button
              ref={previewCloseRef}
              type="button"
              onClick={closePreview}
              class="de-btn"
            >
              Close
            </button>
          </div>
          <LivePreview
            profile={profile}
            plan={plan}
            onChange={onProfileChange}
            onUpgrade={onUpgrade}
            billingAvailable={billingAvailable}
          />
        </dialog>
      )}
    </div>
  );
}

export default DashboardEditor;
