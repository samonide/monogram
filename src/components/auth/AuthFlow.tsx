import { useEffect, useState } from "preact/hooks";
import {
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

const FREE_PERKS = [
  "Monograph & Obsidian architectural themes",
  "Instant subdomain at yourname.monogram.cv",
  "Structured dossier & case study viewers",
  "Geometric monogram + QR calling card (SVG & PNG)",
] as const;

const PRO_PERKS = [
  "All 6 themes: unlocks Atelier, Broadsheet, Galleria & Archival",
  "Custom domain (CNAME / A) with automatic TLS 1.3 SSL",
  "2 GB high-resolution media & project galleries",
  "Remove Monogram.cv footer attribution completely",
  "Priority edge refresh & custom domain QR routing",
] as const;

const TEAM_PERKS = [
  "Everything in Pro for up to 10 member portfolios",
  "Shared clinic, studio, or research lab directory",
  "Centralized Owner Console for domains & seat billing",
  "Consistent typography & monogram rules across members",
] as const;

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
        stroke-width="1.8"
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

export interface AuthFlowProps {
  mode: "sign-up" | "sign-in";
}

export function AuthFlow({ mode }: AuthFlowProps) {
  // Shared auth field state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Signup funnel state
  const [claimedHandle, setClaimedHandle] = useState("");
  const [preferredPlan, setPreferredPlan] = useState<SignupPlanId>("pro");
  const [cycle, setCycle] = useState<BillingCycle>("annual");
  const [step, setStep] = useState<"account" | "plan" | "ready">("account");
  const [account, setAccount] = useState<DemoAccountRecord | null>(null);

  // Validation error maps
  const [signupErrors, setSignupErrors] = useState<
    Partial<Record<keyof AccountSignupInput, string>>
  >({});
  const [loginErrors, setLoginErrors] = useState<
    Partial<Record<keyof AccountLoginInput, string>>
  >({});

  // Login confirmation state
  const [signedInAccount, setSignedInAccount] = useState<DemoAccountRecord | null>(
    null,
  );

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
    const resolvedHandle = claimedHandle || deriveHandleFromName(fullName);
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

  const handleSelectPlan = (selectedPlan: SignupPlanId) => {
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
            <h1
              class="mt-2 text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-slate-900"
              style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
            >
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
            <h1
              class="text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-slate-900"
              style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
            >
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

        <p class="mt-5 text-center text-[13px] text-slate-500">
          Just browsing?{" "}
          <a
            href="/studio"
            class="font-medium text-slate-700 underline underline-offset-4 hover:text-slate-900"
          >
            Open Studio in Demo Mode
          </a>
        </p>
      </div>
    );
  }

  // =========================================================================
  // SIGN UP — STEP 3: WORKSPACE READY (/sign-up after choosing plan)
  // =========================================================================
  const pricing = getProPricingDisplay(cycle);

  if (step === "ready" && account) {
    return (
      <div class="mx-auto w-full max-w-[480px]">
        <div class="studio-popover-in rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <p class="text-[13px] font-semibold text-emerald-700">
            Workspace ready
          </p>
          <h1
            class="mt-2 text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-900"
            style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
          >
            You&rsquo;re all set, {account.fullName}.
          </h1>
          <p class="mt-2.5 text-[14.5px] leading-[1.6] text-slate-600">
            {account.plan === "pro"
              ? "Your Pro workspace is unlocked with all 6 themes, custom domain SSL, and attribution-free publishing."
              : account.plan === "team"
                ? "Your Team workspace is ready for up to 10 member portfolios and centralized domain controls."
                : "Your Free workspace is active. You can upgrade to Pro anytime from Studio."}
          </p>

          <div class="mt-6 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13.5px]">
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
            class="marketing-press mt-6 flex w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-3.5 text-[14.5px] font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
          >
            Launch Studio →
          </a>

          <div class="mt-4 flex items-center justify-between text-[13px] text-slate-500">
            <button
              type="button"
              onClick={() => setStep("plan")}
              class="font-medium text-slate-600 underline underline-offset-4 hover:text-slate-900"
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
  // SIGN UP — STEP 2: POST-SIGNUP PLAN SELECTION (SUGGESTING PRO)
  // =========================================================================
  if (step === "plan" && account) {
    return (
      <div class="mx-auto w-full max-w-[1060px] studio-popover-in">
        {/* Clean 2-step indicator */}
        <div class="mb-8 flex items-center justify-center gap-3 text-[13px] font-medium">
          <span class="inline-flex items-center gap-1.5 text-slate-500">
            <span class="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-700">
              ✓
            </span>
            1. Create account
          </span>
          <span aria-hidden="true" class="text-slate-300">/</span>
          <span class="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <span class="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
              2
            </span>
            2. Choose plan
          </span>
        </div>

        {/* Heading + Billing Cycle Switcher */}
        <div class="flex flex-col items-center text-center">
          <p class="text-[13.5px] font-semibold text-emerald-700">
            Account created for {account.email} · {account.handle}.monogram.cv reserved
          </p>
          <h1
            class="mt-2.5 max-w-[24ch] text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-slate-900 [text-wrap:balance] sm:text-[42px]"
            style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
          >
            Choose your plan to launch your portfolio.
          </h1>
          <p class="mt-3 max-w-[54ch] text-[15px] leading-[1.6] text-slate-600">
            Most members start with <strong class="font-semibold text-slate-900">Pro</strong> to unlock all six editorial themes, connect a custom domain with automatic SSL, and publish without footer branding.
          </p>

          <div
            role="group"
            aria-label="Billing cycle"
            class="mt-6 inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
          >
            <button
              type="button"
              aria-pressed={cycle === "monthly"}
              onClick={() => setCycle("monthly")}
              class={`marketing-press whitespace-nowrap rounded-lg px-4 py-2 text-[13px] font-semibold transition-colors ${
                cycle === "monthly"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              aria-pressed={cycle === "annual"}
              onClick={() => setCycle("annual")}
              class={`marketing-press whitespace-nowrap rounded-lg px-4 py-2 text-[13px] font-semibold transition-colors ${
                cycle === "annual"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Annual · Save {pricing.annualSavingsPct}%
            </button>
          </div>
        </div>

        {/* 3-Card Plan Selection Grid — Pro Recommended Centerpiece */}
        <div class="mt-9 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
          {/* Free Tier */}
          <article class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-xs">
            <div>
              <div class="border-b border-slate-100 pb-5">
                <div class="flex items-center justify-between gap-3">
                  <h2
                    class="text-[20px] font-bold tracking-[-0.02em] text-slate-900"
                    style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
                  >
                    Free
                  </h2>
                  <span class="text-[12.5px] font-medium text-slate-500">Starter</span>
                </div>
                <p class="mt-1.5 text-[13.5px] leading-[1.55] text-slate-600">
                  Publish immediately on a monogram.cv subdomain with core themes.
                </p>

                <div class="mt-5 flex items-baseline gap-1.5 studio-tabular">
                  <span class="font-mono text-[38px] font-bold leading-none tracking-[-0.03em] text-slate-900">
                    $0
                  </span>
                  <span class="text-[13.5px] font-medium text-slate-500">/forever</span>
                </div>
                <p class="mt-1.5 text-[12.5px] text-slate-500">No credit card needed</p>
              </div>

              <ul class="mt-5 space-y-2.5 text-[13.5px] leading-[1.5] text-slate-700">
                {FREE_PERKS.map((perk) => (
                  <li key={perk} class="flex items-start gap-2.5">
                    <CheckIcon />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div class="mt-7 pt-2">
              <button
                type="button"
                onClick={() => handleSelectPlan("free")}
                class="marketing-press flex w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-[14px] font-semibold text-slate-900 transition-colors hover:border-slate-900 hover:bg-slate-50"
              >
                Start on Free
              </button>
            </div>
          </article>

          {/* Pro Tier — Recommended Premium Upsell */}
          <article class="flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-blue-600 bg-white shadow-md">
            <div>
              <div class="bg-blue-600 px-7 py-2.5 text-[12.5px] font-semibold text-white whitespace-nowrap">
                Recommended · Most popular
              </div>

              <div class="p-7">
                <div class="border-b border-slate-100 pb-5">
                  <div class="flex items-center justify-between gap-3">
                    <h2
                      class="text-[22px] font-bold tracking-[-0.02em] text-slate-900"
                      style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
                    >
                      Pro
                    </h2>
                    <span class="text-[12.5px] font-semibold text-blue-700">
                      {cycle === "annual" ? "Save 27%" : "Cancel anytime"}
                    </span>
                  </div>
                  <p class="mt-1.5 text-[13.5px] leading-[1.55] text-slate-600">
                    All six publication-grade themes, your own custom domain, and zero footer branding.
                  </p>

                  <div class="mt-5 flex items-baseline gap-1.5 studio-tabular">
                    <span
                      data-testid="plan-picker-pro-price"
                      class="font-mono text-[42px] font-bold leading-none tracking-[-0.03em] text-slate-900"
                    >
                      {pricing.proPrice}
                    </span>
                    <span class="text-[14px] font-medium text-slate-500">{pricing.proUnit}</span>
                  </div>
                  <p class="mt-1.5 text-[12.5px] font-medium text-blue-700 studio-tabular">
                    {pricing.proSubtext}
                  </p>
                </div>

                <ul class="mt-5 space-y-2.5 text-[13.5px] leading-[1.5] text-slate-800">
                  {PRO_PERKS.map((perk) => (
                    <li key={perk} class="flex items-start gap-2.5">
                      <CheckIcon accent />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div class="px-7 pb-7">
              <button
                type="button"
                onClick={() => handleSelectPlan("pro")}
                class="marketing-press flex w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-3.5 text-[14.5px] font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
              >
                Continue with Pro →
              </button>
              <p class="mt-2.5 text-center text-[12px] text-slate-500">
                14-day money-back guarantee · Switch or cancel in one click
              </p>
            </div>
          </article>

          {/* Team Tier */}
          <article class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-xs">
            <div>
              <div class="border-b border-slate-100 pb-5">
                <div class="flex items-center justify-between gap-3">
                  <h2
                    class="text-[20px] font-bold tracking-[-0.02em] text-slate-900"
                    style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
                  >
                    Team
                  </h2>
                  <span class="text-[12.5px] font-medium text-slate-500">Practices &amp; labs</span>
                </div>
                <p class="mt-1.5 text-[13.5px] leading-[1.55] text-slate-600">
                  Unified portfolios and domain controls for clinics, studios, and research labs.
                </p>

                <div class="mt-5 flex items-baseline gap-1.5 studio-tabular">
                  <span class="font-mono text-[38px] font-bold leading-none tracking-[-0.03em] text-slate-900">
                    {pricing.teamPrice}
                  </span>
                  <span class="text-[13.5px] font-medium text-slate-500">{pricing.teamUnit}</span>
                </div>
                <p class="mt-1.5 text-[12.5px] text-slate-500 studio-tabular">
                  {pricing.teamSubtext}
                </p>
              </div>

              <ul class="mt-5 space-y-2.5 text-[13.5px] leading-[1.5] text-slate-700">
                {TEAM_PERKS.map((perk) => (
                  <li key={perk} class="flex items-start gap-2.5">
                    <CheckIcon />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div class="mt-7 pt-2">
              <button
                type="button"
                onClick={() => handleSelectPlan("team")}
                class="marketing-press flex w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-[14px] font-semibold text-slate-900 transition-colors hover:border-slate-900 hover:bg-slate-50"
              >
                Continue with Team
              </button>
            </div>
          </article>
        </div>

        <div class="mt-8 text-center">
          <button
            type="button"
            onClick={() => handleSelectPlan("free")}
            class="text-[13.5px] font-medium text-slate-500 underline underline-offset-4 transition-colors hover:text-slate-900"
          >
            Not sure yet? Skip for now and continue on Free →
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SIGN UP — STEP 1: CLEAN CLASSIC ACCOUNT CREATION CARD (/sign-up)
  // =========================================================================
  return (
    <div class="mx-auto w-full max-w-[440px]">
      {/* Clean 2-step indicator */}
      <div class="mb-6 flex items-center justify-center gap-3 text-[13px] font-medium">
        <span class="inline-flex items-center gap-1.5 font-semibold text-slate-900">
          <span class="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
            1
          </span>
          1. Create account
        </span>
        <span aria-hidden="true" class="text-slate-300">/</span>
        <span class="inline-flex items-center gap-1.5 text-slate-500">
          <span class="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-600">
            2
          </span>
          2. Choose plan
        </span>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
        <div>
          <h1
            class="text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-slate-900"
            style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
          >
            Create your account
          </h1>
          <p class="mt-1.5 text-[14.5px] leading-[1.55] text-slate-600">
            Start building your portfolio in minutes. You&rsquo;ll pick your plan next.
          </p>
        </div>

        {claimedHandle && (
          <div class="mt-4 flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-[13px]">
            <span class="text-slate-600">Reserving</span>
            <span class="truncate font-mono font-semibold text-blue-700">
              {claimedHandle}.monogram.cv
            </span>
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
              onInput={(e) => {
                setFullName((e.currentTarget as HTMLInputElement).value);
                if (signupErrors.fullName) {
                  setSignupErrors((prev) => ({ ...prev, fullName: undefined }));
                }
              }}
              placeholder="Dr. Maya Chen"
              class={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-[14.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                signupErrors.fullName
                  ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
                  : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/15"
              }`}
            />
            {signupErrors.fullName && (
              <p role="alert" class="mt-1 text-[12.5px] font-medium text-red-600">
                {signupErrors.fullName}
              </p>
            )}
          </div>

          <div>
            <label for="signup-email" class="block text-[13px] font-semibold text-slate-700">
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              autocomplete="email"
              value={email}
              onInput={(e) => {
                setEmail((e.currentTarget as HTMLInputElement).value);
                if (signupErrors.email) {
                  setSignupErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              placeholder="maya.chen@clinic.org"
              class={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-[14.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                signupErrors.email
                  ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
                  : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/15"
              }`}
            />
            {signupErrors.email && (
              <p role="alert" class="mt-1 text-[12.5px] font-medium text-red-600">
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
                class="text-[12.5px] font-medium text-slate-500 hover:text-slate-900"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              autocomplete="new-password"
              value={password}
              onInput={(e) => {
                setPassword((e.currentTarget as HTMLInputElement).value);
                if (signupErrors.password) {
                  setSignupErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="At least 8 characters"
              class={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-[14.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                signupErrors.password
                  ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
                  : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/15"
              }`}
            />
            {signupErrors.password && (
              <p role="alert" class="mt-1 text-[12.5px] font-medium text-red-600">
                {signupErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            class="marketing-press mt-2 flex w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-[14.5px] font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Create account →
          </button>

          <p class="text-center text-[12.5px] text-slate-500">
            Free to start · No credit card required
          </p>
        </form>

        <div class="mt-6 border-t border-slate-100 pt-5 text-center text-[13.5px] text-slate-600">
          Already have an account?{" "}
          <a
            href="/sign-in"
            class="font-semibold text-blue-600 hover:text-blue-700 hover:underline underline-offset-4"
          >
            Log in
          </a>
        </div>
      </div>

      <p class="mt-5 text-center text-[13px] text-slate-500">
        Want to test first?{" "}
        <a
          href="/studio"
          class="font-medium text-slate-700 underline underline-offset-4 hover:text-slate-900"
        >
          Open Studio in Demo Mode
        </a>
      </p>
    </div>
  );
}

export default AuthFlow;
