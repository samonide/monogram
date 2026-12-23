import { useState } from "preact/hooks";
import type {
  PortfolioSchemaV1 as PortfolioProfile,
  ProfessionPreset,
  ThemeId,
} from "../../lib/schema/portfolio";
import { THEME_LIST, THEME_REGISTRY } from "../../themes/registry";

type RoleFilter = "all" | ProfessionPreset;

const FILTER_OPTIONS: ReadonlyArray<{ id: RoleFilter; label: string }> = [
  { id: "all", label: "All 9" },
  { id: "doctor", label: "Doctor" },
  { id: "researcher", label: "Researcher" },
  { id: "consultant", label: "Consultant" },
  { id: "freelancer", label: "Freelancer" },
  { id: "educator", label: "Educator" },
  { id: "general", label: "General" },
];

export interface ThemeGalleryProps {
  profile: PortfolioProfile;
  onApplyTheme: (themeId: ThemeId) => Promise<void>;
}

export function ThemeGallery({ profile, onApplyTheme }: ThemeGalleryProps) {
  const [filter, setFilter] = useState<RoleFilter>("all");
  const [applyingId, setApplyingId] = useState<ThemeId | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const visibleThemes =
    filter === "all"
      ? THEME_LIST
      : THEME_LIST.filter((t) => t.recommendedPresets.includes(filter));

  const handleApply = async (themeId: ThemeId) => {
    if (applyingId) return;
    setApplyingId(themeId);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onApplyTheme(themeId);
      setStatusMsg(`Applied ${THEME_REGISTRY[themeId].name} to your draft.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not apply theme.");
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <div class="space-y-5">
      <section class="rounded-2xl border border-[#E7E1D8] bg-white p-5 sm:p-6">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p class="font-mono text-[11px] uppercase tracking-wider text-[#6F665D]">
              Themes Gallery
            </p>
            <h1 class="mk-display mt-1 text-2xl font-bold tracking-tight text-[#1A1714] sm:text-3xl">
              Preview all 9 editorial themes with your own content
            </h1>
            <p class="mt-1 text-sm text-[#57534E]">
              Every theme is included. Apply in one click or fine-tune typography, spacing, and accent tokens in the Visual Editor.
            </p>
          </div>
          <a
            href="/dashboard/editor"
            class="inline-flex min-h-[40px] items-center justify-center rounded-full border border-[#D6CEC2] bg-white px-4 py-2 text-sm font-semibold text-[#1A1714] hover:bg-[#F6F2EC]"
          >
            Customize in Editor →
          </a>
        </div>

        <div class="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter themes by profession">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={filter === opt.id}
              onClick={() => setFilter(opt.id)}
              class={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === opt.id
                  ? "bg-[#1A1714] text-white"
                  : "border border-[#E7E1D8] bg-[#FAF8F5] text-[#57534E] hover:bg-[#F6F2EC]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {statusMsg && (
          <div role="status" class="mt-4 rounded-xl border border-emerald-200 bg-[#ECFDF5] px-4 py-2.5 text-sm text-[#047857]">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div role="alert" class="mt-4 rounded-xl border border-red-200 bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C]">
            {errorMsg}
          </div>
        )}
      </section>

      <div class="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {visibleThemes.map((theme) => {
          const isActive = profile.theme.id === theme.id;
          const ThemeComponent = theme.Component;
          const previewProfile: PortfolioProfile = {
            ...profile,
            theme: {
              ...profile.theme,
              id: theme.id,
              accentColor: isActive ? profile.theme.accentColor : theme.defaultAccent,
            },
          };

          return (
            <article
              key={theme.id}
              class={`flex flex-col overflow-hidden rounded-2xl border bg-white transition ${
                isActive ? "border-[#9F1D2C] ring-1 ring-[#9F1D2C]/20" : "border-[#E7E1D8]"
              }`}
            >
              <div class="relative aspect-[16/10] w-full overflow-hidden border-b border-[#E7E1D8] bg-[#FAF8F5]">
                <div
                  class="pointer-events-none select-none origin-top-left"
                  style={{
                    width: "1200px",
                    height: "750px",
                    transform: "scale(0.27)",
                  }}
                  aria-hidden="true"
                >
                  <ThemeComponent
                    profile={previewProfile}
                    showBadge={!profile.theme.hideFooterBadge}
                  />
                </div>
              </div>

              <div class="flex flex-1 flex-col p-4">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span
                      class="h-3 w-3 rounded-full border border-black/10"
                      style={{ backgroundColor: theme.defaultAccent }}
                      aria-hidden="true"
                    />
                    <h2 class="text-base font-bold text-[#1A1714]">{theme.name}</h2>
                  </div>
                  {isActive && (
                    <span class="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
                      Active
                    </span>
                  )}
                </div>

                <p class="mt-1.5 flex-1 text-xs leading-relaxed text-[#57534E]">
                  {theme.tagline}
                </p>

                <div class="mt-4 flex items-center gap-2">
                  {isActive ? (
                    <a
                      href="/dashboard/editor"
                      class="inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full bg-[#1A1714] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                    >
                      Customize in Editor →
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled={applyingId !== null}
                      onClick={() => void handleApply(theme.id)}
                      class="inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full bg-[#9F1D2C] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#7F1522] disabled:opacity-40"
                    >
                      {applyingId === theme.id ? "Applying..." : "Apply theme"}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
