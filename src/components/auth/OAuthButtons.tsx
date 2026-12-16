import { useState } from "preact/hooks";

export interface OAuthButtonsProps {
  redirectUrl: string;
  callbackPath?: string;
}
/** Shared OAuth buttons used on sign-in and sign-up. Starts Clerk OAuth. */
export default function OAuthButtons({ redirectUrl, callbackPath = "/sign-in/sso-callback" }: OAuthButtonsProps) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"google" | "github" | null>(null);
  async function go(provider: "google" | "github") {
    setError(null); setBusy(provider);
    const clerk = (window as unknown as { Clerk?: { client?: { authenticateWithRedirect?: (args: Record<string, string>) => Promise<unknown> } } }).Clerk;
    if (!clerk?.client?.authenticateWithRedirect) {
      setBusy(null);
      setError("Sign-in is still loading. Wait a moment and try again.");
      return;
    }
    try {
      const origin = window.location.origin;
      await clerk.client.authenticateWithRedirect({
        strategy: "oauth_" + provider,
        redirectUrl: origin + callbackPath,
        redirectUrlComplete: origin + redirectUrl,
      });
    } catch {
      setBusy(null);
      setError("Could not start " + provider + " sign-in. Try again or use email.");
    }
  }
  return (
    <div aria-label="Social sign-in">
      <div class="auth-oauth">
        <button type="button" disabled={busy !== null} onClick={() => go("google")}>{busy === "google" ? "Opening Google…" : "Continue with Google"}</button>
        <button type="button" disabled={busy !== null} onClick={() => go("github")}>{busy === "github" ? "Opening GitHub…" : "Continue with GitHub"}</button>
      </div>
      {error && <p role="alert" class="field-error">{error}</p>}
      <div class="divider">or with email</div>
    </div>
  );
}
