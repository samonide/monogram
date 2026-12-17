import { useState } from "preact/hooks";
import {
  buildSignUpHref,
  MARKETING_FAQS,
} from "./marketing-data";

const FREE_FEATURES = [
  "Aurelia, Meridian & Monograph themes",
  "Up to 4 work items",
  "One portfolio at monogram-cv.pages.dev/p/your-name",
  "Automatic HTTPS on your monogram-cv.pages.dev page",
  "QR code download as SVG & PNG",
  "Built with Monogram footer badge",
] as const;

const PRO_FEATURES = [
  "Everything in Free, plus:",
  "Nocturne, Folio, Salon, Dossier, Kinetic & Signal themes",
  "Up to 8 work items",
  "Custom domain via CNAME with automatic HTTPS",
  "Hide the Monogram footer badge",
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
  return (
    <div>
      {/* Header */}
      <div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <p class="mk-eyebrow">Simple, transparent pricing</p>
          <h2 class="mk-display mt-3 max-w-[20ch] text-[34px] font-extrabold leading-[1.06] tracking-[-0.03em] text-slate-900 [text-wrap:balance] sm:text-[44px]">
            Start free today. Paid plans are coming soon.
          </h2>
        </div>

        <span class="text-[12.5px] font-medium text-slate-500">
          Free forever · Paid upgrades coming soon
        </span>
      </div>

      {/* Two-card plan grid */}
      <div class="mt-10 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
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
              <p class="mt-6 text-[13px] font-medium text-slate-500">
                Free forever · No credit card required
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
              href={buildSignUpHref({ plan: "free" })}
              class="mk-btn mk-btn--secondary mk-btn--lg mk-btn--block"
            >
              Get Started Free
              <span class="mk-btn__arrow" aria-hidden="true">→</span>
            </a>
          </div>
        </article>

        {/* Pro Tier */}
        <article class="mk-plan--featured relative flex flex-col justify-between rounded-[24px] p-7 sm:p-8">
          <div>
            <div class="border-b border-white/10 pb-6">
              <div class="flex items-center justify-between gap-3">
                <h3 class="mk-display text-[22px] font-bold tracking-[-0.02em] text-white">
                  Pro
                </h3>
                <span class="rounded-full bg-blue-500/20 px-3 py-1 text-[11.5px] font-semibold text-blue-200 ring-1 ring-inset ring-blue-400/30">
                  Coming soon
                </span>
              </div>
              <p class="mt-2 text-[14px] leading-[1.55] text-slate-300">
                All six Pro themes, a custom domain, and unbranded publishing — launching later.
              </p>
              <p class="mt-6 text-[13px] font-medium text-blue-300">
                Paid plans are coming soon. Your Free page works today.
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
            <button
              type="button"
              disabled
              class="mk-btn mk-btn--primary mk-btn--lg mk-btn--block cursor-not-allowed opacity-70"
            >
              Pro — coming soon
            </button>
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
                    isOpen
                      ? "bg-[var(--mk-accent-soft)] text-[var(--mk-accent-strong)]"
                      : "bg-slate-100 text-slate-700"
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
