import type {
  ProfessionPreset,
  SectionKey,
  ThemeId,
} from "../schema/portfolio";

/**
 * Role-adaptive wizard presets (DESIGN.md §5). Selecting a preset
 * hydrates default section headings, section ordering, the recommended
 * theme, and contextual labels/placeholders. Pure data — no rendering.
 */

export interface RolePresetSectionCopy {
  label: string;
  titleOverride: string;
  placeholder: string;
}

export interface RolePreset {
  id: ProfessionPreset;
  label: string;
  defaultTheme: ThemeId;
  defaultSectionOrder: SectionKey[];
  /** Flat aliases mirroring the nested `sections` copy. */
  workLabel: string;
  workPlaceholder: string;
  servicesLabel: string;
  servicesPlaceholder: string;
  credentialsLabel: string;
  sections: {
    about: RolePresetSectionCopy;
    highlights: RolePresetSectionCopy;
    work: RolePresetSectionCopy;
    services: RolePresetSectionCopy;
    credentials: RolePresetSectionCopy;
    contact: RolePresetSectionCopy;
  };
}

function preset(
  input: Omit<RolePreset, "sections"> & {
    workPlaceholder: string;
    servicesPlaceholder: string;
    aboutPlaceholder?: string;
    highlightsPlaceholder?: string;
    contactPlaceholder?: string;
  },
): RolePreset {
  const { workPlaceholder, servicesPlaceholder, ...rest } = input;
  return {
    ...rest,
    workPlaceholder,
    servicesPlaceholder,
    sections: {
      about: {
        label: "About",
        titleOverride: "About",
        placeholder: input.aboutPlaceholder ?? "Tell visitors who you are and what you do…",
      },
      highlights: {
        label: "Highlights",
        titleOverride: "Highlights",
        placeholder: input.highlightsPlaceholder ?? "e.g. 10+ years of experience",
      },
      work: {
        label: input.workLabel,
        titleOverride: input.workLabel,
        placeholder: workPlaceholder,
      },
      services: {
        label: input.servicesLabel,
        titleOverride: input.servicesLabel,
        placeholder: servicesPlaceholder,
      },
      credentials: {
        label: input.credentialsLabel,
        titleOverride: input.credentialsLabel,
        placeholder: "Degree, certification or award — institution, period",
      },
      contact: {
        label: "Contact",
        titleOverride: "Contact",
        placeholder: input.contactPlaceholder ?? "How should people reach you?",
      },
    },
  };
}

export const ROLE_PRESETS: Record<ProfessionPreset, RolePreset> = {
  doctor: preset({
    id: "doctor",
    label: "Doctor",
    defaultTheme: "field-notes",
    defaultSectionOrder: ["about", "highlights", "services", "credentials", "work", "contact"],
    workLabel: "Clinical Focus & Case Notes",
    workPlaceholder: "Minimally Invasive Knee Protocol",
    servicesLabel: "Consultation & Procedures",
    servicesPlaceholder: "Outpatient Cardiology Review",
    credentialsLabel: "Medical Board & Affiliations",
    aboutPlaceholder: "Your specialty, practice philosophy, and patient approach…",
    contactPlaceholder: "Book a consultation or message your clinic…",
  }),
  researcher: preset({
    id: "researcher",
    label: "Researcher",
    defaultTheme: "editorial-profile",
    defaultSectionOrder: ["about", "highlights", "work", "credentials", "services", "contact"],
    workLabel: "Selected Publications & Grants",
    workPlaceholder: "Soil Microbiome Resilience (Nature, 2025)",
    servicesLabel: "Research Collaborations & Speaking",
    servicesPlaceholder: "Keynote Lectures / Peer Review",
    credentialsLabel: "Academic Appointments & Degrees",
    aboutPlaceholder: "Your research questions, methods, and current projects…",
    contactPlaceholder: "Speaking invites, collaboration, or supervision…",
  }),
  consultant: preset({
    id: "consultant",
    label: "Consultant",
    defaultTheme: "precision-index",
    defaultSectionOrder: ["about", "highlights", "services", "work", "credentials", "contact"],
    workLabel: "Featured Case Studies",
    workPlaceholder: "Supply Chain Turnaround for Retail Group",
    servicesLabel: "Advisory & Engagements",
    servicesPlaceholder: "90-Day GTM Strategy Sprint",
    credentialsLabel: "Certifications & Past Roles",
    aboutPlaceholder: "The problems you solve and the clients you serve…",
    contactPlaceholder: "Book an intro call or advisory session…",
  }),
  freelancer: preset({
    id: "freelancer",
    label: "Freelancer",
    defaultTheme: "precision-index",
    defaultSectionOrder: ["about", "work", "services", "highlights", "credentials", "contact"],
    workLabel: "Selected Projects",
    workPlaceholder: "Fintech Onboarding Redesign",
    servicesLabel: "Services & Packages",
    servicesPlaceholder: "Design System Audit",
    credentialsLabel: "Tools & Recognition",
    aboutPlaceholder: "What you make, for whom, and how you work…",
    contactPlaceholder: "Start a project or ask about availability…",
  }),
  educator: preset({
    id: "educator",
    label: "Educator",
    defaultTheme: "field-notes",
    defaultSectionOrder: ["about", "highlights", "services", "work", "credentials", "contact"],
    workLabel: "Courses, Talks & Books",
    workPlaceholder: "Applied Biostatistics Workshop",
    servicesLabel: "Teaching & Mentoring",
    servicesPlaceholder: "1-on-1 Thesis Coaching",
    credentialsLabel: "Academic Background",
    aboutPlaceholder: "What you teach, and who you teach it to…",
    contactPlaceholder: "Course enquiries, coaching, or speaking…",
  }),
  general: preset({
    id: "general",
    label: "General",
    defaultTheme: "precision-index",
    defaultSectionOrder: ["about", "work", "services", "highlights", "credentials", "contact"],
    workLabel: "Featured Work",
    workPlaceholder: "Annual Sustainability Report",
    servicesLabel: "What I Do",
    servicesPlaceholder: "Strategic Planning & Workshops",
    credentialsLabel: "Experience & Education",
  }),
};

