import {
  CURATED_ACCENT_COLORS,
  ROLE_PRESETS,
  deriveMonogramInitials,
} from "../presets/roles";
import {
  ALL_THEME_IDS,
  ContactPrimaryActionSchema,
  PortfolioSchemaV1,
  isHttpsUrl,
  validateSlug,
  type ContactLinkPlatformSchema,
  type PortfolioSchemaV1 as Profile,
  type ProfessionPreset,
  type SectionKey,
  type ThemeId,
} from "../schema/portfolio";
import { z } from "zod";

/**
 * Pure, testable state engine for the 5-step guided wizard (Phase 3).
 * No DOM, storage, or network access lives here — `WizardFlow.tsx`
 * owns those side effects and drives this module.
 */

export type ContactPlatform = z.infer<typeof ContactLinkPlatformSchema>;
export type PrimaryActionType = Profile["contact"]["primaryAction"]["type"];

export interface WizardHighlightInput {
  id: string;
  label: string;
  value: string;
}

export interface WizardWorkInput {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  url: string;
  tag: string;
}

export interface WizardServiceInput {
  id: string;
  name: string;
  description: string;
  meta: string;
}

export interface WizardCredentialInput {
  id: string;
  title: string;
  organization: string;
  period: string;
}

export interface WizardLinkInput {
  id: string;
  platform: ContactPlatform;
  label: string;
  url: string;
}

export interface WizardFormState {
  preset: ProfessionPreset;
  fullName: string;
  headline: string;
  location: string;
  /** Displayed initials; auto-derived unless `initialsCustomized`. */
  initials: string;
  initialsCustomized: boolean;
  accentColor: string;
  themeId: ThemeId;
  slug: string;
  bio: string;
  highlights: WizardHighlightInput[];
  workItems: WizardWorkInput[];
  services: WizardServiceInput[];
  credentials: WizardCredentialInput[];
  primaryActionType: PrimaryActionType;
  primaryActionLabel: string;
  primaryActionValue: string;
  ctaHeading: string;
  links: WizardLinkInput[];
  sectionOrder: SectionKey[];
}

/** Curated per-theme accent defaults (mirrors the theme registry). */
const PRESET_ACCENT_COLORS: Record<ProfessionPreset, string> = {
  doctor: "#14532D",
  researcher: "#172554",
  consultant: "#0F172A",
  freelancer: "#881337",
  educator: "#9A3412",
  general: "#365314",
};

export const PRIMARY_ACTION_PLACEHOLDERS: Record<
  PrimaryActionType,
  { label: string; value: string; valueLabel: string }
> = {
  email: { label: "Get in Touch", value: "name@yourdomain.com", valueLabel: "Email address" },
  whatsapp: {
    label: "Message on WhatsApp",
    value: "+31 20 123 4567",
    valueLabel: "WhatsApp number (international format)",
  },
  phone: { label: "Call Me", value: "+31 20 123 4567", valueLabel: "Phone number (international format)" },
  booking: {
    label: "Book a Consultation",
    value: "https://yourdomain.com/book",
    valueLabel: "Booking page URL (https://)",
  },
  url: { label: "Visit My Website", value: "https://yourdomain.com", valueLabel: "Website URL (https://)" },
};

export function contactValueError(type: PrimaryActionType): string {
  if (type === "email") return "Enter a valid email address";
  if (type === "whatsapp" || type === "phone") {
    return "Enter a valid phone number in international format";
  }
  return "Enter a valid https:// URL";
}

export const WIZARD_STEP_LABELS: readonly string[] = [
  "Profession",
  "Identity",
  "About",
  "Work & Services",
  "Contact & Claim",
];

