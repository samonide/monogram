import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { DEMO_PERSONAS } from "../../data/personas";
import {
  STUDIO_THEME_CATALOG,
  STUDIO_THEME_LIST,
  type PortfolioDocument,
  type StudioThemeId,
} from "../../schema/portfolio";
import { STUDIO_THEME_COMPONENTS } from "../../themes/studio";
import { buildStudioCustomizeHref } from "./marketing-data";

type StageViewport = "desktop" | "mobile";

export function LuxuryShowcase() {
  const [personaId, setPersonaId] = useState<string>(DEMO_PERSONAS[0].id);
  const [themeId, setThemeId] = useState<StudioThemeId>("monograph");
  const [viewport, setViewport] = useState<StageViewport>("desktop");
  const scrollFrameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setViewport("mobile");
    }
  }, []);

  const activeDoc: PortfolioDocument = useMemo(() => {
    const base = DEMO_PERSONAS.find((p) => p.id === personaId) ?? DEMO_PERSONAS[0];
    const themeMeta = STUDIO_THEME_CATALOG[themeId];
    return {
      ...base,
      themeId,
      themeOptions: {
        ...base.themeOptions,
        accentColor: themeMeta.defaultAccent,
        fontPairing: themeMeta.defaultFontPairing,
      },
    };
  }, [personaId, themeId]);

  useEffect(() => {
    scrollFrameRef.current?.scrollTo({ top: 0 });
  }, [personaId, themeId, viewport]);

  const ThemeComponent = STUDIO_THEME_COMPONENTS[themeId];
  const themeMeta = STUDIO_THEME_CATALOG[themeId];
  const customizeHref = buildStudioCustomizeHref(themeId, personaId);

  return (
    <div class="flex min-w-0 flex-col" data-testid="live-theme-stage">
      {/* Light SaaS Card Shell */}
      <div class="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Row 1: 6 Real Themes Switcher + Viewport + Customize CTA */}
        <div class="flex min-w-0 flex-col justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3.5 lg:flex-row lg:items-center lg:px-5">
          <div class="flex min-w-0 items-center gap-3 overflow-x-auto pb-1 lg:pb-0">
            <span class="shrink-0 text-[12px] font-semibold text-slate-500">
              Theme
            </span>
            <div
              role="group"
              aria-label="Select portfolio theme"
              class="flex items-center gap-1 rounded-xl bg-slate-200/75 p-1"
            >
              {STUDIO_THEME_LIST.map((theme) => {
                const active = theme.id === themeId;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setThemeId(theme.id)}
                    class={`marketing-press whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors duration-150 ${
                      active
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <span>{theme.name}</span>
                    {theme.tier === "pro" && (
                      <span
                        class={`ml-1.5 text-[11px] font-semibold ${
                          active ? "text-blue-600" : "text-slate-500"
                        }`}
                      >
                        Pro
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200 pt-2.5 lg:flex-nowrap lg:border-t-0 lg:pt-0">
            {/* Desktop / Mobile Viewport Toggle */}
            <div
              role="group"
              aria-label="Preview viewport size"
              class="inline-flex shrink-0 items-center rounded-lg bg-slate-200/75 p-0.5"
            >
              <button
                type="button"
                aria-pressed={viewport === "desktop"}
                onClick={() => setViewport("desktop")}
                class={`marketing-press whitespace-nowrap rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  viewport === "desktop"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Desktop
              </button>
              <button
                type="button"
                aria-pressed={viewport === "mobile"}
                onClick={() => setViewport("mobile")}
                class={`marketing-press whitespace-nowrap rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  viewport === "mobile"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Mobile
              </button>
            </div>

            <a
              href={customizeHref}
              class="marketing-press whitespace-nowrap shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Customize this theme →
            </a>
          </div>
        </div>

        {/* Row 2: 4 Realistic Personas + Live URL Bar */}
        <div class="flex min-w-0 flex-col justify-between gap-2.5 border-b border-slate-200 bg-white px-4 py-2.5 sm:flex-row sm:items-center lg:px-5">
          <div class="flex min-w-0 items-center gap-2.5 overflow-x-auto pb-1 sm:pb-0">
            <span class="shrink-0 text-[12px] font-semibold text-slate-500">
              Profile
            </span>
            <div
              role="group"
              aria-label="Select demo persona"
              class="flex items-center gap-1"
            >
              {DEMO_PERSONAS.map((persona) => {
                const active = persona.id === personaId;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPersonaId(persona.id)}
                    class={`marketing-press whitespace-nowrap shrink-0 rounded-lg px-3 py-1 text-[12.5px] font-medium transition-colors ${
                      active
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {persona.identity.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div class="flex items-center justify-between gap-2.5 font-mono text-[12px] text-slate-500 studio-tabular sm:justify-end">
            <span class="truncate">{activeDoc.slug}.monogram.cv</span>
            <span aria-hidden="true" class="text-slate-300">
              ·
            </span>
            <span class="shrink-0 font-sans text-[12px] font-semibold text-blue-700">
              {themeMeta.tier === "pro" ? "Pro Theme" : "Free Theme"}
            </span>
          </div>
        </div>

        {/* Live Rendered Theme Specimen Viewport */}
        <div
          class={`bg-slate-100 ${
            viewport === "mobile" ? "flex justify-center px-4 py-6" : ""
          }`}
        >
          <div
            ref={scrollFrameRef}
            data-stage-viewport={viewport}
            class={`studio-scroll overflow-y-auto overflow-x-hidden transition-[width] duration-200 ${
              viewport === "mobile"
                ? "h-[600px] w-full max-w-[390px] rounded-2xl border border-slate-300 bg-white shadow-sm"
                : "h-[600px] w-full bg-white"
            }`}
          >
            <ThemeComponent doc={activeDoc} viewportMode={viewport} />
          </div>
        </div>
      </div>

      {/* Clean Spec Footer Row */}
      <div class="mt-3.5 flex flex-col justify-between gap-2 text-[13px] text-slate-600 sm:flex-row sm:items-center">
        <div>
          <span class="font-semibold text-slate-900">{themeMeta.name}</span>
          <span aria-hidden="true" class="mx-2 text-slate-300">
            ·
          </span>
          <span>{themeMeta.subtitle}</span>
          <span aria-hidden="true" class="mx-2 text-slate-300">
            ·
          </span>
          <span>{themeMeta.caseStudyKind}</span>
        </div>
        <span class="text-[12.5px] font-medium text-slate-500">
          Interactive preview · Click any project inside the frame to open the reader
        </span>
      </div>
    </div>
  );
}

export default LuxuryShowcase;
