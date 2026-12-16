import {
  type AdminPlatformState,
  type AdminTenantRecord,
} from "../schema/admin";
import type { ThemeId } from "../lib/schema/portfolio";
import { THEME_LIST } from "../themes/registry";

const THEME_IDS = THEME_LIST.map((theme) => theme.id);
const themeAt = (index: number): ThemeId => THEME_IDS[index % Math.max(1, THEME_IDS.length)];

export const ADMIN_STORAGE_KEY = "monogram:admin:v1";

/**
 * Local demo data for the internal Owner console. Everything here lives in
 * localStorage seed data and is clearly labelled as demo in the UI; it is not
 * connected to production D1/KV accounts.
 */
export interface AdminRepository {
  load(): AdminPlatformState;
  save(state: AdminPlatformState): void;
  reset(): AdminPlatformState;
}

export function createSeedAdminState(): AdminPlatformState {
  return {
    version: 1,
    edgeCacheHitRate: 99.4,
    avgTtfbMs: 38,
    lastPurgedAt: "2026-12-12 04:15 UTC",
    tenants: [
      {
        id: "arif-rahman",
        slug: "dr-arif-rahman",
        customDomain: "dr-rahman.ch",
        ownerName: "Dr. Arif Rahman",
        email: "office@dr-arif-rahman.ch",
        role: "Interventional Cardiologist",
        rolePreset: "doctor",
        location: "Zurich & London",
        themeId: themeAt(2),
        plan: "pro",
        status: "published",
        updatedAt: "14m ago",
        monthlyViews: 4280,
        projectsCount: 3,
        headline: "Interventional Cardiologist & Clinical Researcher",
        monogramInitials: "AR",
      },
      {
        id: "elena-vance",
        slug: "elena-vance",
        customDomain: "elenavance.studio",
        ownerName: "Elena Vance",
        email: "studio@elenavance.studio",
        role: "Spatial Architect",
        rolePreset: "consultant",
        location: "Milan & Kyoto",
        themeId: themeAt(3),
        plan: "pro",
        status: "published",
        updatedAt: "38m ago",
        monthlyViews: 6140,
        projectsCount: 3,
        headline: "Principal Spatial Architect",
        monogramInitials: "EV",
      },
      {
        id: "nadia-karim",
        slug: "prof-nadia-karim",
        customDomain: "nadiakarim.org",
        ownerName: "Prof. Nadia Karim",
        email: "n.karim@cortical-lab.edu",
        role: "Neuroscience Lead",
        rolePreset: "researcher",
        location: "Cambridge & Boston",
        themeId: themeAt(2),
        plan: "pro",
        status: "published",
        updatedAt: "2h ago",
        monthlyViews: 3910,
        projectsCount: 3,
        headline: "Computational Neuroscience Lead",
        monogramInitials: "NK",
      },
      {
        id: "marcus-thorne",
        slug: "marcus-thorne",
        customDomain: "thorneadvisory.co",
        ownerName: "Marcus Thorne",
        email: "m.thorne@thorneadvisory.co",
        role: "Strategy & M&A Advisor",
        rolePreset: "consultant",
        location: "New York & Zurich",
        themeId: themeAt(3),
        plan: "pro",
        status: "published",
        updatedAt: "4h ago",
        monthlyViews: 2890,
        projectsCount: 2,
        headline: "Independent Strategy & M&A Advisor",
        monogramInitials: "MT",
      },
      {
        id: "hannah-lindqvist",
        slug: "dr-hannah-lindqvist",
        customDomain: "lindqvist-oncology.se",
        ownerName: "Dr. Hannah Lindqvist",
        email: "h.lindqvist@karolinska-fellow.se",
        role: "Thoracic Oncologist",
        rolePreset: "doctor",
        location: "Stockholm",
        themeId: themeAt(2),
        plan: "pro",
        status: "published",
        updatedAt: "6h ago",
        monthlyViews: 1940,
        projectsCount: 4,
        headline: "Lead Thoracic Oncologist & Trial Chair",
        monogramInitials: "HL",
      },
      {
        id: "kenji-takahashi",
        slug: "kenji-takahashi",
        customDomain: "takahashi-form.jp",
        ownerName: "Kenji Takahashi",
        email: "studio@takahashi-form.jp",
        role: "Industrial Designer",
        rolePreset: "freelancer",
        location: "Tokyo & Basel",
        themeId: themeAt(3),
        plan: "pro",
        status: "published",
        updatedAt: "1d ago",
        monthlyViews: 5320,
        projectsCount: 5,
        headline: "Principal Industrial & Acoustic Hardware Designer",
        monogramInitials: "KT",
      },
      {
        id: "claire-beaumont",
        slug: "claire-beaumont",
        ownerName: "Claire Beaumont",
        email: "c.beaumont@arbitration-chambers.fr",
        role: "International Arbitrator",
        rolePreset: "consultant",
        location: "Paris & Geneva",
        themeId: themeAt(0),
        plan: "free",
        status: "published",
        updatedAt: "1d ago",
        monthlyViews: 1180,
        projectsCount: 3,
        headline: "Independent Commercial & Treaty Arbitrator",
        monogramInitials: "CB",
      },
      {
        id: "samuel-osei",
        slug: "dr-samuel-osei",
        ownerName: "Dr. Samuel Osei",
        email: "s.osei@climate-grid.ac.uk",
        role: "Energy Systems Fellow",
        rolePreset: "researcher",
        location: "Oxford",
        themeId: themeAt(1),
        plan: "free",
        status: "published",
        updatedAt: "2d ago",
        monthlyViews: 870,
        projectsCount: 2,
        headline: "Grid Decarbonization & Transmission Economist",
        monogramInitials: "SO",
      },
      {
        id: "matteo-conti",
        slug: "prof-matteo-conti",
        ownerName: "Prof. Matteo Conti",
        email: "m.conti@polimi-urban.it",
        role: "Civic Urbanist",
        rolePreset: "consultant",
        location: "Milan",
        themeId: themeAt(0),
        plan: "free",
        status: "draft",
        updatedAt: "3d ago",
        monthlyViews: 210,
        projectsCount: 2,
        headline: "Chair of Civic Infrastructure & Heritage Renewal",
        monogramInitials: "MC",
      },
      {
        id: "ingrid-solberg",
        slug: "ingrid-solberg",
        ownerName: "Ingrid Solberg",
        email: "ingrid@solberg-quant.no",
        role: "Quantitative Risk Advisor",
        rolePreset: "consultant",
        location: "Oslo & London",
        themeId: themeAt(1),
        plan: "free",
        status: "suspended",
        updatedAt: "5d ago",
        monthlyViews: 0,
        projectsCount: 2,
        headline: "Sovereign Liquidity & Derivatives Governance",
        monogramInitials: "IS",
      },
    ],
    domains: [
      {
        id: "dom-1",
        tenantId: "elena-vance",
        ownerName: "Elena Vance",
        hostname: "elenavance.studio",
        subdomain: "monogram-cv.pages.dev/p/elena-vance",
        cnameTarget: "fallback.monogram-cv.pages.dev",
        cnameStatus: "verified",
        txtStatus: "verified",
        sslStatus: "active",
        lastCheckedAt: "2m ago",
      },
      {
        id: "dom-2",
        tenantId: "arif-rahman",
        ownerName: "Dr. Arif Rahman",
        hostname: "dr-rahman.ch",
        subdomain: "monogram-cv.pages.dev/p/dr-arif-rahman",
        cnameTarget: "fallback.monogram-cv.pages.dev",
        cnameStatus: "verified",
        txtStatus: "verified",
        sslStatus: "active",
        lastCheckedAt: "9m ago",
      },
      {
        id: "dom-3",
        tenantId: "marcus-thorne",
        ownerName: "Marcus Thorne",
        hostname: "thorneadvisory.co",
        subdomain: "monogram-cv.pages.dev/p/marcus-thorne",
        cnameTarget: "fallback.monogram-cv.pages.dev",
        cnameStatus: "verified",
        txtStatus: "verified",
        sslStatus: "active",
        lastCheckedAt: "24m ago",
      },
      {
        id: "dom-4",
        tenantId: "nadia-karim",
        ownerName: "Prof. Nadia Karim",
        hostname: "nadiakarim.org",
        subdomain: "monogram-cv.pages.dev/p/prof-nadia-karim",
        cnameTarget: "fallback.monogram-cv.pages.dev",
        cnameStatus: "pending",
        txtStatus: "verified",
        sslStatus: "provisioning",
        lastCheckedAt: "41m ago",
      },
      {
        id: "dom-5",
        tenantId: "hannah-lindqvist",
        ownerName: "Dr. Hannah Lindqvist",
        hostname: "lindqvist-oncology.se",
        subdomain: "monogram-cv.pages.dev/p/dr-hannah-lindqvist",
        cnameTarget: "fallback.monogram-cv.pages.dev",
        cnameStatus: "pending",
        txtStatus: "pending",
        sslStatus: "pending",
        lastCheckedAt: "1h ago",
      },
      {
        id: "dom-6",
        tenantId: "kenji-takahashi",
        ownerName: "Kenji Takahashi",
        hostname: "takahashi-form.jp",
        subdomain: "monogram-cv.pages.dev/p/kenji-takahashi",
        cnameTarget: "fallback.monogram-cv.pages.dev",
        cnameStatus: "verified",
        txtStatus: "verified",
        sslStatus: "active",
        lastCheckedAt: "18m ago",
      },
    ],
    themeControls: THEME_LIST.map((t) => ({
      themeId: t.id,
      tier: t.tier,
      featured: t.id === THEME_LIST.find((theme) => theme.tier === "pro")?.id,
    })),
  };
}

