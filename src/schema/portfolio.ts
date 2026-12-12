/**
 * Wave 1 Monogram.cv Portfolio Document Schema & Pure Studio Logic
 *
 * Designed for 100% client-side demo mode with localStorage persistence,
 * while remaining cleanly mappable to the existing D1/Drizzle backend schema.
 */

export type StudioPlan = "free" | "pro";

export type StudioRolePreset =
  | "physician"
  | "architect"
  | "researcher"
  | "advisor"
  | "designer";

export type StudioThemeId =
  | "monograph"
  | "obsidian"
  | "atelier"
  | "broadsheet"
  | "galleria"
  | "archival";

export function isStudioThemeId(value: string | null | undefined): value is StudioThemeId {
  return (
    value === "monograph" ||
    value === "obsidian" ||
    value === "atelier" ||
    value === "broadsheet" ||
    value === "galleria" ||
    value === "archival"
  );
}

export type FontPairingId =
  | "swiss-editorial"
  | "aman-serif"
  | "hardware-mono"
  | "architectural-syne";

export type LayoutDensity = "airy" | "balanced" | "compact";

export type MonogramFrameStyle = "circle" | "square" | "arch" | "seal";
export type MonogramWeight = "light" | "regular" | "bold";
export type MonogramFinish = "theme" | "ink" | "brass" | "obsidian" | "travertine";

export type StudioSectionId =
  | "identity"
  | "highlights"
  | "work"
  | "services"
  | "credentials"
  | "testimonials"
  | "contact";

export interface MonogramConfig {
  initials: string;
  frame: MonogramFrameStyle;
  weight: MonogramWeight;
  finish: MonogramFinish;
}

export interface PortfolioIdentity {
  name: string;
  headline: string;
  location: string;
  availability: string;
  bio: string;
  avatarUrl: string;
  monogramConfig: MonogramConfig;
}

export interface PortfolioHighlight {
  id: string;
  label: string;
  value: string;
  context?: string;
}

export interface PortfolioWorkMetric {
  label: string;
  value: string;
}

export interface PortfolioWorkItem {
  id: string;
  title: string;
  category: string;
  year: string;
  summary: string;
  caseStudyBody: string;
  metrics: PortfolioWorkMetric[];
  coverUrl: string;
  gallery: string[];
  link?: string;
}

export interface PortfolioServiceItem {
  id: string;
  title: string;
  description: string;
  cadence: string;
  feeHint?: string;
}

export interface PortfolioCredentialItem {
  id: string;
  title: string;
  institution: string;
  period: string;
  detail?: string;
}

export interface PortfolioTestimonialItem {
  id: string;
  quote: string;
  author: string;
  role: string;
  organization: string;
}

export interface PortfolioContactLink {
  id: string;
  label: string;
  url: string;
}

export interface PortfolioContact {
  email: string;
  phone: string;
  locationNote?: string;
  bookingLabel?: string;
  bookingUrl?: string;
  links: PortfolioContactLink[];
}

export interface PortfolioThemeOptions {
  accentColor: string;
  fontPairing: FontPairingId;
  density: LayoutDensity;
  hideFooterBadge: boolean;
}

export interface PortfolioDomainConfig {
  customDomain: string;
  verified: boolean;
  dnsTarget: string;
}

export interface PortfolioSeoConfig {
  title: string;
  description: string;
}

export interface PortfolioDocument {
  id: string;
  slug: string;
  plan: StudioPlan;
  rolePreset: StudioRolePreset;
  themeId: StudioThemeId;
  themeOptions: PortfolioThemeOptions;
  sectionOrder: StudioSectionId[];
  sectionVisibility: Record<StudioSectionId, boolean>;
  identity: PortfolioIdentity;
  highlights: PortfolioHighlight[];
  work: PortfolioWorkItem[];
  services: PortfolioServiceItem[];
  credentials: PortfolioCredentialItem[];
  testimonials: PortfolioTestimonialItem[];
  contact: PortfolioContact;
  domain: PortfolioDomainConfig;
  seo: PortfolioSeoConfig;
}

// ---------------------------------------------------------------------------
// Curated Catalogs (Themes, Typography, Accents, Sections)
// ---------------------------------------------------------------------------

export interface StudioThemeMeta {
  id: StudioThemeId;
  name: string;
  subtitle: string;
  description: string;
  tier: StudioPlan;
  isDark: boolean;
  defaultAccent: string;
  defaultFontPairing: FontPairingId;
  canvasBg: string;
  surfaceBg: string;
  inkColor: string;
  ruleColor: string;
  caseStudyKind: string;
}

