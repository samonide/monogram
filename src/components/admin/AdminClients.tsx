import { useMemo, useState } from "preact/hooks";
import type {
  AdminClientRecord,
  AdminDashboardData,
  AdminSiteState,
  AdminSignInState,
} from "../../lib/admin/dashboard";
import { filterAdminClients } from "../../lib/admin/dashboard";
import type { Plan } from "../../lib/schema/portfolio";
import { AdminClientDrawer } from "./AdminClientDrawer";
import { AdminIcon } from "./AdminIcon";
import { downloadClientCsv, formatDate } from "./admin-format";
import {
  planLabel,
  siteStateLabel,
  siteStateTone,
} from "./admin-labels";

interface Props {
  dashboard: AdminDashboardData;
}

export function AdminClients({ dashboard }: Props) {
  const [query, setQuery] = useState("");
  const [plan, setPlan] = useState<"all" | Plan>("all");
  const [site, setSite] = useState<"all" | AdminSiteState>("all");
  const [signIn, setSignIn] = useState<"all" | AdminSignInState>("all");
  const [selected, setSelected] = useState<AdminClientRecord | null>(null);

  const filtered = useMemo(
    () => filterAdminClients(dashboard.clients, { query, plan, site, signIn }),
    [dashboard.clients, query, plan, site, signIn],
  );
  const hasFilters = Boolean(query.trim()) || plan !== "all" || site !== "all" || signIn !== "all";
  const clearFilters = () => {
    setQuery("");
    setPlan("all");
    setSite("all");
    setSignIn("all");
  };

  return (
    <div class="ad-view">
      <div class="ad-view-head">
        <div>
          <p class="ad-eyebrow">Clients</p>
          <h1 class="ad-title">Every account,<br class="hidden sm:block" /> in one ledger.</h1>
          <p class="ad-lede">Search the client base, check plan and publishing state, and open a record for billing and site details.</p>
        </div>
        <button
          type="button"
          class="ad-btn ad-btn--primary"
          disabled={filtered.length === 0}
          onClick={() => downloadClientCsv(filtered, dashboard.generatedAt)}
        >
          Export CSV
        </button>
      </div>

      <section class="ad-card ad-toolbar-card" aria-label="Filter clients">
        <div class="ad-toolbar">
          <label class="ad-filter ad-filter--search">
            <span class="ad-filter__label">Search</span>
            <span class="ad-search-field">
              <AdminIcon name="search" />
              <input
                type="search"
                value={query}
                onInput={(event) => setQuery((event.currentTarget as HTMLInputElement).value)}
                placeholder="Name, email, handle, domain…"
              />
            </span>
          </label>

          <label class="ad-filter">
            <span class="ad-filter__label">Plan</span>
            <select value={plan} onChange={(event) => setPlan((event.currentTarget as HTMLSelectElement).value as "all" | Plan)}>
              <option value="all">All plans</option>
              <option value="pro">Pro</option>
              <option value="free">Free</option>
            </select>
          </label>

          <label class="ad-filter">
            <span class="ad-filter__label">Site state</span>
            <select value={site} onChange={(event) => setSite((event.currentTarget as HTMLSelectElement).value as "all" | AdminSiteState)}>
              <option value="all">All sites</option>
              <option value="live">Live</option>
              <option value="draft">Draft</option>
              <option value="none">No site</option>
            </select>
          </label>

          <label class="ad-filter">
            <span class="ad-filter__label">Sign-in</span>
            <select value={signIn} onChange={(event) => setSignIn((event.currentTarget as HTMLSelectElement).value as "all" | AdminSignInState)}>
              <option value="all">All accounts</option>
              <option value="ready">Password set</option>
              <option value="reset">Needs reset</option>
            </select>
          </label>
        </div>
        <div class="ad-toolbar-meta" aria-live="polite">
          <span>
            Showing <strong>{filtered.length}</strong> of {dashboard.clients.length} clients
          </span>
          {hasFilters && (
            <button type="button" class="ad-link-btn" onClick={clearFilters}>Clear filters</button>
          )}
        </div>
      </section>

      {filtered.length === 0 ? (
        <section class="ad-card ad-empty">
          <p class="ad-empty__title">{dashboard.clients.length === 0 ? "No clients yet" : "No clients match those filters"}</p>
          <p class="ad-empty__copy">
            {dashboard.clients.length === 0
              ? "New sign-ups will appear here as soon as someone creates an account."
              : "Adjust the search or clear the filters to see the full client base."}
          </p>
          {dashboard.clients.length > 0 && (
            <button type="button" class="ad-btn ad-btn--secondary" onClick={clearFilters}>Clear filters</button>
          )}
        </section>
      ) : (
        <>
          <section class="ad-card ad-desktop-only" aria-label="Client ledger">
            <div class="ad-table-wrap">
              <table class="ad-table">
                <caption class="sr-only">Monogram clients, newest first.</caption>
                <thead>
                  <tr>
                    <th scope="col">Client</th>
                    <th scope="col">Plan</th>
                    <th scope="col">Site</th>
                    <th scope="col">Custom domain</th>
                    <th scope="col">Joined</th>
                    <th scope="col"><span class="sr-only">Open record</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((client) => (
                    <tr key={client.id}>
                      <td>
                        <button type="button" class="ad-client-cell" onClick={() => setSelected(client)}>
                          <span class="ad-avatar" aria-hidden="true">{client.initials}</span>
                          <span class="min-w-0 text-left">
                            <span class="ad-client-name">{client.displayName}</span>
                            <span class="ad-client-email">{client.email}</span>
                          </span>
                        </button>
                      </td>
                      <td>
                        <span class={`ad-chip ad-chip--${client.plan === "pro" ? "accent" : "neutral"}`}>{planLabel(client.plan)}</span>
                      </td>
                      <td>
                        <span class={`ad-chip ad-chip--${siteStateTone(client.siteState)}`}>{siteStateLabel(client.siteState)}</span>
                        {client.portfolio && <span class="ad-cell-meta">/{client.portfolio.slug}</span>}
                      </td>
                      <td>
                        {client.domain ? (
                          <span class="ad-domain-cell">{client.domain.hostname}</span>
                        ) : (
                          <span class="ad-muted">—</span>
                        )}
                      </td>
                      <td class="ad-mono">{formatDate(client.createdAt)}</td>
                      <td class="ad-row-action">
                        <button type="button" class="ad-row-open" onClick={() => setSelected(client)} aria-label={`Open ${client.displayName}`}>
                          <span aria-hidden="true">→</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <ul class="ad-mobile-only ad-mobile-list" aria-label="Client ledger">
            {filtered.map((client) => (
              <li key={client.id}>
                <button type="button" class="ad-card ad-mobile-row" onClick={() => setSelected(client)}>
                  <span class="ad-mobile-row__top">
                    <span class="ad-avatar" aria-hidden="true">{client.initials}</span>
                    <span class="min-w-0 flex-1 text-left">
                      <span class="ad-client-name">{client.displayName}</span>
                      <span class="ad-client-email">{client.email}</span>
                    </span>
                    <span class={`ad-chip ad-chip--${siteStateTone(client.siteState)}`}>{siteStateLabel(client.siteState)}</span>
                  </span>
                  <span class="ad-mobile-row__meta">
                    <span>{planLabel(client.plan)}</span>
                    <span>{client.portfolio ? `/${client.portfolio.slug}` : "No site"}</span>
                    <span>{formatDate(client.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {selected && (
        <AdminClientDrawer
          client={selected}
          appHost={dashboard.appHost}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