export const localAdminRepository: AdminRepository = {
  load(): AdminPlatformState {
    if (typeof window === "undefined") {
      return createSeedAdminState();
    }
    try {
      const raw = window.localStorage.getItem(ADMIN_STORAGE_KEY);
      if (!raw) return createSeedAdminState();
      const parsed = JSON.parse(raw) as Partial<AdminPlatformState>;
      if (
        parsed.version !== 1 ||
        !Array.isArray(parsed.tenants) ||
        !Array.isArray(parsed.domains) ||
        !Array.isArray(parsed.themeControls)
      ) {
        return createSeedAdminState();
      }
      return parsed as AdminPlatformState;
    } catch {
      return createSeedAdminState();
    }
  },

  save(state: AdminPlatformState): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues in preview mode.
    }
  },

  reset(): AdminPlatformState {
    const fresh = createSeedAdminState();
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(fresh));
      } catch {
        // Ignore storage errors.
      }
    }
    return fresh;
  },
};

export function toggleTenantPlan(
  state: AdminPlatformState,
  tenantId: string,
): AdminPlatformState {
  return {
    ...state,
    tenants: state.tenants.map((t) =>
      t.id === tenantId
        ? {
            ...t,
            plan: t.plan === "pro" ? "free" : "pro",
            updatedAt: "Just now",
          }
        : t,
    ),
  };
}

