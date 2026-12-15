import { useMemo, useState } from "preact/hooks";
import { DEMO_PERSONAS } from "../../data/personas";
import { renderMonogramSvgString } from "../../schema/portfolio";
import { buildSignUpHref, checkHandleAvailability } from "./marketing-data";

interface HeroHandleClaimProps {
  /** Unique id so the claim field can appear more than once on a page. */
  inputId?: string;
  tone?: "light" | "dark";
}

export function HeroHandleClaim({ inputId = "hero-handle-input", tone = "light" }: HeroHandleClaimProps) {
  const [rawHandle, setRawHandle] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);

  const check = useMemo(() => checkHandleAvailability(rawHandle), [rawHandle]);
  const dark = tone === "dark";
  const statusId = `${inputId}-status`;

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    if (!rawHandle.trim()) {
      setErrorText(null);
      window.location.href = buildSignUpHref();
      return;
    }
    if (check.status !== "available") {
      setErrorText(check.message);
      return;
    }
    setErrorText(null);
    window.location.href = buildSignUpHref({ handle: check.normalized });
  };

  const hasInput = rawHandle.trim().length > 0;
  const available = check.status === "available";

  return (
    <div class={`w-full max-w-[520px] ${dark ? "mk-claim--dark" : ""}`}>
      <form onSubmit={handleSubmit} noValidate class="flex flex-col gap-2.5 sm:block">
        <div class="mk-claim__field" data-invalid={errorText ? "true" : "false"}>
          <label for={inputId} class="sr-only">
            Choose your monogram.cv address
          </label>
          <div class="flex min-w-0 flex-1 items-center pl-4">
            <input
              id={inputId}
              type="text"
              value={rawHandle}
              onInput={(e) => {
                setRawHandle((e.currentTarget as HTMLInputElement).value);
                if (errorText) setErrorText(null);
              }}
              placeholder="your-name"
              autocomplete="off"
              autocapitalize="off"
              spellcheck={false}
              aria-describedby={statusId}
              aria-invalid={errorText ? "true" : undefined}
              class={`h-10 min-w-0 flex-1 bg-transparent text-[15px] font-semibold focus:outline-none ${
                dark ? "text-white placeholder:text-slate-500" : "text-slate-900 placeholder:text-slate-400"
              }`}
            />
            <span class={`shrink-0 pr-1 font-mono text-[13px] ${dark ? "text-slate-400" : "text-slate-400"}`}>
              .monogram.cv
            </span>
          </div>
          <button type="submit" class="mk-btn mk-btn--primary mk-btn--md hidden sm:inline-flex">
            Claim it free <span class="mk-btn__arrow" aria-hidden="true">→</span>
          </button>
        </div>
        <button type="submit" class="mk-btn mk-btn--primary mk-btn--lg mk-btn--block sm:hidden">
          Claim it free <span class="mk-btn__arrow" aria-hidden="true">→</span>
        </button>
      </form>

      <p
        id={statusId}
        aria-live="polite"
        class={`mt-3 flex min-h-[20px] items-center gap-2 pl-1 text-[13px] font-medium ${
          dark ? "text-slate-400" : "text-slate-500"
        }`}
      >
        {errorText ? (
          <>
            <span class="mk-status-dot bg-red-500" aria-hidden="true" />
            <span class={dark ? "text-red-300" : "text-red-600"}>{errorText}</span>
          </>
        ) : hasInput ? (
          <>
            <span class={`mk-status-dot ${available ? "bg-emerald-500" : "bg-amber-500"}`} aria-hidden="true" />
            <span
              class={
                available
                  ? dark ? "text-emerald-300" : "text-emerald-700"
                  : dark ? "text-amber-300" : "text-amber-700"
              }
            >
              {check.message}
            </span>
          </>
        ) : (
          <>
            <CheckGlyph />
            <span>Free forever</span>
            <span aria-hidden="true" class="opacity-40">·</span>
            <CheckGlyph />
            <span>No credit card</span>
            <span aria-hidden="true" class="hidden opacity-40 sm:inline">·</span>
            <span class="hidden items-center gap-2 sm:inline-flex">
              <CheckGlyph />
              Live in ~4 minutes
            </span>
          </>
        )}
      </p>
    </div>
  );
}

function CheckGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" class="h-3.5 w-3.5 shrink-0 text-blue-500">
      <path d="M3.5 8.5 6.5 11.5 12.5 4.75" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

const PREVIEW_PERSONAS = [
  {
    id: "arif-rahman",
    tabLabel: "Physician",
    accent: "#1D4ED8",
    domain: "dr-rahman.ch",
    themeLabel: "Monograph",
  },
  {
    id: "elena-vance",
    tabLabel: "Architect",
    accent: "#0F766E",
    domain: "elenavance.studio",
    themeLabel: "Atelier",
  },
  {
    id: "nadia-karim",
    tabLabel: "Researcher",
    accent: "#1E3A8A",
    domain: "nadiakarim.org",
    themeLabel: "Broadsheet",
  },
] as const;

