import { useState } from "preact/hooks";
import type { Plan } from "../../lib/schema/portfolio";
import { useModalA11y } from "./useModalA11y";

export interface AccountTabProps {
  email: string | null;
  plan: Plan;
  hasClerk: boolean;
  onViewBilling: () => void;
  onSignOut: () => Promise<void>;
}

function openClerkProfile(): boolean {
  const clerk = (window as unknown as { Clerk?: { openUserProfile?: () => void } }).Clerk;
  if (!clerk?.openUserProfile) return false;
  clerk.openUserProfile();
  return true;
}

export function AccountTab({
  email,
  plan,
  hasClerk,
  onViewBilling,
  onSignOut,
}: AccountTabProps) {
  const [clerkUnavailable, setClerkUnavailable] = useState(!hasClerk);
  const [busy, setBusy] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const signOutDialogRef = useModalA11y(confirmSignOut, () => {
    if (!busy) setConfirmSignOut(false);
  });
  const [error, setError] = useState<string | null>(null);
  const initial = (email?.trim()?.[0] ?? "A").toUpperCase();

  const manage = () => {
    setError(null);
    if (!openClerkProfile()) {
      setClerkUnavailable(true);
      setError("Account management is unavailable right now.");
    }
  };

  const signOut = async () => {
    setBusy(true);
    setError(null);
    try {
      await onSignOut();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not sign you out. Please try again.");
      setBusy(false);
      setConfirmSignOut(false);
    }
  };

  return (
    <div class="stack">
      {error && (
        <div class="notice notice--danger" role="alert">
          <p>{error}</p>
        </div>
      )}
      <div class="grid grid--2">
        <section class="card card--pad" aria-labelledby="account-email-h">
          <div class="card__head">
            <div>
              <p class="eyebrow">Sign-in</p>
              <h2 id="account-email-h" style="margin-top:5px">Email</h2>
            </div>
            <span class="avatar avatar--lg" aria-hidden="true">{initial}</span>
          </div>
          <p class="account-email">{email ?? "No email on file"}</p>
          {clerkUnavailable ? (
            <>
              <div class="notice notice--warn" style="margin-top:12px">
                <div>
                  <b>Account management is unavailable right now.</b>
                  <p>Your email and plan are still shown here. Try again to reconnect.</p>
                </div>
              </div>
              <button
                type="button"
                class="btn btn--secondary"
                style="margin-top:12px"
                onClick={() => {
                  setError(null);
                  setClerkUnavailable(!hasClerk);
                  window.location.reload();
                }}
              >
                Try again
              </button>
            </>
          ) : (
            <>
              <div class="row" style="margin-top:14px">
                <button type="button" class="btn btn--secondary" onClick={manage}>
                  Manage account
                </button>
              </div>
              <p class="meta" style="margin-top:8px">
                Opens the Clerk account panel to change your email, password or connected accounts.
              </p>
            </>
          )}
        </section>

        <section class="card card--pad" aria-labelledby="account-plan-h">
          <div class="card__head">
            <div>
              <p class="eyebrow">Plan</p>
              <h2 id="account-plan-h" style="margin-top:5px">{plan === "pro" ? "Pro plan" : "Free plan"}</h2>
            </div>
            <span class={`chip ${plan === "pro" ? "chip--live" : "chip--free"}`}>
              {plan === "pro" ? "Pro" : "Starter"}
            </span>
          </div>
          <p>
            {plan === "pro"
              ? "All 4 themes, up to 8 work items, custom domain and optional footer badge."
              : "Precision Index and Field Notes · 4 work items · 1 portfolio."}
          </p>
          <button type="button" class="btn btn--secondary" style="margin-top:14px" onClick={onViewBilling}>
            View billing
          </button>
        </section>
      </div>

      {!clerkUnavailable && (
        <section class="card card--pad" aria-labelledby="account-signout-h">
          <h2 id="account-signout-h">Sign out</h2>
          <p>You will return to the sign-in page. Your saved portfolio stays on your account.</p>
          <button
            type="button"
            class="btn btn--danger"
            style="margin-top:12px"
            disabled={busy}
            onClick={() => setConfirmSignOut(true)}
          >
            Sign out
          </button>
        </section>
      )}

      {confirmSignOut && (
        <div class="modal-backdrop">
          <div ref={signOutDialogRef} role="dialog" aria-modal="true" aria-labelledby="signout-h" class="modal">
            <h2 id="signout-h">Sign out of Monogram?</h2>
            <p>You will return to the sign-in page. Your saved portfolio stays on your account.</p>
            <div class="row" style="justify-content:flex-end;margin-top:16px">
              <button
                type="button"
                class="btn btn--secondary"
                disabled={busy}
                onClick={() => setConfirmSignOut(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                class="btn btn--danger"
                disabled={busy}
                onClick={() => void signOut()}
              >
                {busy ? "Signing out..." : "Sign out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AccountTab;
