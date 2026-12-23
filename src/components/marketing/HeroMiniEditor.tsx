import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type {
  ProfessionPreset,
  SectionKey,
  ThemeId,
} from "../../lib/schema/portfolio";
import {
  THEME_LIST,
  THEME_REGISTRY,
  buildDefaultPreviewProfile,
} from "../../themes/registry";

const HERO_ROLES: ReadonlyArray<{ id: ProfessionPreset; label: string }> = [
  { id: "doctor", label: "Doctor" },
  { id: "freelancer", label: "Designer" },
  { id: "consultant", label: "Consultant" },
  { id: "researcher", label: "Researcher" },
];

const HERO_ACCENTS = ["#9F1D2C", "#1D4ED8", "#047857", "#3F3F46"] as const;

type HeroSectionId = "identity" | SectionKey;

const SECTION_LABELS: Record<HeroSectionId, string> = {
  identity: "Hero",
  about: "About",
  highlights: "Highlights",
  work: "Work",
  services: "Services",
  credentials: "Credentials",
  contact: "Contact",
};

const QUICK_SECTIONS: ReadonlyArray<HeroSectionId> = [
  "identity",
  "about",
  "work",
  "credentials",
];

export interface HeroMiniScale {
  frameWidth: number;
  contentWidth: number;
  scale: number;
}

/**
 * Pure scale helper for HeroMiniEditor: fits the rendered theme cleanly
 * inside any stage width (including 390px mobile) with zero clipping.
 */
export function computeHeroMiniScale(
  stageWidth: number,
  viewport: "desktop" | "mobile",
): HeroMiniScale {
  const safeStage = Number.isFinite(stageWidth) && stageWidth > 0 ? stageWidth : 580;
  const contentWidth = viewport === "mobile" ? 390 : 1120;
  const frameWidth =
    viewport === "mobile"
      ? Math.min(280, Math.max(200, Math.floor(safeStage)))
      : Math.max(240, Math.floor(safeStage));
  const scale = Math.min(1, frameWidth / contentWidth);
  return { frameWidth, contentWidth, scale };
}

interface SectionRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function HeroMiniEditor() {
  const [preset, setPreset] = useState<ProfessionPreset>("doctor");
  const [themeId, setThemeId] = useState<ThemeId>("aurelia");
  const [accentOverride, setAccentOverride] = useState<string | null>(null);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [selectedSection, setSelectedSection] = useState<HeroSectionId>("identity");
  const [hoveredSection, setHoveredSection] = useState<HeroSectionId | null>(null);
  const [hiddenSections, setHiddenSections] = useState<SectionKey[]>([]);
  const [stageWidth, setStageWidth] = useState<number>(580);
  const [selectedRect, setSelectedRect] = useState<SectionRect | null>(null);
  const [hoveredRect, setHoveredRect] = useState<SectionRect | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const userChoseViewportRef = useRef(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640 && !userChoseViewportRef.current) {
      setViewport("mobile");
    }
    const el = stageRef.current;
    if (!el) return;

    const measure = () => {
      const width = el.getBoundingClientRect().width;
      if (width > 0) {
        setStageWidth(width);
        if (!userChoseViewportRef.current) {
          setViewport(width < 520 ? "mobile" : "desktop");
        }
      }
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const profile = useMemo(() => {
    const base = buildDefaultPreviewProfile(preset, themeId);
    return {
      ...base,
      hiddenSections,
      theme: {
        ...base.theme,
        accentColor: accentOverride ?? THEME_REGISTRY[themeId].defaultAccent,
      },
    };
  }, [preset, themeId, accentOverride, hiddenSections]);

  const { frameWidth, contentWidth, scale } = computeHeroMiniScale(stageWidth, viewport);
  const ThemeComponent = THEME_REGISTRY[themeId].Component;
  const activeAccent = profile.theme.accentColor;
  const isSelectedHidden =
    selectedSection !== "identity" && hiddenSections.includes(selectedSection);

  const measureSectionRect = (sectionId: HeroSectionId | null): SectionRect | null => {
    const frame = frameRef.current;
    if (!frame || !sectionId) return null;
    const target = frame.querySelector(`[data-editor-section="${sectionId}"]`) as HTMLElement | null;
    if (!target) return null;
    const frameBox = frame.getBoundingClientRect();
    const targetBox = target.getBoundingClientRect();
    if (frameBox.width === 0 || targetBox.width === 0) return null;
    return {
      top: Math.max(0, targetBox.top - frameBox.top + frame.scrollTop),
      left: Math.max(0, targetBox.left - frameBox.left + frame.scrollLeft),
      width: Math.min(frame.clientWidth || frameBox.width, targetBox.width),
      height: Math.max(24, targetBox.height),
    };
  };

  useEffect(() => {
    const rect = measureSectionRect(selectedSection);
    setSelectedRect(rect);
    const frame = frameRef.current;
    if (frame && rect) {
      const targetTop = Math.max(0, rect.top - 16);
      if (typeof frame.scrollTo === "function") {
        frame.scrollTo({ top: targetTop, behavior: "smooth" });
      } else {
        frame.scrollTop = targetTop;
      }
    }
  }, [selectedSection, themeId, preset, viewport, stageWidth, hiddenSections]);

  useEffect(() => {
    setHoveredRect(hoveredSection && hoveredSection !== selectedSection ? measureSectionRect(hoveredSection) : null);
  }, [hoveredSection, selectedSection, themeId, preset, viewport, stageWidth]);

  const handleCanvasClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    const sectionEl = target?.closest?.("[data-editor-section]") as HTMLElement | null;
    if (!sectionEl) return;
    event.preventDefault();
    const key = sectionEl.getAttribute("data-editor-section") as HeroSectionId | null;
    if (key && key in SECTION_LABELS) {
      setSelectedSection(key);
    }
  };

