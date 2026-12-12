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
import { CleanSwiss } from "./CleanSwiss";
import { CompactShowcase } from "./CompactShowcase";
import { EditorialSerif } from "./EditorialSerif";
import { WarmMinimal } from "./WarmMinimal";

export interface ThemeProps {
  profile: PortfolioSchemaV1;
  showBadge: boolean;
  /**
   * Pre-signup preview only: a client-compressed WebP data URL held in
   * localStorage. Rendered (after `isSafeWebpDataUrl` validation) only
   * when the profile avatar has no valid https image. The tenant
   * renderer (`_tenant.astro`) never passes this prop.
   */
  previewAvatarDataUrl?: string;
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  tier: Plan;
  defaultAccent: string;
  Component: ComponentType<ThemeProps>;
}

export const THEME_REGISTRY: Record<ThemeId, ThemeMeta> = {
  "clean-swiss": {
    id: "clean-swiss",
    name: "Clean Swiss",
    tagline: "Crisp grid, hairline rules, confident sans type.",
    tier: "free",
    defaultAccent: "#0F172A",
    Component: CleanSwiss,
  },
  "compact-showcase": {
    id: "compact-showcase",
    name: "Compact Showcase",
    tagline: "Sticky profile rail beside a scannable content column.",
    tier: "free",
    defaultAccent: "#14532D",
    Component: CompactShowcase,
  },
  "editorial-serif": {
    id: "editorial-serif",
    name: "Editorial Serif",
    tagline: "Serif display type and an indexed, bibliographic pace.",
    tier: "pro",
    defaultAccent: "#172554",
    Component: EditorialSerif,
  },
  "warm-minimal": {
    id: "warm-minimal",
    name: "Warm Minimal",
    tagline: "Warm paper, soft cards, calm spacing.",
    tier: "pro",
    defaultAccent: "#9A3412",
    Component: WarmMinimal,
  },
};

