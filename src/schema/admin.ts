import {
  deriveInitials,
  STUDIO_THEME_CATALOG,
  STUDIO_THEME_LIST,
  type PortfolioDocument,
  type StudioPlan,
  type StudioRolePreset,
  type StudioThemeId,
} from "./portfolio";
import { DEMO_PERSONAS } from "../data/personas";

export type TenantStatus = "published" | "draft" | "suspended";
export type DomainDnsStatus = "verified" | "pending" | "error";
export type SslStatus = "active" | "provisioning" | "pending";

export const PRO_MONTHLY_PRICE_USD = 9;

export interface AdminTenantRecord {
  id: string;
  slug: string;
  customDomain?: string;
  ownerName: string;
  email: string;
  role: string;
  rolePreset: StudioRolePreset;
  location: string;
  themeId: StudioThemeId;
  plan: StudioPlan;
  status: TenantStatus;
  updatedAt: string;
  monthlyViews: number;
  projectsCount: number;
  personaId?: string;
  headline: string;
  monogramInitials: string;
}

export interface AdminDomainRecord {
  id: string;
  tenantId: string;
  ownerName: string;
  hostname: string;
  subdomain: string;
  cnameTarget: string;
  cnameStatus: DomainDnsStatus;
  txtStatus: DomainDnsStatus;
  sslStatus: SslStatus;
  lastCheckedAt: string;
}

export interface ThemeControlRecord {
  themeId: StudioThemeId;
  tier: StudioPlan;
  featured: boolean;
}

export interface AdminPlatformState {
  version: 1;
  tenants: AdminTenantRecord[];
  domains: AdminDomainRecord[];
  themeControls: ThemeControlRecord[];
  edgeCacheHitRate: number;
  avgTtfbMs: number;
  lastPurgedAt: string;
}

export interface AdminKpiSummary {
  activePortfolios: number;
  totalPortfolios: number;
  proSubscribers: number;
  mrrUsd: number;
  verifiedDomains: number;
  totalDomains: number;
  edgeCacheHitRate: number;
  avgTtfbMs: number;
}

export interface TenantFilterCriteria {
  query: string;
  plan: "all" | StudioPlan;
  theme: "all" | StudioThemeId;
  status: "all" | TenantStatus;
}

export interface ThemeAdoptionItem {
  themeId: StudioThemeId;
  name: string;
  subtitle: string;
  tier: StudioPlan;
  featured: boolean;
  count: number;
  sharePct: number;
}

export function computeAdminKpis(state: AdminPlatformState): AdminKpiSummary {
  const totalPortfolios = state.tenants.length;
  const activePortfolios = state.tenants.filter((t) => t.status === "published").length;
  const proSubscribers = state.tenants.filter(
    (t) => t.plan === "pro" && t.status !== "suspended",
  ).length;
  const mrrUsd = proSubscribers * PRO_MONTHLY_PRICE_USD;
  const totalDomains = state.domains.length;
  const verifiedDomains = state.domains.filter(
    (d) => d.cnameStatus === "verified" && d.sslStatus === "active",
  ).length;

  return {
    activePortfolios,
    totalPortfolios,
    proSubscribers,
    mrrUsd,
    verifiedDomains,
    totalDomains,
    edgeCacheHitRate: state.edgeCacheHitRate,
    avgTtfbMs: state.avgTtfbMs,
  };
}

