import { useState } from "preact/hooks";

export type OAuthMode = "sign-in" | "sign-up";

export interface OAuthButtonsProps {
  redirectUrl: string;
  callbackPath?: string;
  mode: OAuthMode;
}

interface OAuthResource {
  authenticateWithRedirect?: (args: {
    strategy: string;
    redirectUrl: string;
    redirectUrlComplete: string;
  }) => Promise<unknown>;
}

interface ClerkLike {
  client?: {
    signIn?: OAuthResource;
    signUp?: OAuthResource;
  };
}

/** Shared OAuth buttons used on sign-in and sign-up. Starts Clerk OAuth. */
export default function OAuthButtons({
  redirectUrl,
  callbackPath = "/sign-in/sso-callback",
  mode,
}: OAuthButtonsProps) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"google" | "github" | null>(null);
  const verb = mode === "sign-up" ? "sign-up" : "sign-in";

  async function go(provider: "google" | "github") {
    setError(null);
    setBusy(provider);
    const clerk = (window as unknown as { Clerk?: ClerkLike }).Clerk;
    const resource = mode === "sign-up" ? clerk?.client?.signUp : clerk?.client?.signIn;
    const authenticate = resource?.authenticateWithRedirect;
    if (typeof authenticate !== "function" || !resource) {
      setBusy(null);
      setError(`Sign-in is still loading. Wait a moment and try again.`);
      return;
    }
    try {
      const origin = window.location.origin;
      await authenticate.call(resource, {
        strategy: "oauth_" + provider,
        redirectUrl: origin + callbackPath,
        redirectUrlComplete: origin + redirectUrl,
      });
    } catch {
      setBusy(null);
      setError(`Could not start ${provider} ${verb}. Try again or use email.`);
    }
  }

  return (
    <div aria-label="Social sign-in">
      <div class="auth-oauth">
        <button type="button" disabled={busy !== null} onClick={() => go("google")}>
          {busy === "google" ? "Opening Google…" : "Continue with Google"}
        </button>
        <button type="button" disabled={busy !== null} onClick={() => go("github")}>
          {busy === "github" ? "Opening GitHub…" : "Continue with GitHub"}
        </button>
      </div>
      {error && (
        <p role="alert" class="field-error">
          {error}
        </p>
      )}
      <div class="divider">or with email</div>
    </div>
  );
}
