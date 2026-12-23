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
      <p id={`auth-${field}-error`} class="mt-1.5 text-[12px] font-medium leading-[1.4] text-[#FCA5A5]">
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
        <div class="rounded-[10px] border border-[#3B82F6]/30 bg-[#3B82F6]/10 px-4 py-3 text-[13px] leading-[1.5] text-[#93C5FD]">
          <span class="font-medium text-[#FAFAFA]">Your page address</span>
          <div class="db-mono mt-0.5 break-all text-[12.5px] text-[#FAFAFA]">
            {DEFAULT_APP_HOST}/p/{initialHandle}
          </div>
        </div>
      )}

      {generalError && (
        <div
          role="alert"
          class="rounded-[10px] border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-[13px] font-medium leading-[1.5] text-[#FCA5A5]"
        >
          {generalError}
        </div>
      )}

      {isSignUp && (
        <div>
          <label for="auth-full-name" class="block text-[13px] font-medium text-[#A1A1AA]">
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
            class="db-input mt-1.5 h-10 w-full px-3.5 text-[14px]"
          />
          {fieldError("fullName")}
        </div>
      )}

      <div>
        <label for="auth-email" class="block text-[13px] font-medium text-[#A1A1AA]">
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
          class="db-input mt-1.5 h-10 w-full px-3.5 text-[14px]"
        />
        {fieldError("email")}
      </div>

      <div>
        <div class="flex items-baseline justify-between gap-3">
          <label for="auth-password" class="text-[13px] font-medium text-[#A1A1AA]">
            Password
          </label>
          {isSignUp && (
            <span class="text-[12px] text-[#8E8E98]">At least 8 characters</span>
          )}
        </div>
        <div class="relative mt-1.5">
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
            class="db-input h-10 w-full px-3.5 pr-16 text-[14px]"
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            class="absolute inset-y-0 right-0 flex min-w-[44px] items-center justify-center px-3 text-[12px] font-medium text-[#A1A1AA] transition-colors hover:text-[#FAFAFA]"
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
        class="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[8px] bg-[#FAFAFA] px-4 text-[13.5px] font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:cursor-wait disabled:opacity-45"
      >
        {submitting
          ? isSignUp ? "Creating account…" : "Signing in…"
          : isSignUp ? "Create free account" : "Sign in"}
        {!submitting && <span aria-hidden="true">→</span>}
      </button>

      <p class="text-center text-[13px] leading-[1.5] text-[#8E8E98]">
        {isSignUp ? "Already have an account?" : "New to Monogram?"}{" "}
        <a
          href={switchHref}
          class="font-medium text-[#FAFAFA] underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-white"
        >
          {isSignUp ? "Log in" : "Create an account"}
        </a>
      </p>
    </form>
  );
}

export default AuthForm;
