import type { AdminDashboardData } from "../../lib/admin/dashboard";
import { AdminIcon } from "./AdminIcon";
import { AdminTrendChart } from "./AdminTrendChart";
import { formatCount, formatDate, formatDelta, pct } from "./admin-format";
import { planLabel } from "./admin-labels";
import type { AdminView } from "./admin-types";

interface Props {
  dashboard: AdminDashboardData;
  onNavigate: (view: AdminView) => void;
}

function activityLabel(kind: "client" | "publish" | "inquiry"): string {
  if (kind === "client") return "Client";
  if (kind === "publish") return "Publish";
  return "Inquiry";
}

export function AdminOverview({ dashboard, onNavigate }: Props) {
  const { kpis, billing } = dashboard;
  const liveShare = pct(kpis.liveSites, Math.max(1, kpis.totalClients));
  const recentClients = dashboard.clients.slice(0, 5);
  const activity = dashboard.activity.slice(0, 6);

  return (
    <div class="ad-view">
      <div class="ad-view-head">
        <div>
          <p class="ad-eyebrow">Owner operations</p>
          <h1 class="ad-title">Platform overview</h1>
          <p class="ad-lede">A live read of clients, publishing, billing, and the work arriving from public pages.</p>
        </div>
        <div class="ad-head-actions">
          <button type="button" class="ad-btn ad-btn--primary" onClick={() => onNavigate("clients")}>
            View clients
          </button>
          {kpis.unreadInquiries > 0 && (
            <button type="button" class="ad-btn ad-btn--secondary" onClick={() => onNavigate("inquiries")}>
              Review inquiries
              <span class="ad-count-dot">{kpis.unreadInquiries}</span>
            </button>
          )}
        </div>
      </div>

      <section class="ad-kpis" aria-label="Platform key figures">
        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top">
            <span class="ad-kpi__label">Clients</span>
            <span class="ad-kpi__icon"><AdminIcon name="clients" /></span>
          </div>
          <p class="ad-kpi__value">{formatCount(kpis.totalClients)}</p>
          <p class="ad-kpi__sub">
            {kpis.newClients30d} new in 30 days <span class="ad-kpi__delta">{formatDelta(kpis.newClients30d, kpis.newClientsPrev30d)}</span>
          </p>
        </article>

        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top">
            <span class="ad-kpi__label">Pro clients</span>
            <span class="ad-kpi__icon"><AdminIcon name="orders" /></span>
          </div>
          <p class="ad-kpi__value">{formatCount(kpis.proClients)}</p>
          <p class="ad-kpi__sub">
            {billing.withSubscription} with a subscription reference
          </p>
        </article>

        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top">
            <span class="ad-kpi__label">Live sites</span>
            <span class="ad-kpi__icon"><AdminIcon name="operations" /></span>
          </div>
          <p class="ad-kpi__value">{formatCount(kpis.liveSites)}</p>
          <p class="ad-kpi__sub">
            {liveShare}% of {kpis.totalClients} clients have a site live
          </p>
        </article>

        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top">
            <span class="ad-kpi__label">Unread inquiries</span>
            <span class="ad-kpi__icon"><AdminIcon name="inquiries" /></span>
          </div>
          <p class="ad-kpi__value">{formatCount(kpis.unreadInquiries)}</p>
          <p class="ad-kpi__sub">
            {kpis.totalInquiries} received in total
          </p>
        </article>
      </section>

      <div class="ad-grid">
        <section class="ad-card ad-span-8 ad-chart-card" aria-labelledby="growth-heading">
          <div class="ad-card-head">
            <div>
              <p class="ad-card-kicker">The last 30 days</p>
              <h2 id="growth-heading" class="ad-card-title">Growth and output</h2>
            </div>
            <span class="ad-card-note">UTC days</span>
          </div>
          <AdminTrendChart points={dashboard.series} />
        </section>

        <section class="ad-card ad-span-4 ad-billing-card" aria-labelledby="billing-snapshot-heading">
          <div class="ad-card-head">
            <div>
              <p class="ad-card-kicker">Billing</p>
              <h2 id="billing-snapshot-heading" class="ad-card-title">Plan snapshot</h2>
            </div>
            <span class={`ad-chip ad-chip--${billing.configured ? "ok" : "warn"}`}>
              {billing.configured ? "Polar connected" : "Checkout off"}
            </span>
          </div>

          <div class="ad-plan-bars">
            {dashboard.planMix.map((item) => (
              <div key={item.plan} class="ad-plan-bar">
                <div class="ad-plan-bar__row">
                  <span>{item.label}</span>
                  <span class="ad-mono">{formatCount(item.count)} · {item.sharePct}%</span>
                </div>
                <div class="ad-bar-track" aria-hidden="true">
                  <span class={`ad-bar-fill ${item.plan === "pro" ? "ad-bar-fill--accent" : "ad-bar-fill--muted"}`} style={{ width: `${Math.max(item.sharePct, item.count > 0 ? 3 : 0)}%` }} />
                </div>
              </div>
            ))}
          </div>

          <dl class="ad-stat-list">
            <div><dt>Active Pro</dt><dd>{billing.activePro}</dd></div>
            <div><dt>Past due</dt><dd>{billing.pastDue}</dd></div>
            <div><dt>Canceled</dt><dd>{billing.canceled}</dd></div>
          </dl>

          <p class="ad-card-copy">
            {billing.configured
              ? "Plan state below is synced from the billing provider webhook."
              : "Paid checkout is not connected yet. This shows plan state only; order history starts when Polar checkout goes live."}
          </p>
          <button type="button" class="ad-link-btn" onClick={() => onNavigate("orders")}>
            Open orders &amp; payments <span aria-hidden="true">→</span>
          </button>
        </section>

        <section class="ad-card ad-span-7" aria-labelledby="recent-clients-heading">
          <div class="ad-card-head">
            <div>
              <p class="ad-card-kicker">Newest accounts</p>
              <h2 id="recent-clients-heading" class="ad-card-title">Recent clients</h2>
            </div>
            <button type="button" class="ad-link-btn" onClick={() => onNavigate("clients")}>All clients <span aria-hidden="true">→</span></button>
          </div>
          {recentClients.length === 0 ? (
            <div class="ad-inline-empty">No clients have signed up yet.</div>
          ) : (
            <ul class="ad-client-mini-list">
              {recentClients.map((client) => (
                <li key={client.id} class="ad-client-mini">
                  <span class="ad-avatar" aria-hidden="true">{client.initials}</span>
                  <span class="min-w-0 flex-1">
                    <span class="ad-client-name">{client.displayName}</span>
                    <span class="ad-client-email">{client.email}</span>
                  </span>
                  <span class="ad-client-mini__meta">
                    <span class={`ad-chip ad-chip--${client.plan === "pro" ? "accent" : "neutral"}`}>{planLabel(client.plan)}</span>
                    <span class="ad-mono">{formatDate(client.createdAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section class="ad-card ad-span-5" aria-labelledby="activity-heading">
          <div class="ad-card-head">
            <div>
              <p class="ad-card-kicker">Across the platform</p>
              <h2 id="activity-heading" class="ad-card-title">Latest activity</h2>
            </div>
          </div>
          {activity.length === 0 ? (
            <div class="ad-inline-empty">Sign-ups, publishes, and inquiries will appear here.</div>
          ) : (
            <ol class="ad-activity-list">
              {activity.map((event) => (
                <li key={event.id} class="ad-activity">
                  <span class={`ad-activity__dot ad-activity__dot--${event.kind}`} aria-hidden="true" />
                  <span class="min-w-0 flex-1">
                    <span class="ad-activity__title">{event.title}</span>
                    <span class="ad-activity__detail">{event.detail}</span>
                  </span>
                  <span class="ad-activity__meta">
                    <span class="ad-activity__kind">{activityLabel(event.kind)}</span>
                    <span class="ad-mono">{formatDate(event.at)}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