  const handleCanvasMove = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    const sectionEl = target?.closest?.("[data-editor-section]") as HTMLElement | null;
    const key = sectionEl?.getAttribute("data-editor-section") as HeroSectionId | null;
    if (key && key in SECTION_LABELS) {
      if (hoveredSection !== key) setHoveredSection(key);
    } else if (hoveredSection !== null) {
      setHoveredSection(null);
    }
  };

  const toggleSelectedVisibility = () => {
    if (selectedSection === "identity") return;
    setHiddenSections((prev) =>
      prev.includes(selectedSection)
        ? prev.filter((k) => k !== selectedSection)
        : [...prev, selectedSection],
    );
  };

  const wizardHref = `/wizard?theme=${themeId}&preset=${preset}`;

  return (
    <div
      class="overflow-hidden rounded-[22px] border border-[#27272A] bg-[#141417] text-[#F4F4F5] shadow-[0_28px_60px_-24px_rgb(15_23_42/0.45)]"
      data-hero-mini-editor
    >
      {/* Top Studio Chrome */}
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#27272A] bg-[#18181B] px-3.5 py-2.5">
        <div class="flex items-center gap-2">
          <span class="flex items-center gap-1.5" aria-hidden="true">
            <span class="h-2.5 w-2.5 rounded-full bg-[#3F3F46]" />
            <span class="h-2.5 w-2.5 rounded-full bg-[#3F3F46]" />
            <span class="h-2.5 w-2.5 rounded-full bg-[#3F3F46]" />
          </span>
          <div class="ml-1 flex items-center gap-1 rounded-lg bg-[#222226] p-0.5" role="group" aria-label="Sample role">
            {HERO_ROLES.map((role) => (
              <button
                key={role.id}
                type="button"
                aria-pressed={preset === role.id}
                onClick={() => setPreset(role.id)}
                class={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                  preset === role.id
                    ? "bg-[#F4F4F5] text-[#111113]"
                    : "text-[#A1A1AA] hover:text-white"
                }`}
              >
                {role.label}
              </button>
            ))}
          </div>
        </div>

        <div class="flex items-center gap-2">
          <div class="flex items-center gap-0.5 rounded-lg bg-[#222226] p-0.5" role="group" aria-label="Preview viewport">
            <button
              type="button"
              aria-pressed={viewport === "desktop"}
              onClick={() => {
                userChoseViewportRef.current = true;
                setViewport("desktop");
              }}
              class={`rounded-md px-2 py-1 font-mono text-[10.5px] font-semibold transition ${
                viewport === "desktop"
                  ? "bg-[#0099FF] text-white"
                  : "text-[#A1A1AA] hover:text-white"
              }`}
            >
              Desktop
            </button>
            <button
              type="button"
              aria-pressed={viewport === "mobile"}
              onClick={() => {
                userChoseViewportRef.current = true;
                setViewport("mobile");
              }}
              class={`rounded-md px-2 py-1 font-mono text-[10.5px] font-semibold transition ${
                viewport === "mobile"
                  ? "bg-[#0099FF] text-white"
                  : "text-[#A1A1AA] hover:text-white"
              }`}
            >
              Mobile
            </button>
          </div>
          <a
            href={wizardHref}
            class="hidden rounded-md bg-[#9F1D2C] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#7F1522] sm:inline-flex"
          >
            Open full editor →
          </a>
        </div>
      </div>

      {/* Theme Switcher + Accent Dots */}
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#27272A] bg-[#18181B]/90 px-3.5 py-2">
        <div class="flex flex-wrap items-center gap-1" role="group" aria-label="Switch theme">
          {THEME_LIST.map((theme) => (
            <button
              key={theme.id}
              type="button"
              aria-pressed={themeId === theme.id}
              onClick={() => {
                setThemeId(theme.id);
                setAccentOverride(null);
              }}
              class={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                themeId === theme.id
                  ? "bg-white/15 text-white ring-1 ring-[#0099FF]"
                  : "text-[#A1A1AA] hover:bg-white/5 hover:text-white"
              }`}
            >
              {theme.name}
            </button>
          ))}
        </div>

        <div class="flex items-center gap-1.5" role="group" aria-label="Accent color">
          {HERO_ACCENTS.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Use accent ${hex}`}
              aria-pressed={activeAccent.toLowerCase() === hex.toLowerCase()}
              onClick={() => setAccentOverride(hex)}
              class={`h-4 w-4 rounded-full transition ${
                activeAccent.toLowerCase() === hex.toLowerCase()
                  ? "ring-2 ring-[#0099FF] ring-offset-2 ring-offset-[#18181B]"
                  : "ring-1 ring-white/30 opacity-90 hover:opacity-100"
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>

      {/* Interactive Canvas Stage */}
      <div
        class="relative overflow-hidden px-3 py-4 sm:px-4"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)",
          backgroundSize: "16px 16px",
        }}
      >
        {/* Contextual Framer-Blue Inspector Pill */}
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0099FF]/50 bg-[#18181B]/95 px-3 py-1.5 text-xs shadow-lg">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="rounded bg-[#0099FF] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-white">
              {SECTION_LABELS[selectedSection]}
            </span>
            <div class="flex items-center gap-1" role="group" aria-label="Select canvas section">
              {QUICK_SECTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  aria-pressed={selectedSection === sec}
                  onClick={() => setSelectedSection(sec)}
                  class={`rounded px-1.5 py-0.5 text-[11px] font-medium transition ${
                    selectedSection === sec
                      ? "bg-[#0099FF]/20 text-[#7DD3FC]"
                      : "text-[#A1A1AA] hover:text-white"
                  }`}
                >
                  {SECTION_LABELS[sec]}
                </button>
              ))}
            </div>
          </div>

          <div class="flex items-center gap-2">
            {selectedSection !== "identity" && (
              <button
                type="button"
                onClick={toggleSelectedVisibility}
                class="rounded-md border border-[#3F3F46] bg-[#222226] px-2 py-0.5 text-[11px] font-medium text-[#E4E4E7] hover:border-[#0099FF]"
              >
                {isSelectedHidden ? "Show section" : "Hide section"}
              </button>
            )}
            <a
              href={wizardHref}
              class="font-mono text-[11px] font-semibold text-[#7DD3FC] hover:underline"
            >
              Use {THEME_REGISTRY[themeId].name} →
            </a>
          </div>
        </div>

        {/* Live Scaled Portfolio Frame */}
        <div ref={stageRef} class="flex w-full justify-center">
          <div
            ref={frameRef}
            onClick={handleCanvasClick}
            onMouseMove={handleCanvasMove}
            onMouseLeave={() => setHoveredSection(null)}
            data-selected-section={selectedSection}
            class="relative h-[360px] overflow-x-hidden overflow-y-auto rounded-xl border border-white/15 bg-white shadow-2xl transition-all duration-200"
            style={{ width: `${frameWidth}px`, maxWidth: "100%" }}
          >
            {/* Per-section Hover Bounding Box */}
            {hoveredRect && hoveredSection && (
              <div
                aria-hidden="true"
                class="pointer-events-none absolute z-20 border border-dashed border-[#0099FF]/80 bg-[#0099FF]/[0.05]"
                style={{
                  top: `${hoveredRect.top}px`,
                  left: `${hoveredRect.left}px`,
                  width: `${hoveredRect.width}px`,
                  height: `${hoveredRect.height}px`,
                }}
              >
                <span class="absolute top-0 left-0 rounded-br bg-[#0099FF]/90 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-white">
                  {SECTION_LABELS[hoveredSection]}
                </span>
              </div>
            )}

            {/* Per-section Selection Bounding Box */}
            {selectedRect ? (
              <div
                aria-hidden="true"
                data-selection-box
                class="pointer-events-none absolute z-30 border-2 border-[#0099FF] bg-[#0099FF]/[0.06]"
                style={{
                  top: `${selectedRect.top}px`,
                  left: `${selectedRect.left}px`,
                  width: `${selectedRect.width}px`,
                  height: `${selectedRect.height}px`,
                }}
              >
                <span class="absolute top-0 left-0 rounded-br bg-[#0099FF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white shadow">
                  {SECTION_LABELS[selectedSection]} · {THEME_REGISTRY[themeId].name}
                </span>
              </div>
            ) : (
              <div class="pointer-events-none absolute top-2 left-2 z-10 rounded bg-[#0099FF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white shadow">
                {SECTION_LABELS[selectedSection]} · {THEME_REGISTRY[themeId].name}
              </div>
            )}

            <div
              class="origin-top-left cursor-pointer"
              style={{
                width: `${contentWidth}px`,
                transform: `scale(${scale})`,
              }}
            >
              <ThemeComponent profile={profile} showBadge={true} disableIds={true} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default HeroMiniEditor;
