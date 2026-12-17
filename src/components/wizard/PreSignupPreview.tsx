import { useEffect, useRef, useState } from "preact/hooks";
import { DEFAULT_APP_HOST } from "../../lib/routing/host";
import type { ThemeId } from "../../lib/schema/portfolio";
import {
  loadWizardDraft,
  saveWizardDraft,
  type WizardDraft,
} from "../../lib/wizard/draft-storage";
import { THEME_LIST, THEME_REGISTRY } from "../../themes/registry";
import { initPortfolioInteractive } from "../../themes/tenant-interactive";
import { buildSignUpHref } from "../../lib/auth-flow";
import { clearWizardDraft } from "../../lib/wizard/draft-storage";

export interface PreSignupPreviewProps {
  /**
   * Draft to render (tests / SSR). When `undefined` the component
   * loads `monogram_wizard_draft_v1` from localStorage on mount;
   * pass `null` to render the empty fallback deterministically.
   */
  draft?: WizardDraft | null;
}

type Viewport = "desktop" | "mobile";

/**
 * Pre-signup live preview: reads the wizard draft, renders the real
 * theme components with a theme switcher + viewport toggle, and
 * hands off to Clerk sign-up persisting the chosen theme.
 */
export function PreSignupPreview({ draft: draftProp }: PreSignupPreviewProps) {
  const [draft, setDraft] = useState<WizardDraft | null>(draftProp ?? null);
  const fallbackThemeId =
    (THEME_LIST.find((theme) => theme.tier === "free") ?? THEME_LIST[0]).id;
  const [themeId, setThemeId] = useState<ThemeId>(
    draftProp?.profile?.theme.id ?? fallbackThemeId,
  );
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const [confirmStartOver, setConfirmStartOver] = useState(false);
  const themeTouchedRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (draftProp !== undefined) return;
    const loaded = loadWizardDraft();
    if (loaded) {
      setDraft(loaded);
      if (!themeTouchedRef.current && loaded.profile) {
        setThemeId(loaded.profile.theme.id);
      }
    }
    // Load once on mount when no explicit draft prop was supplied.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    return initPortfolioInteractive(containerRef.current);
  }, [themeId, draft]);

  if (!draft?.profile) {
    return (
      <div class="mx-auto w-full max-w-xl px-6 py-20">
        <div class="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10">
          <p class="text-sm font-semibold tracking-wide text-slate-500 uppercase">Monogram preview</p>
          <h1 class="mt-3 text-3xl font-extrabold tracking-tight">Your preview isn&rsquo;t ready yet</h1>
          <p class="mt-3 leading-relaxed text-slate-600">
            Answer five quick questions and we&rsquo;ll build a live preview of your portfolio —
            no account needed.
          </p>
          <a
            href="/wizard"
            class="mt-6 inline-flex items-center justify-center rounded-full bg-slate-900 px-6 py-3 font-semibold text-white hover:opacity-90"
          >
            Build yours →
          </a>
          <p class="mt-4 text-sm text-slate-400">
            Picked up a draft already? It lives in this browser — finish the wizard to see it here.
          </p>
          {confirmStartOver ? (
            <div role="alertdialog" aria-label="Start over" class="mt-4 rounded-2xl border border-slate-300 bg-slate-50 p-4 text-sm">
              <p class="m-0 font-semibold text-slate-900">This deletes your saved preview.</p>
              <p class="mt-1 text-slate-600">The draft is removed from this browser.</p>
              <div class="mt-3 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  class="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white"
                  onClick={() => { clearWizardDraft(); window.location.href = "/wizard"; }}
                >
                  Delete preview
                </button>
                <button
                  type="button"
                  class="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                  onClick={() => setConfirmStartOver(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              class="mt-4 text-sm font-semibold text-slate-600 underline"
              onClick={() => setConfirmStartOver(true)}
            >
              Start over
            </button>
          )}
        </div>
      </div>
    );
  }

  const profile = draft.profile;
  const slug = draft.slug?.trim().toLowerCase() || "your-name";
  const safeThemeId = THEME_REGISTRY[themeId] ? themeId : fallbackThemeId;
  const ThemeComponent = (THEME_REGISTRY[safeThemeId] ?? THEME_REGISTRY[fallbackThemeId]).Component;
  const signUpHref = buildSignUpHref({ theme: safeThemeId, handle: slug, redirect: "/dashboard?onboarding=claim" });
  const displayProfile = {
    ...profile,
    theme: { ...profile.theme, id: themeId },
  };

  const persistThemeAndGo = () => {
    saveWizardDraft({
      ...draft,
      profile: displayProfile,
      slug,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div class="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div class="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p class="text-xs font-semibold tracking-wide text-slate-400 uppercase">Your address</p>
          <p class="mt-0.5 break-all font-mono text-base font-bold text-slate-900">{DEFAULT_APP_HOST}/p/{slug}</p>
        </div>

        <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Theme">
          {THEME_LIST.map((theme) => {
            const selected = theme.id === themeId;
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  themeTouchedRef.current = true;
                  setThemeId(theme.id);
                }}
                class={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ${
                  selected ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {theme.name}
                {theme.tier === "pro" && (
                  <span
                    class={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                      selected ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    Pro
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div class="flex rounded-full bg-slate-100 p-1" role="group" aria-label="Viewport">
            {(["desktop", "mobile"] as Viewport[]).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={viewport === mode}
                onClick={() => setViewport(mode)}
                class={`rounded-full px-3.5 py-1.5 text-sm font-semibold capitalize ${
                  viewport === mode ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                {mode === "desktop" ? "Desktop" : "Mobile"}
              </button>
            ))}
          </div>
          <a
            href="/wizard?step=2"
            class="inline-flex items-center rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Edit Answers
          </a>
          <a
            href={signUpHref}
            onClick={persistThemeAndGo}
            class="inline-flex items-center rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
          >
            Publish &amp; Claim {DEFAULT_APP_HOST}/p/{slug}
          </a>
        </div>
      </div>

      <div
        class={`mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 ${
          viewport === "mobile" ? "mx-auto max-w-[390px]" : "w-full"
        }`}
      >
        <div ref={containerRef} class={viewport === "mobile" ? "max-h-[80vh] overflow-y-auto" : undefined}>
          <ThemeComponent
            profile={displayProfile}
            showBadge={true}
            previewAvatarDataUrl={draft.pendingAvatarDataUrl}
          />
        </div>
      </div>

      <p class="mt-4 text-center text-sm text-slate-400">
        Preview only — create your free account to publish at {DEFAULT_APP_HOST}/p/{slug}. Free includes Precision
        Index and Field Notes; Pro adds Gallery Room and Editorial Profile. Paid plans and custom domains are coming soon.
      </p>
    </div>
  );
}

export default PreSignupPreview;
