import type { AdminDashboardData } from "../../lib/admin/dashboard";
import { AdminTrendChart } from "./AdminTrendChart";
import { pct } from "./admin-format";
import { domainStatusLabel, domainStatusTone, planLabel } from "./admin-labels";

interface Props {
  dashboard: AdminDashboardData;
}

export function AdminAnalytics({ dashboard }: Props) {
  const { kpis, planMix, themes, publishFunnel, domainStatus, accountReadiness } = dashboard;
  const funnelStages = [
    { label: "Clients", value: publishFunnel.totalClients, width: publishFunnel.totalClients > 0 ? 100 : 0 },
    { label: "Created a portfolio", value: publishFunnel.withPortfolio, width: pct(publishFunnel.withPortfolio, Math.max(1, publishFunnel.totalClients)) },
    { label: "Published live", value: publishFunnel.published, width: pct(publishFunnel.published, Math.max(1, publishFunnel.totalClients)) },
  ];

  return (
    <div class="ad-view">
      <div class="ad-view-head">
        <div>
          <p class="ad-eyebrow">Analytics</p>
          <h1 class="ad-title">How the platform is moving.</h1>
          <p class="ad-lede">Growth, publishing, theme mix, domains, and account readiness — measured from stored records, not estimates.</p>
        </div>
      </div>

      <section class="ad-card ad-chart-card" aria-labelledby="analytics-trend-heading">
        <div class="ad-card-head">
          <div>
            <p class="ad-card-kicker">Last 30 days</p>
            <h2 id="analytics-trend-heading" class="ad-card-title">Signups, publishes, and inquiries</h2>
          </div>
          <span class="ad-card-note">UTC days</span>
        </div>
        <AdminTrendChart points={dashboard.series} />
      </section>

      <div class="ad-grid">
        <section class="ad-card ad-span-7" aria-labelledby="theme-adoption-heading">
          <div class="ad-card-head">
            <div>
              <p class="ad-card-kicker">Portfolio themes</p>
              <h2 id="theme-adoption-heading" class="ad-card-title">Theme adoption</h2>
            </div>
            <span class="ad-card-note">{kpis.totalSites} portfolios</span>
          </div>
          <div class="ad-theme-list">
            {themes.map((theme) => (
              <div key={theme.themeId} class="ad-plan-bar">
                <div class="ad-plan-bar__row">
                  <span>
                    {theme.name}
                    <span class={`ad-tier-tag ad-tier-tag--${theme.tier}`}>{planLabel(theme.tier)}</span>
                  </span>
                  <span class="ad-mono">{theme.count} · {theme.sharePct}%</span>
                </div>
                <div class="ad-bar-track" aria-hidden="true">
                  <span class={`ad-bar-fill ${theme.tier === "pro" ? "ad-bar-fill--accent" : "ad-bar-fill--ink"}`} style={{ width: `${Math.max(theme.sharePct, theme.count > 0 ? 3 : 0)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <div class="ad-span-5 ad-stack">
          <section class="ad-card" aria-labelledby="plan-mix-heading">
            <div class="ad-card-head">
              <div>
                <p class="ad-card-kicker">Entitlements</p>
                <h2 id="plan-mix-heading" class="ad-card-title">Plan mix</h2>
              </div>
            </div>
            <div class="ad-plan-bars">
              {planMix.map((item) => (
                <div key={item.plan} class="ad-plan-bar">
                  <div class="ad-plan-bar__row">
                    <span>{item.label}</span>
                    <span class="ad-mono">{item.count} · {item.sharePct}%</span>
                  </div>
                  <div class="ad-bar-track" aria-hidden="true">
                    <span class={`ad-bar-fill ${item.plan === "pro" ? "ad-bar-fill--accent" : "ad-bar-fill--muted"}`} style={{ width: `${Math.max(item.sharePct, item.count > 0 ? 3 : 0)}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <dl class="ad-stat-list">
              <div><dt>Past due</dt><dd>{kpis.pastDue}</dd></div>
              <div><dt>Canceled</dt><dd>{kpis.canceled}</dd></div>
              <div><dt>Legacy accounts</dt><dd>{kpis.legacyAccounts}</dd></div>
            </dl>
          </section>

          <section class="ad-card" aria-labelledby="domain-health-heading">
            <div class="ad-card-head">
              <div>
                <p class="ad-card-kicker">Custom domains</p>
                <h2 id="domain-health-heading" class="ad-card-title">Domain health</h2>
              </div>
              <span class="ad-card-note">{kpis.verifiedDomains} verified</span>
            </div>
            <ul class="ad-status-list">
              {domainStatus.map((item) => (
                <li key={item.status}>
                  <span class={`ad-chip ad-chip--${domainStatusTone(item.status)}`}>{domainStatusLabel(item.status)}</span>
                  <span class="ad-mono">{item.count}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section class="ad-card ad-span-6" aria-labelledby="publishing-heading">
          <div class="ad-card-head">
            <div>
              <p class="ad-card-kicker">Activation</p>
              <h2 id="publishing-heading" class="ad-card-title">Publishing funnel</h2>
            </div>
          </div>
          <div class="ad-funnel">
            {funnelStages.map((stage) => (
              <div key={stage.label} class="ad-funnel__row">
                <div class="ad-plan-bar__row">
                  <span>{stage.label}</span>
                  <span class="ad-mono">{stage.value}</span>
                </div>
                <div class="ad-bar-track ad-bar-track--tall" aria-hidden="true">
                  <span class="ad-bar-fill ad-bar-fill--accent" style={{ width: `${Math.max(stage.width, stage.value > 0 ? 3 : 0)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section class="ad-card ad-span-6" aria-labelledby="readiness-heading">
          <div class="ad-card-head">
            <div>
              <p class="ad-card-kicker">Account access</p>
              <h2 id="readiness-heading" class="ad-card-title">Sign-in readiness</h2>
            </div>
          </div>
          <dl class="ad-stat-list ad-stat-list--wide">
            <div><dt>Password set</dt><dd>{accountReadiness.withPassword}</dd></div>
            <div><dt>Needs a reset</dt><dd>{accountReadiness.withoutPassword}</dd></div>
            <div><dt>Unread inquiries</dt><dd>{kpis.unreadInquiries}</dd></div>
          </dl>
          <p class="ad-card-copy">
            Legacy accounts without a password hash cannot sign in. They are flagged in the client list under “Needs reset”.
          </p>
        </section>
      </div>

      <p class="ad-footnote">
        Page-view and referrer analytics are not collected in this build. These figures come from accounts, portfolios, domains and inquiries in D1.
      </p>
    </div>
  );
}
