import { useState } from "preact/hooks";
import type { Plan } from "../../lib/schema/portfolio";

/**
 * Billing panel (Phase 6). Shows plan + subscription state from
 * `GET /api/portfolio`, renewal date, and either "Upgrade to Pro"
 * (Free, or Pro with no customer portal) or "Manage Subscription"
 * (Pro with a portal). Actions POST to `/api/billing/checkout` /
 * `/api/billing/portal` and redirect to the returned URL — entirely
 * client-side, so tenant routes stay zero-JS.
 */

export type BillingPeriodEnd = string | Date | number | null | undefined;

export interface BillingSummaryLike {
  plan?: Plan;
  subscriptionStatus?: string | null;
  currentPeriodEnd?: BillingPeriodEnd;
  hasCustomerPortal?: boolean;
  billingProvider?: string | null;
}

export interface BillingSettingsProps {
  plan?: Plan;
  subscriptionStatus?: string | null;
  currentPeriodEnd?: BillingPeriodEnd;
  hasCustomerPortal?: boolean;
  billingProvider?: string | null;
  /** When false, paid plans are not wired yet: show coming-soon state, never call checkout/portal. */
  billingAvailable?: boolean;
  /** Whole-summary object alternative to the flat props above. */
  user?: BillingSummaryLike | null;
  billing?: BillingSummaryLike | null;
  onUpgrade?: () => void | Promise<void | string>;
  onManage?: () => void | Promise<void | string>;
  onManageSubscription?: () => void | Promise<void | string>;
}

export function formatPeriodEnd(value: BillingPeriodEnd): string | null {
  if (value === null || value === undefined || value === "") return null;
  let date: Date;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === "number") {
    // Unix seconds (billing webhooks) vs milliseconds (JS Dates spun out).
    date = new Date(value < 1e11 ? value * 1000 : value);
  } else {
    date = new Date(value);
  }
  if (Number.isNaN(date.getTime())) return typeof value === "string" ? value : null;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

async function postBillingUrl(path: string): Promise<string> {
  const returnUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/dashboard?billing=success`
      : "/dashboard?billing=success";
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ returnUrl }),
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.status !== 200 || typeof body.url !== "string") {
    throw new Error(
      typeof body.error === "string" ? body.error : "Could not open billing. Please try again.",
    );
  }
  return body.url;
}

/** Default checkout action when no `onUpgrade` callback is supplied. */
export async function redirectToBillingCheckout(): Promise<void> {
  const url = await postBillingUrl("/api/billing/checkout");
  window.location.href = url;
}

/** Default portal action when no manage callback is supplied. */
export async function redirectToBillingPortal(): Promise<void> {
  const url = await postBillingUrl("/api/billing/portal");
  window.location.href = url;
}

export function BillingSettings(props: BillingSettingsProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const summary: BillingSummaryLike = props.user ?? props.billing ?? {};
  const plan: Plan = props.plan ?? summary.plan ?? "free";
  const subscriptionStatus = props.subscriptionStatus ?? summary.subscriptionStatus ?? null;
  const currentPeriodEnd = props.currentPeriodEnd ?? summary.currentPeriodEnd ?? null;
  const hasCustomerPortal = Boolean(props.hasCustomerPortal ?? summary.hasCustomerPortal ?? false);
  const billingProvider = props.billingProvider ?? summary.billingProvider ?? null;
  const billingAvailable = props.billingAvailable ?? true;

  const isPro = plan === "pro";
  const showManage = isPro && hasCustomerPortal;
  const showUpgrade = !isPro || !hasCustomerPortal;
  const periodEndLabel = formatPeriodEnd(currentPeriodEnd);

  const run = async (action: () => Promise<void | string>) => {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (typeof result === "string" && result && typeof window !== "undefined") {
        window.location.href = result;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleUpgrade = () =>
    run(async () => (props.onUpgrade ? props.onUpgrade() : redirectToBillingCheckout()));
  const handleManage = () =>
    run(async () => {
      const callback = props.onManageSubscription ?? props.onManage;
      return callback ? callback() : redirectToBillingPortal();
    });

  const statusKey = (subscriptionStatus ?? "").toLowerCase();
  const statusLabel =
    statusKey === "active"
      ? "Active"
      : statusKey === "past_due"
        ? "Past due"
        : statusKey === "canceled"
          ? "Canceled"
          : statusKey === "none"
            ? isPro
              ? "Active"
              : "None"
            : subscriptionStatus;
  const showStatusChip =
    Boolean(statusLabel) &&
    !(statusKey === "none" && !isPro) &&
    !(statusKey === "" && !isPro);

  return (
    <section
      aria-label="Billing"
      class="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-slate-900">Billing</h2>
          <p class="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-700">
            <span class="font-semibold">{isPro ? "Pro plan" : "Free plan"}</span>
            {showStatusChip && (
              <span
                class={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  statusKey === "past_due"
                    ? "bg-red-100 text-red-800"
                    : statusKey === "canceled"
                      ? "bg-amber-100 text-amber-800"
                      : isPro
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                }`}
              >
                {statusLabel}
              </span>
            )}
            {billingProvider && <span class="text-slate-400">via {billingProvider}</span>}
          </p>
          {periodEndLabel && (
            <p class="mt-1 text-sm text-slate-600">
              {isPro && statusKey !== "canceled"
                ? `Renews ${periodEndLabel}`
                : `Current period ends ${periodEndLabel}`}
            </p>
          )}
        </div>
        <div class="flex flex-wrap gap-2">
          {billingAvailable && showUpgrade && (
            <button
              type="button"
              disabled={busy}
              onClick={handleUpgrade}
              class="min-h-[44px] rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              {busy ? "Working…" : "Upgrade to Pro"}
            </button>
          )}
          {billingAvailable && showManage && (
            <button
              type="button"
              disabled={busy}
              onClick={handleManage}
              class="min-h-[44px] rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              {busy ? "Working…" : "Manage Subscription"}
            </button>
          )}
        </div>
      </div>

      {!billingAvailable && (
        <p
          role="status"
          class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {isPro
            ? "Paid plan management is coming soon. Your current page keeps working."
            : "Paid plans are coming soon. Your Free page works now."}
        </p>
      )}

      {statusKey === "past_due" && (
        <p
          role="alert"
          class="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          Payment past due — your Pro subscription is at risk. Update your payment method in the
          customer portal to keep Pro features, custom domains, and badge hiding active.
        </p>
      )}
      {statusKey === "canceled" && (
        <p
          role="status"
          class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          Subscription canceled — you are back on the Free plan.{" "}
          {billingAvailable
            ? "Upgrade to Pro any time to restore custom domains and premium themes."
            : "Paid plans are coming soon."}
        </p>
      )}

      {error && (
        <p role="alert" class="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </section>
  );
}

export default BillingSettings;