export function HeroProductPreview() {
  const [selectedId, setSelectedId] = useState<string>(PREVIEW_PERSONAS[0].id);

  const meta = PREVIEW_PERSONAS.find((item) => item.id === selectedId) ?? PREVIEW_PERSONAS[0];
  const persona = DEMO_PERSONAS.find((p) => p.id === selectedId) ?? DEMO_PERSONAS[0];

  const emblemSvg = useMemo(
    () =>
      renderMonogramSvgString(
        {
          initials: persona.identity.monogramConfig.initials,
          frame: "square",
          weight: "regular",
          finish: "ink",
        },
        meta.accent,
        40,
      ),
    [persona.identity.monogramConfig.initials, meta.accent],
  );

  return (
    <div class="mk-stage-card flex h-full flex-col overflow-hidden rounded-[22px] bg-white">
      {/* Browser chrome */}
      <div class="flex items-center gap-3 border-b border-slate-200/80 bg-slate-50/80 px-4 py-3">
        <div class="flex items-center gap-1.5" aria-hidden="true">
          <span class="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
          <span class="h-2.5 w-2.5 rounded-full bg-[#febc2e]/80" />
          <span class="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
        </div>
        <div class="flex min-w-0 flex-1 items-center justify-center">
          <span class="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 font-mono text-[11.5px] text-slate-500 shadow-[0_0_0_1px_rgb(15_23_42/0.06)]">
            <svg aria-hidden="true" viewBox="0 0 16 16" class="h-3 w-3 shrink-0 text-emerald-600" fill="currentColor">
              <path d="M8 1a3.5 3.5 0 0 0-3.5 3.5V6H4a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 4 15h8a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 12 6h-.5V4.5A3.5 3.5 0 0 0 8 1Zm2 5H6V4.5a2 2 0 1 1 4 0V6Z" />
            </svg>
            <span class="truncate">{meta.domain}</span>
          </span>
        </div>
        <span class="w-[42px]" aria-hidden="true" />
      </div>

      <div class="flex justify-center border-b border-slate-100 px-4 py-2.5">
        <div role="tablist" aria-label="Example portfolios" class="mk-seg">
          {PREVIEW_PERSONAS.map((item) => {
            const active = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedId(item.id)}
                class="mk-seg__btn"
              >
                {item.tabLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live specimen */}
      <div key={persona.id} role="tabpanel" class="studio-popover-in flex flex-1 flex-col justify-between p-6">
        <div>
          <div class="flex items-start justify-between gap-4">
            <div class="flex min-w-0 items-center gap-3.5">
              {persona.identity.avatarUrl ? (
                <img
                  src={persona.identity.avatarUrl}
                  alt=""
                  width={56}
                  height={56}
                  referrerPolicy="no-referrer"
                  class="h-14 w-14 shrink-0 rounded-2xl object-cover shadow-[0_0_0_1px_rgb(15_23_42/0.08)]"
                />
              ) : (
                <div
                  class="h-14 w-14 shrink-0 overflow-hidden rounded-2xl"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: emblemSvg }}
                />
              )}
              <div class="min-w-0">
                <p class="mk-display truncate text-[20px] font-bold tracking-[-0.02em] text-slate-900">
                  {persona.identity.name}
                </p>
                <p class="mt-0.5 truncate text-[13px] font-medium text-slate-600">{persona.identity.headline}</p>
                <p class="mt-1 text-[12px] text-slate-500">
                  {persona.identity.location} · {meta.themeLabel} theme
                </p>
              </div>
            </div>
            <div
              class="hidden h-10 w-10 shrink-0 sm:block"
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: emblemSvg }}
            />
          </div>

          <p class="mt-4 line-clamp-2 text-[13.5px] leading-[1.6] text-slate-600">
            {persona.identity.bio.split("\n")[0]}
          </p>

          <div class="mt-5 grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4">
            {persona.highlights.slice(0, 3).map((metric) => (
              <div key={metric.id} class="min-w-0">
                <div class="mk-display text-[19px] font-bold tracking-[-0.02em] text-slate-900 studio-tabular">
                  {metric.value}
                </div>
                <div class="mt-0.5 truncate text-[11.5px] font-medium text-slate-500">{metric.label}</div>
              </div>
            ))}
          </div>

          {persona.work[0] && (
            <div class="mt-3 rounded-2xl p-4 shadow-[0_0_0_1px_rgb(15_23_42/0.07)]">
              <div class="flex items-center justify-between gap-2 text-[11.5px]">
                <span class="font-semibold text-blue-700">{persona.work[0].category}</span>
                <span class="font-mono text-slate-400 studio-tabular">{persona.work[0].year}</span>
              </div>
              <div class="mt-1 text-[14px] font-semibold text-slate-900">{persona.work[0].title}</div>
              <p class="mt-1 line-clamp-2 text-[12.5px] leading-[1.5] text-slate-600">{persona.work[0].summary}</p>
            </div>
          )}
        </div>

        <div class="mt-5 flex items-center justify-between gap-3 text-[12.5px]">
          <span class="font-medium text-slate-500">Sample portfolio</span>
          <a
            href="#themes"
            class="group inline-flex shrink-0 items-center gap-1 font-semibold text-blue-600 hover:text-blue-700"
          >
            Try all six themes
            <span aria-hidden="true" class="transition-transform duration-200 group-hover:translate-x-0.5">
              →
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}

export default HeroHandleClaim;
