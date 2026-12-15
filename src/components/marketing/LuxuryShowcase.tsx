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
      {/* Elevated Interactive Browser Stage */}
      <div class="mk-stage-card min-w-0 overflow-hidden rounded-[24px] bg-white">
        {/* Toolbar Row 1: Theme Switcher + Viewport + Primary Customize CTA */}
        <div class="flex min-w-0 flex-col justify-between gap-3 border-b border-slate-200/80 bg-slate-50/90 px-4 py-3.5 lg:flex-row lg:items-center lg:px-5">
          <div class="flex min-w-0 items-center gap-3">
            <span class="hidden shrink-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-400 sm:inline">
              Theme
            </span>
            <div class="mk-scroll-x min-w-0 flex-1 py-0.5">
              <div
                role="group"
                aria-label="Select portfolio theme"
                class="mk-seg"
              >
                {STUDIO_THEME_LIST.map((theme) => {
                  const active = theme.id === themeId;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setThemeId(theme.id)}
                      class="mk-seg__btn !px-2.5 !text-[12.5px]"
                    >
                      <span>{theme.name}</span>
                      {theme.tier === "pro" && (
                        <span
                          class={`rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            active
                              ? "bg-blue-50 text-blue-700"
                              : "bg-slate-200/80 text-slate-500"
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
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200/70 pt-3 lg:flex-nowrap lg:border-t-0 lg:pt-0">
            <div
              role="group"
              aria-label="Preview viewport size"
              class="mk-seg shrink-0"
            >
              <button
                type="button"
                aria-pressed={viewport === "desktop"}
                onClick={() => setViewport("desktop")}
                class="mk-seg__btn"
              >
                <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" class="h-3.5 w-3.5">
                  <rect x="1.5" y="2.5" width="13" height="9" rx="1.5" stroke="currentColor" stroke-width="1.4" />
                  <path d="M5.5 14h5M8 11.5V14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
                </svg>
                <span>Desktop</span>
              </button>
              <button
                type="button"
                aria-pressed={viewport === "mobile"}
                onClick={() => setViewport("mobile")}
                class="mk-seg__btn"
              >
                <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" class="h-3.5 w-3.5">
                  <rect x="4" y="1.5" width="8" height="13" rx="1.75" stroke="currentColor" stroke-width="1.4" />
                  <path d="M7 12h2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
                </svg>
                <span>Mobile</span>
              </button>
            </div>

            <a
              href={customizeHref}
              class="mk-btn mk-btn--primary mk-btn--sm"
            >
              Use {themeMeta.name}
              <span class="mk-btn__arrow" aria-hidden="true">→</span>
            </a>
          </div>
        </div>

        {/* Toolbar Row 2: Personas + Live URL Pill */}
        <div class="flex min-w-0 flex-col justify-between gap-2.5 border-b border-slate-200/70 bg-white px-4 py-2.5 sm:flex-row sm:items-center lg:px-5">
          <div class="flex min-w-0 items-center gap-2.5">
            <span class="hidden shrink-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-400 sm:inline">
              Profile
            </span>
            <div class="mk-scroll-x min-w-0 flex-1 py-0.5">
              <div
                role="group"
                aria-label="Select demo persona"
                class="inline-flex items-center gap-1"
              >
                {DEMO_PERSONAS.map((persona) => {
                  const active = persona.id === personaId;
                  return (
                    <button
                      key={persona.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPersonaId(persona.id)}
                      class={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-all duration-150 active:scale-[0.97] ${
                        active
                          ? "bg-slate-900 text-white shadow-xs"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      {persona.identity.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div class="flex shrink-0 items-center justify-between gap-2.5 sm:justify-end">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-mono text-[11.5px] text-slate-600 studio-tabular">
              <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <span class="truncate">{activeDoc.slug}.monogram.cv</span>
            </span>
            <span
              class={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                themeMeta.tier === "pro"
                  ? "bg-blue-50 text-blue-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {themeMeta.tier === "pro" ? "Pro Theme" : "Free Theme"}
            </span>
          </div>
        </div>

        {/* Live Rendered Theme Specimen Viewport */}
        <div
          class={`transition-colors duration-300 ${
            viewport === "mobile"
              ? "flex justify-center bg-slate-100/90 px-4 py-7"
              : "bg-slate-100"
          }`}
        >
          <div
            ref={scrollFrameRef}
            data-stage-viewport={viewport}
            class={`studio-scroll overflow-y-auto overflow-x-hidden transition-[max-width,border-radius,box-shadow] duration-300 ease-out ${
              viewport === "mobile"
                ? "h-[600px] w-full max-w-[390px] rounded-[28px] bg-white shadow-[0_0_0_8px_#0f172a,0_24px_50px_-20px_rgb(15_23_42/0.45)]"
                : "h-[620px] w-full max-w-full bg-white"
            }`}
          >
            <div key={`${themeId}-${personaId}`} class="studio-popover-in">
              <ThemeComponent doc={activeDoc} viewportMode={viewport} />
            </div>
          </div>
        </div>
      </div>

      {/* Spec Footer Row */}
      <div class="mt-4 flex flex-col justify-between gap-2 px-1 text-[13px] text-slate-600 sm:flex-row sm:items-center">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span class="font-semibold text-slate-900">{themeMeta.name}</span>
          <span aria-hidden="true" class="text-slate-300">·</span>
          <span>{themeMeta.subtitle}</span>
          <span aria-hidden="true" class="text-slate-300">·</span>
          <span>{themeMeta.caseStudyKind}</span>
        </div>
        <span class="text-[12.5px] font-medium text-slate-500">
          Interactive preview — click any project inside the frame to inspect
        </span>
      </div>
    </div>
  );
}

export default LuxuryShowcase;
