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
  buildTenantPortfolioDocument,
  computeAdminKpis,
  computeThemeAdoption,
  filterTenants,
  PRO_MONTHLY_PRICE_USD,
} from "../src/schema/admin";

describe("Platform Owner Console — admin store & pure operations", () => {
  it("seeds 10 realistic professionals (including all 4 flagship personas) and 6 custom domains", () => {
    const seed = createSeedAdminState();
    expect(seed.tenants).toHaveLength(10);
    expect(seed.domains).toHaveLength(6);
    expect(seed.themeControls).toHaveLength(6);

    const flagshipIds = [
      "arif-rahman",
      "elena-vance",
      "nadia-karim",
      "marcus-thorne",
    ];
    for (const id of flagshipIds) {
      const tenant = findTenantById(seed, id);
      expect(tenant).toBeDefined();
      expect(tenant?.personaId).toBe(id);
    }
  });

  it("computes accurate initial KPI summary and updates MRR live when toggling tenant plans or suspension", () => {
    const seed = createSeedAdminState();
    const initial = computeAdminKpis(seed);

    expect(initial.totalPortfolios).toBe(10);
    expect(initial.activePortfolios).toBe(8);
    expect(initial.proSubscribers).toBe(6);
    expect(initial.mrrUsd).toBe(6 * PRO_MONTHLY_PRICE_USD);
    expect(initial.verifiedDomains).toBe(4);
    expect(initial.totalDomains).toBe(6);

    // Upgrade a Free published tenant -> MRR increases by $9
    const upgraded = toggleTenantPlan(seed, "claire-beaumont");
    const afterUpgrade = computeAdminKpis(upgraded);
    expect(afterUpgrade.proSubscribers).toBe(7);
    expect(afterUpgrade.mrrUsd).toBe(7 * PRO_MONTHLY_PRICE_USD);

    // Downgrade a Pro tenant -> MRR returns to baseline
    const downgraded = toggleTenantPlan(upgraded, "arif-rahman");
    const afterDowngrade = computeAdminKpis(downgraded);
    expect(afterDowngrade.proSubscribers).toBe(6);
    expect(afterDowngrade.mrrUsd).toBe(6 * PRO_MONTHLY_PRICE_USD);

    // Suspend a Pro published tenant -> excluded from active portfolios & active MRR
    const suspended = toggleTenantSuspended(seed, "elena-vance");
    const afterSuspend = computeAdminKpis(suspended);
    expect(afterSuspend.activePortfolios).toBe(7);
    expect(afterSuspend.proSubscribers).toBe(5);
    expect(afterSuspend.mrrUsd).toBe(5 * PRO_MONTHLY_PRICE_USD);

    // Restore suspended tenant -> counts return
    const restored = toggleTenantSuspended(suspended, "elena-vance");
    const afterRestore = computeAdminKpis(restored);
    expect(afterRestore.activePortfolios).toBe(8);
    expect(afterRestore.proSubscribers).toBe(6);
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

    const byDomain = filterTenants(tenants, {
      query: "takahashi-form.jp",
      plan: "pro",
      theme: "galleria",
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

    const broadsheetAll = filterTenants(tenants, {
      query: "",
      plan: "all",
      theme: "broadsheet",
      status: "all",
    });
    expect(broadsheetAll).toHaveLength(2);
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

  it("computes 6-theme adoption bars and toggles theme tier, featured flag, and edge cache purge", () => {
    const seed = createSeedAdminState();
    const adoption = computeThemeAdoption(seed.tenants, seed.themeControls);
    expect(adoption).toHaveLength(6);
    const totalCount = adoption.reduce((sum, item) => sum + item.count, 0);
    expect(totalCount).toBe(10);

    const toggledTier = toggleThemeTier(seed, "galleria");
    expect(
      toggledTier.themeControls.find((c) => c.themeId === "galleria")?.tier,
    ).toBe("free");

    const toggledFeatured = toggleThemeFeatured(seed, "monograph");
    expect(
      toggledFeatured.themeControls.find((c) => c.themeId === "monograph")
        ?.featured,
    ).toBe(true);

    const purged = purgeEdgeCache(seed);
    expect(purged.edgeCacheHitRate).toBe(99.6);
    expect(purged.avgTtfbMs).toBe(34);
    expect(purged.lastPurgedAt).toContain("UTC");
  });

  it("builds a complete valid PortfolioDocument for every seeded tenant (flagship and directory-only)", () => {
    const seed = createSeedAdminState();
    for (const tenant of seed.tenants) {
      const doc = buildTenantPortfolioDocument(tenant);
      expect(doc.identity.name).toBe(tenant.ownerName);
      expect(doc.themeId).toBe(tenant.themeId);
      expect(doc.plan).toBe(tenant.plan);
      expect(doc.work.length).toBeGreaterThanOrEqual(2);
      expect(doc.highlights.length).toBeGreaterThanOrEqual(3);
      expect(doc.contact.email).toContain("@");
      expect(doc.identity.monogramConfig.initials.length).toBeGreaterThanOrEqual(
        1,
      );
    }
  });
});
