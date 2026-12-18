import type { AdminDashboardData, AdminPaymentRecord } from "../../lib/admin/dashboard";
import { formatDate, formatDateTime } from "./admin-format";
import {
  planLabel,
  subscriptionLabel,
  subscriptionTone,
} from "./admin-labels";

interface Props {
  dashboard: AdminDashboardData;
}

function providerLabel(provider: string | null): string {
  if (!provider) return "—";
  if (provider === "polar") return "Polar";
  if (provider === "lenden") return "Lenden";
  return provider;
}

function renewalLabel(payment: AdminPaymentRecord): string {
  if (!payment.currentPeriodEnd) return "No renewal date";
  const date = formatDate(payment.currentPeriodEnd);
  return payment.status === "canceled" ? `Ended ${date}` : `Renews ${date}`;
}

export function AdminOrders({ dashboard }: Props) {
  const { billing, payments } = dashboard;
  return (
    <div class="ad-view">
      <div class="ad-view-head">
        <div>
          <p class="ad-eyebrow">Billing</p>
          <h1 class="ad-title">Orders &amp; payments</h1>
          <p class="ad-lede">Subscription state and payment references pulled from the same D1 rows that drive entitlements.</p>
        </div>
      </div>

      <div class={`ad-note ${billing.configured ? "ad-note--ok" : "ad-note--warn"}`}>
        <strong>{billing.configured ? "Billing is connected." : "Checkout is not connected yet."}</strong>{" "}
        {billing.configured
          ? "Plan changes are synced from Polar webhooks and reflected here."
          : "This ledger shows current plan and subscription state. Order-level history will populate when Polar checkout goes live."}
      </div>

      <section class="ad-kpis ad-kpis--compact" aria-label="Billing summary">
        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top"><span class="ad-kpi__label">Active Pro</span></div>
          <p class="ad-kpi__value">{billing.activePro}</p>
          <p class="ad-kpi__sub">Entitled on the Pro plan</p>
        </article>
        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top"><span class="ad-kpi__label">Past due</span></div>
          <p class="ad-kpi__value">{billing.pastDue}</p>
          <p class="ad-kpi__sub">Provider reported a payment issue</p>
        </article>
        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top"><span class="ad-kpi__label">Canceled</span></div>
          <p class="ad-kpi__value">{billing.canceled}</p>
          <p class="ad-kpi__sub">Subscription ended</p>
        </article>
        <article class="ad-card ad-kpi">
          <div class="ad-kpi__top"><span class="ad-kpi__label">Subscription refs</span></div>
          <p class="ad-kpi__value">{billing.withSubscription}</p>
          <p class="ad-kpi__sub">Linked to an external subscription</p>
        </article>
      </section>

      {payments.length === 0 ? (
        <section class="ad-card ad-empty">
          <p class="ad-empty__title">No payment records yet</p>
          <p class="ad-empty__copy">
            When a client upgrades to Pro, their subscription and billing status will appear here. Checkout is currently not connected.
          </p>
        </section>
      ) : (
        <>
          <section class="ad-card ad-desktop-only" aria-label="Payment records">
            <div class="ad-table-wrap">
              <table class="ad-table">
                <caption class="sr-only">Current subscription payment records.</caption>
                <thead>
                  <tr>
                    <th scope="col">Client</th>
                    <th scope="col">Plan</th>
                    <th scope="col">Billing status</th>
                    <th scope="col">Provider</th>
                    <th scope="col">Renewal</th>
                    <th scope="col">Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td>
                        <span class="ad-client-name">{payment.clientName}</span>
                        <span class="ad-client-email">{payment.clientEmail}</span>
                      </td>
                      <td>
                        <span class={`ad-chip ad-chip--${payment.plan === "pro" ? "accent" : "neutral"}`}>{planLabel(payment.plan)}</span>
                      </td>
                      <td>
                        <span class={`ad-chip ad-chip--${subscriptionTone(payment.status)}`}>{subscriptionLabel(payment.status)}</span>
                      </td>
                      <td>{providerLabel(payment.provider)}</td>
                      <td class="ad-mono">{payment.currentPeriodEnd ? formatDate(payment.currentPeriodEnd) : "—"}</td>
                      <td class="ad-mono">{payment.subscriptionId ? payment.subscriptionId.slice(0, 18) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <ul class="ad-mobile-only ad-mobile-list" aria-label="Payment records">
            {payments.map((payment) => (
              <li key={payment.id}>
                <article class="ad-card ad-mobile-row ad-mobile-row--static">
                  <span class="ad-mobile-row__top">
                    <span class="min-w-0 flex-1">
                      <span class="ad-client-name">{payment.clientName}</span>
                      <span class="ad-client-email">{payment.clientEmail}</span>
                    </span>
                    <span class={`ad-chip ad-chip--${subscriptionTone(payment.status)}`}>{subscriptionLabel(payment.status)}</span>
                  </span>
                  <span class="ad-mobile-row__meta">
                    <span>{planLabel(payment.plan)}</span>
                    <span>{providerLabel(payment.provider)}</span>
                    <span>{renewalLabel(payment)}</span>
                  </span>
                  <span class="ad-mobile-row__ref">Updated {formatDateTime(payment.updatedAt)}</span>
                </article>
              </li>
            ))}
          </ul>
        </>
      )}

      <p class="ad-footnote">
        No payment amounts are stored yet. Amounts and invoice history belong to the billing provider once checkout is enabled.
      </p>
    </div>
  );
}