function isHexColor(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

function blankHighlight(id = "h1"): WizardHighlightInput {
  return { id, label: "", value: "" };
}

function blankWorkItem(id = "w1"): WizardWorkInput {
  return { id, title: "", subtitle: "", description: "", url: "", tag: "" };
}

function blankService(id = "s1"): WizardServiceInput {
  return { id, name: "", description: "", meta: "" };
}

function blankLink(id = "l1"): WizardLinkInput {
  return { id, platform: "linkedin", label: "", url: "" };
}

/** Defaults hydrated from `ROLE_PRESETS[preset]` for a fresh wizard run. */
export function createInitialWizardForm(preset: ProfessionPreset = "general"): WizardFormState {
  const meta = ROLE_PRESETS[preset];
  return {
    preset,
    fullName: "",
    headline: "",
    location: "",
    initials: deriveMonogramInitials(""),
    initialsCustomized: false,
    accentColor: PRESET_ACCENT_COLORS[preset] ?? CURATED_ACCENT_COLORS[0],
    themeId: meta.defaultTheme,
    slug: "",
    bio: "",
    highlights: [blankHighlight()],
    workItems: [blankWorkItem()],
    services: [blankService()],
    credentials: [],
    primaryActionType: "email",
    primaryActionLabel: PRIMARY_ACTION_PLACEHOLDERS.email.label,
    primaryActionValue: "",
    ctaHeading: "",
    links: [blankLink()],
    sectionOrder: [...meta.defaultSectionOrder],
  };
}

/**
 * Switch preset mid-wizard: updates preset, default theme, section
 * order, and empty-safe defaults while preserving everything the user
 * already typed (name, headline, bio, slug, rows, links, CTA).
 */
export function applyPresetSelection(
  form: WizardFormState,
  preset: ProfessionPreset,
): WizardFormState {
  const meta = ROLE_PRESETS[preset];
  const accentColor = isHexColor(form.accentColor)
    ? form.accentColor
    : PRESET_ACCENT_COLORS[preset];
  return {
    ...form,
    preset,
    themeId: meta.defaultTheme,
    sectionOrder: [...meta.defaultSectionOrder],
    accentColor,
    initials: form.initialsCustomized
      ? form.initials
      : deriveMonogramInitials(form.fullName),
    highlights: form.highlights ?? [],
    workItems: form.workItems ?? [],
    services: form.services ?? [],
    credentials: form.credentials ?? [],
    links: form.links ?? [],
    primaryActionType: form.primaryActionType ?? "email",
    primaryActionLabel: form.primaryActionLabel ?? "",
    primaryActionValue: form.primaryActionValue ?? "",
  };
}

/** Slug suggestion from a display name: lowercase words joined by hyphens. */
export function suggestSlugFromName(fullName: string): string {
  const folded = fullName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/^(dr|prof|mr|mrs|ms|mx|rev)\.?\s+/, "");
  const slug = folded
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32)
    .replace(/-+$/g, "");
  return slug;
}

export interface WizardStepValidation {
  valid: boolean;
  ok: boolean;
  errors: Record<string, string>;
}

function fail(errors: Record<string, string>): WizardStepValidation {
  return { valid: false, ok: false, errors };
}

function pass(): WizardStepValidation {
  return { valid: true, ok: true, errors: {} };
}

const INITIALS_RE = /^[A-Z0-9]{1,3}$/;

function rowHasContent(parts: string[]): boolean {
  return parts.some((p) => p.trim().length > 0);
}

/**
 * Validate one wizard step (1–5), mirroring `PortfolioSchemaV1` bounds
 * plus `validateSlug`. Blank optional rows are ignored (steps 3–5 are
 * skippable); partially filled rows are errors.
 */