export const STUDIO_THEME_CATALOG: Record<StudioThemeId, StudioThemeMeta> = {
  monograph: {
    id: "monograph",
    name: "Monograph",
    subtitle: "Swiss Architectural Ledger",
    description:
      "Gallery white canvas, razor-sharp 1px grid rules, sticky identity spine, tabular indexing, and slide-over dossier drawer.",
    tier: "free",
    isDark: false,
    defaultAccent: "#1F3A34",
    defaultFontPairing: "swiss-editorial",
    canvasBg: "#F8F8F6",
    surfaceBg: "#FFFFFF",
    inkColor: "#111214",
    ruleColor: "rgba(17, 18, 20, 0.12)",
    caseStudyKind: "Slide-over architectural dossier",
  },
  obsidian: {
    id: "obsidian",
    name: "Obsidian",
    subtitle: "Dark Hardware Studio",
    description:
      "Matte obsidian surfaces, hairline bento precision, specular pointer borders, monospace telemetry, and dark frosted lightbox.",
    tier: "free",
    isDark: true,
    defaultAccent: "#C8A97E",
    defaultFontPairing: "hardware-mono",
    canvasBg: "#090A0D",
    surfaceBg: "#111318",
    inkColor: "#F3F2EE",
    ruleColor: "rgba(255, 255, 255, 0.09)",
    caseStudyKind: "Frosted-glass project lightbox",
  },
  atelier: {
    id: "atelier",
    name: "Atelier",
    subtitle: "Aman × Hermès Quiet Luxury",
    description:
      "Warm travertine stone, Cormorant Garamond editorial hierarchy, museum whitespace, sculptural framing, and full-bleed reading sheet.",
    tier: "pro",
    isDark: false,
    defaultAccent: "#7A583B",
    defaultFontPairing: "aman-serif",
    canvasBg: "#F4F0E8",
    surfaceBg: "#FAF7F2",
    inkColor: "#1E1A16",
    ruleColor: "rgba(30, 26, 22, 0.12)",
    caseStudyKind: "Full-bleed editorial reading sheet",
  },
  broadsheet: {
    id: "broadsheet",
    name: "Broadsheet",
    subtitle: "New Yorker × Kinfolk Editorial",
    description:
      "Oversized Instrument Serif masthead, asymmetric magazine columns, classic drop cap biography, italic pull quotes, and multi-column publication spread.",
    tier: "pro",
    isDark: false,
    defaultAccent: "#6B242B",
    defaultFontPairing: "swiss-editorial",
    canvasBg: "#FAF7F1",
    surfaceBg: "#F2ECE0",
    inkColor: "#141210",
    ruleColor: "rgba(20, 18, 16, 0.16)",
    caseStudyKind: "Multi-column editorial spread",
  },
  galleria: {
    id: "galleria",
    name: "Galleria",
    subtitle: "Curated Horizontal Exhibition",
    description:
      "Horizontal museum gallery room with wheel-to-pan navigation, bottom minimap scrubber, variable-ratio framed artifacts, and ambient wall-tone shifts.",
    tier: "pro",
    isDark: true,
    defaultAccent: "#C8A97E",
    defaultFontPairing: "aman-serif",
    canvasBg: "#111110",
    surfaceBg: "#181614",
    inkColor: "#F2EFE9",
    ruleColor: "rgba(242, 239, 233, 0.12)",
    caseStudyKind: "Curated museum inspection viewer",
  },
  archival: {
    id: "archival",
    name: "Archival",
    subtitle: "Embossed Stationery & Dossier",
    description:
      "Warm cotton paper grain, prominent stamped geometric monogram seal, tactile folder-tab navigation, letterpress rules, and print-ready correspondence card.",
    tier: "pro",
    isDark: false,
    defaultAccent: "#1F3A34",
    defaultFontPairing: "aman-serif",
    canvasBg: "#F2EDE2",
    surfaceBg: "#E8E1D2",
    inkColor: "#1D1B18",
    ruleColor: "rgba(29, 27, 24, 0.16)",
    caseStudyKind: "Embossed archival exhibit folio",
  },
};

export const STUDIO_THEME_LIST: StudioThemeMeta[] = [
  STUDIO_THEME_CATALOG.monograph,
  STUDIO_THEME_CATALOG.obsidian,
  STUDIO_THEME_CATALOG.atelier,
  STUDIO_THEME_CATALOG.broadsheet,
  STUDIO_THEME_CATALOG.galleria,
  STUDIO_THEME_CATALOG.archival,
];

export interface FontPairingMeta {
  id: FontPairingId;
  name: string;
  descriptor: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
}

