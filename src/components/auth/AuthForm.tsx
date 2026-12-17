import { useState } from "preact/hooks";
import {
  validateAccountSignup,
  validateLoginForm,
} from "../../lib/auth/credentials";
import { DEFAULT_APP_HOST } from "../../lib/routing/host";

interface AuthFormProps {
  mode: "sign-in" | "sign-up";
  nextUrl: string;
  initialHandle?: string | null;
  switchHref: string;
}

type FieldErrors = Partial<Record<"fullName" | "email" | "password", string>>;

interface AuthResponse {
  ok?: boolean;
  error?: string;
  errors?: FieldErrors;
  redirect?: string;
}

export function AuthForm({ mode, nextUrl, initialHandle = null, switchHref }: AuthFormProps) {
  const isSignUp = mode === "sign-up";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const clearFieldError = (field: keyof FieldErrors) => {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    if (generalError) setGeneralError(null);
  };

  const handleSubmit = async (event: Event) => {
    event.preventDefault();
    if (submitting) return;

    const validation = isSignUp
      ? validateAccountSignup({ fullName, email, password })
      : validateLoginForm({ email, password });
    if (!validation.valid) {
      setErrors(validation.errors);
      setGeneralError(null);
      return;
    }

    setErrors({});
    setGeneralError(null);
    setSubmitting(true);
    try {
      const endpoint = isSignUp ? "/api/auth/sign-up" : "/api/auth/sign-in";
      const response = await fetch(`${endpoint}${window.location.search}`, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify(
          isSignUp
            ? { fullName, email, password }
            : { email, password },
        ),
      });
      const data = (await response.json().catch(() => ({}))) as AuthResponse;
      if (!response.ok || !data.ok) {
        if (data.errors && typeof data.errors === "object") setErrors(data.errors);
        setGeneralError(
          typeof data.error === "string"
            ? data.error
            : "Something went wrong. Please try again.",
        );
        return;
      }
      window.location.assign(typeof data.redirect === "string" ? data.redirect : nextUrl);
    } catch {
      setGeneralError("Could not reach Monogram. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const fieldError = (field: keyof FieldErrors) =>
    errors[field] ? (
      <p id={`auth-${field}-error`} class="mt-1.5 text-[12.5px] font-medium leading-[1.4] text-red-600">
        {errors[field]}
      </p>
    ) : null;

  return (
    <form
      onSubmit={handleSubmit}
      method="post"
      action={isSignUp ? "/api/auth/sign-up" : "/api/auth/sign-in"}
      noValidate
      class="flex flex-col gap-5"
    >
      {isSignUp && initialHandle && (
        <div class="rounded-xl bg-[var(--mk-accent-soft)] px-4 py-3.5 text-[13px] leading-[1.5] text-slate-700">
          <span class="font-semibold text-[var(--mk-accent-strong)]">Your page address</span>
          <div class="mt-0.5 break-all font-mono text-[12.5px] text-slate-800">
            {DEFAULT_APP_HOST}/p/{initialHandle}
          </div>
        </div>
      )}

      {generalError && (
        <div
          role="alert"
          class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13.5px] font-medium leading-[1.5] text-red-800"
        >
          {generalError}
        </div>
      )}

      {isSignUp && (
        <div>
          <label for="auth-full-name" class="block text-[13px] font-semibold text-slate-700">
            Full name
          </label>
          <input
            id="auth-full-name"
            name="fullName"
            type="text"
            value={fullName}
            onInput={(e) => {
              setFullName((e.currentTarget as HTMLInputElement).value);
              clearFieldError("fullName");
            }}
            autocomplete="name"
            placeholder="Dr. Maya Chen"
            required
            aria-invalid={errors.fullName ? "true" : undefined}
            aria-describedby={errors.fullName ? "auth-fullName-error" : undefined}
            class="mk-input mt-2"
          />
          {fieldError("fullName")}
        </div>
      )}

      <div>
        <label for="auth-email" class="block text-[13px] font-semibold text-slate-700">
          Email address
        </label>
        <input
          id="auth-email"
          name="email"
          type="email"
          value={email}
          onInput={(e) => {
            setEmail((e.currentTarget as HTMLInputElement).value);
            clearFieldError("email");
          }}
          autocomplete="email"
          inputmode="email"
          autocapitalize="off"
          spellcheck={false}
          placeholder="you@example.com"
          required
          aria-invalid={errors.email ? "true" : undefined}
          aria-describedby={errors.email ? "auth-email-error" : undefined}
          class="mk-input mt-2"
        />
        {fieldError("email")}
      </div>

      <div>
        <div class="flex items-baseline justify-between gap-3">
          <label for="auth-password" class="text-[13px] font-semibold text-slate-700">
            Password
          </label>
          {isSignUp && (
            <span class="text-[12px] text-slate-500">At least 8 characters</span>
          )}
        </div>
        <div class="relative mt-2">
          <input
            id="auth-password"
            name="password"
            type={showPassword ? "text" : "password"}
            value={password}
            onInput={(e) => {
              setPassword((e.currentTarget as HTMLInputElement).value);
              clearFieldError("password");
            }}
            autocomplete={isSignUp ? "new-password" : "current-password"}
            placeholder={isSignUp ? "Create a password" : "Enter your password"}
            required
            minlength={isSignUp ? 8 : 1}
            aria-invalid={errors.password ? "true" : undefined}
            aria-describedby={errors.password ? "auth-password-error" : undefined}
            class="mk-input pr-20"
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            class="absolute inset-y-0 right-0 flex min-w-[44px] items-center justify-center px-3 text-[12.5px] font-semibold text-slate-500 transition-colors hover:text-slate-900"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        {fieldError("password")}
      </div>

      <button
        type="submit"
        disabled={submitting}
        aria-busy={submitting}
        class="mk-btn mk-btn--primary mk-btn--lg mk-btn--block disabled:cursor-wait disabled:opacity-70"
      >
        {submitting
          ? isSignUp ? "Creating account…" : "Signing in…"
          : isSignUp ? "Create free account" : "Sign in"}
        {!submitting && <span class="mk-btn__arrow" aria-hidden="true">→</span>}
      </button>

      <p class="text-center text-[13.5px] leading-[1.5] text-slate-600">
        {isSignUp ? "Already have an account?" : "New to Monogram?"}{" "}
        <a
          href={switchHref}
          class="font-semibold text-[var(--mk-accent-strong)] underline decoration-[var(--mk-accent)]/40 underline-offset-4 transition-colors hover:text-slate-900"
        >
          {isSignUp ? "Log in" : "Create an account"}
        </a>
      </p>
    </form>
  );
}

export default AuthForm;
