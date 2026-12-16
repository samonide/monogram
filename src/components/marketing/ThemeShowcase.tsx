import { useEffect, useRef, useState } from "preact/hooks";
import { DEFAULT_APP_HOST } from "../../lib/routing/host";
import type { ProfessionPreset, ThemeId } from "../../lib/schema/portfolio";
import { initPortfolioInteractive } from "../../themes/tenant-interactive";
import { THEME_LIST, THEME_REGISTRY, buildDefaultPreviewProfile } from "../../themes/registry";

const SAMPLE_PRESETS: Array<{ id: ProfessionPreset; label: string; slug: string }> = [
  { id: "doctor", label: "Doctor", slug: "dr-rahman" },
  { id: "researcher", label: "Researcher", slug: "elena-morris" },
  { id: "consultant", label: "Consultant", slug: "marcus-lee" },
  { id: "freelancer", label: "Freelancer", slug: "sofia-alvarez" },
];

/**
 * Interactive marketing showcase (client:visible island): visitors
 * switch theme and profession sample inside a browser-window mockup.
 * Samples come from `buildDefaultPreviewProfile` — the same builder
 * the wizard preview uses.
 */
export function ThemeShowcase() {
  const defaultThemeId =
    (THEME_LIST.find((theme) => theme.tier === "free") ?? THEME_LIST[0]).id;
  const [themeId, setThemeId] = useState<ThemeId>(defaultThemeId);
  const [presetId, setPresetId] = useState<ProfessionPreset>("doctor");
  const containerRef = useRef<HTMLDivElement>(null);

  const sample = SAMPLE_PRESETS.find((s) => s.id === presetId) ?? SAMPLE_PRESETS[0];
  const profile = buildDefaultPreviewProfile(presetId, themeId);
  const ThemeComponent = THEME_REGISTRY[themeId].Component;

  useEffect(() => {
    if (!containerRef.current) return;
    return initPortfolioInteractive(containerRef.current);
  }, [themeId, presetId]);

  return (
    <div class="showcase">
      <div class="showcase-controls">
        <div class="showcase-group" role="group" aria-label="Profession sample">
          {SAMPLE_PRESETS.map((sampleOption) => {
            const selected = sampleOption.id === presetId;
            return (
              <button
                key={sampleOption.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setPresetId(sampleOption.id)}
                class={`showcase-pill${selected ? " showcase-pill--active" : ""}`}
              >
                {sampleOption.label}
              </button>
            );
          })}
        </div>
        <div class="showcase-group" role="group" aria-label="Theme">
          {THEME_LIST.map((theme) => {
            const selected = theme.id === themeId;
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setThemeId(theme.id)}
                class={`showcase-pill showcase-pill--theme${selected ? " showcase-pill--active" : ""}`}
              >
                {theme.name}
                {theme.tier === "pro" && (
                  <span
                    class={`showcase-chip${selected ? " showcase-chip--active" : ""}`}
                  >
                    Pro
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div class="showcase-window">
        <div class="showcase-bar">
          <span class="showcase-dots" aria-hidden="true">
            <span class="h-3 w-3 rounded-full bg-red-400" />
            <span class="h-3 w-3 rounded-full bg-amber-400" />
            <span class="h-3 w-3 rounded-full bg-emerald-400" />
          </span>
          <span class="showcase-address">
            {DEFAULT_APP_HOST}/p/{sample.slug}
          </span>
          <span class="showcase-sample">Sample portfolio</span>
        </div>
        <div ref={containerRef} class="showcase-viewport">
          <ThemeComponent profile={profile} showBadge={true} />
        </div>
      </div>
      <p class="showcase-caption" aria-live="polite">
        {THEME_REGISTRY[themeId].name} — {THEME_REGISTRY[themeId].tagline}
      </p>
    </div>
  );
}

export default ThemeShowcase;
