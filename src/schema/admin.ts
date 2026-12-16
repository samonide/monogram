import type { Plan, ProfessionPreset, ThemeId } from "../lib/schema/portfolio";
import { THEME_LIST, THEME_REGISTRY } from "../themes/registry";

export type TenantStatus = "published" | "draft" | "suspended";
export type DomainDnsStatus = "verified" | "pending" | "error";
export type SslStatus = "active" | "provisioning" | "pending";

export interface AdminTenantRecord {
  id: string;
  slug: string;
  customDomain?: string;
  ownerName: string;
  email: string;
  role: string;
  rolePreset: ProfessionPreset;
  location: string;
  themeId: ThemeId;
  plan: Plan;
  status: TenantStatus;
  updatedAt: string;
  monthlyViews: number;
  projectsCount: number;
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
  themeId: ThemeId;
  tier: Plan;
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
  verifiedDomains: number;
  totalDomains: number;
  edgeCacheHitRate: number;
  avgTtfbMs: number;
}

export interface TenantFilterCriteria {
  query: string;
  plan: "all" | Plan;
  theme: "all" | ThemeId;
  status: "all" | TenantStatus;
}

export interface ThemeAdoptionItem {
  themeId: ThemeId;
  name: string;
  subtitle: string;
  tier: Plan;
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
  const totalDomains = state.domains.length;
  const verifiedDomains = state.domains.filter(
    (d) => d.cnameStatus === "verified" && d.sslStatus === "active",
  ).length;

  return {
    activePortfolios,
    totalPortfolios,
    proSubscribers,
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
        THEME_REGISTRY[t.themeId].name,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Legacy Studio impersonation shim only. Studio is being removed;
 * do not use this for real Dashboard previews.
 */
export function buildTenantPortfolioDocument(tenant: AdminTenantRecord): any {
  return {
    id: tenant.id,
    slug: tenant.slug,
    plan: tenant.plan,
    themeId: tenant.themeId,
    identity: { name: tenant.ownerName, headline: tenant.headline, location: tenant.location },
  };
}

export function computeThemeAdoption(
  tenants: AdminTenantRecord[],
  controls: ThemeControlRecord[],
): ThemeAdoptionItem[] {
  const total = Math.max(1, tenants.length);
  const controlMap = new Map(controls.map((c) => [c.themeId, c]));
  return THEME_LIST.map((meta) => {
    const count = tenants.filter((t) => t.themeId === meta.id).length;
    const ctrl = controlMap.get(meta.id);
    return {
      themeId: meta.id,
      name: meta.name,
      subtitle: meta.tagline,
      tier: ctrl?.tier ?? meta.tier,
      featured: ctrl?.featured ?? meta.id === THEME_LIST.find((t) => t.tier === "pro")?.id,
      count,
      sharePct: Math.round((count / total) * 100),
    };
  });
}
