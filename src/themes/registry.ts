import type { ComponentType } from "preact";
import { ROLE_PRESETS } from "../lib/presets/roles";
import {
  FREE_THEME_IDS,
  type Plan,
  type PortfolioSchemaV1,
  type ProfessionPreset,
  type SectionKey,
  type ThemeId,
} from "../lib/schema/portfolio";
import type { InquiryFormState } from "../lib/api/inquiry-service";
import { Aurelia } from "./Aurelia";
import { Meridian } from "./Meridian";
import { Monograph } from "./Monograph";
import { Nocturne } from "./Nocturne";
import { Folio } from "./Folio";
import { Salon } from "./Salon";
import { Dossier } from "./Dossier";
import { Kinetic } from "./Kinetic";
import { Signal } from "./Signal";

export interface ThemeProps {
  profile: PortfolioSchemaV1;
  showBadge: boolean;
  /** Public app host used as the cross-origin inquiry form action host. */
  appHost?: string;
  /** Portfolio identifiers for inquiry form hidden fields. */
  portfolioId?: string;
  portfolioSlug?: string;
  /** Server-rendered inquiry form state on tenant hosts. */
  inquiryFormState?: InquiryFormState;
  /**
   * Pre-signup preview only: a client-compressed WebP data URL held in
   * localStorage. Rendered only when the profile avatar has no valid https
   * image. The tenant renderer never passes this prop.
   */
  previewAvatarDataUrl?: string;
  /**
   * When true (multi-theme galleries & miniature previews), omit static DOM
   * `id` and `aria-labelledby` attributes so multiple theme renders never
   * produce duplicate IDs in the same document.
   */
  disableIds?: boolean;
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  description: string;
  tier: Plan;
  defaultAccent: string;
  recommendedPresets: ProfessionPreset[];
  Component: ComponentType<ThemeProps>;
}

export const THEME_REGISTRY: Record<ThemeId, ThemeMeta> = {
  aurelia: {
    id: "aurelia",
    name: "Aurelia",
    tagline: "Warm editorial portrait with an unhurried serif voice.",
    description: "A refined editorial page for clinicians, educators, and independent experts: large portrait, drop-cap biography, numbered sections, fine rules.",
    tier: "free",
    defaultAccent: "#8C3B2E",
    recommendedPresets: ["doctor", "general", "educator"],
    Component: Aurelia,
  },
  meridian: {
    id: "meridian",
    name: "Meridian",
    tagline: "Swiss index grid with a calm cobalt signal.",
    description: "Structured, modern, and direct: sticky index rail, numbered sections, a measured work matrix, and a precise credentials ledger.",
    tier: "free",
    defaultAccent: "#1F5AA6",
    recommendedPresets: ["consultant", "freelancer"],
    Component: Meridian,
  },
  monograph: {
    id: "monograph",
    name: "Monograph",
    tagline: "Academic long-form for research, writing, and evidence.",
    description: "A quiet scholarly reading experience: generous margins, abstract-style bio, two-column essay text, and footnoted publications.",
    tier: "free",
    defaultAccent: "#6B2D2D",
    recommendedPresets: ["researcher", "educator"],
    Component: Monograph,
  },
  nocturne: {
    id: "nocturne",
    name: "Nocturne",
    tagline: "Dark editorial with a copper-lit portrait.",
    description: "A dramatic night-mode portfolio: oversized serif name, deep ink surfaces, large image-led work cards, and warm copper accents.",
    tier: "pro",
    defaultAccent: "#C8754B",
    recommendedPresets: ["freelancer", "general"],
    Component: Nocturne,
  },
  folio: {
    id: "folio",
    name: "Folio",
    tagline: "Quiet CV dossier with crisp brass details.",
    description: "A compact two-column résumé for senior practitioners: precise chronology, square corners, tabular details, and a print-friendly rhythm.",
    tier: "pro",
    defaultAccent: "#8A6A1F",
    recommendedPresets: ["consultant", "researcher"],
    Component: Folio,
  },
  salon: {
    id: "salon",
    name: "Salon",
    tagline: "Image-led gallery with an editorial eye.",
    description: "An asymmetric image mosaic for designers, artists, and makers: oversized cover image, overlapping captions, and project tiles that wipe in on scroll.",
    tier: "pro",
    defaultAccent: "#B8553C",
    recommendedPresets: ["freelancer", "general"],
    Component: Salon,
  },
  dossier: {
    id: "dossier",
    name: "Dossier",
    tagline: "Strategy and evidence, set like a working file.",
    description: "A data-forward layout for consultants and researchers: sticky summary card, metrics band, case-study matrix, and an agenda-style contact block.",
    tier: "pro",
    defaultAccent: "#0B4A6F",
    recommendedPresets: ["consultant", "researcher", "educator"],
    Component: Dossier,
  },
  kinetic: {
    id: "kinetic",
    name: "Kinetic",
    tagline: "Oversized type and confident negative space.",
    description: "A bold typographic statement: viewport-spanning name, black accent blocks, oversized section numerals, and a sharp work list.",
    tier: "pro",
    defaultAccent: "#E2B93B",
    recommendedPresets: ["freelancer", "general"],
    Component: Kinetic,
  },
  signal: {
    id: "signal",
    name: "Signal",
    tagline: "A clear timeline for a career in motion.",
    description: "Date-led chronology with a strong accent spine, clean metrics, and minimal geometric cards for educators, clinicians, and operators.",
    tier: "pro",
    defaultAccent: "#E03131",
    recommendedPresets: ["educator", "doctor"],
    Component: Signal,
  },
};

