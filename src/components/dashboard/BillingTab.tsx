import { useState } from "preact/hooks";
import type { Plan } from "../../lib/schema/portfolio";

export type BillingPeriodEnd = string | Date | number | null | undefined;

export interface BillingTabProps {
  plan: Plan;
  appHost: string;
  slug: string;
  billingAvailable?: boolean;
  subscriptionStatus?: string | null;
  currentPeriodEnd?: BillingPeriodEnd;
  hasCustomerPortal?: boolean;
  billingProvider?: string | null;
  onUpgrade?: () => Promise<void>;
  onManage?: () => Promise<void>;
}

export function formatRenewalDate(value: BillingPeriodEnd): string | null {
  if (value === null || value === undefined || value === "") return null;
  let date: Date;
  if (value instanceof Date) date = value;
  else if (typeof value === "number") date = new Date(value < 1e11 ? value * 1000 : value);
  else date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function BillingTab({
  plan,
  appHost,
  slug,
  billingAvailable = true,
  subscriptionStatus,
  currentPeriodEnd,
  hasCustomerPortal = false,
  billingProvider,
  onUpgrade,
  onManage,
}: BillingTabProps) {
  const [busy, setBusy] = useState<"upgrade" | "manage" | null>(null);
  const [failedAction, setFailedAction] = useState<"upgrade" | "manage" | null>(null);
  const isPro = plan === "pro";
  const periodEnd = formatRenewalDate(currentPeriodEnd);
  const statusKey = (subscriptionStatus ?? "").toLowerCase();
  const pageAddress = `${appHost}/p/${slug}`;

  const run = async (action: "upgrade" | "manage", handler?: () => Promise<void>) => {
    if (!handler) return;
    setBusy(action);
    setFailedAction(null);
    try {
      await handler();
    } catch {
      setFailedAction(action);
    } finally {
      setBusy(null);
    }
  };

  const statusChip =
    statusKey === "past_due"
      ? { label: "Past due", cls: "chip--danger" }
      : statusKey === "canceled"
        ? { label: "Canceled", cls: "chip--warn" }
        : isPro
          ? { label: "Active", cls: "chip--live" }
          : { label: "Starter", cls: "chip--free" };

  return (
    <div class="stack">
      {failedAction && (
        <div class="notice notice--danger" role="alert">
          <div>
            <b>We could not open billing.</b>
            <div class="actions">
              <button
                type="button"
                class="btn btn--secondary btn--sm"
                disabled={Boolean(busy)}
                onClick={() =>
                  void run(failedAction, failedAction === "upgrade" ? onUpgrade : onManage)
                }
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      )}

      <div class="grid grid--2">
        <section class={`plan ${isPro ? "plan--current" : ""}`} aria-labelledby="billing-free-h">
          <div class="card__head">
            <div>
              <p class="eyebrow">Current plan</p>
              <h2 id="billing-free-h" style="margin-top:5px">{isPro ? "Pro" : "Free"}</h2>
            </div>
            <span class={`chip ${isPro ? "chip--live" : statusChip.cls}`}>
              {isPro ? statusChip.label : "Starter"}
            </span>
          </div>
          {isPro ? (
            <>
              <p>All four themes, up to 8 work items, custom domain and optional footer badge.</p>
              {periodEnd && (
                <p class="meta" style="margin-top:8px">
                  {statusKey === "canceled" ? `Current period ends ${periodEnd}` : `Renews ${periodEnd}`}
                </p>
              )}
              {billingProvider && <p class="meta">Billed via {billingProvider}</p>}
              {billingAvailable && hasCustomerPortal && onManage ? (
                <button
                  type="button"
                  class="btn btn--secondary btn--block"
                  style="margin-top:14px"
                  disabled={Boolean(busy)}
                  onClick={() => void run("manage", onManage)}
                >
                  {busy === "manage" ? "Working..." : "Manage subscription"}
                </button>
              ) : !billingAvailable ? (
                <p class="meta" style="margin-top:10px">
                  Paid plan management is coming soon. Your current page keeps working.
                </p>
              ) : null}
            </>
          ) : (
            <>
              <p>Free forever. No credit card required.</p>
              <ul class="plan__list">
                <li>Precision Index and Field Notes themes (2 themes)</li>
                <li>Up to 4 work items</li>
                <li>One portfolio at <span class="mono">{pageAddress}</span></li>
                <li>QR code download as SVG and PNG</li>
                <li>Monogram footer badge</li>
              </ul>
            </>
          )}
          {isPro && (
            <>
              <hr class="divider" />
              <p class="eyebrow">Pro themes</p>
              <ul class="plan__list">
                <li>Gallery Room <span class="chip chip--pro">Pro</span></li>
                <li>Editorial Profile <span class="chip chip--pro">Pro</span></li>
              </ul>
            </>
          )}
        </section>

        <section class="plan" aria-labelledby="billing-pro-h">
          <div class="card__head">
            <div>
              <p class="eyebrow">Upgrade</p>
              <h2 id="billing-pro-h" style="margin-top:5px">Pro</h2>
            </div>
            {billingAvailable ? (
              <span class="chip chip--soft">Upgrade</span>
            ) : (
              <span class="chip chip--pro">Coming soon</span>
            )}
          </div>
          {billingAvailable && isPro ? (
            <p>Your Pro plan is active. Manage renewal, payment method and invoices in the billing portal.</p>
          ) : billingAvailable ? (
            <>
              <p>Both Pro themes, a custom domain, 8 work items and an optional footer badge.</p>
              <ul class="plan__list">
                <li>Gallery Room <span class="chip chip--pro">Pro</span></li>
                <li>Editorial Profile <span class="chip chip--pro">Pro</span></li>
              </ul>
              <button
                type="button"
                class="btn btn--primary btn--block"
                style="margin-top:14px"
                disabled={Boolean(busy)}
                onClick={() => void run("upgrade", onUpgrade)}
              >
                {busy === "upgrade" ? "Working..." : "Upgrade to Pro"}
              </button>
              <p class="meta" style="margin-top:6px">
                You will complete checkout in the secure billing portal.
              </p>
            </>
          ) : (
            <>
              <div class="notice notice--warn" style="margin-bottom:12px">
                <div>
                  <b>Paid plans are coming soon.</b>
                  <p>Your Free plan works today, with no credit card.</p>
                </div>
              </div>
              <p>Both Pro themes, a custom domain, 8 work items and an optional footer badge. Pro is not available yet.</p>
              <ul class="plan__list">
                <li>Gallery Room <span class="chip chip--pro">Pro</span></li>
                <li>Editorial Profile <span class="chip chip--pro">Pro</span></li>
              </ul>
              {!isPro && (
                <>
                  <button
                    type="button"
                    class="btn btn--primary btn--block"
                    style="margin-top:14px"
                    disabled
                    aria-describedby="billing-upgrade-reason"
                  >
                    Upgrade to Pro
                  </button>
                  <p class="meta" id="billing-upgrade-reason" style="margin-top:6px">
                    Pro is not available yet.
                  </p>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default BillingTab;
