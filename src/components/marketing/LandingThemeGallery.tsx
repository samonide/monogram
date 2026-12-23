import { useState } from "preact/hooks";
import type { ProfessionPreset } from "../../lib/schema/portfolio";
import {
  THEME_LIST,
  THEME_REGISTRY,
  buildDefaultPreviewProfile,
} from "../../themes/registry";

type RoleFilter = "all" | ProfessionPreset;

const ROLE_FILTERS: ReadonlyArray<{ id: RoleFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "doctor", label: "Doctor" },
  { id: "researcher", label: "Researcher" },
  { id: "consultant", label: "Consultant" },
  { id: "freelancer", label: "Freelancer" },
  { id: "educator", label: "Educator" },
  { id: "general", label: "General" },
];

export function LandingThemeGallery() {
  const [filter, setFilter] = useState<RoleFilter>("all");
  const activePreset: ProfessionPreset = filter === "all" ? "doctor" : filter;
  const visibleThemes =
    filter === "all"
      ? THEME_LIST
      : THEME_LIST.filter((t) => t.recommendedPresets.includes(filter));

  return (
    <div>
      <div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p class="mk-eyebrow">Nine editorial themes</p>
          <h2 class="mk-display mt-3 max-w-[22ch] text-[34px] font-extrabold leading-[1.06] tracking-[-0.03em] text-slate-900 [text-wrap:balance] sm:text-[44px]">
            Switch layouts without rewriting a single word.
          </h2>
        </div>
        <p class="max-w-[44ch] text-[15.5px] leading-[1.6] text-slate-600">
          Every theme is unlocked free at launch. Filter by profession to preview layouts live, then open one directly in the studio wizard.
        </p>
      </div>

      {/* Role Filter Pills */}
      <div
        class="mt-8 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Preview themes by role"
      >
        {ROLE_FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            class={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              filter === item.id
                ? "bg-[#1A1714] text-white"
                : "border border-[#D6CEC2] bg-white text-[#57534E] hover:border-[#1A1714] hover:text-[#1A1714]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Live Theme Grid */}
      <div class="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {visibleThemes.map((theme) => {
          const profile = buildDefaultPreviewProfile(activePreset, theme.id);
          const ThemeComponent = THEME_REGISTRY[theme.id].Component;
          const wizardHref = `/wizard?theme=${theme.id}&preset=${activePreset}`;

          return (
            <article
              key={theme.id}
              class="flex flex-col overflow-hidden rounded-2xl border border-[#E7E1D8] bg-white shadow-[0_1px_2px_rgb(26_23_20/0.04)] transition hover:border-[#C7BCAE] hover:shadow-md"
            >
              <div class="relative aspect-[16/10] w-full overflow-hidden border-b border-[#E7E1D8] bg-[#FAF8F5]">
                <div
                  class="pointer-events-none select-none origin-top-left"
                  style={{
                    width: "1200px",
                    height: "750px",
                    transform: "scale(0.31)",
                  }}
                  aria-hidden="true"
                >
                  <ThemeComponent profile={profile} showBadge={true} />
                </div>
              </div>

              <div class="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div class="flex items-center justify-between gap-2">
                    <h3 class="mk-display flex items-center gap-2 text-lg font-bold text-[#1A1714]">
                      <span
                        class="inline-block h-3 w-3 rounded-full border border-black/10"
                        style={{ backgroundColor: theme.defaultAccent }}
                        aria-hidden="true"
                      />
                      <span>{theme.name}</span>
                    </h3>
                    <span class="rounded-full bg-[#F6F2EC] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#57534E]">
                      Included free
                    </span>
                  </div>
                  <p class="mt-1.5 text-sm leading-relaxed text-[#57534E]">
                    {theme.tagline}
                  </p>
                </div>

                <div class="mt-4 border-t border-[#F1ECE4] pt-3">
                  <a
                    href={wizardHref}
                    class="inline-flex items-center gap-1.5 text-sm font-semibold text-[#9F1D2C] hover:underline"
                  >
                    Start with {theme.name}
                    <span aria-hidden="true">→</span>
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default LandingThemeGallery;
