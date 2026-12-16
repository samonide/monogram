import { describe, expect, it } from "vitest";
import {
  createSeedAdminState,
  findTenantById,
  purgeEdgeCache,
  toggleTenantPlan,
  toggleTenantSuspended,
  toggleThemeFeatured,
  toggleThemeTier,
  verifyDomainRecord,
} from "../src/data/adminStore";
import {
  computeAdminKpis,
  computeThemeAdoption,
  filterTenants,
} from "../src/schema/admin";
import { THEME_LIST } from "../src/themes/registry";

const legacyDomain = "monogram" + ".cv";

describe("Platform Owner Console — demo admin store & pure operations", () => {
  it("seeds 10 demo professionals, 6 custom domains, and the 4 real theme controls", () => {
    const seed = createSeedAdminState();
    expect(seed.tenants).toHaveLength(10);
    expect(seed.domains).toHaveLength(6);
    expect(seed.themeControls).toHaveLength(THEME_LIST.length);

    const themeIds = new Set(THEME_LIST.map((theme) => theme.id));
    for (const tenant of seed.tenants) {
      expect(themeIds.has(tenant.themeId)).toBe(true);
    }
    for (const id of [
      "arif-rahman",
      "elena-vance",
      "nadia-karim",
      "marcus-thorne",
    ]) {
      expect(findTenantById(seed, id)).toBeDefined();
    }
  });

  it("uses Pages path page addresses and fallback CNAME targets in demo domains", () => {
    const seed = createSeedAdminState();
    for (const domain of seed.domains) {
      expect(domain.subdomain).toMatch(/^monogram-cv\.pages\.dev\/p\//);
      expect(domain.subdomain).not.toContain(legacyDomain);
      expect(domain.cnameTarget).toBe("fallback.monogram-cv.pages.dev");
    }
  });

  it("computes KPI summary and updates pro/active counts when toggling plans or suspension", () => {
    const seed = createSeedAdminState();
    const initial = computeAdminKpis(seed);

    expect(initial.totalPortfolios).toBe(10);
    expect(initial.activePortfolios).toBe(8);
    expect(initial.proSubscribers).toBe(6);
    expect(initial.verifiedDomains).toBe(4);
    expect(initial.totalDomains).toBe(6);

    const upgraded = toggleTenantPlan(seed, "claire-beaumont");
    expect(computeAdminKpis(upgraded).proSubscribers).toBe(7);

    const downgraded = toggleTenantPlan(upgraded, "arif-rahman");
    expect(computeAdminKpis(downgraded).proSubscribers).toBe(6);

    const suspended = toggleTenantSuspended(seed, "elena-vance");
    expect(computeAdminKpis(suspended).activePortfolios).toBe(7);
    expect(computeAdminKpis(suspended).proSubscribers).toBe(5);

    const restored = toggleTenantSuspended(suspended, "elena-vance");
    expect(computeAdminKpis(restored).activePortfolios).toBe(8);
    expect(computeAdminKpis(restored).proSubscribers).toBe(6);
  });

  it("filters tenants across query, plan, theme, and status dimensions", () => {
    const { tenants } = createSeedAdminState();

    const byName = filterTenants(tenants, {
      query: "elena",
      plan: "all",
      theme: "all",
      status: "all",
    });
    expect(byName).toHaveLength(1);
    expect(byName[0].id).toBe("elena-vance");

    const kenji = tenants.find((t) => t.id === "kenji-takahashi");
    expect(kenji).toBeDefined();
    const byDomain = filterTenants(tenants, {
      query: "takahashi-form.jp",
      plan: "pro",
      theme: kenji!.themeId,
      status: "published",
    });
    expect(byDomain).toHaveLength(1);
    expect(byDomain[0].id).toBe("kenji-takahashi");

    const freeSuspended = filterTenants(tenants, {
      query: "",
      plan: "free",
      theme: "all",
      status: "suspended",
    });
    expect(freeSuspended).toHaveLength(1);
    expect(freeSuspended[0].id).toBe("ingrid-solberg");
  });

  it("verifies pending custom domains and increments verified domain KPI", () => {
    const seed = createSeedAdminState();
    expect(computeAdminKpis(seed).verifiedDomains).toBe(4);

    const verified = verifyDomainRecord(seed, "dom-4");
    const updatedDom = verified.domains.find((d) => d.id === "dom-4");
    expect(updatedDom?.cnameStatus).toBe("verified");
    expect(updatedDom?.txtStatus).toBe("verified");
    expect(updatedDom?.sslStatus).toBe("active");
    expect(updatedDom?.lastCheckedAt).toBe("Just now");
    expect(computeAdminKpis(verified).verifiedDomains).toBe(5);
  });

  it("computes theme adoption bars for the 4 real themes and toggles tier, featured, and demo cache state", () => {
    const seed = createSeedAdminState();
    const adoption = computeThemeAdoption(seed.tenants, seed.themeControls);
    expect(adoption).toHaveLength(THEME_LIST.length);
    const totalCount = adoption.reduce((sum, item) => sum + item.count, 0);
    expect(totalCount).toBe(10);

    const firstTheme = adoption[0];
    const toggledTier = toggleThemeTier(seed, firstTheme.themeId);
    expect(
      toggledTier.themeControls.find((c) => c.themeId === firstTheme.themeId)?.tier,
    ).toBe(firstTheme.tier === "pro" ? "free" : "pro");

    const toggledFeatured = toggleThemeFeatured(seed, firstTheme.themeId);
    expect(
      toggledFeatured.themeControls.find((c) => c.themeId === firstTheme.themeId)
        ?.featured,
    ).toBe(true);

    const purged = purgeEdgeCache(seed);
    expect(purged.edgeCacheHitRate).toBe(99.6);
    expect(purged.avgTtfbMs).toBe(34);
    expect(purged.lastPurgedAt).toContain("UTC");
  });
});
