import type { AdminDashboardData } from "../../lib/admin/dashboard";
import { AdminIcon } from "./AdminIcon";
import { formatDate, siteUrlFor } from "./admin-format";
import {
  domainStatusLabel,
  domainStatusTone,
  planLabel,
  sslLabel,
  sslTone,
  siteStateLabel,
  siteStateTone,
} from "./admin-labels";

interface Props {
  dashboard: AdminDashboardData;
}

export function AdminOperations({ dashboard }: Props) {
  const sites = dashboard.clients.filter((client) => client.portfolio);

  return (
    <div class="ad-view">
      <div class="ad-view-head">
        <div>
          <p class="ad-eyebrow">Sites &amp; domains</p>
          <h1 class="ad-title">What is live,<br class="hidden sm:block" /> and what still needs a look.</h1>
          <p class="ad-lede">A read-only index of portfolios and custom-domain state across the platform.</p>
        </div>
      </div>

      <section class="ad-kpis ad-kpis--compact" aria-label="Site and domain summary">
        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top"><span class="ad-kpi__label">Published sites</span></div>
          <p class="ad-kpi__value">{dashboard.kpis.liveSites}</p>
          <p class="ad-kpi__sub">of {dashboard.kpis.totalSites} portfolios</p>
        </article>
        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top"><span class="ad-kpi__label">Verified domains</span></div>
          <p class="ad-kpi__value">{dashboard.kpis.verifiedDomains}</p>
          <p class="ad-kpi__sub">of {dashboard.kpis.totalDomains} saved domains</p>
        </article>
        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top"><span class="ad-kpi__label">Pro sites</span></div>
          <p class="ad-kpi__value">{dashboard.clients.filter((client) => client.plan === "pro" && client.portfolio).length}</p>
          <p class="ad-kpi__sub">Portfolios on the Pro plan</p>
        </article>
        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top"><span class="ad-kpi__label">Total inquiries</span></div>
          <p class="ad-kpi__value">{dashboard.kpis.totalInquiries}</p>
          <p class="ad-kpi__sub">{dashboard.kpis.unreadInquiries} still unread</p>
        </article>
      </section>

      <section class="ad-card" aria-labelledby="sites-heading">
        <div class="ad-card-head">
          <div>
            <p class="ad-card-kicker">Portfolios</p>
            <h2 id="sites-heading" class="ad-card-title">Site index</h2>
          </div>
          <span class="ad-card-note">{sites.length} sites</span>
        </div>
        {sites.length === 0 ? (
          <div class="ad-inline-empty">No portfolios have been created yet.</div>
        ) : (
          <>
            <div class="ad-table-wrap ad-desktop-only">
              <table class="ad-table">
                <caption class="sr-only">Portfolio sites and their state.</caption>
                <thead>
                  <tr>
                    <th scope="col">Site</th>
                    <th scope="col">Theme</th>
                    <th scope="col">State</th>
                    <th scope="col">Domain</th>
                    <th scope="col">Updated</th>
                    <th scope="col"><span class="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody>
                  {sites.map((client) => {
                    const portfolio = client.portfolio!;
                    const url = siteUrlFor(client, dashboard.appHost);
                    return (
                      <tr key={client.id}>
                        <td>
                          <span class="ad-client-name">{client.displayName}</span>
                          <span class="ad-client-email">/p/{portfolio.slug}</span>
                        </td>
                        <td>{portfolio.themeName}</td>
                        <td><span class={`ad-chip ad-chip--${siteStateTone(client.siteState)}`}>{siteStateLabel(client.siteState)}</span></td>
                        <td>{client.domain ? <span class="ad-domain-cell">{client.domain.hostname}</span> : <span class="ad-muted">—</span>}</td>
                        <td class="ad-mono">{formatDate(portfolio.updatedAt)}</td>
                        <td class="ad-row-action">
                          {url ? (
                            <a href={url} target="_blank" rel="noreferrer" class="ad-icon-btn" aria-label={`Open ${client.displayName}'s site`}>
                              <AdminIcon name="external" />
                            </a>
                          ) : (
                            <span class="ad-muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ul class="ad-mobile-only ad-mobile-list" aria-label="Portfolio sites">
              {sites.map((client) => {
                const portfolio = client.portfolio!;
                const url = siteUrlFor(client, dashboard.appHost);
                return (
                  <li key={client.id}>
                    <article class="ad-card ad-mobile-row ad-mobile-row--static">
                      <span class="ad-mobile-row__top">
                        <span class="min-w-0 flex-1">
                          <span class="ad-client-name">{client.displayName}</span>
                          <span class="ad-client-email">/p/{portfolio.slug}</span>
                        </span>
                        <span class={`ad-chip ad-chip--${siteStateTone(client.siteState)}`}>{siteStateLabel(client.siteState)}</span>
                      </span>
                      <span class="ad-mobile-row__meta">
                        <span>{portfolio.themeName}</span>
                        <span>{client.domain?.hostname ?? "App host"}</span>
                        <span>{planLabel(client.plan)}</span>
                      </span>
                      {url && (
                        <a href={url} target="_blank" rel="noreferrer" class="ad-link-btn">
                          Open site <AdminIcon name="external" class="h-3.5 w-3.5" />
                        </a>
                      )}
                    </article>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section class="ad-card" aria-labelledby="domains-heading">
        <div class="ad-card-head">
          <div>
            <p class="ad-card-kicker">Custom domains</p>
            <h2 id="domains-heading" class="ad-card-title">Domain records</h2>
          </div>
          <span class="ad-card-note">{dashboard.domains.length} saved</span>
        </div>
        {dashboard.domains.length === 0 ? (
          <div class="ad-inline-empty">No custom domains have been added yet.</div>
        ) : (
          <>
            <div class="ad-table-wrap ad-desktop-only">
              <table class="ad-table">
                <caption class="sr-only">Custom domain records.</caption>
                <thead>
                  <tr>
                    <th scope="col">Hostname</th>
                    <th scope="col">Client</th>
                    <th scope="col">DNS</th>
                    <th scope="col">TLS</th>
                    <th scope="col">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.domains.map((domain) => (
                    <tr key={domain.id}>
                      <td>
                        <span class="ad-domain-cell">{domain.hostname}</span>
                        {domain.portfolioSlug && <span class="ad-cell-meta">/p/{domain.portfolioSlug}</span>}
                      </td>
                      <td>
                        <span class="ad-client-name">{domain.clientName}</span>
                        <span class="ad-client-email">{domain.clientEmail}</span>
                      </td>
                      <td><span class={`ad-chip ad-chip--${domainStatusTone(domain.status)}`}>{domainStatusLabel(domain.status)}</span></td>
                      <td><span class={`ad-chip ad-chip--${sslTone(domain.sslStatus)}`}>{sslLabel(domain.sslStatus)}</span></td>
                      <td class="ad-mono">{formatDate(domain.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul class="ad-mobile-only ad-mobile-list" aria-label="Custom domain records">
              {dashboard.domains.map((domain) => (
                <li key={domain.id}>
                  <article class="ad-card ad-mobile-row ad-mobile-row--static">
                    <span class="ad-mobile-row__top">
                      <span class="min-w-0 flex-1">
                        <span class="ad-client-name">{domain.hostname}</span>
                        <span class="ad-client-email">{domain.clientName} · {domain.clientEmail}</span>
                      </span>
                      <span class={`ad-chip ad-chip--${domainStatusTone(domain.status)}`}>{domainStatusLabel(domain.status)}</span>
                    </span>
                    <span class="ad-mobile-row__meta">
                      <span>{sslLabel(domain.sslStatus)}</span>
                      <span>Updated {formatDate(domain.updatedAt)}</span>
                    </span>
                  </article>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
