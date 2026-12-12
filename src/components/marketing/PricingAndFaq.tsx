import { useState } from "preact/hooks";
import {
  buildSignUpHref,
  getProPricingDisplay,
  MARKETING_FAQS,
  type BillingCycle,
} from "./marketing-data";

const FREE_FEATURES = [
  "Monograph & Obsidian architectural themes",
  "Instant subdomain at yourname.monogram.cv",
  "Structured dossier fields & case study viewers",
  "Custom geometric monogram + QR calling card (SVG & PNG)",
  "Global edge delivery with automatic HTTPS",
] as const;

const PRO_FEATURES = [
  "All 6 themes: unlocks Atelier, Broadsheet, Galleria & Archival",
  "Custom domain (CNAME / A) with automatic TLS 1.3 SSL",
  "2 GB high-resolution media & project case study galleries",
  "Full removal of Monogram.cv footer attribution",
  "Priority edge cache refresh & custom domain QR routing",
] as const;

const TEAM_FEATURES = [
  "Everything in Pro for up to 10 member portfolios",
  "Shared studio, clinic, or research lab directory page",
  "Centralized Owner Console for domains & seat billing",
  "Consistent typography & monogram rules across members",
  "Priority onboarding & DNS migration support",
] as const;

function CheckIcon({ accent }: { accent?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      class={`mt-0.5 h-4 w-4 shrink-0 ${accent ? "text-blue-600" : "text-slate-500"}`}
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

export function PricingSection() {
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const pricing = getProPricingDisplay(cycle);

  return (
    <div>
      {/* Header + Billing Cycle Toggle */}
      <div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <p class="text-[13.5px] font-semibold text-blue-700">
            Simple, transparent pricing
          </p>
          <h2
            class="mt-2 max-w-[20ch] text-[34px] font-extrabold leading-[1.08] tracking-[-0.03em] text-slate-900 [text-wrap:balance] sm:text-[44px]"
            style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
          >
            Start free today. Upgrade when you connect your domain.
          </h2>
        </div>

        {/* Monthly / Annual Toggle */}
        <div class="flex flex-col items-start gap-2 lg:items-end">
          <div
            role="group"
            aria-label="Billing cycle"
            class="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
          >
            <button
              type="button"
              aria-pressed={cycle === "monthly"}
              onClick={() => setCycle("monthly")}
              class={`marketing-press whitespace-nowrap rounded-lg px-4 py-2 text-[13px] font-semibold transition-colors ${
                cycle === "monthly"
                  ? "bg-white text-slate-900 shadow-xs"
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
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Annual · Save {pricing.annualSavingsPct}%
            </button>
          </div>
          <span class="text-[12.5px] font-medium text-slate-500">
            No hidden fees · Cancel or downgrade anytime
          </span>
        </div>
      </div>

      {/* 3-Card SaaS Pricing Grid */}
      <div class="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Free Tier */}
        <article class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div>
            <div class="border-b border-slate-100 pb-6">
              <div class="flex items-center justify-between gap-3">
                <h3
                  class="text-[20px] font-bold tracking-[-0.02em] text-slate-900"
                  style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
                >
                  Free
                </h3>
                <span class="text-[12.5px] font-semibold text-slate-500">Personal starter</span>
              </div>
              <p class="mt-1.5 text-[14px] leading-[1.55] text-slate-600">
                Everything needed to publish a clean, credible dossier today.
              </p>

              <div class="mt-5 flex items-baseline gap-1.5 studio-tabular">
                <span class="font-mono text-[42px] font-bold leading-none tracking-[-0.03em] text-slate-900">
                  $0
                </span>
                <span class="text-[14px] font-medium text-slate-500">/forever</span>
              </div>
              <p class="mt-2 text-[12.5px] text-slate-500">
                No credit card required
              </p>
            </div>

            <ul class="mt-6 space-y-3 text-[14px] leading-[1.5] text-slate-700">
              {FREE_FEATURES.map((item) => (
                <li key={item} class="flex items-start gap-2.5">
                  <CheckIcon />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div class="mt-8 pt-2">
            <a
              href={buildSignUpHref({ plan: "free", cycle })}
              class="marketing-press flex w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-[14px] font-semibold text-slate-900 transition-colors hover:border-slate-900 hover:bg-slate-50"
            >
              Get Started Free
            </a>
          </div>
        </article>

        {/* Pro Tier (Recommended Centerpiece Card) */}
        <article class="flex flex-col justify-between rounded-2xl border-2 border-blue-600 bg-white p-7 shadow-md">
          <div>
            <div class="border-b border-slate-100 pb-6">
              <div class="flex items-center justify-between gap-3">
                <h3
                  class="text-[20px] font-bold tracking-[-0.02em] text-slate-900"
                  style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
                >
                  Pro
                </h3>
                <span class="text-[12.5px] font-semibold text-blue-700">Most popular</span>
              </div>
              <p class="mt-1.5 text-[14px] leading-[1.55] text-slate-600">
                All six themes, private custom domain SSL, and unbranded publishing.
              </p>

              <div class="mt-5 flex items-baseline gap-1.5 studio-tabular">
                <span
                  data-testid="pro-price-amount"
                  class="font-mono text-[42px] font-bold leading-none tracking-[-0.03em] text-slate-900"
                >
                  {pricing.proPrice}
                </span>
                <span class="text-[14px] font-medium text-slate-500">{pricing.proUnit}</span>
              </div>
              <p class="mt-2 text-[12.5px] font-medium text-blue-700 studio-tabular">
                {pricing.proSubtext}
              </p>
            </div>

            <ul class="mt-6 space-y-3 text-[14px] leading-[1.5] text-slate-800">
              {PRO_FEATURES.map((item) => (
                <li key={item} class="flex items-start gap-2.5">
                  <CheckIcon accent />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div class="mt-8 pt-2">
            <a
              href={buildSignUpHref({ plan: "pro", cycle })}
              class="marketing-press flex w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-[14px] font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
            >
              Start Pro Account →
            </a>
          </div>
        </article>

        {/* Team / Practice Tier */}
        <article class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div>
            <div class="border-b border-slate-100 pb-6">
              <div class="flex items-center justify-between gap-3">
                <h3
                  class="text-[20px] font-bold tracking-[-0.02em] text-slate-900"
                  style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
                >
                  Team
                </h3>
                <span class="text-[12.5px] font-semibold text-slate-500">Practices &amp; labs</span>
              </div>
              <p class="mt-1.5 text-[14px] leading-[1.55] text-slate-600">
                Unified portfolios for medical groups, architecture firms, and research labs.
              </p>

              <div class="mt-5 flex items-baseline gap-1.5 studio-tabular">
                <span
                  data-testid="team-price-amount"
                  class="font-mono text-[42px] font-bold leading-none tracking-[-0.03em] text-slate-900"
                >
                  {pricing.teamPrice}
                </span>
                <span class="text-[14px] font-medium text-slate-500">{pricing.teamUnit}</span>
              </div>
              <p class="mt-2 text-[12.5px] text-slate-500 studio-tabular">
                {pricing.teamSubtext}
              </p>
            </div>

            <ul class="mt-6 space-y-3 text-[14px] leading-[1.5] text-slate-700">
              {TEAM_FEATURES.map((item) => (
                <li key={item} class="flex items-start gap-2.5">
                  <CheckIcon />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div class="mt-8 pt-2">
            <a
              href={buildSignUpHref({ plan: "team", cycle })}
              class="marketing-press flex w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-[14px] font-semibold text-slate-900 transition-colors hover:border-slate-900 hover:bg-slate-50"
            >
              Start Team Workspace
            </a>
          </div>
        </article>
      </div>
    </div>
  );
}

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(MARKETING_FAQS[0].id);

  return (
    <div class="grid grid-cols-1 gap-10 lg:grid-cols-12">
      <div class="lg:col-span-4">
        <p class="text-[13.5px] font-semibold text-blue-700">
          Frequently asked questions
        </p>
        <h2
          class="mt-2 text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-900 [text-wrap:balance] sm:text-[38px]"
          style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
        >
          Clear answers before you publish.
        </h2>
        <p class="mt-3 max-w-[36ch] text-[15px] leading-[1.6] text-slate-600">
          Everything you need to know about authoring, custom domains, zero-AI guarantees, and plan portability.
        </p>
      </div>

      <div class="space-y-3 lg:col-span-8">
        {MARKETING_FAQS.map((item, idx) => {
          const isOpen = openId === item.id;
          const panelId = `faq-panel-${item.id}`;
          return (
            <div
              key={item.id}
              class="rounded-2xl border border-slate-200 bg-white transition-colors"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                class="flex w-full items-center justify-between gap-6 px-6 py-5 text-left"
              >
                <span class="flex items-baseline gap-3.5">
                  <span class="font-mono text-[13px] font-semibold text-blue-700 studio-tabular">
                    0{idx + 1}
                  </span>
                  <span class="text-[16px] font-semibold leading-[1.4] text-slate-900">
                    {item.question}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  class="shrink-0 font-mono text-[18px] font-medium text-slate-400 transition-transform duration-200"
                  style={{
                    transitionTimingFunction: "cubic-bezier(0.32, 0.72, 0, 1)",
                    transform: isOpen ? "rotate(45deg)" : "rotate(0deg)",
                  }}
                >
                  +
                </span>
              </button>

              {isOpen && (
                <div
                  id={panelId}
                  class="marketing-accordion-in border-t border-slate-100 px-6 pb-5 pt-4 text-[15px] leading-[1.65] text-slate-600"
                >
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
