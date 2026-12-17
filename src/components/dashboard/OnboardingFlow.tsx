import { useEffect, useId, useMemo, useRef, useState } from "preact/hooks";
import type { Plan, ProfessionPreset, ThemeId } from "../../lib/schema/portfolio";
import {
  DEFAULT_THEME_ID,
  safeParsePortfolio,
  validateSlug,
  type PortfolioSchemaV1,
} from "../../lib/schema/portfolio";
import { ROLE_PRESET_LIST, ROLE_PRESETS, deriveMonogramInitials } from "../../lib/presets/roles";
import { DEFAULT_APP_HOST } from "../../lib/routing/host";
import { suggestSlugFromName } from "../../lib/wizard/wizard-state";
import {
  THEME_LIST,
  THEME_REGISTRY,
  buildDefaultPreviewProfile,
} from "../../themes/registry";
import "../../styles/onboarding.css";

export interface OnboardingFlowProps {
  open: boolean;
  plan?: Plan;
  user?: { name?: string | null; email?: string | null } | null;
  initialHandle?: string | null;
  onClose: () => void;
  onCreated: (payload: { portfolio: unknown; normalizedNotice?: string[] }) => void;
}

type Step = 1 | 2 | 3;
type SubmitMode = "form" | "sample";

const STEPS: ReadonlyArray<{ id: Step; label: string }> = [
  { id: 1, label: "Profession" },
  { id: 2, label: "Theme" },
  { id: 3, label: "Your page" },
];