export const THEME_LIST: ThemeMeta[] = Object.values(THEME_REGISTRY);
export { FREE_THEME_IDS };

/** Preview/test seed data is sample content, never customer data. */
export const PREVIEW_SAMPLE_NOTICE = "Sample portfolio";

function sectionOf(profile: PortfolioSchemaV1, key: SectionKey) {
  switch (key) {
    case "about": return profile.about;
    case "highlights": return profile.highlights;
    case "work": return profile.work;
    case "services": return profile.services;
    case "credentials": return profile.credentials;
    case "contact": return profile.contact;
  }
}

/** titleOverride (trimmed, non-empty) wins; else the preset label. */
export function resolveSectionHeading(
  profile: PortfolioSchemaV1,
  sectionKey: SectionKey,
): string {
  const section = sectionOf(profile, sectionKey) as { titleOverride?: string };
  const override = section.titleOverride?.trim();
  if (override) return override;
  return ROLE_PRESETS[profile.identity.preset].sections[sectionKey].label;
}

function isSectionNonEmpty(profile: PortfolioSchemaV1, key: SectionKey): boolean {
  switch (key) {
    case "about": return profile.about.enabled && profile.about.bio.trim().length > 0;
    case "highlights": return profile.highlights.enabled && profile.highlights.items.length > 0;
    case "services": return profile.services.enabled && profile.services.items.length > 0;
    case "work": return profile.work.enabled && profile.work.items.length > 0;
    case "credentials": return profile.credentials.enabled && profile.credentials.items.length > 0;
    case "contact": return true;
  }
}

/**
 * Ordered, renderable sections: follows sectionOrder, drops disabled /
 * empty sections, dedupes, and always includes contact (appended last
 * when the order omits it). Kept for the editor/wizard; themes own their
 * narrative spines.
 */
export function resolveOrderedSections(profile: PortfolioSchemaV1): SectionKey[] {
  const seen = new Set<SectionKey>();
  const out: SectionKey[] = [];
  for (const key of profile.sectionOrder) {
    if (seen.has(key)) continue;
    seen.add(key);
    if (isSectionNonEmpty(profile, key)) out.push(key);
  }
  if (!seen.has("contact")) out.push("contact");
  return out;
}

// ---------------------------------------------------------------------------
// Preview profiles (tests + wizard/preview): valid sample fixtures for every
// preset, rendered in any of the 4 themes. No placeholder domains, no broken preview
// asset URLs, no invented real institutions; media slots stay framed empties.
// ---------------------------------------------------------------------------

interface PreviewSeed {
  fullName: string;
  headline: string;
  location: string;
  initials: string;
  accentColor: string;
  bio: string;
  highlights: Array<{ label: string; value: string }>;
  work: PortfolioSchemaV1["work"]["items"];
  services: PortfolioSchemaV1["services"]["items"];
  credentials: PortfolioSchemaV1["credentials"]["items"];
  ctaHeading: string;
  primaryAction: PortfolioSchemaV1["contact"]["primaryAction"];
  links: PortfolioSchemaV1["contact"]["links"];
}

