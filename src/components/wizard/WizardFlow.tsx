import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  CURATED_ACCENT_COLORS,
  ROLE_PRESET_LIST,
  ROLE_PRESETS,
  deriveMonogramInitials,
} from "../../lib/presets/roles";
import { DEFAULT_APP_HOST } from "../../lib/routing/host";
import {
  ALL_THEME_IDS,
  DEFAULT_THEME_ID,
  validateSlug,
  type PortfolioSchemaV1 as Profile,
  type ProfessionPreset,
  type ThemeId,
} from "../../lib/schema/portfolio";
import {
  applyPresetSelection,
  buildProfileFromWizardForm,
  createInitialWizardForm,
  PRIMARY_ACTION_PLACEHOLDERS,
  suggestSlugFromName,
  validateWizardStep,
  WIZARD_STEP_LABELS,
  type PrimaryActionType,
  type WizardFormState,
} from "../../lib/wizard/wizard-state";
import {
  clearWizardDraft,
  loadWizardDraft,
  saveWizardDraft,
  WIZARD_DRAFT_STORAGE_KEY,
} from "../../lib/wizard/draft-storage";
import {
  compressAvatarToWebp,
  validateImageFile,
} from "../../lib/media/client-webp";
import { MonogramAvatar } from "../../themes/components/MonogramAvatar";
import {
  THEME_LIST,
  THEME_REGISTRY,
  buildDefaultPreviewProfile,
} from "../../themes/registry";
import { StepperReveal } from "./StepperReveal";

const PRESET_IDS = Object.keys(ROLE_PRESETS) as ProfessionPreset[];
const CTA_TYPES = ["email", "whatsapp", "phone", "booking", "url"] as const;
const LINK_PLATFORMS = [
  "linkedin",
  "scholar",
  "orcid",
  "github",
  "x",
  "youtube",
  "instagram",
  "website",
] as const;

const THEME_PREVIEW_CANVAS_BG: Record<ThemeId, string> = {
  aurelia: "#F7F1E8",
  meridian: "#F2F3F0",
  monograph: "#FAF8F5",
  nocturne: "#0E0D0C",
  folio: "#F9F7F3",
  salon: "#F6F3EE",
  dossier: "#F4F5F7",
  kinetic: "#F5F5F4",
  signal: "#F8F9FA",
};

const inputCls =
  "mt-1.5 w-full min-w-0 max-w-full box-border rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none";
const labelCls = "block text-sm font-semibold text-slate-800";
const hintCls = "mt-1 text-sm text-slate-500";
const errorCls = "mt-1.5 text-sm font-medium text-red-600";
const primaryBtnCls =
  "inline-flex items-center justify-center rounded-full bg-slate-900 px-6 py-3 font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40";
const secondaryBtnCls =
  "inline-flex items-center justify-center rounded-full border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-800 hover:bg-slate-50";

export interface WizardFlowProps {
  initialPreset?: ProfessionPreset | string | null;
  initialTheme?: ThemeId | string | null;
  initialHandle?: string | null;
  initialStep?: number | null;
}

type SlugCheckState =
  | { status: "idle" | "checking"; message: string | null }
  | { status: "available" | "taken" | "invalid"; message: string };

function isPresetId(value: unknown): value is ProfessionPreset {
  return typeof value === "string" && (PRESET_IDS as string[]).includes(value);
}

function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (ALL_THEME_IDS as readonly string[]).includes(value);
}

function clampStep(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  return n;
}

function mergeDraftForm(draftForm: Partial<WizardFormState>): WizardFormState {
  const preset = isPresetId(draftForm.preset) ? draftForm.preset : "general";
  const base = createInitialWizardForm(preset);
  return {
    ...base,
    ...draftForm,
    preset,
    highlights: Array.isArray(draftForm.highlights) && draftForm.highlights.length
      ? draftForm.highlights.map((h, i) => ({
          id: h.id || `h${i + 1}`,
          label: h.label ?? "",
          value: h.value ?? "",
        }))
      : base.highlights,
    workItems: Array.isArray(draftForm.workItems) && draftForm.workItems.length
      ? draftForm.workItems.map((w, i) => ({
          id: w.id || `w${i + 1}`,
          title: w.title ?? "",
          subtitle: w.subtitle ?? "",
          description: w.description ?? "",
          url: w.url ?? "",
          tag: w.tag ?? "",
        }))
      : base.workItems,
    services: Array.isArray(draftForm.services) && draftForm.services.length
      ? draftForm.services.map((s, i) => ({
          id: s.id || `s${i + 1}`,
          name: s.name ?? "",
          description: s.description ?? "",
          meta: s.meta ?? "",
        }))
      : base.services,
    credentials: Array.isArray(draftForm.credentials) ? draftForm.credentials : base.credentials,
    links: Array.isArray(draftForm.links) && draftForm.links.length
      ? draftForm.links.map((l, i) => ({
          id: l.id || `l${i + 1}`,
          platform: l.platform ?? ("linkedin" as const),
          label: l.label ?? "",
          url: l.url ?? "",
        }))
      : base.links,
    sectionOrder:
      Array.isArray(draftForm.sectionOrder) && draftForm.sectionOrder.length
        ? draftForm.sectionOrder
        : base.sectionOrder,
  };
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p class={errorCls} role="alert">{message}</p>;
}