export function filterTenants(
  tenants: AdminTenantRecord[],
  criteria: TenantFilterCriteria,
): AdminTenantRecord[] {
  const q = criteria.query.trim().toLowerCase();
  return tenants.filter((t) => {
    if (criteria.plan !== "all" && t.plan !== criteria.plan) return false;
    if (criteria.theme !== "all" && t.themeId !== criteria.theme) return false;
    if (criteria.status !== "all" && t.status !== criteria.status) return false;
    if (q) {
      const haystack = [
        t.ownerName,
        t.slug,
        t.customDomain ?? "",
        t.role,
        t.email,
        t.location,
        STUDIO_THEME_CATALOG[t.themeId].name,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function computeThemeAdoption(
  tenants: AdminTenantRecord[],
  controls: ThemeControlRecord[],
): ThemeAdoptionItem[] {
  const total = Math.max(1, tenants.length);
  const controlMap = new Map(controls.map((c) => [c.themeId, c]));
  return STUDIO_THEME_LIST.map((meta) => {
    const count = tenants.filter((t) => t.themeId === meta.id).length;
    const ctrl = controlMap.get(meta.id);
    return {
      themeId: meta.id,
      name: meta.name,
      subtitle: meta.subtitle,
      tier: ctrl?.tier ?? meta.tier,
      featured: ctrl?.featured ?? meta.id === "atelier",
      count,
      sharePct: Math.round((count / total) * 100),
    };
  });
}

/**
 * Resolves a complete PortfolioDocument for any AdminTenantRecord so both
 * "Open Live Site" and "Impersonate in Studio" render full, authentic portfolios.
 */
export function buildTenantPortfolioDocument(
  tenant: AdminTenantRecord,
): PortfolioDocument {
  const themeMeta = STUDIO_THEME_CATALOG[tenant.themeId];

  if (tenant.personaId) {
    const persona = DEMO_PERSONAS.find((p) => p.id === tenant.personaId);
    if (persona) {
      const cloned = structuredClone(persona);
      cloned.plan = tenant.plan;
      cloned.themeId = tenant.themeId;
      cloned.themeOptions = {
        ...cloned.themeOptions,
        accentColor: themeMeta.defaultAccent,
        fontPairing: themeMeta.defaultFontPairing,
      };
      if (tenant.customDomain) {
        cloned.domain = {
          ...cloned.domain,
          customDomain: tenant.customDomain,
          verified: true,
        };
      }
      return cloned;
    }
  }

  return {
    id: tenant.id,
    slug: tenant.slug,
    plan: tenant.plan,
    rolePreset: tenant.rolePreset,
    themeId: tenant.themeId,
    themeOptions: {
      accentColor: themeMeta.defaultAccent,
      fontPairing: themeMeta.defaultFontPairing,
      density: "balanced",
      hideFooterBadge: tenant.plan === "pro",
    },
    sectionOrder: [
      "identity",
      "highlights",
      "work",
      "services",
      "credentials",
      "testimonials",
      "contact",
    ],
    sectionVisibility: {
      identity: true,
      highlights: true,
      work: true,
      services: true,
      credentials: true,
      testimonials: true,
      contact: true,
    },
    identity: {
      name: tenant.ownerName,
      headline: tenant.headline,
      location: tenant.location,
      availability: "Open to select advisory & institutional inquiries",
      bio: `${tenant.ownerName} leads ${tenant.role.toLowerCase()} initiatives from ${tenant.location}, advising international boards, academic consortia, and private commissions with disciplined methodology.\n\nThis dossier indexes selected publications, architectural mandates, and verified benchmarks compiled directly in Monogram.cv without third-party trackers or generated prose.`,
      avatarUrl: "",
      monogramConfig: {
        initials: tenant.monogramInitials || deriveInitials(tenant.ownerName),
        frame: "square",
        weight: "regular",
        finish: "brass",
      },
    },
    highlights: [
      {
        id: `${tenant.id}-h1`,
        label: "Indexed Works",
        value: String(tenant.projectsCount),
        context: "Curated archive records",
      },
      {
        id: `${tenant.id}-h2`,
        label: "Practice Base",
        value: tenant.location.split("&")[0].trim(),
        context: "Primary office",
      },
      {
        id: `${tenant.id}-h3`,
        label: "Monthly Readers",
        value: tenant.monthlyViews.toLocaleString("en-US"),
        context: "Direct dossier visits",
      },
      {
        id: `${tenant.id}-h4`,
        label: "Edition Tier",
        value: tenant.plan === "pro" ? "Pro" : "Free",
        context: tenant.customDomain ? tenant.customDomain : `${tenant.slug}.monogram.cv`,
      },
    ],
    work: [
      {
        id: `${tenant.id}-w1`,
        title: `${tenant.role} Monograph — Primary Commission`,
        category: tenant.role,
        year: "2026",
        summary: `Lead authorship and execution across multi-year ${tenant.role.toLowerCase()} deliverables centered in ${tenant.location}.`,
        caseStudyBody: `Structured from first principles to document methods, governance constraints, and long-horizon outcomes.\n\nEvery figure and institutional reference was verified directly with partnering stakeholders prior to publication.`,
        metrics: [
          { label: "Horizon", value: "2024–2026" },
          { label: "Jurisdiction", value: tenant.location },
        ],
        coverUrl: "",
        gallery: [],
      },
      {
        id: `${tenant.id}-w2`,
        title: "Institutional Standards & Advisory Framework",
        category: "Advisory",
        year: "2025",
        summary:
          "Peer-reviewed operational framework adopted across European and North American working groups.",
        caseStudyBody:
          "Published as an open reference dossier for executive committees and technical peers evaluating durable multi-year architecture.",
        metrics: [
          { label: "Adopting Groups", value: "12" },
          { label: "Edition", value: "Vol. II" },
        ],
        coverUrl: "",
        gallery: [],
      },
    ],
    services: [
      {
        id: `${tenant.id}-s1`,
        title: `${tenant.role} Retainer`,
        cadence: "Quarterly Mandate",
        description: `Direct senior counsel and independent review for organizations operating in ${tenant.role.toLowerCase()}.`,
      },
      {
        id: `${tenant.id}-s2`,
        title: "Board & Committee Briefings",
        cadence: "By Invitation",
        description:
          "Prepared technical memoranda, symposium keynotes, and private diligence sessions.",
      },
    ],
    credentials: [
      {
        id: `${tenant.id}-c1`,
        institution: `${tenant.location.split("&")[0].trim()} Institute`,
        title: tenant.role,
        period: "2021 — Present",
      },
      {
        id: `${tenant.id}-c2`,
        institution: "International Advisory Board",
        title: "Senior Fellow",
        period: "2018 — Present",
      },
    ],
    testimonials: [
      {
        id: `${tenant.id}-t1`,
        quote:
          "Rare clarity under pressure—every brief arrives with verifiable rigor and zero unnecessary flourish.",
        author: "Managing Committee Chair",
        role: "Committee Chair",
        organization: tenant.location,
      },
    ],
    contact: {
      email: tenant.email,
      phone: "+41 44 580 12 40",
      bookingLabel: "Direct Correspondence",
      links: [
        {
          id: `${tenant.id}-l1`,
          label: tenant.customDomain ? tenant.customDomain : `${tenant.slug}.monogram.cv`,
          url: `https://${tenant.customDomain ?? `${tenant.slug}.monogram.cv`}`,
        },
      ],
    },
    domain: {
      customDomain: tenant.customDomain ?? "",
      verified: Boolean(tenant.customDomain),
      dnsTarget: "edge.monogram.cv",
    },
    seo: {
      title: `${tenant.ownerName} — ${tenant.headline}`,
      description: `${tenant.ownerName} (${tenant.role}) portfolio dossier hosted on Monogram.cv.`,
    },
  };
}
