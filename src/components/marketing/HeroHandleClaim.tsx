import { useMemo, useState } from "preact/hooks";
import { DEMO_PERSONAS } from "../../data/personas";
import { renderMonogramSvgString } from "../../schema/portfolio";
import { buildSignUpHref, checkHandleAvailability } from "./marketing-data";

export function HeroHandleClaim() {
  const [rawHandle, setRawHandle] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);

  const check = useMemo(() => checkHandleAvailability(rawHandle), [rawHandle]);

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    const targetHandle = rawHandle.trim();
    if (!targetHandle) {
      setErrorText(null);
      if (typeof window !== "undefined") {
        window.location.href = buildSignUpHref();
      }
      return;
    }
    if (check.status !== "available") {
      setErrorText(check.message);
      return;
    }
    setErrorText(null);
    if (typeof window !== "undefined") {
      window.location.href = buildSignUpHref({ handle: check.normalized });
    }
  };

  return (
    <div class="mt-8">
      <form
        onSubmit={handleSubmit}
        noValidate
        class="flex flex-col gap-2.5 sm:flex-row sm:items-stretch"
      >
        <div class="flex min-w-0 flex-1 items-center rounded-xl border border-slate-300 bg-white px-3.5 py-2 shadow-xs transition-colors focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15">
          <label for="hero-handle-input" class="sr-only">
            Claim your monogram.cv handle
          </label>
          <input
            id="hero-handle-input"
            type="text"
            value={rawHandle}
            onInput={(e) => {
              setRawHandle((e.currentTarget as HTMLInputElement).value);
              if (errorText) setErrorText(null);
            }}
            placeholder="your-name"
            autocomplete="off"
            spellcheck={false}
            class="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <span class="shrink-0 pl-2 font-mono text-[13px] font-medium text-slate-400">
            .monogram.cv
          </span>
        </div>

        <button
          type="submit"
          class="marketing-press inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-blue-600 px-6 py-3.5 text-[14.5px] font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          Claim &amp; Start Free →
        </button>
      </form>

      <div class="mt-2.5 min-h-[20px] text-[13px]">
        {errorText ? (
          <p role="alert" class="font-medium text-red-600">
            {errorText}
          </p>
        ) : rawHandle.trim() ? (
          <p
            class={`font-medium ${
              check.status === "available" ? "text-emerald-700" : "text-amber-700"
            }`}
          >
            {check.message}
          </p>
        ) : (
          <p class="text-slate-500">
            Free forever on monogram.cv · No credit card required · Live in under 5 minutes
          </p>
        )}
      </div>
    </div>
  );
}

const PREVIEW_PERSONAS = [
  {
    id: "arif-rahman",
    tabLabel: "Physician",
    accent: "#1D4ED8",
    domain: "dr-rahman.ch",
    themeLabel: "Monograph Theme",
  },
  {
    id: "elena-vance",
    tabLabel: "Architect",
    accent: "#0F766E",
    domain: "elenavance.studio",
    themeLabel: "Atelier Theme",
  },
  {
    id: "nadia-karim",
    tabLabel: "Researcher",
    accent: "#1E3A8A",
    domain: "nadiakarim.org",
    themeLabel: "Broadsheet Theme",
  },
] as const;

export function HeroProductPreview() {
  const [selectedId, setSelectedId] = useState<string>(PREVIEW_PERSONAS[0].id);

  const meta =
    PREVIEW_PERSONAS.find((item) => item.id === selectedId) ?? PREVIEW_PERSONAS[0];
  const persona =
    DEMO_PERSONAS.find((p) => p.id === selectedId) ?? DEMO_PERSONAS[0];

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
    <div class="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Light SaaS Browser Chrome */}
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div class="flex items-center gap-2 min-w-0">
          <div class="flex items-center gap-1.5" aria-hidden="true">
            <span class="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span class="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span class="h-2.5 w-2.5 rounded-full bg-slate-300" />
          </div>
          <span class="ml-1 truncate font-mono text-[12px] font-medium text-slate-600">
            https://{meta.domain}
          </span>
        </div>

        {/* Role Preview Switcher */}
        <div
          role="tablist"
          aria-label="Preview customer examples"
          class="inline-flex items-center rounded-lg bg-slate-200/75 p-0.5"
        >
          {PREVIEW_PERSONAS.map((item) => {
            const active = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedId(item.id)}
                class={`marketing-press whitespace-nowrap rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                  active
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {item.tabLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Specimen Card Body */}
      <div key={persona.id} class="studio-popover-in flex flex-1 flex-col justify-between p-6">
        <div>
          <div class="flex items-start justify-between gap-4">
            <div class="flex items-center gap-3.5 min-w-0">
              {persona.identity.avatarUrl ? (
                <img
                  src={persona.identity.avatarUrl}
                  alt={persona.identity.name}
                  referrerPolicy="no-referrer"
                  class="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                />
              ) : (
                <div
                  class="h-14 w-14 shrink-0 overflow-hidden rounded-xl"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: emblemSvg }}
                />
              )}
              <div class="min-w-0">
                <h2
                  class="truncate text-[21px] font-bold tracking-[-0.02em] text-slate-900"
                  style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
                >
                  {persona.identity.name}
                </h2>
                <p class="mt-0.5 text-[13.5px] font-medium text-slate-600">
                  {persona.identity.headline}
                </p>
                <p class="mt-1 text-[12px] text-slate-500">
                  {persona.identity.location} · {meta.themeLabel}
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

          {/* 3 Quantified Career Metrics */}
          <div class="mt-5 grid grid-cols-3 gap-3 border-y border-slate-100 py-4">
            {persona.highlights.slice(0, 3).map((metric) => (
              <div key={metric.id} class="min-w-0">
                <div class="font-mono text-[18px] font-bold tracking-[-0.02em] text-slate-900 studio-tabular">
                  {metric.value}
                </div>
                <div class="mt-0.5 truncate text-[12px] font-medium text-slate-600">
                  {metric.label}
                </div>
              </div>
            ))}
          </div>

          {/* Featured Work Row */}
          {persona.work[0] && (
            <div class="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
              <div class="flex items-center justify-between gap-2 text-[12px] text-slate-500">
                <span class="font-semibold text-blue-700">{persona.work[0].category}</span>
                <span class="font-mono studio-tabular">{persona.work[0].year}</span>
              </div>
              <div class="mt-1 text-[14px] font-semibold text-slate-900">
                {persona.work[0].title}
              </div>
              <p class="mt-1 line-clamp-2 text-[12.5px] leading-[1.5] text-slate-600">
                {persona.work[0].summary}
              </p>
            </div>
          )}
        </div>

        <div class="mt-5 flex items-center justify-between gap-3 pt-1 text-[12.5px]">
          <span class="font-medium text-slate-500">
            Auto TLS SSL · Print QR Card Included
          </span>
          <a
            href="#themes"
            class="shrink-0 font-semibold text-blue-600 hover:text-blue-700 hover:underline underline-offset-4"
          >
            Inspect full theme →
          </a>
        </div>
      </div>
    </div>
  );
}

export default HeroHandleClaim;