export function WizardFlow({
  initialPreset,
  initialTheme,
  initialHandle,
  initialStep,
}: WizardFlowProps) {
  const presetProp = isPresetId(initialPreset) ? initialPreset : null;
  const themeProp = isThemeId(initialTheme) ? initialTheme : null;
  const handlePropResult = initialHandle ? validateSlug(initialHandle) : null;
  const handleProp = handlePropResult?.ok ? handlePropResult.slug : null;
  const stepProp = clampStep(initialStep);
  const [form, setForm] = useState<WizardFormState>(() => {
    const base = createInitialWizardForm(presetProp ?? "general");
    return {
      ...base,
      ...(themeProp
        ? { themeId: themeProp, accentColor: THEME_REGISTRY[themeProp].defaultAccent }
        : {}),
      ...(handleProp ? { slug: handleProp } : {}),
    };
  });
  const [currentStep, setCurrentStep] = useState<number>(stepProp ?? (presetProp ? 2 : 1));
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [previewStageWidth, setPreviewStageWidth] = useState(640);
  const previewStageRef = useRef<HTMLDivElement>(null);
  const previewViewportLockedRef = useRef(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [profile, setProfile] = useState<Profile | null>(null);
  const [pendingAvatarDataUrl, setPendingAvatarDataUrl] = useState<string | undefined>(undefined);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [showReveal, setShowReveal] = useState(false);
  const [slugCheck, setSlugCheck] = useState<SlugCheckState>({ status: "idle", message: null });
  const [saveStatus, setSaveStatus] = useState<string>("");
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [draftBanner, setDraftBanner] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string>("");
  const [themeNotice, setThemeNotice] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const slugTouchedRef = useRef(false);
  const firstPersistRef = useRef(true);

  const presetMeta = ROLE_PRESETS[form.preset];
  const effectiveInitials = form.initialsCustomized
    ? form.initials.trim().toUpperCase() || deriveMonogramInitials(form.fullName)
    : deriveMonogramInitials(form.fullName);
  const validAccent = /^#[0-9A-Fa-f]{6}$/.test(form.accentColor)
    ? form.accentColor
    : "#0F172A";

  // Hydrate from localStorage / URL params once on mount.
  useEffect(() => {
    const params =
      typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const urlPresetRaw = params?.get("preset") ?? null;
    const urlPreset = isPresetId(urlPresetRaw) ? urlPresetRaw : presetProp;
    const urlThemeRaw = params?.get("theme") ?? null;
    const urlTheme = isThemeId(urlThemeRaw) ? urlThemeRaw : themeProp;
    const urlStep = clampStep(params?.get("step")) ?? stepProp;
    const urlHandleRaw = params?.get("handle") ?? handleProp;

    let storageOk = true;
    let invalidStoredTheme = false;
    try {
      window.localStorage.setItem("__monogram_probe", "1");
      window.localStorage.removeItem("__monogram_probe");
    } catch { storageOk = false; }
    if (!storageOk) {
      setStorageUnavailable(true);
      setSaveStatus("Your preview will not be saved if you close this tab.");
    } else {
      try {
        const raw = window.localStorage.getItem(WIZARD_DRAFT_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { form?: { themeId?: string }; profile?: { theme?: { id?: string } } };
          const storedThemes = [parsed?.form?.themeId, parsed?.profile?.theme?.id];
          if (storedThemes.some((t) => t && !(ALL_THEME_IDS as readonly string[]).includes(t))) {
            // Keep the draft: only the theme is reset, once, with an explicit notice.
            invalidStoredTheme = true;
            setThemeNotice(true);
          }
        }
      } catch { /* corrupt draft handled by loadWizardDraft */ }
    }
    const draft = storageOk
      ? loadWizardDraft(undefined, { keepInvalidProfile: invalidStoredTheme })
      : null;
    let base: WizardFormState;
    if (draft) {
      setDraftBanner(true);
      setDraftSavedAt(draft.updatedAt);
      base = mergeDraftForm(draft.form);
      if (invalidStoredTheme) base = { ...base, themeId: DEFAULT_THEME_ID };
      if (draft.slug) slugTouchedRef.current = true;
      if (draft.pendingAvatarDataUrl) setPendingAvatarDataUrl(draft.pendingAvatarDataUrl);
      const nextProfile = draft.profile
        ? invalidStoredTheme
          ? { ...draft.profile, theme: { ...draft.profile.theme, id: DEFAULT_THEME_ID } }
          : draft.profile
        : undefined;
      if (nextProfile) setProfile(nextProfile);
      if (invalidStoredTheme) {
        // Persist the repaired draft immediately so the notice appears once.
        saveWizardDraft({
          version: 1,
          slug: draft.slug,
          currentStep: draft.currentStep,
          form: base,
          ...(nextProfile ? { profile: nextProfile } : {}),
          ...(draft.pendingAvatarDataUrl ? { pendingAvatarDataUrl: draft.pendingAvatarDataUrl } : {}),
          updatedAt: draft.updatedAt,
        });
      }
    } else {
      base = createInitialWizardForm(urlPreset ?? "general");
    }
    if (urlPreset) {
      base = applyPresetSelection(base, urlPreset);
    }
    if (urlTheme) {
      base = {
        ...base,
        themeId: urlTheme,
        accentColor: THEME_REGISTRY[urlTheme].defaultAccent,
      };
    }
    const urlHandle = urlHandleRaw ? validateSlug(urlHandleRaw) : null;
    if (urlHandle?.ok) {
      base = { ...base, slug: urlHandle.slug };
      slugTouchedRef.current = true;
    }
    setForm(base);
    setCurrentStep(urlStep ?? (urlPreset ? 2 : draft?.currentStep ? clampStep(draft.currentStep) ?? 1 : 1));
    // Run once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = previewStageRef.current;
    if (!el) return;
    const measure = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setPreviewStageWidth(width);
        if (!previewViewportLockedRef.current) {
          setPreviewViewport(width < 460 ? "mobile" : "desktop");
        }
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [mobilePreviewOpen]);

  // Persist edits (skip the very first pre-hydration render).
  useEffect(() => {
    if (firstPersistRef.current) {
      firstPersistRef.current = false;
      return;
    }
    if (showReveal) return;
    const result = saveWizardDraft({
      version: 1,
      slug: form.slug.trim().toLowerCase(),
      currentStep,
      form,
      ...(profile ? { profile } : {}),
      ...(pendingAvatarDataUrl ? { pendingAvatarDataUrl } : {}),
      updatedAt: new Date().toISOString(),
    });
    if (result.strippedAvatar && pendingAvatarDataUrl) {
      setPendingAvatarDataUrl(undefined);
    }
    if (storageUnavailable || result.ok === false) setSaveStatus("Your preview will not be saved if you close this tab.");
    else setSaveStatus("Saved in this browser");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, currentStep, pendingAvatarDataUrl, profile]);

  // Debounced, abort-guarded slug availability check.
  useEffect(() => {
    const slug = form.slug.trim().toLowerCase();
    if (!slug) {
      setSlugCheck({ status: "idle", message: null });
      return;
    }
    const local = validateSlug(slug);
    if (!local.ok) {
      setSlugCheck({ status: "invalid", message: local.error ?? "Enter a valid handle" });
      return;
    }
    setSlugCheck({ status: "checking", message: null });
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/slugs/check?slug=${encodeURIComponent(slug)}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as { available?: boolean; valid?: boolean; error?: string | null };
        if (controller.signal.aborted) return;
        if (data.available) {
          setSlugCheck({ status: "available", message: `monogram-cv.pages.dev/p/${slug} is available` });
        } else {
          setSlugCheck({
            status: "taken",
            message: data.error ?? "That handle is already taken",
          });
        }
      } catch {
        if (controller.signal.aborted) return;
        setSlugCheck({ status: "idle", message: null });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form.slug]);

  const [dragOverPhoto, setDragOverPhoto] = useState(false);

  const clearError = (keys: string | string[]) => {
    const list = Array.isArray(keys) ? keys : [keys];
    setErrors((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const k of list) {
        if (k in next) {
          delete next[k];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  };

  const update = (patch: Partial<WizardFormState>) => {
    setProfile(null);
    clearError(Object.keys(patch));
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const updateName = (value: string) => {
    setProfile(null);
    clearError(slugTouchedRef.current ? "fullName" : ["fullName", "slug"]);
    setForm((prev) => ({
      ...prev,
      fullName: value,
      initials: prev.initialsCustomized ? prev.initials : deriveMonogramInitials(value),
      slug: slugTouchedRef.current ? prev.slug : suggestSlugFromName(value),
    }));
  };

  const validateCurrent = (): boolean => {
    const result = validateWizardStep(currentStep, form);
    setErrors(result.errors);
    return result.valid;
  };

  const goNext = () => {
    if (!validateCurrent()) return;
    setErrors({});
    setCurrentStep((s) => Math.min(5, s + 1));
  };

  const goBack = () => {
    setErrors({});
    setCurrentStep((s) => Math.max(1, s - 1));
  };

  const submit = () => {
    const merged: Record<string, string> = {};
    let firstBadStep: number | null = null;
    for (let step = 1; step <= 5; step++) {
      const result = validateWizardStep(step, form);
      if (!result.valid) {
        if (firstBadStep === null) firstBadStep = step;
        for (const [key, message] of Object.entries(result.errors)) {
          if (!(key in merged)) merged[key] = message;
        }
      }
    }
    if (firstBadStep !== null) {
      setErrors(merged);
      setCurrentStep(firstBadStep);
      return;
    }
    if (slugCheck.status === "taken") {
      setErrors({ slug: slugCheck.message });
      setCurrentStep(5);
      return;
    }
    const built = buildProfileFromWizardForm(form);
    setErrors({});
    setProfile(built);
    const result = saveWizardDraft({
      version: 1,
      slug: form.slug.trim().toLowerCase(),
      currentStep: 5,
      form,
      profile: built,
      ...(pendingAvatarDataUrl ? { pendingAvatarDataUrl } : {}),
      updatedAt: new Date().toISOString(),
    });
    if (result.strippedAvatar) setPendingAvatarDataUrl(undefined);
    setShowReveal(true);
  };

  const processPhotoFile = async (file: File) => {
    const check = validateImageFile(file);
    if (!check.valid) {
      setAvatarError(check.error);
      return;
    }
    setAvatarBusy(true);
    setAvatarError(null);
    try {
      const compressed = await compressAvatarToWebp(file, { size: 400, quality: 0.85 });
      setPendingAvatarDataUrl(compressed.dataUrl);
      setProfile(null);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Could not process that image");
    } finally {
      setAvatarBusy(false);
    }
  };

  const onPhotoChange = async (event: Event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    await processPhotoFile(file);
    input.value = "";
  };

  const stepHeading = useMemo(() => WIZARD_STEP_LABELS[currentStep - 1] ?? "", [currentStep]);

  function resetDraft() {
    clearWizardDraft();
    firstPersistRef.current = true;
    slugTouchedRef.current = false;
    setErrors({});
    setSlugCheck({ status: "idle", message: null });
    setPendingAvatarDataUrl(undefined);
    setProfile(null);
    setForm(createInitialWizardForm(presetProp ?? "general"));
    setCurrentStep(stepProp ?? 1);
    setSaveStatus(storageUnavailable ? "Your preview will not be saved if you close this tab." : "Saved in this browser");
    setDraftBanner(false);
    setConfirmReset(false);
    window.history.replaceState(null, "", "/wizard");
  }

  function savedLabel() {
    const d = new Date(draftSavedAt);
    if (Number.isNaN(d.getTime())) return "this device";
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  const livePreviewProfile = useMemo<Profile>(() => {
    const sample = buildDefaultPreviewProfile(form.preset, form.themeId);
    return {
      ...sample,
      theme: {
        ...sample.theme,
        id: form.themeId,
        accentColor: validAccent,
      },
      identity: {
        ...sample.identity,
        preset: form.preset,
        fullName: form.fullName.trim() || sample.identity.fullName,
        headline: form.headline.trim() || sample.identity.headline,
        location: form.location.trim() || sample.identity.location,
        avatar: {
          ...sample.identity.avatar,
          initials: effectiveInitials,
          accentColor: validAccent,
        },
      },
      about: {
        ...sample.about,
        bio: form.bio.trim() || sample.about.bio,
      },
    };
  }, [
    form.preset,
    form.themeId,
    form.fullName,
    form.headline,
    form.location,
    form.bio,
    validAccent,
    effectiveInitials,
  ]);

  const LiveThemeComponent = THEME_REGISTRY[form.themeId].Component;

  const editorHandoffHref = `/sign-up?${new URLSearchParams({
    ...(form.slug.trim() ? { handle: form.slug.trim().toLowerCase() } : {}),
    next: "/dashboard/editor",
  }).toString()}`;

  if (showReveal) {
    return (
      <StepperReveal
        onDone={() => {
          window.location.href = "/preview";
        }}
      />
    );
  }

  return (
    <div class="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:py-8">
      {/* Mobile Preview Toggle Bar */}
      <div class="mb-4 flex items-center justify-between gap-2 lg:hidden">
        <span class="font-mono text-xs font-semibold text-[#6F665D]">
          Theme: {THEME_REGISTRY[form.themeId].name}
        </span>
        <button
          type="button"
          aria-expanded={mobilePreviewOpen}
          onClick={() => setMobilePreviewOpen((v) => !v)}
          class="rounded-full border border-[#D6CEC2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1A1714] shadow-xs"
        >
          {mobilePreviewOpen ? "Hide live preview" : "Show live preview"}
        </button>
      </div>

      <div class="grid items-start gap-8 lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)]">
        {/* Left Pane: Guided Stepper */}
        <div class="min-w-0 rounded-2xl border border-[#E7E1D8] bg-white p-5 shadow-[0_1px_2px_rgb(26_23_20/0.04)] sm:p-7">
      <div class="mb-4 flex items-center justify-between gap-3">
        <p class="text-xs text-slate-500" role="status" aria-live="polite">{saveStatus}</p>
        <button
          type="button"
          class="text-sm font-semibold text-slate-600 underline"
          onClick={() => setConfirmReset(true)}
        >
          Start over
        </button>
      </div>
      {draftBanner && (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <span>You have a saved preview from {savedLabel()}.</span>
          <span className="flex flex-wrap gap-3">
            <button type="button" className="font-semibold text-emerald-800 underline" onClick={() => setDraftBanner(false)}>Continue</button>
            <button type="button" className="font-semibold text-slate-600 underline" onClick={() => setConfirmReset(true)}>Start over</button>
          </span>
        </div>
      )}
      {themeNotice && (
        <p role="status" className="mb-4 rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">
          Your saved theme is no longer available. We switched to Precision Index.
        </p>
      )}
      {confirmReset && (
        <div role="dialog" aria-modal="true" aria-label="Reset preview" className="mb-4 rounded-xl border border-slate-300 bg-white p-4 text-sm">
          <p className="m-0 font-semibold">This deletes your saved preview.</p>
          <p className="mt-1 text-slate-600">This removes your draft from this browser.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white" onClick={resetDraft}>Delete preview</button>
            <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700" onClick={() => setConfirmReset(false)}>Cancel</button>
          </div>
        </div>
      )}
      <ol class="flex flex-wrap gap-2" aria-label="Wizard progress">
        {WIZARD_STEP_LABELS.map((label, i) => {
          const step = i + 1;
          return (
            <li
              key={label}
              aria-current={step === currentStep ? "step" : undefined}
              class={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${
                step === currentStep
                  ? "bg-slate-900 text-white"
                  : step < currentStep
                    ? "bg-slate-200 text-slate-800"
                    : "bg-slate-100 text-slate-500"
              }`}
            >
              {step}. {label}
            </li>
          );
        })}
      </ol>

      <h1 class="mt-8 text-3xl font-extrabold tracking-tight sm:text-4xl">{stepHeading}</h1>

      {currentStep === 1 && (
        <section aria-label="Choose your profession">
          <p class={hintCls}>
            Pick the closest fit — it sets your section headings, order, and a recommended theme.
            You can change everything later.
          </p>
          <FieldError message={errors.preset} />
          <div class="mt-6 grid gap-4 sm:grid-cols-2">
            {ROLE_PRESET_LIST.map((preset) => {
              const selected = form.preset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setProfile(null);
                    setForm((prev) => applyPresetSelection(prev, preset.id));
                  }}
                  class={`rounded-2xl border p-5 text-left transition ${
                    selected
                      ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                      : "border-slate-200 bg-white hover:border-slate-400"
                  }`}
                >
                  <span class="block text-lg font-bold">{preset.label}</span>
                  <span class={`mt-1 block text-sm ${selected ? "text-slate-300" : "text-slate-500"}`}>
                    {preset.workLabel}
                  </span>
                  <span class={`mt-3 block text-xs font-semibold tracking-wide uppercase ${selected ? "text-slate-400" : "text-slate-400"}`}>
                    Starts with {THEME_REGISTRY[preset.defaultTheme].name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* All 9 Themes Picker — Unlocked Free */}
          <div class="mt-7 border-t border-slate-200 pt-6">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-slate-900">Choose your editorial theme</h2>
              <span class="font-mono text-[11px] text-slate-500">All 9 unlocked free</span>
            </div>
            <div class="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Choose theme">
              {THEME_LIST.map((theme) => {
                const active = form.themeId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setProfile(null);
                      update({
                        themeId: theme.id,
                        accentColor: theme.defaultAccent,
                      });
                    }}
                    class={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                      active
                        ? "border-[#9F1D2C] bg-[#FBF1F2] text-[#9F1D2C]"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                    }`}
                  >
                    <span
                      class="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: theme.defaultAccent }}
                      aria-hidden="true"
                    />
                    <span class="truncate">{theme.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {currentStep === 2 && (
        <section aria-label="Your identity">
          <div class="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-[minmax(0,1fr)_220px]">
            <div class="min-w-0 space-y-5">
              <div>
                <label class={labelCls} htmlFor="wz-fullName">Full name</label>
                <input
                  id="wz-fullName"
                  class={inputCls}
                  type="text"
                  value={form.fullName}
                  placeholder="Your full name"
                  autocomplete="name"
                  onInput={(e) => updateName((e.target as HTMLInputElement).value)}
                />
                <FieldError message={errors.fullName} />
              </div>
              <div>
                <label class={labelCls} htmlFor="wz-headline">Headline</label>
                <input
                  id="wz-headline"
                  class={inputCls}
                  type="text"
                  value={form.headline}
                  placeholder="Your role or specialty"
                  onInput={(e) => update({ headline: (e.target as HTMLInputElement).value })}
                />
                <FieldError message={errors.headline} />
              </div>
              <div>
                <label class={labelCls} htmlFor="wz-location">Location <span class="font-normal text-slate-400">(optional)</span></label>
                <input
                  id="wz-location"
                  class={inputCls}
                  type="text"
                  value={form.location}
                  placeholder="City, Country"
                  onInput={(e) => update({ location: (e.target as HTMLInputElement).value })}
                />
                <FieldError message={errors.location} />
              </div>
              <div>
                <label class={labelCls} htmlFor="wz-photo">Photo <span class="font-normal text-slate-400">(optional)</span></label>
                <input
                  id="wz-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  class="sr-only"
                  disabled={avatarBusy}
                  onChange={onPhotoChange}
                />
                <label
                  htmlFor="wz-photo"
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverPhoto(true);
                  }}
                  onDragLeave={() => setDragOverPhoto(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverPhoto(false);
                    const file = e.dataTransfer?.files?.[0];
                    if (file && !avatarBusy) void processPhotoFile(file);
                  }}
                  class={`mt-1.5 flex cursor-pointer items-center gap-3.5 rounded-xl border border-dashed px-4 py-3.5 transition focus-within:ring-2 focus-within:ring-slate-900 ${
                    dragOverPhoto
                      ? "border-slate-900 bg-slate-100"
                      : "border-slate-300 bg-slate-50/70 hover:border-slate-500 hover:bg-slate-50"
                  }`}
                >
                  {pendingAvatarDataUrl ? (
                    <img
                      src={pendingAvatarDataUrl}
                      alt=""
                      class="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600"
                    >
                      <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4">
                        <path d="M10 13V4m0 0L6.5 7.5M10 4l3.5 3.5M4 13.5v1A1.5 1.5 0 0 0 5.5 16h9a1.5 1.5 0 0 0 1.5-1.5v-1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                    </span>
                  )}
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm font-semibold text-slate-800">
                      {avatarBusy
                        ? "Compressing photo..."
                        : pendingAvatarDataUrl
                          ? "Photo ready · Click or drop to replace"
                          : "Click to upload or drag a photo here"}
                    </span>
                    <span class="block text-xs text-slate-500">
                      JPEG, PNG, or WebP up to 5 MB
                    </span>
                  </span>
                </label>
                {pendingAvatarDataUrl && (
                  <button
                    type="button"
                    class="mt-2 text-xs font-semibold text-red-700 hover:underline"
                    onClick={() => {
                      setPendingAvatarDataUrl(undefined);
                      setAvatarError(null);
                      setProfile(null);
                    }}
                  >
                    Remove photo
                  </button>
                )}
                <FieldError message={avatarError ?? undefined} />
              </div>
            </div>

            <div class="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
              <div class="flex justify-center">
                <MonogramAvatar
                  avatar={{ mode: "monogram", initials: effectiveInitials, accentColor: validAccent }}
                  fullName={form.fullName || undefined}
                  size={96}
                  previewAvatarDataUrl={pendingAvatarDataUrl}
                />
              </div>
              <p class="mt-3 font-bold">{effectiveInitials}</p>
              <label class={`${labelCls} mt-4 text-left`} htmlFor="wz-initials">Monogram initials</label>
              <input
                id="wz-initials"
                class={inputCls}
                type="text"
                value={form.initialsCustomized ? form.initials : effectiveInitials}
                maxLength={3}
                onInput={(e) => {
                  const value = (e.target as HTMLInputElement).value
                    .replace(/[^a-zA-Z0-9]/g, "")
                    .toUpperCase()
                    .slice(0, 3);
                  update({ initials: value, initialsCustomized: true });
                }}
              />
              <FieldError message={errors.initials} />
              {!form.initialsCustomized ? (
                <p class={hintCls}>Auto-derived from your name — type to override.</p>
              ) : (
                <button
                  type="button"
                  class="mt-2 text-sm font-semibold text-slate-700 underline"
                  onClick={() =>
                    update({
                      initials: deriveMonogramInitials(form.fullName),
                      initialsCustomized: false,
                    })
                  }
                >
                  Use auto initials
                </button>
              )}
              <p class={`${labelCls} mt-5 text-left`}>Accent color</p>
              <div class="mt-2 flex flex-wrap gap-2" role="group" aria-label="Accent color">
                {CURATED_ACCENT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Accent ${color}`}
                    aria-pressed={form.accentColor === color}
                    title={color}
                    onClick={() => update({ accentColor: color })}
                    class={`h-9 w-9 rounded-full border-2 ${
                      form.accentColor === color ? "border-slate-900 ring-2 ring-slate-300" : "border-white shadow"
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <FieldError message={errors.accentColor} />
            </div>
          </div>
        </section>
      )}

      {currentStep === 3 && (
        <section aria-label="About you">
          <div class="mt-6">
            <label class={labelCls} htmlFor="wz-bio">About</label>
            <textarea
              id="wz-bio"
              class={`${inputCls} min-h-40 leading-relaxed`}
              value={form.bio}
              maxLength={1400}
              placeholder={presetMeta.sections.about.placeholder}
              onInput={(e) => update({ bio: (e.target as HTMLTextAreaElement).value })}
            />
            <div class="mt-1 flex items-center justify-between">
              <FieldError message={errors.bio} />
              <p class={`ml-auto text-sm ${form.bio.length > 1200 ? "font-semibold text-red-600" : "text-slate-400"}`}>
                {form.bio.length} / 1200
              </p>
            </div>
          </div>

          <h2 class="mt-8 text-lg font-bold">Highlights <span class="text-sm font-normal text-slate-400">(optional, up to 4)</span></h2>
          <div class="mt-4 space-y-3">
            {form.highlights.map((row, i) => (
              <div key={row.id} class="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-[1fr_1fr_auto]">
                <div>
                  <label class={labelCls} htmlFor={`wz-hl-${i}-label`}>Label</label>
                  <input
                    id={`wz-hl-${i}-label`}
                    class={inputCls}
                    type="text"
                    value={row.label}
                    placeholder="e.g. Years in Practice"
                    onInput={(e) => {
                      const value = (e.target as HTMLInputElement).value;
                      setForm((prev) => ({
                        ...prev,
                        highlights: prev.highlights.map((h, j) => (j === i ? { ...h, label: value } : h)),
                      }));
                      setProfile(null);
                    }}
                  />
                  <FieldError message={errors[`highlight-${i}-label`]} />
                </div>
                <div>
                  <label class={labelCls} htmlFor={`wz-hl-${i}-value`}>Value</label>
                  <input
                    id={`wz-hl-${i}-value`}
                    class={inputCls}
                    type="text"
                    value={row.value}
                    placeholder="e.g. 12+"
                    onInput={(e) => {
                      const value = (e.target as HTMLInputElement).value;
                      setForm((prev) => ({
                        ...prev,
                        highlights: prev.highlights.map((h, j) => (j === i ? { ...h, value } : h)),
                      }));
                      setProfile(null);
                    }}
                  />
                  <FieldError message={errors[`highlight-${i}-value`]} />
                </div>
                <button
                  type="button"
                  class="self-end pb-2 text-sm font-semibold text-red-600 underline"
                  aria-label={`Remove highlight ${i + 1}`}
                  onClick={() => {
                    setProfile(null);
                    setForm((prev) => ({ ...prev, highlights: prev.highlights.filter((_, j) => j !== i) }));
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          <FieldError message={errors.highlights} />
          {form.highlights.length < 4 && (
            <button
              type="button"
              class={`${secondaryBtnCls} mt-4 px-4 py-2 text-sm`}
              onClick={() => {
                setProfile(null);
                setForm((prev) => ({
                  ...prev,
                  highlights: [...prev.highlights, { id: `h${Date.now()}`, label: "", value: "" }],
                }));
              }}
            >
              + Add highlight
            </button>
          )}
        </section>
      )}

      {currentStep === 4 && (
        <section aria-label="Work and services">
          <h2 class="mt-6 text-lg font-bold">{presetMeta.workLabel}</h2>
          <p class={hintCls}>Up to 3 starter items. Skipping is fine — add the rest later.</p>
          <div class="mt-4 space-y-4">
            {form.workItems.map((row, i) => (
              <div key={row.id} class="space-y-3 rounded-xl border border-slate-200 p-4">
                <div class="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label class={labelCls} htmlFor={`wz-work-${i}-title`}>Title</label>
                    <input
                      id={`wz-work-${i}-title`}
                      class={inputCls}
                      type="text"
                      value={row.title}
                      placeholder={presetMeta.workPlaceholder}
                      onInput={(e) => {
                        const value = (e.target as HTMLInputElement).value;
                        setForm((prev) => ({ ...prev, workItems: prev.workItems.map((w, j) => (j === i ? { ...w, title: value } : w)) }));
                        setProfile(null);
                      }}
                    />
                    <FieldError message={errors[`work-${i}-title`]} />
                  </div>
                  <div>
                    <label class={labelCls} htmlFor={`wz-work-${i}-subtitle`}>Subtitle <span class="font-normal text-slate-400">(optional)</span></label>
                    <input
                      id={`wz-work-${i}-subtitle`}
                      class={inputCls}
                      type="text"
                      value={row.subtitle}
                      placeholder="Role, journal, client, or year"
                      onInput={(e) => {
                        const value = (e.target as HTMLInputElement).value;
                        setForm((prev) => ({ ...prev, workItems: prev.workItems.map((w, j) => (j === i ? { ...w, subtitle: value } : w)) }));
                        setProfile(null);
                      }}
                    />
                    <FieldError message={errors[`work-${i}-subtitle`]} />
                  </div>
                </div>
                <div>
                  <label class={labelCls} htmlFor={`wz-work-${i}-description`}>Description</label>
                  <textarea
                    id={`wz-work-${i}-description`}
                    class={`${inputCls} min-h-20`}
                    value={row.description}
                    placeholder="One or two sentences in plain language…"
                    onInput={(e) => {
                      const value = (e.target as HTMLTextAreaElement).value;
                      setForm((prev) => ({ ...prev, workItems: prev.workItems.map((w, j) => (j === i ? { ...w, description: value } : w)) }));
                      setProfile(null);
                    }}
                  />
                  <FieldError message={errors[`work-${i}-description`]} />
                </div>
                <div class="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label class={labelCls} htmlFor={`wz-work-${i}-url`}>Link <span class="font-normal text-slate-400">(optional, https://)</span></label>
                    <input
                      id={`wz-work-${i}-url`}
                      class={inputCls}
                      type="url"
                      value={row.url}
                      placeholder="https://yourdomain.com/case-study"
                      onInput={(e) => {
                        const value = (e.target as HTMLInputElement).value;
                        setForm((prev) => ({ ...prev, workItems: prev.workItems.map((w, j) => (j === i ? { ...w, url: value } : w)) }));
                        setProfile(null);
                      }}
                    />
                    <FieldError message={errors[`work-${i}-url`]} />
                  </div>
                  <div>
                    <label class={labelCls} htmlFor={`wz-work-${i}-tag`}>Tag <span class="font-normal text-slate-400">(optional)</span></label>
                    <input
                      id={`wz-work-${i}-tag`}
                      class={inputCls}
                      type="text"
                      value={row.tag}
                      placeholder="e.g. Case Study · 2025"
                      onInput={(e) => {
                        const value = (e.target as HTMLInputElement).value;
                        setForm((prev) => ({ ...prev, workItems: prev.workItems.map((w, j) => (j === i ? { ...w, tag: value } : w)) }));
                        setProfile(null);
                      }}
                    />
                    <FieldError message={errors[`work-${i}-tag`]} />
                  </div>
                </div>
                <button
                  type="button"
                  class="text-sm font-semibold text-red-600 underline"
                  aria-label={`Remove work item ${i + 1}`}
                  onClick={() => {
                    setProfile(null);
                    setForm((prev) => ({ ...prev, workItems: prev.workItems.filter((_, j) => j !== i) }));
                  }}
                >
                  Remove work item
                </button>
              </div>
            ))}
          </div>
          <FieldError message={errors.workItems} />
          {form.workItems.length < 3 && (
            <button
              type="button"
              class={`${secondaryBtnCls} mt-4 px-4 py-2 text-sm`}
              onClick={() => {
                setProfile(null);
                setForm((prev) => ({
                  ...prev,
                  workItems: [...prev.workItems, { id: `w${Date.now()}`, title: "", subtitle: "", description: "", url: "", tag: "" }],
                }));
              }}
            >
              + Add work item
            </button>
          )}

          <h2 class="mt-10 text-lg font-bold">{presetMeta.servicesLabel}</h2>
          <p class={hintCls}>Up to 4 services. Skipping is fine.</p>
          <div class="mt-4 space-y-4">
            {form.services.map((row, i) => (
              <div key={row.id} class="space-y-3 rounded-xl border border-slate-200 p-4">
                <div class="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label class={labelCls} htmlFor={`wz-svc-${i}-name`}>Name</label>
                    <input
                      id={`wz-svc-${i}-name`}
                      class={inputCls}
                      type="text"
                      value={row.name}
                      placeholder={presetMeta.servicesPlaceholder}
                      onInput={(e) => {
                        const value = (e.target as HTMLInputElement).value;
                        setForm((prev) => ({ ...prev, services: prev.services.map((s, j) => (j === i ? { ...s, name: value } : s)) }));
                        setProfile(null);
                      }}
                    />
                    <FieldError message={errors[`service-${i}-name`]} />
                  </div>
                  <div>
                    <label class={labelCls} htmlFor={`wz-svc-${i}-meta`}>Detail <span class="font-normal text-slate-400">(optional)</span></label>
                    <input
                      id={`wz-svc-${i}-meta`}
                      class={inputCls}
                      type="text"
                      value={row.meta}
                      placeholder="In-person &amp; Telehealth"
                      onInput={(e) => {
                        const value = (e.target as HTMLInputElement).value;
                        setForm((prev) => ({ ...prev, services: prev.services.map((s, j) => (j === i ? { ...s, meta: value } : s)) }));
                        setProfile(null);
                      }}
                    />
                    <FieldError message={errors[`service-${i}-meta`]} />
                  </div>
                </div>
                <div>
                  <label class={labelCls} htmlFor={`wz-svc-${i}-description`}>Description <span class="font-normal text-slate-400">(optional)</span></label>
                  <input
                    id={`wz-svc-${i}-description`}
                    class={inputCls}
                    type="text"
                    value={row.description}
                    placeholder="What this includes…"
                    onInput={(e) => {
                      const value = (e.target as HTMLInputElement).value;
                      setForm((prev) => ({ ...prev, services: prev.services.map((s, j) => (j === i ? { ...s, description: value } : s)) }));
                      setProfile(null);
                    }}
                  />
                  <FieldError message={errors[`service-${i}-description`]} />
                </div>
                <button
                  type="button"
                  class="text-sm font-semibold text-red-600 underline"
                  aria-label={`Remove service ${i + 1}`}
                  onClick={() => {
                    setProfile(null);
                    setForm((prev) => ({ ...prev, services: prev.services.filter((_, j) => j !== i) }));
                  }}
                >
                  Remove service
                </button>
              </div>
            ))}
          </div>
          <FieldError message={errors.services} />
          {form.services.length < 4 && (
            <button
              type="button"
              class={`${secondaryBtnCls} mt-4 px-4 py-2 text-sm`}
              onClick={() => {
                setProfile(null);
                setForm((prev) => ({
                  ...prev,
                  services: [...prev.services, { id: `s${Date.now()}`, name: "", description: "", meta: "" }],
                }));
              }}
            >
              + Add service
            </button>
          )}
        </section>
      )}

      {currentStep === 5 && (
        <section aria-label="Contact and claim your handle">
          <div class="mt-6 space-y-5">
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label class={labelCls} htmlFor="wz-cta-type">Main contact button</label>
                <select
                  id="wz-cta-type"
                  class={inputCls}
                  value={form.primaryActionType}
                  onChange={(e) => {
                    const nextType = (e.target as HTMLSelectElement).value as PrimaryActionType;
                    setProfile(null);
                    setForm((prev) => ({
                      ...prev,
                      primaryActionType: nextType,
                      primaryActionLabel:
                        !prev.primaryActionLabel.trim() ||
                        prev.primaryActionLabel === PRIMARY_ACTION_PLACEHOLDERS[prev.primaryActionType].label
                          ? PRIMARY_ACTION_PLACEHOLDERS[nextType].label
                          : prev.primaryActionLabel,
                    }));
                  }}
                >
                  {CTA_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type === "email" ? "Email" : type === "whatsapp" ? "WhatsApp" : type === "phone" ? "Phone" : type === "booking" ? "Booking page" : "Website URL"}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.primaryActionType} />
              </div>
              <div>
                <label class={labelCls} htmlFor="wz-cta-label">Button label</label>
                <input
                  id="wz-cta-label"
                  class={inputCls}
                  type="text"
                  value={form.primaryActionLabel}
                  placeholder={PRIMARY_ACTION_PLACEHOLDERS[form.primaryActionType].label}
                  onInput={(e) => update({ primaryActionLabel: (e.target as HTMLInputElement).value })}
                />
                <FieldError message={errors.primaryActionLabel} />
              </div>
            </div>
            <div>
              <label class={labelCls} htmlFor="wz-cta-value">
                {PRIMARY_ACTION_PLACEHOLDERS[form.primaryActionType].valueLabel}
              </label>
              <input
                id="wz-cta-value"
                class={inputCls}
                type="text"
                inputMode={form.primaryActionType === "email" ? "email" : form.primaryActionType === "phone" || form.primaryActionType === "whatsapp" ? "tel" : "url"}
                value={form.primaryActionValue}
                placeholder={PRIMARY_ACTION_PLACEHOLDERS[form.primaryActionType].value}
                onInput={(e) => update({ primaryActionValue: (e.target as HTMLInputElement).value })}
              />
              <FieldError message={errors.primaryActionValue} />
            </div>

            <div>
              <h2 class="text-lg font-bold">Links <span class="text-sm font-normal text-slate-400">(optional, up to 4)</span></h2>
              <div class="mt-4 space-y-3">
                {form.links.map((row, i) => (
                  <div key={row.id} class="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-[160px_minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <div class="min-w-0">
                      <label class={labelCls} htmlFor={`wz-link-${i}-platform`}>Platform</label>
                      <select
                        id={`wz-link-${i}-platform`}
                        class={inputCls}
                        value={row.platform}
                        onChange={(e) => {
                          const value = (e.target as HTMLSelectElement).value as typeof row.platform;
                          setForm((prev) => ({ ...prev, links: prev.links.map((l, j) => (j === i ? { ...l, platform: value } : l)) }));
                          setProfile(null);
                        }}
                      >
                        {LINK_PLATFORMS.map((platform) => (
                          <option key={platform} value={platform}>
                            {platform}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div class="min-w-0">
                      <label class={labelCls} htmlFor={`wz-link-${i}-label`}>Label <span class="font-normal text-slate-400">(optional)</span></label>
                      <input
                        id={`wz-link-${i}-label`}
                        class={inputCls}
                        type="text"
                        value={row.label}
                        placeholder="My profile"
                        onInput={(e) => {
                          const value = (e.target as HTMLInputElement).value;
                          clearError([`link-${i}-label`, "links"]);
                          setForm((prev) => ({ ...prev, links: prev.links.map((l, j) => (j === i ? { ...l, label: value } : l)) }));
                          setProfile(null);
                        }}
                      />
                      <FieldError message={errors[`link-${i}-label`]} />
                    </div>
                    <div class="min-w-0">
                      <label class={labelCls} htmlFor={`wz-link-${i}-url`}>URL (https://)</label>
                      <input
                        id={`wz-link-${i}-url`}
                        class={inputCls}
                        type="url"
                        value={row.url}
                        placeholder="https://www.linkedin.com/in/you"
                        onInput={(e) => {
                          const value = (e.target as HTMLInputElement).value;
                          clearError([`link-${i}-url`, "links"]);
                          setForm((prev) => ({ ...prev, links: prev.links.map((l, j) => (j === i ? { ...l, url: value } : l)) }));
                          setProfile(null);
                        }}
                      />
                      <FieldError message={errors[`link-${i}-url`]} />
                    </div>
                    <button
                      type="button"
                      class="self-end pb-2 text-sm font-semibold text-red-600 underline"
                      aria-label={`Remove link ${i + 1}`}
                      onClick={() => {
                        clearError([`link-${i}-label`, `link-${i}-url`, "links"]);
                        setProfile(null);
                        setForm((prev) => ({ ...prev, links: prev.links.filter((_, j) => j !== i) }));
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <FieldError message={errors.links} />
              {form.links.length < 4 && (
                <button
                  type="button"
                  class={`${secondaryBtnCls} mt-4 px-4 py-2 text-sm`}
                  onClick={() => {
                    setProfile(null);
                    setForm((prev) => ({
                      ...prev,
                      links: [...prev.links, { id: `l${Date.now()}`, platform: "linkedin", label: "", url: "" }],
                    }));
                  }}
                >
                  + Add link
                </button>
              )}
            </div>

            <div class="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <label class={labelCls} htmlFor="wz-slug">Your address</label>
              <div class="mt-1.5 flex items-stretch overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-slate-900">
                <span class="grid shrink-0 place-items-center bg-slate-100 px-2.5 font-mono text-[11px] font-semibold text-slate-600 sm:text-xs">{DEFAULT_APP_HOST}/p/</span>
                <input
                  id="wz-slug"
                  class="min-w-0 flex-1 px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  type="text"
                  value={form.slug}
                  placeholder="your-name"
                  autocomplete="off"
                  spellcheck={false}
                  onInput={(e) => {
                    slugTouchedRef.current = true;
                    update({ slug: (e.target as HTMLInputElement).value.trim().toLowerCase() });
                  }}
                />
              </div>
              <p class={hintCls}>Lowercase letters, digits, and hyphens — 1 character, or 3–32.</p>
              <FieldError message={errors.slug} />
              {slugCheck.status === "checking" && <p class={hintCls} aria-live="polite">Checking availability…</p>}
              {slugCheck.status === "available" && (
                <p class="mt-1.5 text-sm font-semibold text-emerald-700" aria-live="polite">{slugCheck.message}</p>
              )}
              {!errors.slug && (slugCheck.status === "taken" || slugCheck.status === "invalid") && (
                <p class={errorCls} aria-live="polite">{slugCheck.message}</p>
              )}
              <p class="mt-2 text-xs text-slate-400">
                Saved automatically in this browser — no account needed yet.
              </p>
            </div>
          </div>
        </section>
      )}

      <div class="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
        {currentStep > 1 ? (
          <button type="button" class={secondaryBtnCls} onClick={goBack}>
            ← Back
          </button>
        ) : (
          <span />
        )}
        {currentStep < 5 ? (
          <button type="button" class={primaryBtnCls} onClick={goNext}>
            Continue →
          </button>
        ) : (
          <div class="flex flex-wrap items-center gap-2">
            <a href={editorHandoffHref} class={secondaryBtnCls}>
              Open in Visual Editor →
            </a>
            <button type="button" class={primaryBtnCls} onClick={submit}>
              Build my preview →
            </button>
          </div>
        )}
      </div>
        </div>

        {/* Right Pane: Split-Screen Live Studio Preview */}
        <aside
          aria-label="Live studio preview"
          class={`${
            mobilePreviewOpen ? "block" : "hidden"
          } min-w-0 overflow-hidden rounded-2xl border border-[#27272A] bg-[#141417] text-[#F4F4F5] shadow-xl lg:sticky lg:top-20 lg:block`}
        >
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#27272A] bg-[#18181B] px-4 py-3">
            <div class="flex items-center gap-2 min-w-0">
              <span class="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
              <span class="truncate font-mono text-xs text-[#D4D4D8]">
                {DEFAULT_APP_HOST}/p/{form.slug.trim() || "your-name"}
              </span>
            </div>
            <div class="flex items-center gap-1 rounded-lg bg-[#222226] p-0.5" role="group" aria-label="Studio preview viewport">
              <button
                type="button"
                aria-pressed={previewViewport === "desktop"}
                onClick={() => {
                  previewViewportLockedRef.current = true;
                  setPreviewViewport("desktop");
                }}
                class={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  previewViewport === "desktop"
                    ? "bg-[#0099FF] text-white"
                    : "text-[#A1A1AA] hover:text-white"
                }`}
              >
                Desktop
              </button>
              <button
                type="button"
                aria-pressed={previewViewport === "mobile"}
                onClick={() => {
                  previewViewportLockedRef.current = true;
                  setPreviewViewport("mobile");
                }}
                class={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  previewViewport === "mobile"
                    ? "bg-[#0099FF] text-white"
                    : "text-[#A1A1AA] hover:text-white"
                }`}
              >
                Mobile
              </button>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1 border-b border-[#27272A] bg-[#18181B]/80 px-4 py-2">
            {THEME_LIST.map((theme) => (
              <button
                key={theme.id}
                type="button"
                aria-pressed={form.themeId === theme.id}
                onClick={() => {
                  setProfile(null);
                  update({ themeId: theme.id, accentColor: theme.defaultAccent });
                }}
                class={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  form.themeId === theme.id
                    ? "bg-white/15 text-white ring-1 ring-[#0099FF]"
                    : "text-[#A1A1AA] hover:bg-white/5 hover:text-white"
                }`}
              >
                {theme.name}
              </button>
            ))}
          </div>

          <div
            class="overflow-hidden p-4 sm:p-6"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)",
              backgroundSize: "16px 16px",
            }}
          >
            <div ref={previewStageRef} class="flex w-full justify-center">
              {(() => {
                const innerWidth = Math.max(220, previewStageWidth);
                const contentWidth = previewViewport === "mobile" ? 390 : 1200;
                const boxWidth =
                  previewViewport === "mobile"
                    ? Math.min(280, innerWidth)
                    : innerWidth;
                const scale = Math.min(1, boxWidth / contentWidth);
                return (
                  <div
                    class="h-[540px] overflow-hidden rounded-xl border border-[#27272A] shadow-2xl transition-all duration-200"
                    style={{
                      width: `${boxWidth}px`,
                      maxWidth: "100%",
                      backgroundColor: THEME_PREVIEW_CANVAS_BG[livePreviewProfile.theme.id],
                    }}
                  >
                    <div
                      class="pointer-events-none select-none origin-top-left"
                      style={{
                        width: `${contentWidth}px`,
                        minHeight: `${Math.ceil(540 / scale)}px`,
                        transform: `scale(${scale})`,
                        transformOrigin: "top left",
                      }}
                    >
                      <LiveThemeComponent
                        profile={livePreviewProfile}
                        showBadge={true}
                        previewAvatarDataUrl={pendingAvatarDataUrl}
                        disableIds={true}
                      />
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default WizardFlow;
