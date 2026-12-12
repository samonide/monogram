import type { CSSProperties } from "preact";
import type { PortfolioSchemaV1, SectionKey } from "../lib/schema/portfolio";
import { contrastForeground, MonogramAvatar } from "./components/MonogramAvatar";
import { FooterBadge } from "./components/FooterBadge";
import {
  BioParagraphs,
  ContactBlock,
  CredentialItems,
  HighlightItems,
  ServiceItems,
  WorkItems,
} from "./components/SectionBlocks";
import { ProjectModal, SiteNav, WorkFilterPills } from "./components/CoverArt";
import { SafeLink, formatPrimaryActionHref, formatSafeHttpsUrl } from "./components/SafeLink";
import { PLATFORM_LABELS, ThemeIcon } from "./components/ThemeIcons";
import type { ThemeProps } from "./registry";
import { resolveOrderedSections, resolveSectionHeading } from "./registry";

const pad = (n: number) => String(n + 1).padStart(2, "0");
const GLASS = "glow-surface rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-md";
const MIX = (accent: string, pct: number) => `color-mix(in srgb, ${accent} ${pct}%, transparent)`;

function SectionCard({ profile, sectionKey, index, children }: { profile: PortfolioSchemaV1; sectionKey: SectionKey; index: number; children: preact.ComponentChildren }) {
  const heading = resolveSectionHeading(profile, sectionKey);
  return (
    <section data-section id={sectionKey} data-reveal class={`${GLASS} p-6 sm:p-8`} data-glow-surface>
      <div class="flex items-baseline gap-3">
        <span class="font-mono text-xs font-bold tracking-widest" style={{ color: profile.theme.accentColor }}>{pad(index)}</span>
        <h2 class="text-sm font-bold tracking-[0.18em] text-slate-300 uppercase">{heading}</h2>
        <span class="h-px flex-1 bg-white/10" aria-hidden="true" />
      </div>
      <div class="mt-6">{children}</div>
    </section>
  );
}

