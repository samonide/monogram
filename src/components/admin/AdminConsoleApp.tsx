import { useEffect, useMemo, useState } from "preact/hooks";
import {
  createSeedAdminState,
  localAdminRepository,
  purgeEdgeCache,
  toggleTenantPlan,
  toggleTenantSuspended,
  toggleThemeFeatured,
  toggleThemeTier,
  verifyDomainRecord,
} from "../../data/adminStore";
import {
  buildTenantPortfolioDocument,
  computeAdminKpis,
  computeThemeAdoption,
  filterTenants,
  type AdminPlatformState,
  type AdminTenantRecord,
  type TenantStatus,
} from "../../schema/admin";
import {
  renderMonogramSvgString,
  STUDIO_THEME_CATALOG,
  STUDIO_THEME_LIST,
  type StudioPlan,
  type StudioThemeId,
} from "../../schema/portfolio";
import { STUDIO_THEME_COMPONENTS } from "../../themes/studio";

type AdminTab = "tenants" | "domains" | "themes";

function statusTone(status: TenantStatus): { dot: string; text: string; label: string } {
  if (status === "published") {
    return { dot: "bg-emerald-500", text: "text-emerald-400", label: "Published" };
  }
  if (status === "draft") {
    return { dot: "bg-amber-500", text: "text-amber-400", label: "Draft" };
  }
  return { dot: "bg-red-500", text: "text-red-400", label: "Suspended" };
}

function dnsBadgeTone(status: "verified" | "pending" | "error"): string {
  if (status === "verified") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400";
  }
  if (status === "pending") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-400";
  }
  return "border-red-500/30 bg-red-500/10 text-red-400";
}

function sslBadgeTone(status: "active" | "provisioning" | "pending"): string {
  if (status === "active") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400";
  }
  if (status === "provisioning") {
    return "border-[#B88B4A]/40 bg-[#B88B4A]/10 text-[#B88B4A]";
  }
  return "border-white/15 bg-white/[0.04] text-white/55";
}

