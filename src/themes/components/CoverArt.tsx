import type { CSSProperties } from "preact";
import type { PortfolioSchemaV1, SectionKey } from "../../lib/schema/portfolio";
import { ROLE_PRESETS } from "../../lib/presets/roles";

export type CoverVariant = "swiss" | "obsidian" | "editorial" | "warm";

type P = PortfolioSchemaV1;

/** Unique, trimmed work tags (order-preserving) for filter pills. */
export function extractWorkTags(profile: P): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const item of profile.work.items) {
    const tag = item.tag?.trim();
    if (tag && !seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase());
      tags.push(tag);
    }
  }
  return tags;
}

function safeAccent(accentColor?: string): string {
  return accentColor && /^#[0-9A-Fa-f]{6}$/.test(accentColor.trim())
    ? accentColor.trim()
    : "#0F172A";
}

const SWISS_BG = ["#FFFFFF", "#F1F5F9", "#E2E8F0", "#FEF9C3"];
const OBSIDIAN_BG = "#070B14";
const EDITORIAL_BG = ["#FAF8F2", "#F3EFE5", "#EDE7D8", "#FAF8F2"];
const WARM_BG = ["#FBF7F0", "#F7EDE2", "#F3E8DB", "#FBF7F0"];

function SwissArt({ accent, i }: { accent: string; i: number }) {
  const shift = i * 18;
  return (
    <>
      <rect width="640" height="400" fill={SWISS_BG[i]} />
      {[80, 160, 240, 320].map((y) => (
        <line key={y} x1="0" y1={y} x2="640" y2={y} stroke="#0F172A" stroke-opacity="0.08" />
      ))}
      {[120, 280, 440, 560].map((x) => (
        <line key={x} x1={x} y1="0" x2={x} y2="400" stroke="#0F172A" stroke-opacity="0.08" />
      ))}
      <circle cx={430 - shift} cy={150 + i * 22} r={92 - i * 10} fill={accent} />
      <rect x="56" y="238" width={180 + i * 36} height="22" fill="#0F172A" />
      <rect x="56" y="276" width={120 + i * 24} height="10" fill="#0F172A" opacity="0.55" />
      <rect x="56" y="300" width={86 + i * 18} height="10" fill={accent} opacity="0.75" />
      <rect x="500" y="292" width="84" height="84" fill="none" stroke="#0F172A" stroke-width="3" />
      <path d="M500 334h84M542 292v84" stroke="#0F172A" stroke-width="2" />
    </>
  );
}

function ObsidianArt({ accent, i }: { accent: string; i: number }) {
  const cx = 320 - i * 36;
  return (
    <>
      <rect width="640" height="400" fill={OBSIDIAN_BG} />
      <circle cx={cx} cy="200" r={150 - i * 16} fill="none" stroke={accent} stroke-width="1.5" opacity="0.9" />
      <circle cx={cx} cy="200" r={108 - i * 12} fill="none" stroke={accent} stroke-width="1.5" opacity="0.55" />
      <circle cx={cx} cy="200" r={68 - i * 8} fill={accent} opacity="0.22" />
      <circle cx={cx} cy="200" r={26} fill={accent} />
      <path d="M48 332 C160 268, 240 356, 360 292 S540 220, 612 264" fill="none" stroke={accent} stroke-width="2" opacity="0.65" />
      <path d="M48 356 C180 296, 280 376, 420 316 S560 258, 612 292" fill="none" stroke="#FFFFFF" stroke-width="1.5" opacity="0.35" />
      <circle cx="120" cy="84" r="4" fill="#FFFFFF" opacity="0.8" />
      <circle cx="532" cy="104" r="3" fill={accent} />
      <circle cx="560" cy="320" r="4" fill="#FFFFFF" opacity="0.5" />
    </>
  );
}