/** Aliases for callers that use the other natural names. */
export const PROFESSION_PRESETS = ROLE_PRESETS;
export const PRESETS = ROLE_PRESETS;
export const ROLE_PRESET_LIST: RolePreset[] = Object.values(ROLE_PRESETS);

/**
 * Curated accent palette tokens (6-digit hex). Every theme consumes
 * `identity.avatar.accentColor` / `theme.accentColor` from this list.
 */
export const CURATED_ACCENT_COLORS: readonly string[] = [
  "#0F172A", // slate-900
  "#111827", // charcoal
  "#172554", // deep navy
  "#1E3A8A", // blue-900
  "#14532D", // green-900
  "#134E4A", // teal-900
  "#365314", // olive
  "#7C2D12", // rust
  "#9A3412", // terracotta
  "#92400E", // amber-900
  "#881337", // rose-900
  "#581C87", // plum
];

/** Leading courtesy/professional titles stripped before deriving initials. */
const NAME_TITLES = ["dr", "prof", "mr", "mrs", "ms", "mx", "rev"] as const;
/** Trailing post-nominal credentials stripped so they don't become initials. */
const NAME_SUFFIXES = new Set(["MD", "PHD", "DO", "DDS", "RN", "FACP", "MPH", "MSC", "BSC"]);

function firstLetter(segment: string): string | null {
  // Fold diacritics (É → E) so initials always fit the schema's
  // /^[A-Z0-9]{1,3}$/ constraint, then take the first A–Z letter.
  const folded = segment.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const match = folded.match(/[A-Za-z]/);
  return match ? match[0].toUpperCase() : null;
}

/**
 * Deterministic monogram initials from a full name:
 * strips common titles (Dr./Prof./Mr./Mrs./Ms./Mx./Rev.), ignores
 * punctuation and trailing credentials, counts hyphenated segments,
 * and falls back to `"M"` for empty/title-only input.
 *
 * - `"Dr. Jane Doe"`        → `"JD"`
 * - `"Mary-Jane Watson"`    → `"MJW"`
 * - `"Madonna"`             → `"M"`
 * - `"  dr.  john   smith "` → `"JS"`
 * - `""` / `"Dr."` / `"!!!"`→ `"M"`
 * - more than 3 parts       → first, second, last (max 3 chars)
 */
export function deriveMonogramInitials(fullName: string | null | undefined): string {
  if (typeof fullName !== "string") return "M";
  let cleaned = fullName.trim();
  if (!cleaned) return "M";

  // Repeatedly strip a leading title ("Dr.", "Prof", "Rev." …).
  const titleRe = new RegExp(`^(${NAME_TITLES.join("|")})\\.?(?:\\s+|$)`, "i");
  let previous: string;
  do {
    previous = cleaned;
    cleaned = cleaned.replace(titleRe, "").trim();
  } while (cleaned !== previous);

  const tokens = cleaned
    .split(/\s+/)
    .map((token) => token.replace(/[^\p{L}\p{N}'’-]/gu, ""))
    .filter((token) => /[\p{L}]/u.test(token));

  // Strip trailing credential tokens ("Jane Doe, MD" → "Jane Doe").
  while (tokens.length > 1) {
    const last = tokens[tokens.length - 1].replace(/[.,'’-]/g, "").toUpperCase();
    if (NAME_SUFFIXES.has(last)) tokens.pop();
    else break;
  }

  const letters: string[] = [];
  for (const token of tokens) {
    for (const segment of token.split("-")) {
      const letter = firstLetter(segment);
      if (letter) letters.push(letter);
    }
  }

  if (letters.length === 0) return "M";
  if (letters.length === 1) return letters[0];
  if (letters.length === 2) return letters.join("");
  // 3+: first + second + last, capped at 3 chars.
  return `${letters[0]}${letters[1]}${letters[letters.length - 1]}`;
}