export function AdminConsoleApp() {
  const [state, setState] = useState<AdminPlatformState>(() => createSeedAdminState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("tenants");
  const [searchQuery, setSearchQuery] = useState("");
  const [planFilter, setPlanFilter] = useState<"all" | StudioPlan>("all");
  const [themeFilter, setThemeFilter] = useState<"all" | StudioThemeId>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | TenantStatus>("all");
  const [livePreviewTenant, setLivePreviewTenant] = useState<AdminTenantRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => setToast(msg);

  useEffect(() => {
    setState(localAdminRepository.load());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localAdminRepository.save(state);
  }, [state, hydrated]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!livePreviewTenant) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLivePreviewTenant(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [livePreviewTenant]);

  const kpis = useMemo(() => computeAdminKpis(state), [state]);
  const filteredTenants = useMemo(
    () =>
      filterTenants(state.tenants, {
        query: searchQuery,
        plan: planFilter,
        theme: themeFilter,
        status: statusFilter,
      }),
    [state.tenants, searchQuery, planFilter, themeFilter, statusFilter],
  );
  const themeAdoption = useMemo(
    () => computeThemeAdoption(state.tenants, state.themeControls),
    [state.tenants, state.themeControls],
  );

  const previewDoc = useMemo(
    () => (livePreviewTenant ? buildTenantPortfolioDocument(livePreviewTenant) : null),
    [livePreviewTenant],
  );
  const PreviewThemeComponent = previewDoc
    ? STUDIO_THEME_COMPONENTS[previewDoc.themeId]
    : null;

  const handleTogglePlan = (tenant: AdminTenantRecord) => {
    const nextPlan = tenant.plan === "pro" ? "Free" : "Pro";
    setState((prev) => toggleTenantPlan(prev, tenant.id));
    notify(`${tenant.ownerName} switched to ${nextPlan} — MRR updated`);
  };

  const handleToggleStatus = (tenant: AdminTenantRecord) => {
    const restoring = tenant.status === "suspended";
    setState((prev) => toggleTenantSuspended(prev, tenant.id));
    notify(
      restoring
        ? `Restored ${tenant.ownerName} to Published`
        : `Suspended ${tenant.ownerName}`,
    );
  };

  const handleVerifyDomain = (domainId: string, hostname: string) => {
    setState((prev) => verifyDomainRecord(prev, domainId));
    notify(`Verified DNS & provisioned SSL for ${hostname}`);
  };

  const handlePurgeEdge = () => {
    setState((prev) => purgeEdgeCache(prev));
    notify("Edge KV tenant cache purged across all regions");
  };

  const handleResetSeed = () => {
    const fresh = localAdminRepository.reset();
    setState(fresh);
    setSearchQuery("");
    setPlanFilter("all");
    setThemeFilter("all");
    setStatusFilter("all");
    notify("Owner console seed data restored");
  };

  return (
    <div class="min-h-screen bg-[#0A0B0E] text-[#F3F2EE]">
      {/* TOP BAR — 52px Linear/Vercel Obsidian Chrome */}
      <header class="sticky top-0 z-40 h-[52px] border-b border-white/[0.08] bg-[#0A0B0E]/95 backdrop-blur-md">
        <div class="mx-auto flex h-full max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: Brand Mark + 3-Surface Switcher + Demo Badge */}
          <div class="flex min-w-0 items-center gap-3">
            <a
              href="/"
              class="flex shrink-0 items-center gap-2 whitespace-nowrap text-[14px] font-semibold tracking-[-0.02em] text-[#F3F2EE]"
            >
              <span class="flex h-6 w-6 items-center justify-center rounded-[3px] border border-[#B88B4A]/45 bg-[#13151A] font-serif text-[13px] text-[#B88B4A]">
                M
              </span>
              <span>monogram.cv</span>
            </a>

            <div class="h-4 w-px bg-white/[0.08]" aria-hidden="true" />

            <nav
              aria-label="Workspace switcher"
              class="flex shrink-0 items-center rounded-[5px] border border-white/[0.08] bg-[#13151A] p-0.5 text-[11.5px]"
            >
              <a
                href="/"
                class="marketing-press whitespace-nowrap rounded-[4px] px-2.5 py-1 text-white/55 hover:text-[#F3F2EE]"
              >
                Landing
              </a>
              <a
                href="/studio"
                class="marketing-press whitespace-nowrap rounded-[4px] px-2.5 py-1 text-white/55 hover:text-[#F3F2EE]"
              >
                Studio
              </a>
              <a
                href="/admin"
                aria-current="page"
                class="marketing-press whitespace-nowrap rounded-[4px] bg-white/[0.1] px-2.5 py-1 font-medium text-[#F3F2EE]"
              >
                Owner
              </a>
            </nav>

            <span class="hidden shrink-0 rounded-[3px] border border-[#B88B4A]/35 bg-[#B88B4A]/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#B88B4A] lg:inline-block">
              Demo Mode · Local Store
            </span>
          </div>

          {/* Right: Quick Edge Purge & Reset Seed Controls */}
          <div class="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handlePurgeEdge}
              class="marketing-press whitespace-nowrap rounded-[4px] border border-white/[0.1] bg-[#13151A] px-3 py-1.5 text-[11.5px] font-medium text-white/80 hover:border-[#B88B4A]/50 hover:text-white"
            >
              Purge Edge Cache
            </button>
            <button
              type="button"
              onClick={handleResetSeed}
              class="marketing-press whitespace-nowrap rounded-[4px] border border-white/[0.08] bg-[#0A0B0E] px-3 py-1.5 text-[11.5px] text-white/60 hover:border-white/25 hover:text-white"
            >
              Reset Seed
            </button>
          </div>
        </div>
      </header>

      <main class="mx-auto max-w-[1400px] px-4 py-7 sm:px-6">
        {/* Console Title Header */}
        <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div class="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#B88B4A]">
              Platform Operations · Owner Console
            </div>
            <h1 class="mt-1.5 text-[24px] font-semibold tracking-[-0.025em] text-[#F3F2EE]">
              Tenant Directory, Custom Domains & Edge Controls
            </h1>
          </div>
          <div class="font-mono text-[11px] text-white/45 studio-tabular">
            Last edge purge: <span class="text-white/75">{state.lastPurgedAt}</span>
          </div>
        </div>

        {/* KPI STRIP — 4 Precision Hairline Cards */}
        <section
          aria-label="Platform key performance indicators"
          class="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          <div class="rounded-[6px] border border-white/[0.08] bg-[#13151A] p-4">
            <div class="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-white/50">
              <span>Active Portfolios</span>
              <span class="text-emerald-400">+2 / 7d</span>
            </div>
            <div class="mt-2.5 flex items-baseline gap-2 studio-tabular">
              <span
                data-testid="kpi-active-portfolios"
                class="font-mono text-[28px] font-medium leading-none text-[#F3F2EE]"
              >
                {kpis.activePortfolios}
              </span>
              <span class="font-mono text-[12px] text-white/45">
                / {kpis.totalPortfolios} total
              </span>
            </div>
            <div class="mt-2 text-[11.5px] text-white/45">
              Published dossiers served at edge
            </div>
          </div>

          <div class="rounded-[6px] border border-white/[0.08] bg-[#13151A] p-4">
            <div class="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-white/50">
              <span>Pro Subscribers · MRR</span>
              <span class="text-[#B88B4A]">$9/seat</span>
            </div>
            <div class="mt-2.5 flex items-baseline gap-2.5 studio-tabular">
              <span
                data-testid="kpi-mrr"
                class="font-mono text-[28px] font-medium leading-none text-[#F3F2EE]"
              >
                ${kpis.mrrUsd}
              </span>
              <span
                data-testid="kpi-pro-count"
                class="font-mono text-[12px] text-[#B88B4A]"
              >
                {kpis.proSubscribers} Pro active
              </span>
            </div>
            <div class="mt-2 text-[11.5px] text-white/45">
              Updates live on Free / Pro toggles
            </div>
          </div>

          <div class="rounded-[6px] border border-white/[0.08] bg-[#13151A] p-4">
            <div class="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-white/50">
              <span>Verified Custom Domains</span>
              <span class="text-white/55">TLS 1.3</span>
            </div>
            <div class="mt-2.5 flex items-baseline gap-2 studio-tabular">
              <span
                data-testid="kpi-verified-domains"
                class="font-mono text-[28px] font-medium leading-none text-[#F3F2EE]"
              >
                {kpis.verifiedDomains}
              </span>
              <span class="font-mono text-[12px] text-white/45">
                / {kpis.totalDomains} queued
              </span>
            </div>
            <div class="mt-2 text-[11.5px] text-white/45">
              CNAME + automatic SSL issuance
            </div>
          </div>

          <div class="rounded-[6px] border border-white/[0.08] bg-[#13151A] p-4">
            <div class="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-white/50">
              <span>Edge Cache Hit · TTFB</span>
              <span class="text-emerald-400">Nominal</span>
            </div>
            <div class="mt-2.5 flex items-baseline gap-2.5 studio-tabular">
              <span class="font-mono text-[28px] font-medium leading-none text-[#F3F2EE]">
                {kpis.edgeCacheHitRate}%
              </span>
              <span class="font-mono text-[12px] text-white/55">
                {kpis.avgTtfbMs}ms avg
              </span>
            </div>
            <div class="mt-2 text-[11.5px] text-white/45">
              Global KV tenant resolution
            </div>
          </div>
        </section>

        {/* WORKSPACE NAVIGATION TABS */}
        <div
          role="tablist"
          aria-label="Owner console sections"
          class="mt-7 flex items-center gap-1 overflow-x-auto border-b border-white/[0.08]"
        >
          {(
            [
              { id: "tenants", label: "Tenants & Portfolios", count: state.tenants.length },
              { id: "domains", label: "Custom Domains & DNS Queue", count: state.domains.length },
              { id: "themes", label: "Theme & Platform Controls", count: STUDIO_THEME_LIST.length },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                class={`marketing-press relative flex shrink-0 items-center gap-2 whitespace-nowrap px-4 py-3 text-[12.5px] font-medium transition-colors ${
                  active ? "text-[#F3F2EE]" : "text-white/50 hover:text-white/85"
                }`}
              >
                <span>{tab.label}</span>
                <span class="font-mono text-[10.5px] text-white/40 studio-tabular">
                  {tab.count}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    class="absolute right-0 bottom-0 left-0 h-[2px] bg-[#B88B4A]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: TENANTS & PORTFOLIOS DIRECTORY */}
        {activeTab === "tenants" && (
          <section class="mt-5" aria-label="Tenant and portfolio directory">
            {/* Search & Filter Toolbar */}
            <div class="flex flex-col justify-between gap-3 rounded-t-[6px] border border-b-0 border-white/[0.08] bg-[#13151A] p-3.5 lg:flex-row lg:items-center">
              <div class="flex flex-1 flex-wrap items-center gap-2.5">
                <label class="sr-only" for="admin-tenant-search">
                  Search tenants
                </label>
                <input
                  id="admin-tenant-search"
                  type="search"
                  value={searchQuery}
                  onInput={(e) => setSearchQuery((e.currentTarget as HTMLInputElement).value)}
                  placeholder="Search owner, subdomain, custom domain, role..."
                  class="w-full rounded-[4px] border border-white/[0.09] bg-[#0A0B0E] px-3 py-1.5 text-[12.5px] text-[#F3F2EE] placeholder:text-white/35 focus:border-[#B88B4A]/65 focus:outline-none sm:w-[290px]"
                />

                <label class="sr-only" for="admin-plan-filter">Filter by plan</label>
                <select
                  id="admin-plan-filter"
                  value={planFilter}
                  onChange={(e) =>
                    setPlanFilter((e.currentTarget as HTMLSelectElement).value as "all" | StudioPlan)
                  }
                  class="rounded-[4px] border border-white/[0.09] bg-[#0A0B0E] px-2.5 py-1.5 text-[12px] text-[#F3F2EE] focus:border-[#B88B4A]/65 focus:outline-none"
                >
                  <option value="all">Plan: All</option>
                  <option value="pro">Plan: Pro</option>
                  <option value="free">Plan: Free</option>
                </select>

                <label class="sr-only" for="admin-theme-filter">Filter by theme</label>
                <select
                  id="admin-theme-filter"
                  value={themeFilter}
                  onChange={(e) =>
                    setThemeFilter(
                      (e.currentTarget as HTMLSelectElement).value as "all" | StudioThemeId,
                    )
                  }
                  class="rounded-[4px] border border-white/[0.09] bg-[#0A0B0E] px-2.5 py-1.5 text-[12px] text-[#F3F2EE] focus:border-[#B88B4A]/65 focus:outline-none"
                >
                  <option value="all">Theme: All (6)</option>
                  {STUDIO_THEME_LIST.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>

                <label class="sr-only" for="admin-status-filter">Filter by status</label>
                <select
                  id="admin-status-filter"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      (e.currentTarget as HTMLSelectElement).value as "all" | TenantStatus,
                    )
                  }
                  class="rounded-[4px] border border-white/[0.09] bg-[#0A0B0E] px-2.5 py-1.5 text-[12px] text-[#F3F2EE] focus:border-[#B88B4A]/65 focus:outline-none"
                >
                  <option value="all">Status: All</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>

              <div class="font-mono text-[11px] text-white/45 studio-tabular">
                Showing <span class="text-white/85">{filteredTenants.length}</span> of{" "}
                {state.tenants.length} tenants
              </div>
            </div>

            {/* Precision Data Table */}
            <div class="overflow-x-auto rounded-b-[6px] border border-white/[0.08] bg-[#13151A]">
              {filteredTenants.length === 0 ? (
                <div class="px-6 py-14 text-center">
                  <div class="text-[14px] font-medium text-[#F3F2EE]">
                    No portfolios match the active filter criteria.
                  </div>
                  <p class="mt-1 text-[12.5px] text-white/50">
                    Clear search or adjust plan, theme, and status filters to inspect all tenants.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setPlanFilter("all");
                      setThemeFilter("all");
                      setStatusFilter("all");
                    }}
                    class="marketing-press mt-4 rounded-[4px] border border-white/15 bg-[#0A0B0E] px-3.5 py-1.5 text-[12px] text-[#F3F2EE] hover:border-[#B88B4A]/60"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <table class="w-full min-w-[1040px] border-collapse text-left">
                  <thead>
                    <tr class="border-b border-white/[0.08] bg-[#0E1015] font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">
                      <th class="py-3 pl-4 pr-2.5 font-medium">Owner</th>
                      <th class="px-2.5 py-3 font-medium">Domain</th>
                      <th class="px-2.5 py-3 font-medium">Role</th>
                      <th class="px-2.5 py-3 font-medium">Theme</th>
                      <th class="px-2.5 py-3 font-medium">Plan</th>
                      <th class="px-2.5 py-3 font-medium">Status</th>
                      <th class="px-2.5 py-3 font-medium">Updated</th>
                      <th class="py-3 pl-2.5 pr-4 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-white/[0.06] text-[12.5px]">
                    {filteredTenants.map((tenant) => {
                      const st = statusTone(tenant.status);
                      const themeMeta = STUDIO_THEME_CATALOG[tenant.themeId];
                      const monogramSvg = renderMonogramSvgString(
                        {
                          initials: tenant.monogramInitials,
                          frame: "square",
                          weight: "regular",
                          finish: tenant.plan === "pro" ? "brass" : "obsidian",
                        },
                        themeMeta.defaultAccent,
                        28,
                      );

                      return (
                        <tr
                          key={tenant.id}
                          data-tenant-row={tenant.id}
                          class="transition-colors hover:bg-white/[0.025]"
                        >
                          <td class="py-3 pl-4 pr-2.5">
                            <div class="flex items-center gap-2.5">
                              <div
                                class="h-7 w-7 shrink-0"
                                aria-hidden="true"
                                dangerouslySetInnerHTML={{ __html: monogramSvg }}
                              />
                              <div class="min-w-0 max-w-[180px]">
                                <div class="truncate font-medium text-[#F3F2EE]">
                                  {tenant.ownerName}
                                </div>
                                <div class="truncate font-mono text-[10.5px] text-white/45">
                                  {tenant.email}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td class="px-2.5 py-3 font-mono text-[11px]">
                            <div class="whitespace-nowrap text-white/80">
                              {tenant.slug}.monogram.cv
                            </div>
                            {tenant.customDomain ? (
                              <div class="mt-0.5 whitespace-nowrap text-[10.5px] text-[#B88B4A]">
                                {tenant.customDomain}
                              </div>
                            ) : (
                              <div class="mt-0.5 text-[10.5px] text-white/30">
                                Subdomain only
                              </div>
                            )}
                          </td>

                          <td class="px-2.5 py-3 text-[12px] text-white/75">
                            <div class="leading-snug">{tenant.role}</div>
                            <div class="text-[11px] text-white/40">{tenant.location}</div>
                          </td>

                          <td class="px-2.5 py-3">
                            <span class="inline-flex items-center rounded-[3px] border border-white/[0.1] bg-[#0A0B0E] px-2 py-0.5 font-mono text-[10.5px] text-white/80">
                              {themeMeta.name}
                            </span>
                          </td>

                          <td class="px-2.5 py-3">
                            <span
                              class={`inline-flex items-center rounded-[3px] border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.11em] ${
                                tenant.plan === "pro"
                                  ? "border-[#B88B4A]/45 bg-[#B88B4A]/12 text-[#B88B4A]"
                                  : "border-white/12 bg-white/[0.03] text-white/55"
                              }`}
                            >
                              {tenant.plan}
                            </span>
                          </td>

                          <td class="px-2.5 py-3">
                            <span class={`inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] ${st.text}`}>
                              <span
                                class={`h-1.5 w-1.5 rounded-full ${st.dot}`}
                                aria-hidden="true"
                              />
                              <span>{st.label}</span>
                            </span>
                          </td>

                          <td class="whitespace-nowrap px-2.5 py-3 font-mono text-[11px] text-white/50 studio-tabular">
                            {tenant.updatedAt}
                          </td>

                          <td class="py-3 pl-2.5 pr-4 text-right">
                            <div class="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setLivePreviewTenant(tenant)}
                                class="marketing-press whitespace-nowrap rounded-[3px] border border-white/[0.1] bg-[#0A0B0E] px-2 py-1 text-[11px] text-white/80 hover:border-white/30 hover:text-white"
                              >
                                Open Live Site
                              </button>
                              <a
                                href={`/studio?tenant=${encodeURIComponent(tenant.id)}`}
                                class="marketing-press whitespace-nowrap rounded-[3px] border border-white/[0.1] bg-[#0A0B0E] px-2 py-1 text-[11px] text-white/80 hover:border-[#B88B4A]/55 hover:text-[#B88B4A]"
                              >
                                Impersonate
                              </a>
                              <button
                                type="button"
                                onClick={() => handleTogglePlan(tenant)}
                                class="marketing-press whitespace-nowrap rounded-[3px] border border-[#B88B4A]/35 bg-[#B88B4A]/10 px-2 py-1 font-mono text-[10.5px] text-[#B88B4A] hover:border-[#B88B4A] hover:bg-[#B88B4A]/20"
                              >
                                {tenant.plan === "pro" ? "Set Free" : "Set Pro"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(tenant)}
                                class={`marketing-press whitespace-nowrap rounded-[3px] border px-2 py-1 text-[11px] ${
                                  tenant.status === "suspended"
                                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-400 hover:border-emerald-400"
                                    : "border-white/[0.08] bg-[#0A0B0E] text-white/55 hover:border-red-400/50 hover:text-red-300"
                                }`}
                              >
                                {tenant.status === "suspended" ? "Restore" : "Suspend"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        )}

        {/* TAB 2: CUSTOM DOMAINS & DNS QUEUE */}
        {activeTab === "domains" && (
          <section class="mt-5" aria-label="Custom domains and DNS verification queue">
            <div class="overflow-x-auto rounded-[6px] border border-white/[0.08] bg-[#13151A]">
              <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3.5">
                <div>
                  <h2 class="text-[13.5px] font-semibold text-[#F3F2EE]">
                    Custom Hostnames & TLS Issuance Queue
                  </h2>
                  <p class="mt-0.5 text-[12px] text-white/50">
                    Cloudflare for SaaS custom hostnames pointing via CNAME to{" "}
                    <span class="font-mono text-white/75">edge.monogram.cv</span>.
                  </p>
                </div>
                <span class="font-mono text-[11px] text-white/50 studio-tabular">
                  {kpis.verifiedDomains} verified · {kpis.totalDomains - kpis.verifiedDomains}{" "}
                  pending
                </span>
              </div>

              <table class="w-full min-w-[900px] border-collapse text-left">
                <thead>
                  <tr class="border-b border-white/[0.08] bg-[#0E1015] font-mono text-[10px] uppercase tracking-[0.13em] text-white/45">
                    <th class="px-4 py-3 font-medium">Custom Hostname</th>
                    <th class="px-4 py-3 font-medium">Owner</th>
                    <th class="px-4 py-3 font-medium">CNAME</th>
                    <th class="px-4 py-3 font-medium">TXT Proof</th>
                    <th class="px-4 py-3 font-medium">SSL Certificate</th>
                    <th class="px-4 py-3 font-medium">Checked</th>
                    <th class="px-4 py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-white/[0.06] text-[12.5px]">
                  {state.domains.map((dom) => (
                    <tr
                      key={dom.id}
                      data-domain-row={dom.id}
                      class="transition-colors hover:bg-white/[0.025]"
                    >
                      <td class="px-4 py-3.5 font-mono text-[12px]">
                        <div class="font-medium text-[#F3F2EE]">{dom.hostname}</div>
                        <div class="mt-0.5 text-[10.5px] text-white/40">
                          → {dom.cnameTarget} ({dom.subdomain})
                        </div>
                      </td>
                      <td class="px-4 py-3.5 text-white/80">{dom.ownerName}</td>
                      <td class="px-4 py-3.5">
                        <span
                          class={`inline-flex rounded-[3px] border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${dnsBadgeTone(
                            dom.cnameStatus,
                          )}`}
                        >
                          {dom.cnameStatus}
                        </span>
                      </td>
                      <td class="px-4 py-3.5">
                        <span
                          class={`inline-flex rounded-[3px] border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${dnsBadgeTone(
                            dom.txtStatus,
                          )}`}
                        >
                          {dom.txtStatus}
                        </span>
                      </td>
                      <td class="px-4 py-3.5">
                        <span
                          class={`inline-flex rounded-[3px] border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${sslBadgeTone(
                            dom.sslStatus,
                          )}`}
                        >
                          SSL {dom.sslStatus}
                        </span>
                      </td>
                      <td class="px-4 py-3.5 font-mono text-[11px] text-white/45 studio-tabular">
                        {dom.lastCheckedAt}
                      </td>
                      <td class="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleVerifyDomain(dom.id, dom.hostname)}
                          class={`marketing-press whitespace-nowrap rounded-[3px] border px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.09em] ${
                            dom.cnameStatus === "verified" && dom.sslStatus === "active"
                              ? "border-white/[0.1] bg-[#0A0B0E] text-white/65 hover:border-white/30 hover:text-white"
                              : "border-[#B88B4A]/50 bg-[#B88B4A]/12 text-[#B88B4A] hover:border-[#B88B4A] hover:bg-[#B88B4A]/20"
                          }`}
                        >
                          {dom.cnameStatus === "verified" && dom.sslStatus === "active"
                            ? "Re-check"
                            : "Verify DNS"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: THEME & PLATFORM CONTROLS */}
        {activeTab === "themes" && (
          <section
            class="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12"
            aria-label="Theme adoption and platform controls"
          >
            {/* Theme Adoption Breakdown & Tier/Featured Switches (8 cols) */}
            <div class="rounded-[6px] border border-white/[0.08] bg-[#13151A] lg:col-span-8">
              <div class="border-b border-white/[0.08] px-5 py-4">
                <h2 class="text-[13.5px] font-semibold text-[#F3F2EE]">
                  Theme Adoption & Edition Controls
                </h2>
                <p class="mt-0.5 text-[12px] text-white/50">
                  Live distribution across all 6 themes. Adjust Free/Pro tier gating or landing page featured status.
                </p>
              </div>

              <div class="divide-y divide-white/[0.06]">
                {themeAdoption.map((item) => (
                  <div
                    key={item.themeId}
                    data-theme-control={item.themeId}
                    class="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div class="min-w-0 flex-1">
                      <div class="flex items-baseline justify-between gap-3">
                        <div class="flex items-baseline gap-2.5">
                          <span class="text-[13.5px] font-medium text-[#F3F2EE]">
                            {item.name}
                          </span>
                          <span class="text-[11.5px] text-white/45">{item.subtitle}</span>
                        </div>
                        <span class="font-mono text-[11px] text-white/70 studio-tabular">
                          {item.count} {item.count === 1 ? "site" : "sites"} ({item.sharePct}%)
                        </span>
                      </div>

                      {/* Horizontal Tabular Adoption Bar */}
                      <div class="mt-2.5 h-[4px] w-full overflow-hidden bg-white/[0.07]">
                        <div
                          class="h-full transition-all duration-200"
                          style={{
                            width: `${Math.max(4, item.sharePct)}%`,
                            backgroundColor: item.tier === "pro" ? "#B88B4A" : "#E5E3DD",
                          }}
                        />
                      </div>
                    </div>

                    <div class="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = item.tier === "pro" ? "Free" : "Pro";
                          setState((prev) => toggleThemeTier(prev, item.themeId));
                          notify(`${item.name} tier set to ${next}`);
                        }}
                        class={`marketing-press whitespace-nowrap rounded-[3px] border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.11em] ${
                          item.tier === "pro"
                            ? "border-[#B88B4A]/45 bg-[#B88B4A]/12 text-[#B88B4A]"
                            : "border-white/15 bg-[#0A0B0E] text-white/70"
                        }`}
                      >
                        Tier: {item.tier}
                      </button>

                      <button
                        type="button"
                        aria-pressed={item.featured}
                        onClick={() => {
                          setState((prev) => toggleThemeFeatured(prev, item.themeId));
                          notify(
                            item.featured
                              ? `Removed ${item.name} from Featured`
                              : `Marked ${item.name} as Featured`,
                          );
                        }}
                        class={`marketing-press whitespace-nowrap rounded-[3px] border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.11em] ${
                          item.featured
                            ? "border-white/35 bg-white/12 text-[#F3F2EE]"
                            : "border-white/[0.08] bg-[#0A0B0E] text-white/45 hover:text-white/80"
                        }`}
                      >
                        {item.featured ? "Featured" : "Standard"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Platform Operations Panel (4 cols) */}
            <div class="flex flex-col gap-4 lg:col-span-4">
              <div class="rounded-[6px] border border-white/[0.08] bg-[#13151A] p-5">
                <div class="font-mono text-[10px] uppercase tracking-[0.14em] text-[#B88B4A]">
                  Edge Cache & KV Store
                </div>
                <h3 class="mt-1.5 text-[15px] font-semibold text-[#F3F2EE]">
                  Global Tenant Cache Operations
                </h3>
                <p class="mt-1.5 text-[12.5px] leading-[1.6] text-white/55">
                  Invalidate compiled portfolio responses across Cloudflare KV regions after schema or theme deployments.
                </p>

                <dl class="mt-4 space-y-2 border-y border-white/[0.08] py-3 font-mono text-[11px] studio-tabular">
                  <div class="flex justify-between">
                    <dt class="text-white/45">Hit Ratio</dt>
                    <dd class="text-emerald-400">{state.edgeCacheHitRate}%</dd>
                  </div>
                  <div class="flex justify-between">
                    <dt class="text-white/45">Median TTFB</dt>
                    <dd class="text-white/85">{state.avgTtfbMs}ms</dd>
                  </div>
                  <div class="flex justify-between">
                    <dt class="text-white/45">Last Purged</dt>
                    <dd class="text-white/75">{state.lastPurgedAt}</dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={handlePurgeEdge}
                  class="marketing-press mt-4 w-full rounded-[4px] bg-[#B88B4A] px-4 py-2 text-[11.5px] font-semibold uppercase tracking-[0.11em] text-[#0A0B0E] hover:bg-[#CCA160]"
                >
                  Purge Edge Cache
                </button>
              </div>

              <div class="rounded-[6px] border border-white/[0.08] bg-[#13151A] p-5">
                <div class="font-mono text-[10px] uppercase tracking-[0.14em] text-white/50">
                  Demo Repository Boundary
                </div>
                <h3 class="mt-1.5 text-[15px] font-semibold text-[#F3F2EE]">
                  Reset Local Demo Seed
                </h3>
                <p class="mt-1.5 text-[12.5px] leading-[1.6] text-white/55">
                  Restore all 10 seeded professionals, 6 custom domain verification states, and default theme controls in local storage.
                </p>
                <button
                  type="button"
                  onClick={handleResetSeed}
                  class="marketing-press mt-4 w-full rounded-[4px] border border-white/[0.12] bg-[#0A0B0E] px-4 py-2 text-[11.5px] font-medium uppercase tracking-[0.11em] text-white/80 hover:border-white/30 hover:text-white"
                >
                  Reset Demo Seed
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* FULLSCREEN LIVE TENANT SITE OVERLAY ("Open Live Site") */}
      {livePreviewTenant && previewDoc && PreviewThemeComponent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Live site preview for ${livePreviewTenant.ownerName}`}
          class="studio-sheet-in fixed inset-0 z-50 flex flex-col bg-[#090A0D]"
        >
          <div class="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-white/[0.09] bg-[#0A0B0E] px-5">
            <div class="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setLivePreviewTenant(null)}
                class="marketing-press whitespace-nowrap rounded-[4px] border border-white/15 bg-[#13151A] px-3 py-1 font-mono text-[11px] text-[#F3F2EE] hover:border-[#B88B4A]/60"
              >
                ← Return to Owner Console (/admin)
              </button>
              <span class="hidden truncate font-mono text-[11px] text-white/55 sm:inline">
                {livePreviewTenant.customDomain ?? `${livePreviewTenant.slug}.monogram.cv`} ·{" "}
                {STUDIO_THEME_CATALOG[livePreviewTenant.themeId].name}
              </span>
            </div>

            <div class="flex shrink-0 items-center gap-2">
              <a
                href={`/studio?tenant=${encodeURIComponent(livePreviewTenant.id)}`}
                class="marketing-press whitespace-nowrap rounded-[4px] bg-[#B88B4A] px-3 py-1 text-[11px] font-semibold text-[#0A0B0E] hover:bg-[#CCA160]"
              >
                Impersonate in Studio →
              </a>
              <button
                type="button"
                onClick={() => setLivePreviewTenant(null)}
                class="marketing-press whitespace-nowrap rounded-[4px] border border-white/15 px-2.5 py-1 font-mono text-[11px] text-white/75 hover:border-white/35 hover:text-white"
              >
                Esc
              </button>
            </div>
          </div>

          <div class="studio-scroll flex-1 overflow-y-auto">
            <PreviewThemeComponent doc={previewDoc} viewportMode="desktop" />
          </div>
        </div>
      )}

      {/* Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          class="studio-popover-in fixed right-5 bottom-5 z-50 flex items-center gap-2.5 rounded-[6px] border border-white/15 bg-[#13151A] px-4 py-2.5 text-[12px] text-[#F3F2EE]"
        >
          <span class="h-1.5 w-1.5 rounded-full bg-[#B88B4A]" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default AdminConsoleApp;
