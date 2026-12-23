import { useState } from "preact/hooks";
import type {
  PortfolioSchemaV1 as PortfolioProfile,
  ProfessionPreset,
  ThemeId,
} from "../../lib/schema/portfolio";
import { THEME_LIST, THEME_REGISTRY } from "../../themes/registry";
import { LiveThumbnail } from "./LiveThumbnail";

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
    <div>
      {/* Header Row */}
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
        <div>
          <h1 class="text-[20px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
            Themes
          </h1>
          <p class="mt-0.5 text-[13px] text-[#A1A1AA]">
            All 9 editorial layouts rendered live with your profile content.
          </p>
        </div>
        <a href="/dashboard/editor" class="db-btn-secondary">
          Open Visual Editor →
        </a>
      </div>

      {/* Filter Pills */}
      <div
        class="mt-4 flex flex-wrap gap-1.5"
        role="group"
        aria-label="Filter themes by profession"
      >
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            aria-pressed={filter === opt.id}
            onClick={() => setFilter(opt.id)}
            class={`rounded-full px-3 py-1 text-[12px] font-medium transition ${
              filter === opt.id
                ? "bg-[#FAFAFA] text-[#09090B]"
                : "border border-white/[0.08] bg-[#131316] text-[#A1A1AA] hover:border-white/[0.16] hover:text-[#FAFAFA]"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div
          role="status"
          class="mt-4 rounded-[10px] border border-[#22C55E]/30 bg-[#22C55E]/10 px-4 py-2.5 text-[13px] text-[#86EFAC]"
        >
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          class="mt-4 rounded-[10px] border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-[13px] text-[#FCA5A5]"
        >
          {errorMsg}
        </div>
      )}

      {/* Strict 3-Column Grid */}
      <div class="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visibleThemes.map((theme) => {
          const isActive = profile.theme.id === theme.id;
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
              class={`db-card flex flex-col overflow-hidden transition hover:border-white/[0.16] ${
                isActive ? "border-[#3B82F6]/70 ring-1 ring-[#3B82F6]/25" : ""
              }`}
            >
              <LiveThumbnail
                profile={previewProfile}
                class="border-b border-white/[0.08]"
              />

              <div class="flex items-start justify-between gap-3 p-3.5">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <span
                      class="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                      style={{ backgroundColor: theme.defaultAccent }}
                      aria-hidden="true"
                    />
                    <h2 class="truncate text-[14px] font-semibold tracking-[-0.01em] text-[#FAFAFA]">
                      {theme.name}
                    </h2>
                  </div>
                  <p class="mt-0.5 line-clamp-2 text-[12px] leading-[1.4] text-[#8E8E98]" title={theme.tagline}>
                    {theme.tagline}
                  </p>
                </div>

                <div class="flex shrink-0 items-center gap-1.5">
                  {isActive ? (
                    <>
                      <span class="rounded-full bg-[#22C55E]/[0.12] px-2 py-0.5 text-[11px] font-medium text-[#86EFAC]">
                        Active
                      </span>
                      <a
                        href="/dashboard/editor"
                        class="inline-flex h-[30px] items-center rounded-[7px] border border-white/[0.08] bg-[#1A1A1F] px-2.5 text-[12px] font-medium text-[#FAFAFA] hover:border-white/[0.16]"
                      >
                        Edit
                      </a>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={applyingId !== null}
                      onClick={() => void handleApply(theme.id)}
                      class="inline-flex h-[30px] items-center rounded-[7px] bg-[#FAFAFA] px-3 text-[12px] font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-45"
                    >
                      {applyingId === theme.id ? "..." : "Apply"}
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
