import { useEffect, useRef, useState } from "preact/hooks";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import { buildPortfolioPath } from "../../lib/routing/host";
import { LivePreview } from "../console/LivePreview";
import { SectionEditor } from "../console/SectionEditor";
import {
  EDITOR_SECTIONS,
  type EditorSection,
} from "../console/portfolio-draft";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900";
const secondaryBtn = `inline-flex min-h-[44px] items-center justify-center rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 ${focusRing}`;
const primaryBtn = `inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--mk-accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--mk-accent-strong)] disabled:opacity-40 ${focusRing}`;
const quietDangerBtn = `inline-flex min-h-[44px] items-center justify-center rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40 ${focusRing}`;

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

  return (
    <div class="space-y-5">
      <section class="rounded-[22px] border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgb(26_23_20/0.04)] sm:p-6">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Page address
            </p>
            <p class="mt-1 flex flex-wrap items-center gap-2 font-mono text-sm font-semibold text-slate-900">
              <span class="break-all">{appHost}{buildPortfolioPath(slug)}</span>
              <span
                class={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  isPublished ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-[var(--mk-body)]"
                }`}
              >
                {statusLabel}
              </span>
              {dirty && (
                <span class="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                  Unsaved changes
                </span>
              )}
              {saved && !dirty && (
                <span
                  role="status"
                  class="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800"
                >
                  Saved
                </span>
              )}
            </p>
            <p class="mt-1 text-sm text-slate-600">
              {isPublished
                ? "Live. Edits stay in the preview until you publish."
                : "Draft. Publish when you are ready for it to go live."}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              ref={previewTriggerRef}
              type="button"
              onClick={() => setPreviewOpen(true)}
              class={`${secondaryBtn} lg:hidden`}
            >
              Preview
            </button>
            <button type="button" onClick={onOpenQr} class={secondaryBtn}>
              QR code
            </button>
            {isPublished && liveUrl && (
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                class={secondaryBtn}
              >
                View site
              </a>
            )}
          </div>
        </div>

        <div class="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onSave}
            disabled={!dirty || busy}
            class={secondaryBtn}
          >
            {saving ? "Saving…" : "Save draft"}
          </button>
          {dirty && (
            <button
              type="button"
              onClick={onDiscard}
              disabled={busy}
              class={secondaryBtn}
            >
              Discard
            </button>
          )}
          <button
            type="button"
            onClick={onPublish}
            disabled={busy}
            class={primaryBtn}
          >
            {publishing ? "Publishing…" : isPublished ? "Publish updates" : "Publish"}
          </button>
          {isPublished && (
            <button
              type="button"
              onClick={onUnpublish}
              disabled={busy}
              class={`${quietDangerBtn} sm:ml-auto`}
            >
              Unpublish
            </button>
          )}
        </div>
      </section>

      <div
        role="tablist"
        aria-label="Editor sections"
        class="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {EDITOR_SECTIONS.map((section) => {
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
              class={`min-h-[44px] shrink-0 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                active
                  ? "bg-[var(--mk-accent-soft)] text-[var(--mk-accent-strong)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--mk-accent)_18%,transparent)]"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              } ${focusRing}`}
            >
              {section.label}
            </button>
          );
        })}
      </div>

      <div
        id="editor-section-panel"
        role="tabpanel"
        class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,42%)]"
      >
        <div class="min-w-0">
          <SectionEditor
            profile={profile}
            plan={plan}
            activeSection={activeSection}
            fieldErrors={fieldErrors}
            onChange={onProfileChange}
          />
        </div>
        <aside
          aria-label="Live preview"
          class="hidden min-w-0 lg:sticky lg:top-20 lg:block"
        >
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
        class="fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none overflow-y-auto border-0 bg-[var(--mk-paper)] p-4 backdrop:bg-slate-900/40 lg:hidden"
        >
          <div class="mb-3 flex items-center justify-between gap-3">
            <h2 class="text-lg font-bold text-slate-900">Preview</h2>
            <button
              ref={previewCloseRef}
              type="button"
              onClick={closePreview}
              class={secondaryBtn}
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