export const THEME_LIST: ThemeMeta[] = Object.values(THEME_REGISTRY);
export { FREE_THEME_IDS };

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
 * Ordered, renderable sections: follows `sectionOrder`, drops disabled /
 * empty sections, dedupes, and always includes `contact` (appended last
 * when the order omits it).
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
// Preview profiles (tests + Phase 3/4 previews): complete, valid samples
// for every preset, rendered in any of the 4 themes.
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
      { id: "w1", title: "Preventive Cardiology Protocol", subtitle: "Case Study · 2025", description: "A protocol that cut readmissions by a third across two clinics.", url: "https://example.com/cardiology-protocol", tag: "Case Study", thumbnailUrl: "https://assets.monogram.cv/users/preview/projects/protocol.webp" },
      { id: "w2", title: "Bedside Echo Teaching Round", subtitle: "Teaching Hospital", description: "Weekly hands-on echo rounds for residents." },
    ],
    services: [
      { id: "s1", name: "Outpatient Cardiology Review", description: "Full assessment, ECG and echo review with a written plan.", meta: "In-person & Telehealth" },
      { id: "s2", name: "Second Opinion Consultation", description: "Independent review of reports and treatment options.", meta: "Remote" },
    ],
    credentials: [
      { id: "c1", title: "MBBS, MD Cardiology", organization: "Example Medical College", period: "2008 – 2014" },
      { id: "c2", title: "Fellow, American College of Cardiology", organization: "ACC", period: "2016" },
    ],
    ctaHeading: "Book a Consultation",
    primaryAction: { type: "booking", label: "Book an Appointment", value: "https://example.com/book" },
    links: [
      { id: "l1", platform: "linkedin", url: "https://www.linkedin.com/in/ayesharahman" },
      { id: "l2", platform: "scholar", url: "https://scholar.google.com/citations?user=preview" },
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
      { id: "w1", title: "Soil Microbiome Resilience (Nature, 2025)", subtitle: "Nature Microbiology", description: "Drought-tolerant microbial consortia restored yield in field trials.", url: "https://example.com/soil-paper", tag: "Peer-Reviewed" },
      { id: "w2", title: "Open Field Dataset", subtitle: "Grant · 2024", description: "Five years of open sampling data for reuse." },
    ],
    services: [
      { id: "s1", name: "Keynote Lectures", description: "Talks on microbiome methods for non-specialists.", meta: "By invitation" },
      { id: "s2", name: "Peer Review & Collaboration", description: "Manuscript review and joint field studies.", meta: "Remote" },
    ],
    credentials: [
      { id: "c1", title: "PhD, Microbiology", organization: "Example University", period: "2012 – 2016" },
      { id: "c2", title: "Postdoc, Soil Ecology", organization: "Example Institute", period: "2016 – 2019" },
    ],
    ctaHeading: "Collaborate or Invite a Talk",
    primaryAction: { type: "email", label: "Email Elena", value: "elena@example.com" },
    links: [
      { id: "l1", platform: "scholar", url: "https://scholar.google.com/citations?user=preview" },
      { id: "l2", platform: "orcid", url: "https://orcid.org/0000-0002-1825-0097" },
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
      { id: "w1", title: "Supply Chain Turnaround for Retail Group", subtitle: "Case Study · 2025", description: "Rebuilt replenishment across 120 stores; stock-outs down 31%.", url: "https://example.com/turnaround", tag: "Case Study" },
      { id: "w2", title: "Warehouse Slotting Redesign", subtitle: "Logistics", description: "Pick paths redesigned; throughput up a quarter." },
    ],
    services: [
      { id: "s1", name: "90-Day GTM Strategy Sprint", description: "Focused diagnostic and action plan in one quarter.", meta: "Retainer" },
      { id: "s2", name: "Inventory Audit", description: "Two-week on-site audit with prioritised fixes.", meta: "On-site" },
    ],
    credentials: [
      { id: "c1", title: "MBA, Operations", organization: "Example Business School", period: "2010 – 2012" },
      { id: "c2", title: "Certified Supply Chain Professional", organization: "ASCM", period: "2015" },
    ],
    ctaHeading: "Start a Conversation",
    primaryAction: { type: "email", label: "Email Marcus", value: "marcus@example.com" },
    links: [
      { id: "l1", platform: "linkedin", url: "https://www.linkedin.com/in/marcuslee" },
      { id: "l2", platform: "website", url: "https://example.com" },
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
      { id: "w1", title: "Fintech Onboarding Redesign", subtitle: "Client · 2025", description: "Sign-up completion rose from 41% to 68% after redesign.", url: "https://example.com/onboarding", thumbnailUrl: "https://assets.monogram.cv/users/preview/projects/onboarding.webp" },
      { id: "w2", title: "Payments Design System", subtitle: "Design System", description: "Shared components for a three-product payments suite." },
    ],
    services: [
      { id: "s1", name: "Design System Audit", description: "Find the drift, fix the tokens, document the rules.", meta: "Fixed scope" },
      { id: "s2", name: "Product Design Retainer", description: "Two days a week embedded with your team.", meta: "Retainer" },
    ],
    credentials: [
      { id: "c1", title: "BFA, Communication Design", organization: "Example Arts University", period: "2013 – 2017" },
      { id: "c2", title: "UX Certification", organization: "NN/g", period: "2019" },
    ],
    ctaHeading: "Start a Project",
    primaryAction: { type: "url", label: "See Availability", value: "https://example.com/available" },
    links: [
      { id: "l1", platform: "github", url: "https://github.com/sofiaalvarez" },
      { id: "l2", platform: "instagram", url: "https://www.instagram.com/sofia.designs" },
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
      { id: "w1", title: "Applied Biostatistics Workshop", subtitle: "Workshop · 2025", description: "Two-day hands-on workshop for clinical researchers.", url: "https://example.com/workshop" },
      { id: "w2", title: "Statistics, Gently (Book)", subtitle: "Textbook", description: "An introductory text now in its second edition." },
    ],
    services: [
      { id: "s1", name: "1-on-1 Thesis Coaching", description: "Weekly sessions on analysis plans and writing.", meta: "Remote" },
      { id: "s2", name: "Course Design", description: "Syllabus and materials for intro statistics.", meta: "By term" },
    ],
    credentials: [
      { id: "c1", title: "PhD, Statistics", organization: "Example University", period: "2009 – 2013" },
      { id: "c2", title: "Professor of Statistics", organization: "Example University", period: "2020 – Present" },
    ],
    ctaHeading: "Get in Touch",
    primaryAction: { type: "email", label: "Email James", value: "james@example.com" },
    links: [
      { id: "l1", platform: "scholar", url: "https://scholar.google.com/citations?user=preview" },
      { id: "l2", platform: "youtube", url: "https://www.youtube.com/@jamesokafor" },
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
      { id: "w1", title: "Annual Sustainability Report", subtitle: "Client · 2025", description: "A 90-page report readers finished — and quoted.", url: "https://example.com/report" },
      { id: "w2", title: "Strategy Narrative Sprint", subtitle: "Workshop", description: "One-week sprint to a defensible strategy story." },
    ],
    services: [
      { id: "s1", name: "Strategic Planning & Workshops", description: "Facilitated sessions with written outcomes.", meta: "On-site & remote" },
      { id: "s2", name: "Report Writing", description: "End-to-end sustainability reporting.", meta: "Fixed scope" },
    ],
    credentials: [
      { id: "c1", title: "MA, Journalism", organization: "Example School of Media", period: "2012 – 2014" },
      { id: "c2", title: "Senior Writer", organization: "Example News Group", period: "2014 – 2019" },
    ],
    ctaHeading: "Say Hello",
    primaryAction: { type: "whatsapp", label: "Message on WhatsApp", value: "+919876543210" },
    links: [
      { id: "l1", platform: "linkedin", url: "https://www.linkedin.com/in/priyanair" },
      { id: "l2", platform: "x", url: "https://x.com/priyanair" },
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
  const accent = seed.accentColor;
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
      description: seed.headline,
    },
  };
}