function EditorialArt({ accent, i }: { accent: string; i: number }) {
  return (
    <>
      <rect width="640" height="400" fill={EDITORIAL_BG[i]} />
      <rect x="26" y="26" width="588" height="348" fill="none" stroke="#18181B" stroke-width="2" />
      <rect x="38" y="38" width="564" height="324" fill="none" stroke="#18181B" stroke-width="0.75" />
      {Array.from({ length: 9 }).map((_, k) => (
        <line
          key={k}
          x1={70 + k * 62}
          y1="330"
          x2={130 + k * 62}
          y2="84"
          stroke={accent}
          stroke-width="1"
          opacity={0.14 + (k % 3) * 0.1}
        />
      ))}
      <circle cx={452 + i * 18} cy={138 + i * 14} r={58 - i * 7} fill="none" stroke={accent} stroke-width="2.5" />
      <line x1={392 + i * 18} y1="198" x2="512" y2="198" stroke="#18181B" stroke-width="2" />
      <text x="64" y="292" fontFamily="Georgia, serif" fontStyle="italic" fontSize="54" fill="#18181B">
        {["I.", "II.", "III.", "IV."][i]}
      </text>
      <text x="66" y="322" fontFamily="monospace" fontSize="13" letterSpacing="4" fill={accent}>
        PLATE {String(i + 1).padStart(2, "0")}
      </text>
    </>
  );
}

function WarmArt({ accent, i }: { accent: string; i: number }) {
  const drift = i * 24;
  return (
    <>
      <rect width="640" height="400" fill={WARM_BG[i]} />
      <circle cx={468 - drift} cy={122 + i * 18} r="96" fill={accent} opacity="0.20" />
      <circle cx={468 - drift} cy={122 + i * 18} r="58" fill={accent} opacity="0.28" />
      <path d="M-20 330 C140 240, 260 372, 420 286 S600 238, 680 292 L680 420 L-20 420 Z" fill={accent} opacity="0.16" />
      <path d="M-20 362 C160 288, 300 396, 460 322 S620 282, 680 316 L680 420 L-20 420 Z" fill={accent} opacity="0.22" />
      <rect x="58" y="70" width="150" height="150" rx="34" fill="none" stroke={accent} stroke-width="2.5" opacity="0.7" transform={`rotate(${i * 4 - 4} 133 145)`} />
      <circle cx="133" cy="145" r="30" fill={accent} opacity="0.55" />
      <circle cx="586" cy="316" r="12" fill={accent} opacity="0.6" />
      <circle cx="84" cy="326" r="8" fill={accent} opacity="0.45" />
    </>
  );
}

export interface CoverArtProps {
  accentColor?: string;
  /** Alias for `accentColor`. */
  color?: string;
  variant?: CoverVariant;
  index?: number;
  /** Alias for `index`. */
  seed?: number;
  class?: string;
  className?: string;
}