export function toggleTenantSuspended(
  state: AdminPlatformState,
  tenantId: string,
): AdminPlatformState {
  return {
    ...state,
    tenants: state.tenants.map((t) =>
      t.id === tenantId
        ? {
            ...t,
            status: t.status === "suspended" ? "published" : "suspended",
            updatedAt: "Just now",
          }
        : t,
    ),
  };
}

export function verifyDomainRecord(
  state: AdminPlatformState,
  domainId: string,
): AdminPlatformState {
  return {
    ...state,
    domains: state.domains.map((d) =>
      d.id === domainId
        ? {
            ...d,
            cnameStatus: "verified",
            txtStatus: "verified",
            sslStatus: "active",
            lastCheckedAt: "Just now",
          }
        : d,
    ),
  };
}

export function toggleThemeTier(
  state: AdminPlatformState,
  themeId: ThemeId,
): AdminPlatformState {
  return {
    ...state,
    themeControls: state.themeControls.map((c) =>
      c.themeId === themeId
        ? { ...c, tier: c.tier === "pro" ? "free" : "pro" }
        : c,
    ),
  };
}

export function toggleThemeFeatured(
  state: AdminPlatformState,
  themeId: ThemeId,
): AdminPlatformState {
  return {
    ...state,
    themeControls: state.themeControls.map((c) =>
      c.themeId === themeId ? { ...c, featured: !c.featured } : c,
    ),
  };
}

export function purgeEdgeCache(state: AdminPlatformState): AdminPlatformState {
  const now = new Date();
  const hh = String(now.getUTCHours()).padStart(2, "0");
  const mm = String(now.getUTCMinutes()).padStart(2, "0");
  return {
    ...state,
    edgeCacheHitRate: 99.6,
    avgTtfbMs: 34,
    lastPurgedAt: `Today ${hh}:${mm} UTC`,
  };
}

export function findTenantById(
  state: AdminPlatformState,
  tenantId: string,
): AdminTenantRecord | undefined {
  return state.tenants.find((t) => t.id === tenantId);
}