const PREVIEW_SEEDS: Record<ProfessionPreset, PreviewSeed> = {
  doctor: {
    fullName: "Dr. Ayesha Rahman",
    headline: "Cardiologist & Clinical Educator",
    location: "Dhaka, Bangladesh",
    initials: "AR",
    accentColor: "#14532D",
    bio: "I help patients live longer, healthier lives through preventive cardiology and clear, unhurried consultations.\n\nPreviously at a teaching hospital, where I led the heart-failure clinic and trained junior doctors in bedside diagnosis.",
    highlights: [
      { label: "Years in Practice", value: "12+" },
      { label: "Patients Seen", value: "8k+" },
      { label: "Board Certified", value: "BMDC" },
    ],
    work: [
      { id: "w1", title: "Preventive Cardiology Protocol", subtitle: "Case Study · 2025", description: "A protocol that cut readmissions by a third across two clinics.", tag: "Case Study", role: "Clinical lead", period: "2025" },
      { id: "w2", title: "Bedside Echo Teaching Round", subtitle: "Teaching Hospital", description: "Weekly hands-on echo rounds for residents." },
    ],
    services: [
      { id: "s1", name: "Outpatient Cardiology Review", description: "Full assessment, ECG and echo review with a written plan.", meta: "In-person & Telehealth" },
      { id: "s2", name: "Second Opinion Consultation", description: "Independent review of reports and treatment options.", meta: "Remote" },
    ],
    credentials: [
      { id: "c1", title: "MBBS, MD Cardiology", organization: "Sample Medical College", period: "2008 – 2014" },
      { id: "c2", title: "Fellow, American College of Cardiology", organization: "ACC", period: "2016" },
    ],
    ctaHeading: "Book a Consultation",
    primaryAction: { type: "email", label: "Email the Practice", value: "hello@monogram-cv.pages.dev" },
    links: [
      { id: "l1", platform: "linkedin", url: "https://www.linkedin.com/" },
      { id: "l2", platform: "scholar", url: "https://scholar.google.com/" },
    ],
  },
  researcher: {
    fullName: "Dr. Elena Morris",
    headline: "Soil Microbiome Researcher",
    location: "Remote / Boston",
    initials: "EM",
    accentColor: "#172554",
    bio: "I study how soil microbial communities respond to drought and changing seasons, and what that means for farms.\n\nMy lab combines field sampling with metagenomics; recent work appeared in Nature Microbiology.",
    highlights: [
      { label: "Publications", value: "24" },
      { label: "Grants Led", value: "6" },
      { label: "PhD Students", value: "4" },
    ],
    work: [
      { id: "w1", title: "Soil Microbiome Resilience", subtitle: "Nature Microbiology", description: "Drought-tolerant microbial consortia restored yield in field trials.", tag: "Peer-Reviewed", role: "Principal investigator", period: "2025" },
      { id: "w2", title: "Open Field Dataset", subtitle: "Grant · 2024", description: "Five years of open sampling data for reuse." },
    ],
    services: [
      { id: "s1", name: "Keynote Lectures", description: "Talks on microbiome methods for non-specialists.", meta: "By invitation" },
      { id: "s2", name: "Peer Review & Collaboration", description: "Manuscript review and joint field studies.", meta: "Remote" },
    ],
    credentials: [
      { id: "c1", title: "PhD, Microbiology", organization: "Sample University", period: "2012 – 2016" },
      { id: "c2", title: "Postdoc, Soil Ecology", organization: "Sample Institute", period: "2016 – 2019" },
    ],
    ctaHeading: "Collaborate or Invite a Talk",
    primaryAction: { type: "email", label: "Email Elena", value: "hello@monogram-cv.pages.dev" },
    links: [
      { id: "l1", platform: "scholar", url: "https://scholar.google.com/" },
      { id: "l2", platform: "orcid", url: "https://orcid.org/" },
    ],
  },
  consultant: {
    fullName: "Marcus Lee",
    headline: "Operations Consultant for Retail Groups",
    location: "Singapore",
    initials: "ML",
    accentColor: "#0F172A",
    bio: "I help retail and logistics teams untangle supply chains and cut costs without cutting corners.\n\nOver a decade across Southeast Asia: inventory, fulfilment, and the unglamorous spreadsheets that make them work.",
    highlights: [
      { label: "Engagements", value: "40+" },
      { label: "Costs Cut", value: "18%" },
      { label: "Countries", value: "9" },
    ],
    work: [
      { id: "w1", title: "Supply Chain Turnaround for Retail Group", subtitle: "Case Study · 2025", description: "Rebuilt replenishment across 120 stores; stock-outs down 31%.", tag: "Case Study", role: "Advisor", period: "2025" },
      { id: "w2", title: "Warehouse Slotting Redesign", subtitle: "Logistics", description: "Pick paths redesigned; throughput up a quarter." },
    ],
    services: [
      { id: "s1", name: "90-Day GTM Strategy Sprint", description: "Focused diagnostic and action plan in one quarter.", meta: "Retainer" },
      { id: "s2", name: "Inventory Audit", description: "Two-week on-site audit with prioritised fixes.", meta: "On-site" },
    ],
    credentials: [
      { id: "c1", title: "MBA, Operations", organization: "Sample Business School", period: "2010 – 2012" },
      { id: "c2", title: "Certified Supply Chain Professional", organization: "ASCM", period: "2015" },
    ],
    ctaHeading: "Start a Conversation",
    primaryAction: { type: "email", label: "Email Marcus", value: "hello@monogram-cv.pages.dev" },
    links: [
      { id: "l1", platform: "linkedin", url: "https://www.linkedin.com/" },
      { id: "l2", platform: "website", url: "https://monogram-cv.pages.dev/" },
    ],
  },
  freelancer: {
    fullName: "Sofia Alvarez",
    headline: "Product Designer for Fintech Teams",
    location: "Madrid, Spain",
    initials: "SA",
    accentColor: "#881337",
    bio: "I design calm, trustworthy interfaces for money products people use every day.\n\nIndependent for six years: onboarding flows, design systems, and the research behind both.",
    highlights: [
      { label: "Products Shipped", value: "15+" },
      { label: "Years Independent", value: "6" },
      { label: "Design Systems", value: "5" },
    ],
    work: [
      { id: "w1", title: "Fintech Onboarding Redesign", subtitle: "Client · 2025", description: "Sign-up completion rose from 41% to 68% after redesign.", role: "Product designer", period: "2025" },
      { id: "w2", title: "Payments Design System", subtitle: "Design System", description: "Shared components for a three-product payments suite." },
    ],
    services: [
      { id: "s1", name: "Design System Audit", description: "Find the drift, fix the tokens, document the rules.", meta: "Fixed scope" },
      { id: "s2", name: "Product Design Retainer", description: "Two days a week embedded with your team.", meta: "Retainer" },
    ],
    credentials: [
      { id: "c1", title: "BFA, Communication Design", organization: "Sample Arts University", period: "2013 – 2017" },
      { id: "c2", title: "UX Certification", organization: "NN/g", period: "2019" },
    ],
    ctaHeading: "Start a Project",
    primaryAction: { type: "url", label: "See Availability", value: "https://monogram-cv.pages.dev/" },
    links: [
      { id: "l1", platform: "github", url: "https://github.com/" },
      { id: "l2", platform: "instagram", url: "https://www.instagram.com/" },
    ],
  },
  educator: {
    fullName: "Prof. James Okafor",
    headline: "Statistics Educator & Textbook Author",
    location: "Lagos, Nigeria",
    initials: "JO",
    accentColor: "#9A3412",
    bio: "I teach statistics the way I wish I had been taught: slowly, concretely, and with real data from day one.\n\nAuthor of two textbooks and a stubborn believer in office hours.",
    highlights: [
      { label: "Students Taught", value: "3k+" },
      { label: "Textbooks", value: "2" },
      { label: "Years Teaching", value: "11" },
    ],
    work: [
      { id: "w1", title: "Applied Biostatistics Workshop", subtitle: "Workshop · 2025", description: "Two-day hands-on workshop for clinical researchers.", role: "Facilitator", period: "2025" },
      { id: "w2", title: "Statistics, Gently (Book)", subtitle: "Textbook", description: "An introductory text now in its second edition." },
    ],
    services: [
      { id: "s1", name: "1-on-1 Thesis Coaching", description: "Weekly sessions on analysis plans and writing.", meta: "Remote" },
      { id: "s2", name: "Course Design", description: "Syllabus and materials for intro statistics.", meta: "By term" },
    ],
    credentials: [
      { id: "c1", title: "PhD, Statistics", organization: "Sample University", period: "2009 – 2013" },
      { id: "c2", title: "Professor of Statistics", organization: "Sample University", period: "2020 – Present" },
    ],
    ctaHeading: "Get in Touch",
    primaryAction: { type: "email", label: "Email James", value: "hello@monogram-cv.pages.dev" },
    links: [
      { id: "l1", platform: "scholar", url: "https://scholar.google.com/" },
      { id: "l2", platform: "youtube", url: "https://www.youtube.com/" },
    ],
  },
  general: {
    fullName: "Priya Nair",
    headline: "Writer & Strategy Consultant",
    location: "Remote / Bengaluru",
    initials: "PN",
    accentColor: "#365314",
    bio: "I write and advise on sustainability communications for organisations that would rather show than tell.\n\nPreviously a journalist; now I help teams turn annual reports people actually read.",
    highlights: [
      { label: "Reports Written", value: "30+" },
      { label: "Years Writing", value: "9" },
      { label: "Sectors", value: "5" },
    ],
    work: [
      { id: "w1", title: "Annual Sustainability Report", subtitle: "Client · 2025", description: "A 90-page report readers finished — and quoted.", role: "Lead writer", period: "2025" },
      { id: "w2", title: "Strategy Narrative Sprint", subtitle: "Workshop", description: "One-week sprint to a defensible strategy story." },
    ],
    services: [
      { id: "s1", name: "Strategic Planning & Workshops", description: "Facilitated sessions with written outcomes.", meta: "On-site & remote" },
      { id: "s2", name: "Report Writing", description: "End-to-end sustainability reporting.", meta: "Fixed scope" },
    ],
    credentials: [
      { id: "c1", title: "MA, Journalism", organization: "Sample School of Media", period: "2012 – 2014" },
      { id: "c2", title: "Senior Writer", organization: "Sample News Group", period: "2014 – 2019" },
    ],
    ctaHeading: "Say Hello",
    primaryAction: { type: "email", label: "Email Priya", value: "hello@monogram-cv.pages.dev" },
    links: [
      { id: "l1", platform: "linkedin", url: "https://www.linkedin.com/" },
      { id: "l2", platform: "x", url: "https://x.com/" },
    ],
  },
};