export function validateWizardStep(step: number, form: WizardFormState): WizardStepValidation {
  const errors: Record<string, string> = {};

  if (!Number.isInteger(step) || step < 1 || step > 5) {
    return fail({ step: "Step must be between 1 and 5" });
  }

  if (step === 1) {
    if (!(form.preset in ROLE_PRESETS)) {
      errors.preset = "Please choose a profession";
    }
    return Object.keys(errors).length ? fail(errors) : pass();
  }

  if (step === 2) {
    const name = form.fullName.trim();
    if (name.length < 2 || name.length > 80) {
      errors.fullName = "Full name must be 2–80 characters";
    }
    const headline = form.headline.trim();
    if (headline.length < 4 || headline.length > 120) {
      errors.headline = "Headline must be 4–120 characters";
    }
    if (form.location.trim().length > 80) {
      errors.location = "Location must be at most 80 characters";
    }
    if (form.initialsCustomized) {
      const initials = form.initials.trim().toUpperCase();
      if (!INITIALS_RE.test(initials)) {
        errors.initials = "Initials must be 1–3 letters or digits";
      }
    } else if (!INITIALS_RE.test(deriveMonogramInitials(form.fullName))) {
      errors.initials = "Initials must be 1–3 letters or digits";
    }
    if (!isHexColor(form.accentColor)) {
      errors.accentColor = "Choose an accent color";
    }
    if (!ALL_THEME_IDS.includes(form.themeId)) {
      errors.themeId = "Choose a valid theme";
    }
    return Object.keys(errors).length ? fail(errors) : pass();
  }

  if (step === 3) {
    if (form.bio.length > 1200) {
      errors.bio = "Bio must be at most 1200 characters";
    }
    const highlights = form.highlights ?? [];
    if (highlights.length > 4) {
      errors.highlights = "At most 4 highlights";
    }
    highlights.forEach((row, i) => {
      if (!rowHasContent([row.label, row.value])) return;
      if (!row.label.trim()) errors[`highlight-${i}-label`] = "Highlight needs a label";
      if (!row.value.trim()) errors[`highlight-${i}-value`] = "Highlight needs a value";
      if (row.label.trim().length > 80) errors[`highlight-${i}-label`] = "Label must be at most 80 characters";
      if (row.value.trim().length > 40) errors[`highlight-${i}-value`] = "Value must be at most 40 characters";
    });
    return Object.keys(errors).length ? fail(errors) : pass();
  }

  if (step === 4) {
    const workItems = form.workItems ?? [];
    if (workItems.length > 3) {
      errors.workItems = "Add up to 3 starter work items";
    }
    workItems.forEach((row, i) => {
      if (!rowHasContent([row.title, row.subtitle, row.description, row.url, row.tag])) return;
      if (!row.title.trim()) errors[`work-${i}-title`] = "Work item needs a title";
      if (row.title.trim().length > 100) errors[`work-${i}-title`] = "Title must be at most 100 characters";
      if (row.subtitle.trim().length > 80) errors[`work-${i}-subtitle`] = "Subtitle must be at most 80 characters";
      if (row.description.length > 320) errors[`work-${i}-description`] = "Description must be at most 320 characters";
      if (row.tag.trim().length > 40) errors[`work-${i}-tag`] = "Tag must be at most 40 characters";
      const url = row.url.trim();
      if (url && !isHttpsUrl(url)) errors[`work-${i}-url`] = "Link must be a valid https:// URL";
    });
    const services = form.services ?? [];
    if (services.length > 4) {
      errors.services = "Add up to 4 services";
    }
    services.forEach((row, i) => {
      if (!rowHasContent([row.name, row.description, row.meta])) return;
      if (!row.name.trim()) errors[`service-${i}-name`] = "Service needs a name";
      if (row.name.trim().length > 80) errors[`service-${i}-name`] = "Name must be at most 80 characters";
      if (row.description.trim().length > 200) errors[`service-${i}-description`] = "Description must be at most 200 characters";
      if (row.meta.trim().length > 80) errors[`service-${i}-meta`] = "Meta must be at most 80 characters";
    });
    return Object.keys(errors).length ? fail(errors) : pass();
  }

  // Step 5 — contact & claim handle.
  const slugResult = validateSlug(form.slug);
  if (!slugResult.ok) {
    errors.slug = slugResult.error ?? "Enter a valid handle";
  }
  const action = ContactPrimaryActionSchema.safeParse({
    type: form.primaryActionType,
    label: form.primaryActionLabel.trim(),
    value: form.primaryActionValue.trim(),
  });
  if (!action.success) {
    for (const issue of action.error.issues) {
      const field = issue.path[0];
      if (field === "value") {
        errors.primaryActionValue = contactValueError(form.primaryActionType);
      } else if (field === "label") {
        errors.primaryActionLabel = "Enter a button label";
      } else if (field === "type") {
        errors.primaryActionType = "Choose a contact method";
      }
    }
    if (issuePathIsType(action.error)) {
      errors.primaryActionType = "Choose a contact method";
    }
  }
  const links = form.links ?? [];
  if (links.length > 4) {
    errors.links = "At most 4 links";
  }
  links.forEach((row, i) => {
    if (!rowHasContent([row.url, row.label]) && !row.url.trim()) return;
    if (!row.url.trim()) {
      errors[`link-${i}-url`] = "Link URL is required";
      return;
    }
    if (!isHttpsUrl(row.url.trim())) {
      errors[`link-${i}-url`] = "Link must be a valid https:// URL";
    }
    if (row.label.trim().length > 80) {
      errors[`link-${i}-label`] = "Label must be at most 80 characters";
    }
  });
  return Object.keys(errors).length ? fail(errors) : pass();
}

function issuePathIsType(error: z.ZodError): boolean {
  return error.issues.some((issue) => issue.path[0] === "type");
}

function ensureId(id: string | undefined, fallback: string): string {
  const clean = (id ?? "").trim();
  return clean.length > 0 && clean.length <= 64 ? clean : fallback;
}

function optionalTrimmed(value: string | undefined, max: number): string | undefined {
  const clean = (value ?? "").trim();
  if (!clean) return undefined;
  return clean.slice(0, max);
}

/**
 * Convert editable wizard form state into a validated
 * `PortfolioSchemaV1`. Blank optional rows are filtered out, initials
 * are derived unless customized, and `avatar.mode` is always
 * `"monogram"` pre-signup — a pending WebP data URL lives separately
 * in the draft (`pendingAvatarDataUrl`) so this profile always passes
 * the strictly https:-only schema. Sparse input still yields a valid
 * profile via safe fallbacks.
 */