export const STUDIO_FONT_PAIRINGS: Record<FontPairingId, FontPairingMeta> = {
  "swiss-editorial": {
    id: "swiss-editorial",
    name: "Instrument & Jakarta",
    descriptor: "Editorial serif display with Swiss neo-grotesque prose",
    displayFont: '"Instrument Serif", "Cormorant Garamond", Georgia, serif',
    bodyFont: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
  },
  "aman-serif": {
    id: "aman-serif",
    name: "Cormorant & Inter",
    descriptor: "Classical high-contrast serif paired with quiet neutral sans",
    displayFont: '"Cormorant Garamond", "Instrument Serif", Georgia, serif',
    bodyFont: '"Inter", "Plus Jakarta Sans", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
  },
  "hardware-mono": {
    id: "hardware-mono",
    name: "Syne & JetBrains",
    descriptor: "Precision industrial display with crisp technical sans and mono",
    displayFont: '"Syne", "Plus Jakarta Sans", system-ui, sans-serif',
    bodyFont: '"Inter", "Plus Jakarta Sans", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
  },
  "architectural-syne": {
    id: "architectural-syne",
    name: "Plus Jakarta & Mono",
    descriptor: "Monolithic modernist sans with tabular archival indexing",
    displayFont: '"Plus Jakarta Sans", "Syne", system-ui, sans-serif',
    bodyFont: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
  },
};

export interface AccentSwatch {
  id: string;
  name: string;
  hex: string;
  tone: string;
}

export const STUDIO_ACCENT_PALETTES: AccentSwatch[] = [
  { id: "alpine-pine", name: "Alpine Pine", hex: "#1F3A34", tone: "Clinical & Architectural" },
  { id: "burnished-brass", name: "Burnished Brass", hex: "#C8A97E", tone: "Obsidian & Hardware" },
  { id: "sienna-leather", name: "Saddle Sienna", hex: "#7A583B", tone: "Travertine & Atelier" },
  { id: "prussian-ink", name: "Prussian Ink", hex: "#1E2F4D", tone: "Academic & Research" },
  { id: "oxblood-velvet", name: "Oxblood Archive", hex: "#6B242B", tone: "Editorial & Monograph" },
  { id: "graphite-obsidian", name: "Carbon Slate", hex: "#272A30", tone: "Minimalist Neutral" },
];

export const DEFAULT_SECTION_ORDER: StudioSectionId[] = [
  "identity",
  "highlights",
  "work",
  "services",
  "credentials",
  "testimonials",
  "contact",
];

export const SECTION_META: Record<
  StudioSectionId,
  { label: string; shortIndex: string; hint: string; alwaysVisible?: boolean }
> = {
  identity: {
    label: "Identity & Biography",
    shortIndex: "00",
    hint: "Name, headline, location, availability, portrait, and statement",
    alwaysVisible: true,
  },
  highlights: {
    label: "Key Metrics",
    shortIndex: "01",
    hint: "Quantified career benchmarks set in tabular figures",
  },
  work: {
    label: "Selected Works & Dossiers",
    shortIndex: "02",
    hint: "Projects, publications, commissions, and full case studies",
  },
  services: {
    label: "Practice & Advisory",
    shortIndex: "03",
    hint: "Consultations, studio commissions, and advisory mandates",
  },
  credentials: {
    label: "Appointments & Credentials",
    shortIndex: "04",
    hint: "Academic chairs, board certifications, and fellowships",
  },
  testimonials: {
    label: "Endorsements",
    shortIndex: "05",
    hint: "Attributable peer and client statements",
  },
  contact: {
    label: "Direct Correspondence",
    shortIndex: "06",
    hint: "Email, office line, scheduling link, and public indexes",
  },
};

// ---------------------------------------------------------------------------
// Pure Helpers (Unit Tested)
// ---------------------------------------------------------------------------

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function deriveInitials(name: string): string {
  const cleaned = name
    .replace(/\b(Dr|Prof|Mr|Mrs|Ms|Sir|Eng)\.?\s+/gi, "")
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "M";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function reorderSectionList(
  order: StudioSectionId[],
  fromIndex: number,
  toIndex: number,
): StudioSectionId[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= order.length ||
    toIndex >= order.length
  ) {
    return order;
  }
  const next = [...order];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function toggleSectionVisibility(
  visibility: Record<StudioSectionId, boolean>,
  sectionId: StudioSectionId,
): Record<StudioSectionId, boolean> {
  if (SECTION_META[sectionId].alwaysVisible) return visibility;
  return {
    ...visibility,
    [sectionId]: !visibility[sectionId],
  };
}

export interface StudioHistoryState {
  past: PortfolioDocument[];
  present: PortfolioDocument;
  future: PortfolioDocument[];
}

export const MAX_STUDIO_HISTORY = 40;

export function createStudioHistory(initial: PortfolioDocument): StudioHistoryState {
  return {
    past: [],
    present: structuredClone(initial),
    future: [],
  };
}

export function pushStudioChange(
  history: StudioHistoryState,
  nextDoc: PortfolioDocument,
): StudioHistoryState {
  const past = [...history.past, history.present].slice(-MAX_STUDIO_HISTORY);
  return {
    past,
    present: nextDoc,
    future: [],
  };
}

export function undoStudioChange(history: StudioHistoryState): StudioHistoryState {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future].slice(0, MAX_STUDIO_HISTORY),
  };
}