const PRESET_BLURBS: Record<ProfessionPreset, string> = {
  doctor: "For clinicians, specialists, and private practices.",
  researcher: "For scientists and academics sharing papers and projects.",
  consultant: "For advisors who lead with case studies and outcomes.",
  freelancer: "For independent designers, developers, and makers.",
  educator: "For teachers, tutors, and course creators.",
  general: "For any professional who needs a clean, credible page.",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type SlugStatus = "idle" | "checking" | "available" | "taken" | "invalid" | "error";

interface SlugCheck {
  status: SlugStatus;
  slug: string;
  message: string | null;
}

interface SlugView {
  status: SlugStatus;
  slug: string;
  message: string | null;
}

type FieldErrors = Partial<Record<"fullName" | "headline" | "bio", string>>;

interface SubmitError {
  message: string;
  details: string[];
}

interface DraftInput {
  fullName: string;
  headline: string;
  location: string;
  bio: string;
  email: string;
}

function firstFreeTheme(): ThemeId {
  return THEME_LIST.find((theme) => theme.tier === "free")?.id ?? DEFAULT_THEME_ID;
}

function recommendedThemeFor(preset: ProfessionPreset, plan: Plan): ThemeId {
  const preferred = ROLE_PRESETS[preset].defaultTheme;
  const meta = THEME_REGISTRY[preferred];
  if (!meta) return firstFreeTheme();
  if (plan === "free" && meta.tier === "pro") return firstFreeTheme();
  return preferred;
}

function defaultThemeForPlan(plan: Plan): ThemeId {
  return plan === "free" ? firstFreeTheme() : DEFAULT_THEME_ID;
}

function normalizeHandle(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const result = validateSlug(raw);
  return result.ok ? result.slug : null;
}

function defaultHandleFor(preset: ProfessionPreset, themeId: ThemeId): string {
  const demo = buildDefaultPreviewProfile(preset, themeId);
  const suggested = suggestSlugFromName(demo.identity.fullName);
  return validateSlug(suggested).ok ? suggested : "my-page";
}

function isValidEmail(value: string): boolean {
  const email = value.trim();
  return email.length > 0 && email.length <= 512 && EMAIL_RE.test(email);
}

function lowerFirst(value: string): string {
  return value.length > 0 ? value.charAt(0).toLowerCase() + value.slice(1) : value;
}

function resolveSlugView(slug: string, check: SlugCheck): SlugView {
  if (!slug) return { status: "idle", slug, message: "Enter a page address to continue." };
  const local = validateSlug(slug);
  if (!local.ok) {
    return {
      status: "invalid",
      slug,
      message: local.error ?? "Enter a valid page address.",
    };
  }
  if (check.slug !== slug || check.status === "idle") {
    return { status: "checking", slug, message: null };
  }
  if (check.status === "invalid") {
    return {
      status: "invalid",
      slug,
      message: check.message ?? "Enter a valid page address.",
    };
  }
  if (check.status === "taken") {
    return {
      status: "taken",
      slug,
      message: check.message ?? "That address is already taken. Try another.",
    };
  }
  if (check.status === "error") {
    return {
      status: "error",
      slug,
      message: check.message ?? "We couldn’t check that address. Try again.",
    };
  }
  return { status: check.status, slug, message: check.message };
}

function slugStatusText(status: SlugStatus): string {
  switch (status) {
    case "checking":
      return "Checking availability…";
    case "available":
      return "Available.";
    case "taken":
      return "That address is already taken. Try another.";
    case "invalid":
      return "Enter a valid page address.";
    case "error":
      return "We couldn’t check that address. Try again.";
    default:
      return "Enter a page address to continue.";
  }
}

function buildProfileDraft(
  demo: PortfolioSchemaV1,
  selectedThemeId: ThemeId,
  input: DraftInput | null,
): PortfolioSchemaV1 {
  const draft = structuredClone(demo);
  const fullName = input ? input.fullName.trim() || demo.identity.fullName : demo.identity.fullName;
  const headline = input
    ? input.headline.trim() || demo.identity.headline
    : demo.identity.headline;
  const location = input ? input.location.trim() || demo.identity.location : demo.identity.location;
  const bio = input ? input.bio.trim() || demo.about.bio : demo.about.bio;

  draft.identity.fullName = fullName.slice(0, 80);
  draft.identity.headline = headline.slice(0, 120);
  if (location) draft.identity.location = location.slice(0, 80);
  else delete draft.identity.location;
  draft.about.bio = bio.slice(0, 1200);
  draft.identity.avatar.mode = "monogram";
  draft.identity.avatar.initials = deriveMonogramInitials(draft.identity.fullName);

  const themeAccent = THEME_REGISTRY[selectedThemeId].defaultAccent;
  draft.identity.avatar.accentColor = themeAccent;
  draft.theme = {
    id: selectedThemeId,
    accentColor: themeAccent,
    hideFooterBadge: false,
  };

  const email = input ? input.email.trim() : "";
  if (isValidEmail(email)) {
    draft.contact.primaryAction = {
      type: "email",
      label:
        demo.contact.primaryAction.type === "email"
          ? demo.contact.primaryAction.label
          : "Email me",
      value: email,
    };
  }

  draft.seo = {
    title: `${draft.identity.fullName} — ${draft.identity.headline}`.slice(0, 160),
    description: `${draft.identity.fullName} — ${draft.identity.headline}`.slice(0, 320),
  };
  return draft;
}

function ThemeSpecimen({ className }: { className?: string }) {
  return (
    <span class={`ob-specimen${className ? ` ${className}` : ""}`} aria-hidden="true">
      <span class="ob-specimen__display">Aa</span>
      <span class="ob-specimen__sans">Aa</span>
      <span class="ob-specimen__mono">01</span>
    </span>
  );
}

interface OnboardingDialogProps {
  plan: Plan;
  user: { name?: string | null; email?: string | null } | null;
  initialHandle: string | null;
  onClose: () => void;
  onCreated: (payload: { portfolio: unknown; normalizedNotice?: string[] }) => void;
}

function OnboardingDialog({
  plan,
  user,
  initialHandle,
  onClose,
  onCreated,
}: OnboardingDialogProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const subtitleId = `${baseId}-subtitle`;
  const fullNameId = `${baseId}-full-name`;
  const fullNameErrorId = `${baseId}-full-name-error`;
  const headlineId = `${baseId}-headline`;
  const headlineErrorId = `${baseId}-headline-error`;
  const locationId = `${baseId}-location`;
  const emailId = `${baseId}-email`;
  const emailHintId = `${baseId}-email-hint`;
  const bioId = `${baseId}-bio`;
  const bioErrorId = `${baseId}-bio-error`;
  const bioHintId = `${baseId}-bio-hint`;
  const handleId = `${baseId}-handle`;
  const handleHintId = `${baseId}-handle-hint`;
  const slugStatusId = `${baseId}-slug-status`;

  const initialNormalizedHandle = normalizeHandle(initialHandle);

  const [step, setStep] = useState<Step>(1);
  const [preset, setPreset] = useState<ProfessionPreset | null>(null);
  const [selectedThemeId, setSelectedThemeId] = useState<ThemeId>(() =>
    defaultThemeForPlan(plan),
  );
  const [handle, setHandle] = useState<string>(() => initialNormalizedHandle ?? "");
  const [fullName, setFullName] = useState("");
  const [headline, setHeadline] = useState("");
  const [location, setLocation] = useState("");
  const [bio, setBio] = useState("");
  const [email, setEmail] = useState("");
  const [slugCheck, setSlugCheck] = useState<SlugCheck>({
    status: "idle",
    slug: "",
    message: null,
  });
  const [checkTick, setCheckTick] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<SubmitError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitMode, setSubmitMode] = useState<SubmitMode | null>(null);

  const handleSourceRef = useRef<"initial" | "derived" | "user">(
    initialNormalizedHandle ? "initial" : "derived",
  );
  const handleInputRef = useRef<HTMLInputElement>(null);
  const fullNameRef = useRef<HTMLInputElement>(null);
  const headlineRef = useRef<HTMLInputElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const submittingRef = useRef(false);
  const openedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const recommendedThemeId = preset ? recommendedThemeFor(preset, plan) : null;
  const recommendedTheme = recommendedThemeId ? THEME_REGISTRY[recommendedThemeId] : null;
  const selectedTheme = THEME_REGISTRY[selectedThemeId];
  const demo = useMemo(
    () => (preset ? buildDefaultPreviewProfile(preset, selectedThemeId) : null),
    [preset, selectedThemeId],
  );
  const signedInLabel = user?.name?.trim() || user?.email?.trim() || "";

  const normalizedHandle = handle.trim().toLowerCase();
  const slugState = resolveSlugView(normalizedHandle, slugCheck);
  const slugIsInvalid = slugState.status === "invalid" || slugState.status === "taken";
  const canSubmit =
    Boolean(preset) && Boolean(demo) && slugState.status === "available" && !submitting;
  const emailValue = email.trim();
  const emailLooksInvalid = emailValue.length > 0 && !isValidEmail(emailValue);
  const emailPlaceholder =
    demo && demo.contact.primaryAction.type === "email"
      ? demo.contact.primaryAction.value
      : "name@example.com";

  useEffect(() => {
    if (plan !== "free") return;
    const meta = THEME_REGISTRY[selectedThemeId];
    if (!meta || meta.tier === "pro") {
      setSelectedThemeId(recommendedThemeFor(preset ?? "general", plan));
    }
  }, [plan, preset, selectedThemeId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (step !== 3) return;
    if (!normalizedHandle) {
      setSlugCheck({ status: "idle", slug: "", message: null });
      return;
    }
    const local = validateSlug(normalizedHandle);
    if (!local.ok) {
      setSlugCheck({
        status: "invalid",
        slug: normalizedHandle,
        message: local.error ?? "Enter a valid page address.",
      });
      return;
    }
    setSlugCheck({ status: "checking", slug: normalizedHandle, message: null });
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/slugs/check?slug=${encodeURIComponent(normalizedHandle)}`,
          {
            signal: controller.signal,
            credentials: "same-origin",
            headers: { accept: "application/json" },
          },
        );
        let data: Record<string, unknown> = {};
        try {
          const parsed: unknown = await response.json();
          if (parsed && typeof parsed === "object") {
            data = parsed as Record<string, unknown>;
          }
        } catch {
          data = {};
        }
        if (controller.signal.aborted) return;
        const serverMessage = typeof data.error === "string" ? data.error.trim() : "";
        if (!response.ok) {
          setSlugCheck({
            status: "error",
            slug: normalizedHandle,
            message: serverMessage || "We couldn’t check that address. Try again.",
          });
          return;
        }
        if (data.valid === false) {
          setSlugCheck({
            status: "invalid",
            slug: normalizedHandle,
            message: serverMessage || "That address can’t be used. Try another.",
          });
          return;
        }
        if (data.available === true) {
          setSlugCheck({
            status: "available",
            slug: normalizedHandle,
            message: `${DEFAULT_APP_HOST}/p/${normalizedHandle} is available.`,
          });
          return;
        }
        if (data.available === false) {
          setSlugCheck({
            status: "taken",
            slug: normalizedHandle,
            message: serverMessage || "That address is already taken. Try another.",
          });
          return;
        }
        setSlugCheck({
          status: "error",
          slug: normalizedHandle,
          message: "We couldn’t verify that address. Try again.",
        });
      } catch (error) {
        if (
          controller.signal.aborted ||
          (error as { name?: string } | null)?.name === "AbortError"
        ) {
          return;
        }
        setSlugCheck({
          status: "error",
          slug: normalizedHandle,
          message: "We couldn’t check that address. Check your connection and try again.",
        });
      }
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [step, normalizedHandle, checkTick]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const previousActive =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const focusable = Array.from(
        root.querySelectorAll<HTMLElement>(
          `a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])`,
        ),
      );
      if (focusable.length === 0) {
        event.preventDefault();
        root.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || active === root || !root.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousActive && typeof previousActive.focus === "function") {
        previousActive.focus();
      }
    };
  }, []);

  useEffect(() => {
    if (!openedRef.current) {
      openedRef.current = true;
      dialogRef.current?.focus();
    } else {
      headingRef.current?.focus();
    }
  }, [step]);

  const choosePreset = (nextPreset: ProfessionPreset) => {
    const nextThemeId = recommendedThemeFor(nextPreset, plan);
    setPreset(nextPreset);
    setSelectedThemeId(nextThemeId);
    if (handleSourceRef.current !== "user") {
      const initial = normalizeHandle(initialHandle);
      const nextHandle = initial ?? defaultHandleFor(nextPreset, nextThemeId);
      setHandle(nextHandle);
      handleSourceRef.current = initial ? "initial" : "derived";
    }
    setSubmitError(null);
    setFieldErrors({});
    setStep(2);
  };

  const selectTheme = (themeId: ThemeId) => {
    const meta = THEME_REGISTRY[themeId];
    if (!meta) return;
    if (plan === "free" && meta.tier === "pro") return;
    setSelectedThemeId(themeId);
  };

  const goBack = () => {
    if (submitting) return;
    setSubmitError(null);
    setFieldErrors({});
    setStep((current) => (current === 3 ? 2 : 1));
  };

  const continueToDetails = () => {
    if (submitting) return;
    setSubmitError(null);
    setFieldErrors({});
    setStep(3);
  };

  const validateFields = (): FieldErrors => {
    const errors: FieldErrors = {};
    const name = fullName.trim();
    const title = headline.trim();
    if (name.length > 0 && name.length < 2) {
      errors.fullName = "Use at least 2 characters, or leave this blank for the sample name.";
    } else if (name.length > 80) {
      errors.fullName = "Keep the name to 80 characters or fewer.";
    }
    if (title.length > 0 && title.length < 4) {
      errors.headline = "Use at least 4 characters, or leave this blank for the sample headline.";
    } else if (title.length > 120) {
      errors.headline = "Keep the headline to 120 characters or fewer.";
    }
    if (bio.length > 1200) {
      errors.bio = "Keep the bio to 1,200 characters or fewer.";
    }
    return errors;
  };

  const submit = async (mode: SubmitMode) => {
    if (submittingRef.current) return;
    setSubmitError(null);
    if (!preset || !demo) {
      setSubmitError({ message: "Choose a profession before creating your page.", details: [] });
      return;
    }
    const slug = handle.trim().toLowerCase();
    const currentSlugState = resolveSlugView(slug, slugCheck);
    if (currentSlugState.status !== "available") {
      const message =
        currentSlugState.status === "checking"
          ? "Still checking your page address. Give it a moment, then try again."
          : currentSlugState.status === "error"
            ? currentSlugState.message || "We couldn’t check that page address. Try again."
            : currentSlugState.status === "taken"
              ? "That page address is already taken. Choose another one and try again."
              : currentSlugState.status === "invalid"
                ? currentSlugState.message || "Enter a valid page address."
                : "Choose an available page address before creating your page.";
      setFieldErrors({});
      setSubmitError({ message, details: [] });
      handleInputRef.current?.focus();
      return;
    }
    if (mode === "form") {
      const errors = validateFields();
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        if (errors.fullName) fullNameRef.current?.focus();
        else if (errors.headline) headlineRef.current?.focus();
        else if (errors.bio) bioRef.current?.focus();
        return;
      }
    }
    setFieldErrors({});
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitMode(mode);
    try {
      const draft = buildProfileDraft(
        demo,
        selectedThemeId,
        mode === "form" ? { fullName, headline, location, bio, email } : null,
      );
      const parsed = safeParsePortfolio(draft);
      if (!parsed.success) {
        setSubmitError({
          message: "Some of those details need another look.",
          details: parsed.error.issues.map((issue) => issue.message),
        });
        return;
      }
      const response = await fetch("/api/portfolio", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          slug,
          draftJson: parsed.data,
          publishNow: false,
          normalizeForPlan: true,
        }),
      });
      let body: Record<string, unknown> = {};
      try {
        const parsedBody: unknown = await response.json();
        if (parsedBody && typeof parsedBody === "object") {
          body = parsedBody as Record<string, unknown>;
        }
      } catch {
        body = {};
      }
      if (response.ok) {
        onCreated({
          portfolio: body.portfolio,
          normalizedNotice: Array.isArray(body.normalizedNotice)
            ? (body.normalizedNotice as string[])
            : undefined,
        });
        return;
      }
      const serverError = typeof body.error === "string" ? body.error.trim() : "";
      const details = Array.from(
        new Set([
          ...(Array.isArray(body.issues)
            ? body.issues.filter(
                (item): item is string => typeof item === "string" && item.trim().length > 0,
              )
            : []),
          ...(Array.isArray(body.errors)
            ? body.errors.filter(
                (item): item is string => typeof item === "string" && item.trim().length > 0,
              )
            : []),
        ]),
      );
      if (response.status === 409 && body.code === "SLUG_TAKEN") {
        const message = serverError || "Slug is already taken";
        setSlugCheck({ status: "taken", slug, message });
        setSubmitError({ message, details: [] });
        setStep(3);
        handleInputRef.current?.focus();
        return;
      }
      if (response.status === 400) {
        const message = serverError || "Please check the highlighted details and try again.";
        if (body.code === "INVALID_SLUG") {
          setSlugCheck({ status: "invalid", slug, message });
          handleInputRef.current?.focus();
        }
        setSubmitError({ message, details });
        setStep(3);
        return;
      }
      let message = serverError;
      if (!message) {
        if (response.status === 401) {
          message =
            "Your session has expired. Sign in again, then try once more. Your entries are still here.";
        } else if (response.status === 409 && body.code === "PORTFOLIO_EXISTS") {
          message = "You already have a page. Close this window and open your dashboard to edit it.";
        } else {
          message = `We couldn’t create your page (error ${response.status}). Please try again.`;
        }
      }
      setSubmitError({ message, details });
      setStep(3);
    } catch {
      setSubmitError({
        message:
          "We couldn’t reach the server. Check your connection and try again. Your entries are still here.",
        details: [],
      });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
      setSubmitMode(null);
    }
  };

  const handleFormSubmit = (event: Event) => {
    event.preventDefault();
    void submit("form");
  };

  return (
    <div class="ob-overlay">
      <div
        class="ob-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitleId}
        tabIndex={-1}
        ref={dialogRef}
      >
        <header class="ob-header">
          <div class="ob-header__top">
            <span class="ob-brand">
              <span class="ob-brand__mark" aria-hidden="true">
                M
              </span>
              Monogram
            </span>
            <div class="ob-header__meta">
              {signedInLabel && (
                <span class="ob-user" title={user?.email ?? undefined}>
                  {signedInLabel}
                </span>
              )}
              <button
                type="button"
                class="ob-close"
                aria-label="Close onboarding"
                onClick={onClose}
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>
          </div>
          <div class="ob-progress">
            <div class="ob-progress__meta">
              <span class="ob-progress__count">Step {step} of 3</span>
              <span class="ob-progress__step">{STEPS[step - 1].label}</span>
            </div>
            <div
              class="ob-progress__track"
              role="progressbar"
              aria-label="Onboarding progress"
              aria-valuemin={1}
              aria-valuemax={3}
              aria-valuenow={step}
              aria-valuetext={`Step ${step} of 3`}
            >
              {STEPS.map((item) => (
                <span
                  key={item.id}
                  class={`ob-progress__seg${item.id <= step ? " is-on" : ""}`}
                />
              ))}
            </div>
          </div>
        </header>
        <form
          class="ob-form"
          onSubmit={handleFormSubmit}
          noValidate
          aria-busy={submitting ? "true" : undefined}
        >
          <div class="ob-body">
            {step === 1 && (
              <section class="ob-step" aria-labelledby={titleId}>
                <p class="ob-eyebrow">Start with your work</p>
                <h2 id={titleId} class="ob-title" tabIndex={-1} ref={headingRef}>
                  Choose your profession
                </h2>
                <p id={subtitleId} class="ob-subtitle">
                  Pick the closest fit. It shapes your section headings and recommends a starting
                  theme — you can change everything later.
                </p>
                <div class="ob-preset-grid" role="group" aria-label="Professions">
                  {ROLE_PRESET_LIST.map((item) => {
                    const startTheme = THEME_REGISTRY[recommendedThemeFor(item.id, plan)];
                    const selected = preset === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        class="ob-preset-card"
                        aria-pressed={selected}
                        onClick={() => choosePreset(item.id)}
                      >
                        <span class="ob-preset-card__top">
                          <span class="ob-preset-card__name">{item.label}</span>
                          <span class="ob-preset-card__arrow" aria-hidden="true">
                            →
                          </span>
                        </span>
                        <span class="ob-preset-card__desc">{PRESET_BLURBS[item.id]}</span>
                        <span class="ob-preset-card__meta">Starts with {startTheme.name}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {step === 2 && preset && recommendedTheme && (
              <section class="ob-step" aria-labelledby={titleId}>
                <p class="ob-eyebrow">Pick a look</p>
                <h2 id={titleId} class="ob-title" tabIndex={-1} ref={headingRef}>
                  Choose a theme
                </h2>
                <p id={subtitleId} class="ob-subtitle">
                  Start with the theme we recommend for your profession, or pick another
                  available theme. You can switch later.
                </p>
                <section
                  class="ob-recommend"
                  aria-label={`Recommended theme for ${ROLE_PRESETS[preset].label}`}
                >
                  <div class="ob-recommend__head">
                    <span class="ob-eyebrow">Recommended</span>
                    <span
                      class={`ob-badge${
                        recommendedTheme.tier === "pro" ? " ob-badge--pro" : ""
                      }`}
                    >
                      {recommendedTheme.tier === "pro" ? "Pro" : "Free"}
                    </span>
                  </div>
                  <div class="ob-recommend__body">
                    <span
                      class="ob-swatch ob-swatch--lg"
                      style={{ backgroundColor: recommendedTheme.defaultAccent }}
                      aria-hidden="true"
                    />
                    <div class="ob-recommend__copy">
                      <h3 class="ob-recommend__name">{recommendedTheme.name}</h3>
                      <p class="ob-recommend__sentence">
                        We recommend {recommendedTheme.name} for{" "}
                        {ROLE_PRESETS[preset].label.toLowerCase()}s —{" "}
                        {lowerFirst(recommendedTheme.tagline)}
                      </p>
                    </div>
                    <ThemeSpecimen className="ob-recommend__specimen" />
                  </div>
                </section>
                <div class="ob-themes-head">
                  <h3 class="ob-subhead">All themes</h3>
                  <p class="ob-themes-note">
                    {plan === "free"
                      ? "Free themes are ready now. Pro themes are coming soon."
                      : "Every theme is included in your Pro plan."}
                  </p>
                </div>
                <div class="ob-theme-grid" role="group" aria-label="Themes">
                  {THEME_LIST.map((theme) => {
                    const locked = plan === "free" && theme.tier === "pro";
                    const selected = !locked && theme.id === selectedThemeId;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        class="ob-theme-card"
                        aria-pressed={selected}
                        disabled={locked}
                        onClick={() => selectTheme(theme.id)}
                      >
                        <span class="ob-theme-card__top">
                          <span
                            class="ob-swatch"
                            style={{ backgroundColor: theme.defaultAccent }}
                            aria-hidden="true"
                          />
                          <span class="ob-theme-card__badges">
                            <span
                              class={`ob-badge${
                                theme.tier === "pro" ? " ob-badge--pro" : ""
                              }`}
                            >
                              {theme.tier === "pro" ? "Pro" : "Free"}
                            </span>
                            {selected && (
                              <span class="ob-badge ob-badge--selected">Selected</span>
                            )}
                          </span>
                        </span>
                        <span class="ob-theme-card__name">{theme.name}</span>
                        <span class="ob-theme-card__tagline">{theme.tagline}</span>
                        <ThemeSpecimen className="ob-theme-card__specimen" />
                        {locked && (
                          <span class="ob-theme-card__note">Pro — coming soon</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {step === 3 && preset && demo && (
              <section class="ob-step" aria-labelledby={titleId}>
                <p class="ob-eyebrow">Make it yours</p>
                <div class="ob-title-row">
                  <h2 id={titleId} class="ob-title" tabIndex={-1} ref={headingRef}>
                    Your page
                  </h2>
                  <span class="ob-context">
                    <span
                      class="ob-context__swatch"
                      style={{ backgroundColor: selectedTheme.defaultAccent }}
                      aria-hidden="true"
                    />
                    {selectedTheme.name}
                    <span class="ob-context__sep" aria-hidden="true">
                      ·
                    </span>
                    {ROLE_PRESETS[preset].label} sample
                  </span>
                </div>
                <p id={subtitleId} class="ob-subtitle">
                  Leave a field blank to keep the sample content shown.
                </p>
                <div class="ob-form-grid">
                  <div class="ob-field">
                    <label class="ob-label" for={fullNameId}>
                      Full name
                    </label>
                    <input
                      id={fullNameId}
                      ref={fullNameRef}
                      class="ob-input"
                      type="text"
                      value={fullName}
                      placeholder={demo.identity.fullName}
                      autocomplete="name"
                      maxLength={80}
                      aria-invalid={fieldErrors.fullName ? "true" : undefined}
                      aria-describedby={fieldErrors.fullName ? fullNameErrorId : undefined}
                      onInput={(event) => {
                        setFullName((event.target as HTMLInputElement).value);
                        if (fieldErrors.fullName) {
                          setFieldErrors((previous) => ({ ...previous, fullName: undefined }));
                        }
                      }}
                    />
                    {fieldErrors.fullName && (
                      <p id={fullNameErrorId} class="ob-field-error">
                        {fieldErrors.fullName}
                      </p>
                    )}
                  </div>

                  <div class="ob-field">
                    <label class="ob-label" for={headlineId}>
                      Professional headline
                    </label>
                    <input
                      id={headlineId}
                      ref={headlineRef}
                      class="ob-input"
                      type="text"
                      value={headline}
                      placeholder={demo.identity.headline}
                      autocomplete="off"
                      maxLength={120}
                      aria-invalid={fieldErrors.headline ? "true" : undefined}
                      aria-describedby={fieldErrors.headline ? headlineErrorId : undefined}
                      onInput={(event) => {
                        setHeadline((event.target as HTMLInputElement).value);
                        if (fieldErrors.headline) {
                          setFieldErrors((previous) => ({ ...previous, headline: undefined }));
                        }
                      }}
                    />
                    {fieldErrors.headline && (
                      <p id={headlineErrorId} class="ob-field-error">
                        {fieldErrors.headline}
                      </p>
                    )}
                  </div>

                  <div class="ob-field">
                    <label class="ob-label" for={locationId}>
                      Location
                    </label>
                    <input
                      id={locationId}
                      class="ob-input"
                      type="text"
                      value={location}
                      placeholder={demo.identity.location ?? "City, Country"}
                      autocomplete="off"
                      maxLength={80}
                      onInput={(event) => setLocation((event.target as HTMLInputElement).value)}
                    />
                  </div>

                  <div class="ob-field">
                    <label class="ob-label" for={emailId}>
                      Contact email
                    </label>
                    <input
                      id={emailId}
                      class="ob-input"
                      type="email"
                      inputMode="email"
                      value={email}
                      placeholder={emailPlaceholder}
                      autocomplete="email"
                      maxLength={254}
                      aria-invalid={emailLooksInvalid ? "true" : undefined}
                      aria-describedby={emailHintId}
                      onInput={(event) => setEmail((event.target as HTMLInputElement).value)}
                    />
                    <p
                      id={emailHintId}
                      class={`ob-field-hint${
                        emailLooksInvalid ? " ob-field-hint--warning" : ""
                      }`}
                    >
                      {emailLooksInvalid
                        ? "That doesn’t look like an email address — we’ll keep the sample contact button."
                        : "Leave blank to keep the sample contact button."}
                    </p>
                  </div>

                  <div class="ob-field ob-field--full">
                    <label class="ob-label" for={bioId}>
                      Bio
                    </label>
                    <textarea
                      id={bioId}
                      ref={bioRef}
                      class="ob-input ob-textarea"
                      rows={5}
                      value={bio}
                      placeholder={demo.about.bio}
                      maxLength={1200}
                      aria-invalid={fieldErrors.bio ? "true" : undefined}
                      aria-describedby={
                        fieldErrors.bio ? `${bioHintId} ${bioErrorId}` : bioHintId
                      }
                      onInput={(event) => {
                        setBio((event.target as HTMLTextAreaElement).value);
                        if (fieldErrors.bio) {
                          setFieldErrors((previous) => ({ ...previous, bio: undefined }));
                        }
                      }}
                    />
                    <div class="ob-hint-row">
                      <p id={bioHintId} class="ob-field-hint">
                        Leave blank to use the sample bio.
                      </p>
                      <span class="ob-counter">{bio.length} / 1200</span>
                    </div>
                    {fieldErrors.bio && (
                      <p id={bioErrorId} class="ob-field-error">
                        {fieldErrors.bio}
                      </p>
                    )}
                  </div>

                  <div class="ob-field ob-field--full">
                    <label class="ob-label" for={handleId}>
                      Page address <span class="ob-label__aside">(handle)</span>
                    </label>
                    <div class="ob-handle" data-invalid={slugIsInvalid ? "true" : "false"}>
                      <span class="ob-handle__prefix" aria-hidden="true">
                        {DEFAULT_APP_HOST}/p/
                      </span>
                      <input
                        id={handleId}
                        ref={handleInputRef}
                        class="ob-handle__input"
                        type="text"
                        value={handle}
                        placeholder="your-name"
                        autocomplete="off"
                        autocapitalize="none"
                        autocorrect="off"
                        spellcheck={false}
                        maxLength={32}
                        aria-invalid={slugIsInvalid ? "true" : undefined}
                        aria-describedby={`${slugStatusId} ${handleHintId}`}
                        onInput={(event) => {
                          handleSourceRef.current = "user";
                          setHandle((event.target as HTMLInputElement).value);
                          if (submitError) setSubmitError(null);
                        }}
                      />
                    </div>
                    <div class="ob-slug-row">
                      <p
                        id={slugStatusId}
                        class="ob-slug-status"
                        data-status={slugState.status}
                        role="status"
                        aria-live="polite"
                      >
                        <span class="ob-status-dot" aria-hidden="true" />
                        <span>{slugState.message ?? slugStatusText(slugState.status)}</span>
                      </p>
                      {slugState.status === "error" && (
                        <button
                          type="button"
                          class="ob-retry"
                          onClick={() => setCheckTick((value) => value + 1)}
                        >
                          Check again
                        </button>
                      )}
                    </div>
                    <p id={handleHintId} class="ob-field-hint">
                      Lowercase letters, numbers, and hyphens. This is the handle in your page
                      address; you can change it later.
                    </p>
                  </div>
                </div>
              </section>
            )}
          </div>

          {submitError && (
            <div class="ob-alert ob-alert--docked" role="alert">
              <p class="ob-alert__title">{submitError.message}</p>
              {submitError.details.length > 0 && (
                <ul class="ob-alert__list">
                  {submitError.details.map((detail, index) => (
                    <li key={`${index}-${detail}`}>{detail}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {step > 1 && (
            <footer class="ob-footer">
              <button
                type="button"
                class="ob-btn ob-btn--ghost"
                onClick={goBack}
                disabled={submitting}
              >
                <span aria-hidden="true">←</span> Back
              </button>
              <span class="ob-footer__spacer" aria-hidden="true" />
              {step === 2 && (
                <button
                  type="button"
                  class="ob-btn ob-btn--primary"
                  onClick={continueToDetails}
                  disabled={submitting}
                >
                  Continue <span aria-hidden="true">→</span>
                </button>
              )}
              {step === 3 && (
                <div class="ob-footer__actions">
                  <button
                    type="button"
                    class="ob-btn ob-btn--secondary"
                    onClick={() => void submit("sample")}
                    disabled={!canSubmit || submitting}
                    aria-busy={submitting && submitMode === "sample" ? "true" : undefined}
                  >
                    {submitting && submitMode === "sample" ? (
                      <>
                        <span class="ob-spinner" aria-hidden="true" />
                        Creating your page…
                      </>
                    ) : (
                      "Skip — use sample content"
                    )}
                  </button>
                  <button
                    type="submit"
                    class="ob-btn ob-btn--primary"
                    disabled={!canSubmit || submitting}
                    aria-busy={submitting && submitMode === "form" ? "true" : undefined}
                  >
                    {submitting && submitMode === "form" ? (
                      <>
                        <span class="ob-spinner" aria-hidden="true" />
                        Creating your page…
                      </>
                    ) : (
                      "Create my page"
                    )}
                  </button>
                </div>
              )}
            </footer>
          )}
        </form>
      </div>
    </div>
  );
}

export function OnboardingFlow({
  open,
  plan = "free",
  user = null,
  initialHandle = null,
  onClose,
  onCreated,
}: OnboardingFlowProps) {
  if (!open) return null;
  return (
    <OnboardingDialog
      plan={plan}
      user={user}
      initialHandle={initialHandle}
      onClose={onClose}
      onCreated={onCreated}
    />
  );
}

export default OnboardingFlow;