export function buildDefaultPreviewProfile(
  preset: ProfessionPreset,
  themeId?: ThemeId,
): PortfolioSchemaV1 {
  const seed = PREVIEW_SEEDS[preset];
  const presetMeta = ROLE_PRESETS[preset];
  const theme = themeId ?? presetMeta.defaultTheme;
  const accent = THEME_REGISTRY[theme].defaultAccent;
  return {
    schemaVersion: 1,
    identity: {
      fullName: seed.fullName,
      headline: seed.headline,
      location: seed.location,
      preset,
      avatar: { mode: "monogram", initials: seed.initials, accentColor: accent },
    },
    about: { enabled: true, bio: seed.bio },
    highlights: {
      enabled: true,
      items: seed.highlights.map((h, i) => ({ id: `h${i + 1}`, ...h })),
    },
    work: { enabled: true, items: seed.work },
    services: { enabled: true, items: seed.services },
    credentials: { enabled: true, items: seed.credentials },
    contact: {
      ctaHeading: seed.ctaHeading,
      primaryAction: seed.primaryAction,
      links: seed.links,
    },
    sectionOrder: [...presetMeta.defaultSectionOrder],
    theme: { id: theme, accentColor: accent, hideFooterBadge: false },
    seo: {
      title: `${seed.fullName} — ${seed.headline}`,
      description: `${PREVIEW_SAMPLE_NOTICE} · ${seed.headline}`,
    },
  };
}