export function redoStudioChange(history: StudioHistoryState): StudioHistoryState {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, history.present].slice(-MAX_STUDIO_HISTORY),
    present: next,
    future: history.future.slice(1),
  };
}

export function getFinishTokens(
  finish: MonogramFinish,
  accentHex: string,
): { bg: string; fg: string; stroke: string; subtle: string } {
  switch (finish) {
    case "theme":
      return {
        bg: accentHex || "#1F3A34",
        fg: "#F8F8F6",
        stroke: "rgba(248, 248, 246, 0.48)",
        subtle: "rgba(248, 248, 246, 0.2)",
      };
    case "brass":
      return {
        bg: "#C9A86A",
        fg: "#17130D",
        stroke: "rgba(23, 19, 13, 0.48)",
        subtle: "rgba(23, 19, 13, 0.22)",
      };
    case "obsidian":
      return {
        bg: "#090A0D",
        fg: "#F3F2EE",
        stroke: "rgba(243, 242, 238, 0.44)",
        subtle: "rgba(243, 242, 238, 0.16)",
      };
    case "travertine":
      return {
        bg: "#ECE5D8",
        fg: "#1E1A16",
        stroke: "rgba(30, 26, 22, 0.38)",
        subtle: "rgba(30, 26, 22, 0.15)",
      };
    case "ink":
    default:
      return {
        bg: "#1A273B",
        fg: "#F7F5F0",
        stroke: "rgba(205, 219, 238, 0.48)",
        subtle: "rgba(205, 219, 238, 0.18)",
      };
  }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Deterministic geometric SVG Monogram Emblem generator — used both live in
 * the Studio/Themes and inside downloadable calling cards.
 */
export function renderMonogramSvgString(
  config: MonogramConfig,
  accentHex: string,
  size = 96,
): string {
  const tokens = getFinishTokens(config.finish, accentHex);
  const initials = escapeXml((config.initials || "M").trim().slice(0, 3).toUpperCase());
  const strokeWidth = config.weight === "light" ? 1 : config.weight === "bold" ? 2.4 : 1.5;
  const fontWeight = config.weight === "light" ? 400 : config.weight === "bold" ? 600 : 500;
  const fontSize = initials.length >= 3 ? 28 : 34;

  let outerShape = "";
  let innerShape = "";
  if (config.frame === "circle") {
    outerShape = `<circle cx="50" cy="50" r="46" fill="${tokens.bg}" stroke="${tokens.stroke}" stroke-width="${strokeWidth}" />`;
    innerShape = `<circle cx="50" cy="50" r="40" fill="none" stroke="${tokens.subtle}" stroke-width="0.9" />`;
  } else if (config.frame === "square") {
    outerShape = `<rect x="4" y="4" width="92" height="92" rx="2" fill="${tokens.bg}" stroke="${tokens.stroke}" stroke-width="${strokeWidth}" />`;
    innerShape = `<rect x="10" y="10" width="80" height="80" rx="1" fill="none" stroke="${tokens.subtle}" stroke-width="0.9" />`;
  } else if (config.frame === "arch") {
    outerShape = `<path d="M12,94 L12,44 A38,38 0 0,1 88,44 L88,94 Z" fill="${tokens.bg}" stroke="${tokens.stroke}" stroke-width="${strokeWidth}" />`;
    innerShape = `<path d="M18,88 L18,44 A32,32 0 0,1 82,44 L82,88 Z" fill="none" stroke="${tokens.subtle}" stroke-width="0.9" />`;
  } else {
    // Architectural octagonal seal with fine register ticks
    outerShape = `<polygon points="30,5 70,5 95,30 95,70 70,95 30,95 5,70 5,30" fill="${tokens.bg}" stroke="${tokens.stroke}" stroke-width="${strokeWidth}" />`;
    innerShape = `<polygon points="33,11 67,11 89,33 89,67 67,89 33,89 11,67 11,33" fill="none" stroke="${tokens.subtle}" stroke-width="0.9" />`;
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Monogram ${initials}">`,
    outerShape,
    innerShape,
    `<text x="50" y="53" text-anchor="middle" dominant-baseline="central" fill="${tokens.fg}" font-family="'Cormorant Garamond', 'Instrument Serif', Georgia, serif" font-size="${fontSize}" font-weight="${fontWeight}" letter-spacing="0.06em">${initials}</text>`,
    `</svg>`,
  ].join("");
}

export function getSafeExternalHref(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("mailto:") || trimmed.startsWith("tel:")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}