export function buildProfileFromWizardForm(form: WizardFormState): Profile {
  const preset = form.preset in ROLE_PRESETS ? form.preset : "general";
  const meta = ROLE_PRESETS[preset];

  const fullName = form.fullName.trim().slice(0, 80) || "Your Name";
  const headline = form.headline.trim().slice(0, 120) || "Professional Portfolio";
  const location = optionalTrimmed(form.location, 80);

  const customizedInitials = form.initials.trim().toUpperCase();
  const initials =
    form.initialsCustomized && INITIALS_RE.test(customizedInitials)
      ? customizedInitials
      : deriveMonogramInitials(fullName);
  const accentColor = isHexColor(form.accentColor)
    ? form.accentColor.trim()
    : PRESET_ACCENT_COLORS[preset];

  const themeId: ThemeId = ALL_THEME_IDS.includes(form.themeId)
    ? form.themeId
    : meta.defaultTheme;

  const highlights = (form.highlights ?? [])
    .filter((row) => row.label.trim() && row.value.trim())
    .slice(0, 4)
    .map((row, i) => ({
      id: ensureId(row.id, `h${i + 1}`),
      label: row.label.trim().slice(0, 80),
      value: row.value.trim().slice(0, 40),
    }));

  const workItems = (form.workItems ?? [])
    .filter((row) => row.title.trim())
    .slice(0, 3)
    .map((row, i) => {
      const url = row.url.trim();
      return {
        id: ensureId(row.id, `w${i + 1}`),
        title: row.title.trim().slice(0, 100),
        subtitle: optionalTrimmed(row.subtitle, 80),
        description: row.description.slice(0, 320),
        url: url && isHttpsUrl(url) ? url : undefined,
        tag: optionalTrimmed(row.tag, 40),
      };
    });

  const services = (form.services ?? [])
    .filter((row) => row.name.trim())
    .slice(0, 4)
    .map((row, i) => ({
      id: ensureId(row.id, `s${i + 1}`),
      name: row.name.trim().slice(0, 80),
      description: optionalTrimmed(row.description, 200),
      meta: optionalTrimmed(row.meta, 80),
    }));

  const credentials = (form.credentials ?? [])
    .filter((row) => row.title.trim() && row.organization.trim())
    .slice(0, 6)
    .map((row, i) => ({
      id: ensureId(row.id, `c${i + 1}`),
      title: row.title.trim().slice(0, 100),
      organization: row.organization.trim().slice(0, 100),
      period: optionalTrimmed(row.period, 60),
    }));

  const primaryType: PrimaryActionType = (
    ["email", "whatsapp", "phone", "booking", "url"] as const
  ).includes(form.primaryActionType)
    ? form.primaryActionType
    : "email";
  const primaryValue = form.primaryActionValue.trim();
  const primaryLabel =
    form.primaryActionLabel.trim().slice(0, 80) ||
    PRIMARY_ACTION_PLACEHOLDERS[primaryType].label;
  const actionCheck = ContactPrimaryActionSchema.safeParse({
    type: primaryType,
    label: primaryLabel,
    value: primaryValue,
  });
  if (!actionCheck.success) {
    throw new Error(contactValueError(primaryType));
  }

  const links = (form.links ?? [])
    .filter((row) => row.url.trim() && isHttpsUrl(row.url.trim()))
    .slice(0, 4)
    .map((row, i) => ({
      id: ensureId(row.id, `l${i + 1}`),
      platform: row.platform,
      label: optionalTrimmed(row.label, 80),
      url: row.url.trim(),
    }));

  const seen = new Set<string>();
  const sectionOrder = (form.sectionOrder ?? [])
    .filter((key) => {
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  if (sectionOrder.length === 0) sectionOrder.push(...meta.defaultSectionOrder);

  const profile: Profile = {
    schemaVersion: 1,
    identity: {
      fullName,
      headline,
      ...(location ? { location } : {}),
      preset,
      avatar: {
        mode: "monogram",
        initials,
        accentColor,
      },
    },
    about: {
      enabled: true,
      bio: form.bio.slice(0, 1200),
    },
    highlights: {
      enabled: highlights.length > 0,
      items: highlights,
    },
    work: {
      enabled: workItems.length > 0,
      titleOverride: meta.workLabel,
      items: workItems,
    },
    services: {
      enabled: services.length > 0,
      titleOverride: meta.servicesLabel,
      items: services,
    },
    credentials: {
      enabled: credentials.length > 0,
      titleOverride: meta.credentialsLabel,
      items: credentials,
    },
    contact: {
      ctaHeading: optionalTrimmed(form.ctaHeading, 80),
      primaryAction: {
        type: primaryType,
        label: primaryLabel,
        value: primaryValue.slice(0, 512),
      },
      links,
    },
    sectionOrder,
    theme: {
      id: themeId,
      accentColor,
      hideFooterBadge: false,
    },
    seo: {
      title: `${fullName} — ${headline}`,
      description: headline,
    },
  };

  // Defensive: fallbacks above should already satisfy the contract;
  // a parse failure here means a genuine programming error upstream.
  return PortfolioSchemaV1.parse(profile);
}
