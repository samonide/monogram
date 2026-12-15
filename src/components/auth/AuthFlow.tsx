import { useEffect, useState } from "preact/hooks";
import {
  checkHandleAvailability,
  deriveHandleFromName,
  getProPricingDisplay,
  normalizeHandleInput,
  validateAccountSignup,
  validateLoginForm,
  type AccountLoginInput,
  type AccountSignupInput,
  type BillingCycle,
  type SignupPlanId,
} from "../marketing/marketing-data";

const DEMO_ACCOUNT_STORAGE_KEY = "monogram:demo-account:v1";

interface DemoAccountRecord {
  fullName: string;
  email: string;
  handle: string;
  plan: SignupPlanId;
  cycle: BillingCycle;
  planConfirmed: boolean;
  createdAt: string;
}

const PLAN_OPTIONS: Array<{
  id: SignupPlanId;
  name: string;
  badge?: string;
  tagline: string;
  perks: readonly string[];
}> = [
  {
    id: "free",
    name: "Free",
    tagline: "Publish on a monogram.cv subdomain with core themes.",
    perks: [
      "Monograph & Obsidian themes",
      "yourname.monogram.cv + automatic HTTPS",
      "Geometric monogram & QR calling card",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    badge: "Recommended",
    tagline: "All 6 themes, custom domain SSL, and zero footer branding.",
    perks: [
      "All 6 themes (Atelier, Broadsheet, Galleria, Archival)",
      "Custom domain (CNAME / A) with auto TLS 1.3",
      "2 GB media galleries & unbranded footer",
    ],
  },
  {
    id: "team",
    name: "Team",
    tagline: "Up to 10 member portfolios with centralized domain controls.",
    perks: [
      "Everything in Pro for up to 10 seats",
      "Shared clinic, studio, or lab directory",
      "Centralized Owner Console & DNS support",
    ],
  },
];

function CheckIcon({ accent }: { accent?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      class={`mt-0.5 h-4 w-4 shrink-0 ${accent ? "text-blue-600" : "text-slate-400"}`}
    >
      <path
        d="M3.5 8.5L6.5 11.5L12.5 4.75"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

function readStoredAccount(): DemoAccountRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DEMO_ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DemoAccountRecord>;
    if (!parsed.email || !parsed.fullName) return null;
    return {
      fullName: parsed.fullName,
      email: parsed.email,
      handle: parsed.handle || deriveHandleFromName(parsed.fullName),
      plan: parsed.plan === "pro" || parsed.plan === "team" ? parsed.plan : "free",
      cycle: parsed.cycle === "monthly" ? "monthly" : "annual",
      planConfirmed: Boolean(parsed.planConfirmed),
      createdAt: parsed.createdAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function writeStoredAccount(record: DemoAccountRecord): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_ACCOUNT_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

function formatPlanLabel(plan: SignupPlanId, cycle: BillingCycle): string {
  if (plan === "free") return "Free ($0/forever)";
  const pricing = getProPricingDisplay(cycle);
  if (plan === "pro") return `Pro (${pricing.proPrice}${pricing.proUnit})`;
  return `Team (${pricing.teamPrice}${pricing.teamUnit})`;
}

function passwordStrength(password: string): { score: number; label: string; color: string } {
  if (!password) return { score: 0, label: "", color: "bg-slate-200" };
  let score = 1;
  if (password.length >= 8) score += 1;
  if (password.length >= 12 && /[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (score === 1) return { score: 1, label: "Too short (min 8 chars)", color: "bg-amber-400" };
  if (score === 2) return { score: 2, label: "Good password", color: "bg-blue-500" };
  return { score: 3, label: "Strong password", color: "bg-emerald-500" };
}

export interface AuthFlowProps {
  mode: "sign-up" | "sign-in";
}

export function AuthFlow({ mode }: AuthFlowProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [claimedHandle, setClaimedHandle] = useState("");
  const [editingHandle, setEditingHandle] = useState(false);
  const [preferredPlan, setPreferredPlan] = useState<SignupPlanId>("pro");
  const [cycle, setCycle] = useState<BillingCycle>("annual");
  const [step, setStep] = useState<"account" | "plan" | "ready">("account");
  const [account, setAccount] = useState<DemoAccountRecord | null>(null);

  const [signupErrors, setSignupErrors] = useState<
    Partial<Record<keyof AccountSignupInput, string>>
  >({});
  const [loginErrors, setLoginErrors] = useState<
    Partial<Record<keyof AccountLoginInput, string>>
  >({});

  const [signedInAccount, setSignedInAccount] = useState<DemoAccountRecord | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const handleParam = params.get("handle");
    const planParam = params.get("plan");
    const cycleParam = params.get("cycle");
    const stepParam = params.get("step");

    if (handleParam) {
      const clean = normalizeHandleInput(handleParam);
      if (clean) setClaimedHandle(clean);
    }
    if (planParam === "free" || planParam === "pro" || planParam === "team") {
      setPreferredPlan(planParam);
    }
    if (cycleParam === "monthly" || cycleParam === "annual") {
      setCycle(cycleParam);
    }

    const stored = readStoredAccount();
    if (mode === "sign-up" && stepParam === "plan" && stored) {
      setAccount(stored);
      setStep("plan");
    } else if (mode === "sign-in" && stored) {
      setEmail(stored.email);
    }
  }, [mode]);

  const handleCreateAccount = (e: Event) => {
    e.preventDefault();
    const validation = validateAccountSignup({ fullName, email, password });
    if (!validation.valid) {
      setSignupErrors(validation.errors);
      return;
    }

    setSignupErrors({});
    const checkedHandle = checkHandleAvailability(claimedHandle);
    const resolvedHandle =
      checkedHandle.status === "available"
        ? checkedHandle.normalized
        : deriveHandleFromName(fullName);

    const nextRecord: DemoAccountRecord = {
      fullName: fullName.trim(),
      email: email.trim(),
      handle: resolvedHandle,
      plan: preferredPlan,
      cycle,
      planConfirmed: false,
      createdAt: new Date().toISOString(),
    };
    writeStoredAccount(nextRecord);
    setAccount(nextRecord);
    setStep("plan");

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleConfirmPlan = (selectedPlan: SignupPlanId) => {
    if (!account) return;
    const updated: DemoAccountRecord = {
      ...account,
      plan: selectedPlan,
      cycle,
      planConfirmed: true,
    };
    writeStoredAccount(updated);
    setAccount(updated);
    setStep("ready");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleLoginSubmit = (e: Event) => {
    e.preventDefault();
    const validation = validateLoginForm({ email, password });
    if (!validation.valid) {
      setLoginErrors(validation.errors);
      return;
    }

    setLoginErrors({});
    const existing = readStoredAccount();
    const normalizedEmail = email.trim().toLowerCase();
    if (existing && existing.email.toLowerCase() === normalizedEmail) {
      setSignedInAccount(existing);
      return;
    }

    const fallbackName = normalizedEmail
      .split("@")[0]
      .replace(/[._-]+/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase());

    const sessionRecord: DemoAccountRecord = {
      fullName: fallbackName || "Member",
      email: email.trim(),
      handle: deriveHandleFromName(fallbackName || "portfolio"),
      plan: "free",
      cycle: "monthly",
      planConfirmed: true,
      createdAt: new Date().toISOString(),
    };
    writeStoredAccount(sessionRecord);
    setSignedInAccount(sessionRecord);
  };

  // =========================================================================
  // LOG IN VIEW (/sign-in)
  // =========================================================================
  if (mode === "sign-in") {
    if (signedInAccount) {
      return (
        <div class="mx-auto w-full max-w-[440px]">
          <div class="studio-popover-in rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <p class="text-[13px] font-semibold text-emerald-700">Signed in</p>
            <h1 class="mk-display mt-2 text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-slate-900">
              Welcome back, {signedInAccount.fullName}.
            </h1>
            <p class="mt-2 text-[14.5px] leading-[1.55] text-slate-600">
              Your portfolio workspace and saved themes are ready in Studio.
            </p>

            <div class="mt-6 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13.5px]">
              <div class="flex items-center justify-between gap-3">
                <span class="text-slate-500">Account</span>
                <span class="truncate font-medium text-slate-900">{signedInAccount.email}</span>
              </div>
              <div class="flex items-center justify-between gap-3">
                <span class="text-slate-500">Plan</span>
                <span class="font-semibold text-slate-900">
                  {formatPlanLabel(signedInAccount.plan, signedInAccount.cycle)}
                </span>
              </div>
            </div>

            <a
              href="/studio"
              class="marketing-press mt-6 flex w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-[14.5px] font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
            >
              Open Studio →
            </a>
          </div>
        </div>
      );
    }

    return (
      <div class="mx-auto w-full max-w-[440px]">
        <div class="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
          <div>
            <h1 class="mk-display text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-slate-900">
              Log in to Monogram.cv
            </h1>
            <p class="mt-1.5 text-[14.5px] leading-[1.55] text-slate-600">
              Access your portfolio editor, custom domain settings, and QR calling card.
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} noValidate class="mt-6 space-y-4">
            <div>
              <label for="login-email" class="block text-[13px] font-semibold text-slate-700">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autocomplete="email"
                value={email}
                onInput={(e) => {
                  setEmail((e.currentTarget as HTMLInputElement).value);
                  if (loginErrors.email) setLoginErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder="name@company.com"
                class={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-[14.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  loginErrors.email
                    ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
                    : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/15"
                }`}
              />
              {loginErrors.email && (
                <p role="alert" class="mt-1 text-[12.5px] font-medium text-red-600">
                  {loginErrors.email}
                </p>
              )}
            </div>

            <div>
              <div class="flex items-center justify-between gap-2">
                <label for="login-password" class="block text-[13px] font-semibold text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  class="text-[12.5px] font-medium text-slate-500 hover:text-slate-900"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autocomplete="current-password"
                value={password}
                onInput={(e) => {
                  setPassword((e.currentTarget as HTMLInputElement).value);
                  if (loginErrors.password) {
                    setLoginErrors((prev) => ({ ...prev, password: undefined }));
                  }
                }}
                placeholder="Enter your password"
                class={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-[14.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  loginErrors.password
                    ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
                    : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/15"
                }`}
              />
              {loginErrors.password && (
                <p role="alert" class="mt-1 text-[12.5px] font-medium text-red-600">
                  {loginErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              class="marketing-press mt-2 flex w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-[14.5px] font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Log in →
            </button>
          </form>

          <div class="mt-6 border-t border-slate-100 pt-5 text-center text-[13.5px] text-slate-600">
            New to Monogram.cv?{" "}
            <a
              href="/sign-up"
              class="font-semibold text-blue-600 hover:text-blue-700 hover:underline underline-offset-4"
            >
              Create an account
            </a>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SIGN UP — STEP 3: WORKSPACE READY
  // =========================================================================
  const pricing = getProPricingDisplay(cycle);

  if (step === "ready" && account) {
    return (
      <div class="w-full max-w-[480px]">
        <div class="mk-card studio-popover-in p-7 sm:p-9">
          <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80">
            <svg viewBox="0 0 20 20" fill="none" class="h-5 w-5" aria-hidden="true">
              <path
                d="M4.5 10.5 8 14l7.5-8"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>

          <p class="mt-5 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-emerald-700">
            Workspace ready
          </p>
          <h2 class="mk-display mt-1.5 text-[30px] font-extrabold leading-[1.08] tracking-[-0.03em] text-slate-900">
            You&rsquo;re all set, {account.fullName}.
          </h2>
          <p class="mt-2.5 text-[14.5px] leading-[1.6] text-slate-600">
            {account.plan === "pro"
              ? "Your Pro workspace is unlocked with all 6 themes, custom domain SSL, and attribution-free publishing."
              : account.plan === "team"
                ? "Your Team workspace is ready for up to 10 member portfolios and centralized domain controls."
                : "Your Free workspace is active. You can upgrade to Pro anytime from Studio."}
          </p>

          <div class="mt-6 space-y-2.5 rounded-2xl bg-slate-50 p-4 text-[13.5px] shadow-[0_0_0_1px_rgb(15_23_42/0.06)]">
            <div class="flex items-center justify-between gap-3">
              <span class="text-slate-500">Portfolio address</span>
              <span class="truncate font-mono font-semibold text-blue-700">
                {account.handle}.monogram.cv
              </span>
            </div>
            <div class="flex items-center justify-between gap-3">
              <span class="text-slate-500">Account email</span>
              <span class="truncate font-medium text-slate-900">{account.email}</span>
            </div>
            <div class="flex items-center justify-between gap-3">
              <span class="text-slate-500">Active plan</span>
              <span class="font-semibold text-slate-900 studio-tabular">
                {formatPlanLabel(account.plan, account.cycle)}
              </span>
            </div>
          </div>

          <a
            href={`/studio?plan=${account.plan}`}
            class="mk-btn mk-btn--primary mk-btn--lg mk-btn--block mt-6"
          >
            Launch Studio
            <span class="mk-btn__arrow" aria-hidden="true">→</span>
          </a>

          <div class="mt-5 flex items-center justify-between text-[13px] text-slate-500">
            <button
              type="button"
              onClick={() => setStep("plan")}
              class="cursor-pointer font-medium text-slate-600 underline underline-offset-4 hover:text-slate-900"
            >
              Change plan
            </button>
            <a href="/" class="hover:text-slate-900">
              Return to homepage
            </a>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SIGN UP — STEP 2: INTERACTIVE PLAN PICKER (RADIO CARDS + BILLING TOGGLE)
  // =========================================================================
  if (step === "plan" && account) {
    const planPrice = (id: SignupPlanId) => {
      if (id === "free") return { amount: "$0", unit: "/forever" };
      if (id === "pro") return { amount: pricing.proPrice, unit: pricing.proUnit };
      return { amount: pricing.teamPrice, unit: pricing.teamUnit };
    };

    const ctaLabel =
      preferredPlan === "free"
        ? "Continue on Free"
        : preferredPlan === "pro"
          ? "Continue with Pro"
          : "Continue with Team";

    return (
      <div class="studio-popover-in w-full max-w-[540px]">
        {/* 2-Step Progress Pill */}
        <div class="mb-6 flex items-center justify-center gap-3 text-[12.5px] font-medium">
          <span class="inline-flex items-center gap-1.5 text-slate-500">
            <span class="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-700">
              ✓
            </span>
            Account
          </span>
          <span class="h-px w-6 bg-slate-300" aria-hidden="true" />
          <span class="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <span class="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
              2
            </span>
            Choose plan
          </span>
        </div>

        <div class="mk-card p-6 sm:p-8">
          <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p class="text-[12.5px] font-semibold text-emerald-700">
                {account.handle}.monogram.cv reserved
              </p>
              <h2 class="mk-display mt-1 text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-900">
                Pick your plan
              </h2>
            </div>

            <div role="group" aria-label="Billing cycle" class="mk-seg self-start">
              <button
                type="button"
                aria-pressed={cycle === "monthly"}
                onClick={() => setCycle("monthly")}
                class="mk-seg__btn"
              >
                Monthly
              </button>
              <button
                type="button"
                aria-pressed={cycle === "annual"}
                onClick={() => setCycle("annual")}
                class="mk-seg__btn"
              >
                Annual -{pricing.annualSavingsPct}%
              </button>
            </div>
          </div>

          <div role="radiogroup" aria-label="Select a plan" class="mt-6 space-y-3">
            {PLAN_OPTIONS.map((opt) => {
              const selected = preferredPlan === opt.id;
              const price = planPrice(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPreferredPlan(opt.id)}
                  class="mk-choice"
                >
                  <span class="mk-choice__radio" aria-hidden="true" />
                  <div class="min-w-0 flex-1">
                    <div class="flex items-baseline justify-between gap-3">
                      <div class="flex items-center gap-2">
                        <span class="mk-display text-[17px] font-bold text-slate-900">
                          {opt.name}
                        </span>
                        {opt.badge && (
                          <span class="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      <div key={`${opt.id}-${cycle}`} class="mk-price-swap shrink-0 studio-tabular">
                        <span
                          data-testid={opt.id === "pro" ? "plan-picker-pro-price" : undefined}
                          class="mk-display text-[20px] font-extrabold text-slate-900"
                        >
                          {price.amount}
                        </span>
                        <span class="text-[12px] font-medium text-slate-500">{price.unit}</span>
                      </div>
                    </div>
                    <p class="mt-1 text-[13px] text-slate-600">{opt.tagline}</p>
                    {selected && (
                      <ul class="mt-3 space-y-1.5 border-t border-blue-100 pt-3 text-[12.5px] text-slate-700">
                        {opt.perks.map((perk) => (
                          <li key={perk} class="flex items-start gap-2">
                            <CheckIcon accent />
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div class="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => handleConfirmPlan(preferredPlan)}
              class="mk-btn mk-btn--primary mk-btn--lg mk-btn--block"
            >
              {ctaLabel}
              <span class="mk-btn__arrow" aria-hidden="true">→</span>
            </button>
            <div class="flex items-center justify-between text-[12.5px] text-slate-500">
              <span>14-day money-back guarantee</span>
              <button
                type="button"
                onClick={() => handleConfirmPlan("free")}
                class="cursor-pointer font-medium text-slate-600 underline underline-offset-4 hover:text-slate-900"
              >
                Skip and use Free
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SIGN UP — STEP 1: CLEAN ACCOUNT CREATION CARD
  // =========================================================================
  const strength = passwordStrength(password);
  const handleStatus = claimedHandle ? checkHandleAvailability(claimedHandle) : null;

  return (
    <div class="mk-enter w-full max-w-[460px]">
      {/* 2-Step Progress Pill */}
      <div class="mb-6 flex items-center justify-center gap-3 text-[12.5px] font-medium">
        <span class="inline-flex items-center gap-1.5 font-semibold text-slate-900">
          <span class="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
            1
          </span>
          Create account
        </span>
        <span class="h-px w-6 bg-slate-300" aria-hidden="true" />
        <span class="inline-flex items-center gap-1.5 text-slate-500">
          <span class="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-600">
            2
          </span>
          Choose plan
        </span>
      </div>

      <div class="mk-card p-7 sm:p-9">
        <div>
          <h2 class="mk-display text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-900">
            Create your account
          </h2>
          <p class="mt-1.5 text-[14.5px] leading-[1.55] text-slate-600">
            Start building your portfolio in minutes. You&rsquo;ll pick your plan next.
          </p>
        </div>

        {/* Live Handle Reservation Pill (Editable) */}
        {(claimedHandle || editingHandle) && (
          <div class="mt-5 rounded-xl bg-blue-50/80 px-3.5 py-2.5 ring-1 ring-blue-200/80">
            {editingHandle ? (
              <div class="flex items-center gap-2">
                <input
                  type="text"
                  value={claimedHandle}
                  onInput={(e) => setClaimedHandle((e.currentTarget as HTMLInputElement).value)}
                  placeholder="your-name"
                  aria-label="Portfolio handle"
                  class="min-w-0 flex-1 bg-transparent font-mono text-[13px] font-semibold text-slate-900 focus:outline-none"
                />
                <span class="font-mono text-[12px] text-slate-500">.monogram.cv</span>
                <button
                  type="button"
                  onClick={() => setEditingHandle(false)}
                  class="cursor-pointer rounded-full bg-white px-2.5 py-1 text-[11.5px] font-semibold text-blue-700 shadow-xs"
                >
                  Done
                </button>
              </div>
            ) : (
              <div class="flex items-center justify-between gap-2 text-[13px]">
                <span class="flex min-w-0 items-center gap-2">
                  <span
                    class={`h-2 w-2 shrink-0 rounded-full ${
                      handleStatus?.status === "available" ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                    aria-hidden="true"
                  />
                  <span class="truncate font-mono font-semibold text-blue-800">
                    {handleStatus?.normalized || claimedHandle}.monogram.cv
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setEditingHandle(true)}
                  class="shrink-0 cursor-pointer text-[12px] font-semibold text-blue-700 hover:underline"
                >
                  Edit
                </button>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleCreateAccount} noValidate class="mt-6 space-y-4">
          <div>
            <label for="signup-name" class="block text-[13px] font-semibold text-slate-700">
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              autocomplete="name"
              value={fullName}
              aria-invalid={signupErrors.fullName ? "true" : undefined}
              onInput={(e) => {
                setFullName((e.currentTarget as HTMLInputElement).value);
                if (signupErrors.fullName) {
                  setSignupErrors((prev) => ({ ...prev, fullName: undefined }));
                }
              }}
              placeholder="Dr. Maya Chen"
              class="mk-input mt-1.5"
            />
            {signupErrors.fullName && (
              <p role="alert" class="mt-1.5 text-[12.5px] font-medium text-red-600">
                {signupErrors.fullName}
              </p>
            )}
          </div>

          <div>
            <label for="signup-email" class="block text-[13px] font-semibold text-slate-700">
              Work or institutional email
            </label>
            <input
              id="signup-email"
              type="email"
              autocomplete="email"
              value={email}
              aria-invalid={signupErrors.email ? "true" : undefined}
              onInput={(e) => {
                setEmail((e.currentTarget as HTMLInputElement).value);
                if (signupErrors.email) {
                  setSignupErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              placeholder="maya.chen@clinic.org"
              class="mk-input mt-1.5"
            />
            {signupErrors.email && (
              <p role="alert" class="mt-1.5 text-[12.5px] font-medium text-red-600">
                {signupErrors.email}
              </p>
            )}
          </div>

          <div>
            <div class="flex items-center justify-between gap-2">
              <label for="signup-password" class="block text-[13px] font-semibold text-slate-700">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                class="cursor-pointer text-[12.5px] font-semibold text-slate-500 transition-colors hover:text-slate-900"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              autocomplete="new-password"
              value={password}
              aria-invalid={signupErrors.password ? "true" : undefined}
              onInput={(e) => {
                setPassword((e.currentTarget as HTMLInputElement).value);
                if (signupErrors.password) {
                  setSignupErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="At least 8 characters"
              class="mk-input mt-1.5"
            />
            {password.length > 0 && !signupErrors.password && (
              <div class="mt-2 flex items-center gap-2">
                <div class="grid flex-1 grid-cols-3 gap-1">
                  {[1, 2, 3].map((bar) => (
                    <span
                      key={bar}
                      class={`h-1 rounded-full transition-colors ${
                        strength.score >= bar ? strength.color : "bg-slate-200"
                      }`}
                    />
                  ))}
                </div>
                <span class="text-[11.5px] font-medium text-slate-500">{strength.label}</span>
              </div>
            )}
            {signupErrors.password && (
              <p role="alert" class="mt-1.5 text-[12.5px] font-medium text-red-600">
                {signupErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            class="mk-btn mk-btn--primary mk-btn--lg mk-btn--block mt-2"
          >
            Create account
            <span class="mk-btn__arrow" aria-hidden="true">→</span>
          </button>

          <p class="text-center text-[12.5px] text-slate-500">
            Free to start · No credit card required
          </p>
        </form>

        <div class="mt-6 border-t border-slate-100 pt-5 text-center text-[13.5px] text-slate-600">
          Want to try before signing up?{" "}
          <a
            href="/studio"
            class="font-semibold text-blue-600 hover:text-blue-700 hover:underline underline-offset-4"
          >
            Open Studio Demo →
          </a>
        </div>
      </div>
    </div>
  );
}

export default AuthFlow;
