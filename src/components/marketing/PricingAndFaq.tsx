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

function CheckIcon({ tone = "muted" }: { tone?: "muted" | "light" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      class={`mt-0.5 h-4 w-4 shrink-0 ${
        tone === "light" ? "text-blue-400" : "text-blue-600"
      }`}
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

export function PricingSection() {
  const [cycle, setCycle] = useState<BillingCycle>("annual");
  const pricing = getProPricingDisplay(cycle);

  return (
    <div>
      {/* Header + Billing Cycle Toggle */}
      <div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <p class="mk-eyebrow">Simple, transparent pricing</p>
          <h2 class="mk-display mt-3 max-w-[20ch] text-[34px] font-extrabold leading-[1.06] tracking-[-0.03em] text-slate-900 [text-wrap:balance] sm:text-[44px]">
            Start free today. Upgrade when you connect your domain.
          </h2>
        </div>

        {/* Monthly / Annual Segmented Toggle */}
        <div class="flex flex-col items-start gap-2 lg:items-end">
          <div role="group" aria-label="Billing cycle" class="mk-seg">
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
              <span>Annual</span>
              <span class="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                Save {pricing.annualSavingsPct}%
              </span>
            </button>
          </div>
          <span class="text-[12.5px] font-medium text-slate-500">
            No hidden fees · Cancel or downgrade in one click
          </span>
        </div>
      </div>

      {/* 3-Card SaaS Pricing Grid */}
      <div class="mt-10 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
        {/* Free Tier */}
        <article class="mk-card mk-card--lift flex flex-col justify-between p-7 sm:p-8">
          <div>
            <div class="border-b border-slate-100 pb-6">
              <div class="flex items-center justify-between gap-3">
                <h3 class="mk-display text-[21px] font-bold tracking-[-0.02em] text-slate-900">
                  Free
                </h3>
                <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11.5px] font-semibold text-slate-600">
                  Starter
                </span>
              </div>
              <p class="mt-2 text-[14px] leading-[1.55] text-slate-600">
                Everything needed to publish a clean, credible dossier today.
              </p>

              <div class="mt-6 flex items-baseline gap-1.5 studio-tabular">
                <span class="mk-display text-[46px] font-extrabold leading-none tracking-[-0.035em] text-slate-900">
                  $0
                </span>
                <span class="text-[14px] font-medium text-slate-500">/forever</span>
              </div>
              <p class="mt-2 text-[12.5px] text-slate-500">No credit card required</p>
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
              class="mk-btn mk-btn--secondary mk-btn--lg mk-btn--block"
            >
              Get Started Free
              <span class="mk-btn__arrow" aria-hidden="true">→</span>
            </a>
          </div>
        </article>

        {/* Pro Tier (Dark Elevated Centerpiece Card) */}
        <article class="mk-plan--featured relative flex flex-col justify-between rounded-[24px] p-7 sm:p-8">
          <div>
            <div class="border-b border-white/10 pb-6">
              <div class="flex items-center justify-between gap-3">
                <h3 class="mk-display text-[22px] font-bold tracking-[-0.02em] text-white">
                  Pro
                </h3>
                <span class="rounded-full bg-blue-500/20 px-3 py-1 text-[11.5px] font-semibold text-blue-200 ring-1 ring-inset ring-blue-400/30">
                  Most popular
                </span>
              </div>
              <p class="mt-2 text-[14px] leading-[1.55] text-slate-300">
                All six themes, private custom domain SSL, and unbranded publishing.
              </p>

              <div key={cycle} class="mk-price-swap mt-6 flex items-baseline gap-1.5 studio-tabular">
                <span
                  data-testid="pro-price-amount"
                  class="mk-display text-[46px] font-extrabold leading-none tracking-[-0.035em] text-white"
                >
                  {pricing.proPrice}
                </span>
                <span class="text-[14px] font-medium text-slate-400">{pricing.proUnit}</span>
              </div>
              <p class="mt-2 text-[12.5px] font-medium text-blue-300 studio-tabular">
                {pricing.proSubtext}
              </p>
            </div>

            <ul class="mt-6 space-y-3 text-[14px] leading-[1.5] text-slate-200">
              {PRO_FEATURES.map((item) => (
                <li key={item} class="flex items-start gap-2.5">
                  <CheckIcon tone="light" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div class="mt-8 pt-2">
            <a
              href={buildSignUpHref({ plan: "pro", cycle })}
              class="mk-btn mk-btn--primary mk-btn--lg mk-btn--block"
            >
              Start Pro Account
              <span class="mk-btn__arrow" aria-hidden="true">→</span>
            </a>
          </div>
        </article>

        {/* Team / Practice Tier */}
        <article class="mk-card mk-card--lift flex flex-col justify-between p-7 sm:p-8">
          <div>
            <div class="border-b border-slate-100 pb-6">
              <div class="flex items-center justify-between gap-3">
                <h3 class="mk-display text-[21px] font-bold tracking-[-0.02em] text-slate-900">
                  Team
                </h3>
                <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11.5px] font-semibold text-slate-600">
                  Practices &amp; labs
                </span>
              </div>
              <p class="mt-2 text-[14px] leading-[1.55] text-slate-600">
                Unified portfolios for medical groups, architecture firms, and research labs.
              </p>

              <div key={cycle} class="mk-price-swap mt-6 flex items-baseline gap-1.5 studio-tabular">
                <span
                  data-testid="team-price-amount"
                  class="mk-display text-[46px] font-extrabold leading-none tracking-[-0.035em] text-slate-900"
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
              class="mk-btn mk-btn--dark mk-btn--lg mk-btn--block"
            >
              Start Team Workspace
              <span class="mk-btn__arrow" aria-hidden="true">→</span>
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
      <div class="lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
        <p class="mk-eyebrow">Frequently asked questions</p>
        <h2 class="mk-display mt-3 text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-slate-900 [text-wrap:balance] sm:text-[38px]">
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
              class={`rounded-2xl bg-white transition-shadow duration-200 ${
                isOpen
                  ? "shadow-[0_0_0_1px_rgb(37_99_235/0.35),0_14px_30px_-20px_rgb(37_99_235/0.3)]"
                  : "shadow-[0_0_0_1px_rgb(15_23_42/0.07)] hover:shadow-[0_0_0_1px_rgb(15_23_42/0.14)]"
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                class="flex w-full cursor-pointer items-center justify-between gap-6 px-6 py-5 text-left"
              >
                <span class="flex items-baseline gap-3.5">
                  <span class="font-mono text-[12.5px] font-semibold text-blue-600 studio-tabular">
                    0{idx + 1}
                  </span>
                  <span class="text-[16px] font-semibold leading-[1.4] text-slate-900">
                    {item.question}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  class={`mk-acc__icon flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[16px] font-medium ${
                    isOpen ? "bg-blue-50 text-blue-600" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  +
                </span>
              </button>

              <div id={panelId} class="mk-acc__panel" data-open={isOpen ? "true" : "false"}>
                <div>
                  <div class="border-t border-slate-100 px-6 pb-5 pt-4 text-[15px] leading-[1.65] text-slate-600">
                    {item.answer}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