export function CompactShowcase({ profile, showBadge, previewAvatarDataUrl }: ThemeProps) {
  const accent = profile.theme.accentColor;
  const sections = resolveOrderedSections(profile);
  const copyValue = profile.contact.primaryAction.value?.trim() ?? "";
  const primaryHref = formatPrimaryActionHref(profile.contact.primaryAction);
  const fg = contrastForeground(accent);

  const sectionBody = (key: SectionKey) => {
    switch (key) {
      case "about":
        return <BioParagraphs bio={profile.about.bio} class="leading-relaxed text-slate-300 [&+p]:mt-4" />;
      case "highlights":
        return <HighlightItems profile={profile} class="grid grid-cols-2 gap-4 sm:grid-cols-3 [&>div]:rounded-2xl [&>div]:border [&>div]:border-white/10 [&>div]:bg-white/[0.04] [&>div]:p-4" />;
      case "work":
        return (
          <>
            <WorkFilterPills
              profile={profile}
              btnClass="rounded-full border border-white/15 bg-white/[0.04] px-4 py-1.5 text-xs font-bold tracking-wide text-slate-200 uppercase hover:border-white/40 aria-pressed:text-white"
              activeBtnClass="text-white"
            />
            <WorkItems
              profile={profile}
              featuredFirst
              coverVariant="obsidian"
              accentColor={accent}
              class="grid gap-6 sm:grid-cols-2"
              coverClass="mb-4 aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/10"
              buttonClass="mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90"
            />
          </>
        );
      case "services":
        return <ServiceItems profile={profile} class="grid gap-4 sm:grid-cols-2 [&>li]:rounded-2xl [&>li]:border [&>li]:border-white/10 [&>li]:bg-white/[0.03]" />;
      case "credentials":
        return <CredentialItems profile={profile} class="divide-y divide-white/10" />;
      case "contact":
        return null;
    }
  };

  return (
    <div
      class="theme-compact-showcase grain-overlay relative min-h-full overflow-x-clip bg-[#070B14] font-sans text-slate-100"
      id="top"
      style={{ "--accent": accent } as CSSProperties}
    >
      {/* Luminous ambient mesh */}
      <div class="pointer-events-none absolute inset-0" aria-hidden="true">
        <div class="animate-ambient-float absolute -top-40 left-1/4 h-[28rem] w-[28rem] rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${MIX(accent, 32, )}, transparent 70%)` }} />
        <div class="absolute right-[-8rem] bottom-[-10rem] h-[26rem] w-[26rem] rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${MIX(accent, 18)}, transparent 70%)` }} />
      </div>

      <div class="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
        <SiteNav
          profile={profile}
          brand={profile.identity.fullName}
          class="sticky top-4 z-50 mt-4 rounded-full border border-white/10 bg-white/[0.05] px-5 py-3 shadow-[0_18px_50px_-20px_rgb(0_0_0/0.8)] backdrop-blur-xl"
          brandClass="text-sm font-extrabold tracking-tight text-white sm:text-base"
          linksClass="hidden items-center gap-6 md:flex"
          linkClass="text-sm font-medium text-slate-300 opacity-80 hover:text-white hover:opacity-100"
          toggleClass="inline-flex items-center justify-center rounded-full border border-white/15 px-3 py-1.5 text-sm font-semibold text-white md:hidden"
          ctaLabel={profile.contact.primaryAction.label}
          ctaHref="#contact"
          ctaClass="hidden rounded-full px-4 py-2 text-sm font-bold hover:opacity-90 sm:inline-flex"
          ctaStyle={{ backgroundColor: accent, color: fg, boxShadow: `0 0 24px ${MIX(accent, 55)}` }}
          drawerClass="mt-3 rounded-2xl border border-white/10 bg-[#0B1220]/95 px-4 py-3 md:hidden"
          drawerLinkClass="block py-2 text-sm font-semibold text-slate-200"
        />

        {/* Cinematic hero bento stage */}
        <header class="mt-8 grid gap-6 lg:grid-cols-12">
          <div data-reveal data-glow-surface class={`${GLASS} glow-surface relative overflow-hidden p-8 sm:p-10 lg:col-span-7`}>
            <div class="hero-gradient-text pointer-events-none absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} aria-hidden="true" />
            <p class="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold tracking-[0.18em] uppercase" style={{ borderColor: MIX(accent, 60), color: accent, backgroundColor: MIX(accent, 12) }}>
              <span class="animate-pulse-beacon inline-block h-2 w-2 rounded-full" style={{ backgroundColor: accent }} aria-hidden="true" />
              {profile.identity.location ?? "Available for new work"}
            </p>
            <h1 class="mt-6 text-[clamp(2.4rem,5.5vw,4.25rem)] leading-[1.02] font-extrabold tracking-tight text-white">{profile.identity.fullName}</h1>
            <p class="mt-4 max-w-lg text-lg leading-relaxed text-slate-400">{profile.identity.headline}</p>
            <div class="mt-8 flex flex-wrap items-center gap-3">
              <SafeLink href={primaryHref} class="inline-flex items-center gap-2 rounded-full px-6 py-3.5 font-bold shadow-lg hover:opacity-90" style={{ backgroundColor: accent, color: fg, boxShadow: `0 12px 36px -8px ${MIX(accent, 70)}` }} ariaLabel={profile.contact.primaryAction.label}>
                <ThemeIcon name={profile.contact.primaryAction.type} size={18} />
                {profile.contact.primaryAction.label}
              </SafeLink>
              {sections.includes("work") && (
                <a href="#work" class="inline-flex items-center gap-2 rounded-full border border-white/20 px-6 py-3.5 font-semibold text-white hover:bg-white/10">View work ↓</a>
              )}
              {copyValue && (
                <button type="button" data-copy-text={copyValue} class="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/10">Copy email / link</button>
              )}
            </div>
            {profile.contact.links.length > 0 && (
              <ul class="mt-8 flex flex-wrap gap-2" aria-label="Social and profile links">
                {profile.contact.links.map((link) => {
                  const href = formatSafeHttpsUrl(link.url);
                  if (!href) return null;
                  const label = link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform;
                  return (
                    <li key={link.id}>
                      <SafeLink href={href} ariaLabel={label} class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/10">
                        <ThemeIcon name={link.platform} size={16} />{label}
                      </SafeLink>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div data-reveal style={{ "--reveal-delay": "110ms" } as CSSProperties} data-glow-surface class={`${GLASS} glow-surface p-6 sm:p-8 lg:col-span-5`}>
            <div class="flex items-center gap-5">
              <MonogramAvatar avatar={profile.identity.avatar} fullName={profile.identity.fullName} size={104} previewAvatarDataUrl={previewAvatarDataUrl} class="rounded-2xl object-cover ring-2 ring-white/20" />
              <div class="min-w-0">
                <p class="truncate text-lg font-bold text-white">{profile.identity.fullName}</p>
                <p class="mt-1 line-clamp-2 text-sm text-slate-400">{profile.identity.headline}</p>
                {profile.identity.location && <p class="mt-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-300 uppercase"><ThemeIcon name="map-pin" size={13} />{profile.identity.location}</p>}
              </div>
            </div>
            {sections.includes("highlights") && (
              <div class="mt-6">
                <HighlightItems profile={profile} class="grid grid-cols-2 gap-3 sm:grid-cols-3 [&>div]:rounded-2xl [&>div]:border [&>div]:border-white/10 [&>div]:bg-white/[0.05] [&>div]:p-3.5 [&_dd]:text-white" />
              </div>
            )}
            <p class="mt-6 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-bold tracking-widest uppercase" style={{ backgroundColor: MIX(accent, 16), color: accent }}>
              <span class="animate-pulse-beacon inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} aria-hidden="true" /> Open to opportunities
            </p>
          </div>
        </header>

        {/* Ordered sections */}
        <main class="mt-6 flex flex-col gap-6 pb-16">
          {sections.filter((k) => k !== "contact").map((key, idx) => (
            <SectionCard key={key} profile={profile} sectionKey={key} index={idx}>
              {sectionBody(key)}
            </SectionCard>
          ))}

          {sections.includes("contact") && (
            <section
              data-section id="contact" data-reveal
              class="relative overflow-hidden rounded-3xl border p-8 sm:p-10"
              style={{ borderColor: MIX(accent, 55), background: `radial-gradient(600px circle at 20% 0%, ${MIX(accent, 26)}, transparent 60%), rgb(255 255 255 / 0.04)`, boxShadow: `0 0 60px -18px ${accent}` }}
            >
              <h2 class="text-2xl font-extrabold tracking-tight text-white">{profile.contact.ctaHeading?.trim() || resolveSectionHeading(profile, "contact")}</h2>
              <p class="mt-2 text-slate-400">{profile.identity.headline}</p>
              <div class="mt-6">
                <ContactBlock
                  profile={profile}
                  primaryClass="inline-flex items-center gap-2 rounded-full px-6 py-3.5 font-bold hover:opacity-90"
                  primaryStyle={{ backgroundColor: accent, color: fg }}
                  linkClass="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.04] px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
                  copyClass="inline-flex items-center rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
                />
              </div>
              <FooterBadge showBadge={showBadge} class="mt-10 text-center text-sm text-slate-400" />
            </section>
          )}
        </main>
      </div>
      <ProjectModal accentColor={accent} />
    </div>
  );
}