/** Deterministic inline-SVG cover artwork — never `<img>`, `aria-hidden`. */
export function CoverArt({ accentColor, color, variant = "swiss", index = 0, seed, class: cls, className }: CoverArtProps) {
  const accent = safeAccent(accentColor ?? color);
  const rawIndex = seed ?? index;
  const i = ((rawIndex % 4) + 4) % 4;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 640 400"
      preserveAspectRatio="xMidYMid slice"
      data-cover-art={variant}
      data-cover-index={i}
      class={cls ?? className ?? "h-full w-full"}
      role="presentation"
    >
      {variant === "obsidian" && <ObsidianArt accent={accent} i={i} />}
      {variant === "editorial" && <EditorialArt accent={accent} i={i} />}
      {variant === "warm" && <WarmArt accent={accent} i={i} />}
      {variant === "swiss" && <SwissArt accent={accent} i={i} />}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Navigation helpers — strictly derived from the profile's ordered,
// non-empty sections so disabled sections never appear in the navbar.
// (Mirrors registry.resolveOrderedSections without a circular import.)
// ---------------------------------------------------------------------------

function navSectionNonEmpty(profile: P, key: SectionKey): boolean {
  switch (key) {
    case "about": return profile.about.enabled && profile.about.bio.trim().length > 0;
    case "highlights": return profile.highlights.enabled && profile.highlights.items.length > 0;
    case "services": return profile.services.enabled && profile.services.items.length > 0;
    case "work": return profile.work.enabled && profile.work.items.length > 0;
    case "credentials": return profile.credentials.enabled && profile.credentials.items.length > 0;
    case "contact": return true;
  }
}

export function navLinksForProfile(profile: P): Array<{ key: SectionKey; label: string }> {
  const seen = new Set<SectionKey>();
  const out: Array<{ key: SectionKey; label: string }> = [];
  const labelFor = (key: SectionKey): string => {
    const section = profile[key] as { titleOverride?: string } | undefined;
    const override = section?.titleOverride?.trim();
    if (override) return override;
    if (key === "contact") return profile.contact.ctaHeading?.trim() || ROLE_PRESETS[profile.identity.preset].sections[key].label;
    return ROLE_PRESETS[profile.identity.preset].sections[key].label;
  };
  for (const key of profile.sectionOrder) {
    if (seen.has(key)) continue;
    seen.add(key);
    if (navSectionNonEmpty(profile, key)) out.push({ key, label: labelFor(key) });
  }
  if (!seen.has("contact")) out.push({ key: "contact", label: labelFor("contact") });
  return out;
}

export interface SiteNavProps {
  profile: P;
  /** Optional explicit section list (still filtered to non-empty sections). */
  sections?: SectionKey[];
  /** Optional explicit links override; supersedes derived links. */
  links?: Array<{ key: SectionKey; label: string } | string>;
  brand?: string;
  class?: string;
  brandClass?: string;
  linkClass?: string;
  linksClass?: string;
  toggleClass?: string;
  ctaClass?: string;
  ctaStyle?: CSSProperties;
  ctaLabel?: string;
  ctaHref?: string;
  indexed?: boolean;
  hideDrawer?: boolean;
  drawerClass?: string;
  drawerLinkClass?: string;
}

export function MobileDrawer({
  profile,
  sections,
  links: linksProp,
  class: cls,
  linkClass,
  id = "monogram-mobile-nav",
  indexed = false,
}: {
  profile: P;
  sections?: SectionKey[];
  links?: Array<{ key: SectionKey; label: string } | string>;
  class?: string;
  linkClass?: string;
  id?: string;
  indexed?: boolean;
}) {
  const derived = navLinksForProfile(profile);
  const links = linksProp
    ? linksProp.map((l) => (typeof l === "string" ? { key: l as SectionKey, label: l } : l))
    : sections
      ? sections.filter((k) => navSectionNonEmpty(profile, k)).map((k) => derived.find((d) => d.key === k) ?? { key: k, label: k })
      : derived;
  return (
    <div data-nav-drawer hidden data-open="false" id={id} class={cls ?? "border-t border-current/10 px-6 py-4 md:hidden"}>
      <nav aria-label="Mobile sections" class="flex flex-col gap-1">
        {links.map((link, idx) => (
          <a key={link.key} href={`#${link.key}`} data-nav-link data-active="false" class={linkClass ?? "block py-2 text-sm font-semibold"}>
            {indexed && <span class="mr-2 font-mono text-xs opacity-60">{String(idx + 1).padStart(2, "0")}</span>}
            {link.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

export function SiteNav({
  profile,
  brand,
  class: cls,
  brandClass,
  linkClass,
  linksClass,
  toggleClass,
  ctaClass,
  ctaStyle,
  ctaLabel,
  ctaHref = "#contact",
  indexed = false,
  hideDrawer = false,
  sections,
  links: linksProp,
  drawerClass,
  drawerLinkClass,
}: SiteNavProps) {
  const derived = navLinksForProfile(profile);
  const links = linksProp
    ? linksProp.map((l) => (typeof l === "string" ? { key: l as SectionKey, label: l } : l))
    : sections
      ? sections.filter((k) => navSectionNonEmpty(profile, k)).map((k) => derived.find((d) => d.key === k) ?? { key: k, label: k })
      : derived;
  return (
    <header data-site-nav data-scrolled="false" class={cls}>
      <div class="flex items-center justify-between gap-4">
        <a href="#top" data-nav-brand class={brandClass ?? "font-bold"}>
          {brand ?? "[Monogram]"}
        </a>
        <nav aria-label="Sections" class={linksClass ?? "hidden items-center gap-6 md:flex"}>
          {links.map((link, idx) => (
            <a key={link.key} href={`#${link.key}`} data-nav-link data-active="false" class={linkClass ?? "text-sm font-medium opacity-80 hover:opacity-100"}>
              {indexed && <span class="mr-1.5 font-mono text-[11px] opacity-60">{String(idx + 1).padStart(2, "0")}</span>}
              {link.label}
            </a>
          ))}
        </nav>
        <span class="flex items-center gap-2">
          {ctaLabel && (
            <a href={ctaHref} class={ctaClass ?? "hidden sm:inline-flex"} style={ctaStyle}>
              {ctaLabel}
            </a>
          )}
          <button
            type="button"
            data-nav-toggle
            aria-expanded="false"
            aria-controls="monogram-mobile-nav"
            aria-label="Toggle navigation menu"
            class={toggleClass ?? "inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-semibold md:hidden"}
          >
            Menu
          </button>
        </span>
      </div>
      {!hideDrawer && (
        <MobileDrawer profile={profile} sections={sections} links={linksProp} class={drawerClass} linkClass={drawerLinkClass} indexed={indexed} />
      )}
    </header>
  );
}

// ---------------------------------------------------------------------------
// Work filter pills + project quick-view modal (pure markup; the vanilla
// runtime in tenant-interactive.ts drives both).
// ---------------------------------------------------------------------------

export function WorkFilterPills({
  profile,
  class: cls,
  btnClass,
  activeBtnClass,
}: {
  profile: P;
  class?: string;
  btnClass?: string;
  activeBtnClass?: string;
}) {
  const tags = extractWorkTags(profile);
  if (!tags.length) return null;
  const filters = ["all", ...tags];
  return (
    <div class={cls ?? "mb-6 flex flex-wrap gap-2"} role="group" aria-label="Filter work by category">
      {filters.map((filter) => {
        const active = filter === "all";
        return (
          <button
            key={filter}
            type="button"
            data-filter-btn
            data-filter={filter}
            data-active={active ? "true" : "false"}
            aria-pressed={active ? "true" : "false"}
            class={`${btnClass ?? ""} ${active ? activeBtnClass ?? "" : ""}`.trim()}
          >
            {filter === "all" ? "All" : filter}
          </button>
        );
      })}
    </div>
  );
}

export function ProjectModal({ accentColor, class: cls }: { accentColor?: string; class?: string }) {
  const accent = safeAccent(accentColor);
  return (
    <div
      data-project-modal
      hidden
      data-open="false"
      role="dialog"
      aria-modal="true"
      aria-label="Project case study"
      class={cls ?? "fixed inset-0 z-[90] flex items-end justify-center p-4 sm:items-center"}
      style={{ "--accent": accent } as CSSProperties}
    >
      <div data-modal-backdrop class="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" />
      <div
        data-modal-panel
        class="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/40 bg-white/95 text-slate-900 shadow-2xl backdrop-blur-xl dark:bg-slate-900/95 dark:text-slate-50"
      >
        <div data-modal-cover class="aspect-[16/9] w-full overflow-hidden bg-slate-100 [&>svg]:h-full [&>svg]:w-full [&>img]:h-full [&>img]:w-full [&>img]:object-cover" />
        <div class="p-6 sm:p-8">
          <div class="flex items-start justify-between gap-4">
            <span data-modal-tag hidden class="inline-flex rounded-full px-3 py-1 text-xs font-bold tracking-wide uppercase" style={{ backgroundColor: accent, color: "#FFFFFF" }} />
            <button type="button" data-project-close aria-label="Close case study" class="ml-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-current/20 text-lg leading-none hover:opacity-70">
              ×
            </button>
          </div>
          <h3 data-modal-title class="mt-3 text-2xl font-bold tracking-tight" />
          <p data-modal-subtitle class="mt-1 text-sm font-medium opacity-70" />
          <p data-modal-description class="mt-4 leading-relaxed opacity-90" />
          <p class="mt-6">
            <a data-modal-link hidden target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90" style={{ backgroundColor: accent }}>
              Visit project ↗
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
