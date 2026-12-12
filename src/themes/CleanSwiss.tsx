import type { CSSProperties } from "preact";
import type { PortfolioSchemaV1, SectionKey } from "../lib/schema/portfolio";
import { contrastForeground } from "./components/MonogramAvatar";
import { MonogramAvatar } from "./components/MonogramAvatar";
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
import { ROLE_PRESETS } from "../lib/presets/roles";

const pad = (n: number) => String(n + 1).padStart(2, "0");

function SectionHeading({ profile, sectionKey, index, dark = false }: { profile: PortfolioSchemaV1; sectionKey: SectionKey; index: number; dark?: boolean }) {
  const heading = sectionKey === "contact" && profile.contact.ctaHeading?.trim()
    ? profile.contact.ctaHeading.trim()
    : resolveSectionHeading(profile, sectionKey);
  return (
    <div class={`flex items-baseline gap-4 border-t-2 pt-4 ${dark ? "border-white/80" : "border-slate-900"}`}>
      <span class={`font-mono text-xs font-bold ${dark ? "text-white/60" : "text-slate-400"}`}>{pad(index)}</span>
      <h2 class={`text-xs font-bold uppercase tracking-[0.22em] ${dark ? "text-white" : "text-slate-500"}`}>{heading}</h2>
    </div>
  );
}

function SectionContent({ profile, sectionKey }: { profile: PortfolioSchemaV1; sectionKey: SectionKey }) {
  const accent = profile.theme.accentColor;
  switch (sectionKey) {
    case "about":
      return <BioParagraphs bio={profile.about.bio} class="max-w-2xl leading-relaxed text-slate-700 [&+p]:mt-4" />;
    case "highlights":
      return <HighlightItems profile={profile} class="grid grid-cols-2 gap-6 sm:grid-cols-4 [&_dd]:font-mono" />;
    case "work":
      return (
        <>
          <WorkFilterPills
            profile={profile}
            btnClass="border border-slate-300 bg-white px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-wider hover:border-slate-900 aria-pressed:bg-slate-900 aria-pressed:text-white aria-pressed:border-slate-900"
          />
          <WorkItems
            profile={profile}
            featuredFirst
            coverVariant="swiss"
            accentColor={accent}
            class="grid gap-px border border-slate-200 bg-slate-200 sm:grid-cols-2 [&>article]:bg-white [&>article]:p-5"
            coverClass="mb-4 aspect-[16/10] w-full overflow-hidden"
            buttonClass="mt-4 inline-flex items-center gap-1.5 bg-slate-900 px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-700"
          />
        </>
      );
    case "services":
      return <ServiceItems profile={profile} class="grid gap-px border border-slate-200 bg-slate-200 sm:grid-cols-2 [&>li]:bg-white" />;
    case "credentials":
      return <CredentialItems profile={profile} />;
    case "contact":
      return (
        <ContactBlock
          profile={profile}
          primaryClass="inline-flex items-center gap-2 rounded-none px-6 py-3 font-bold hover:opacity-90"
          primaryStyle={{ backgroundColor: accent, color: contrastForeground(accent) }}
          linksClass="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          linkClass="inline-flex w-full items-center gap-2 border border-white/25 bg-white/5 px-4 py-3 text-sm font-medium text-white hover:bg-white/10"
          copyClass="inline-flex items-center gap-1.5 rounded-none border border-white/25 px-3 py-2 text-xs font-bold text-white hover:bg-white/10"
        />
      );
  }
}

export function CleanSwiss({ profile, showBadge, previewAvatarDataUrl }: ThemeProps) {
  const accent = profile.theme.accentColor;
  const sections = resolveOrderedSections(profile);
  const primaryHref = formatPrimaryActionHref(profile.contact.primaryAction);
  const copyValue = profile.contact.primaryAction.value?.trim() ?? "";
  const tickerItems: string[] = [];
  if (sections.includes("services")) tickerItems.push(...profile.services.items.map((s) => s.name));
  if (sections.includes("work")) tickerItems.push(...profile.work.items.map((w) => w.tag?.trim() ?? "").filter(Boolean));
  if (sections.includes("credentials")) tickerItems.push(...profile.credentials.items.map((c) => c.organization));
  if (sections.includes("highlights")) tickerItems.push(...profile.highlights.items.map((h) => `${h.label} ${h.value}`));

  return (
    <div
      class="theme-clean-swiss min-h-full bg-white font-sans text-slate-950"
      id="top"
      style={{ "--accent": accent } as CSSProperties}
    >
      <SiteNav
        profile={profile}
        brand={profile.identity.fullName}
        indexed
        class="sticky top-0 z-50 border-b border-slate-900 bg-white/85 backdrop-blur-md"
        brandClass="px-6 py-4 font-mono text-base font-extrabold tracking-tight sm:px-10"
        linksClass="hidden items-center gap-7 pr-2 font-mono text-xs font-bold uppercase tracking-wider md:flex"
        linkClass="text-slate-600 opacity-80 hover:text-slate-950 hover:opacity-100"
        toggleClass="mr-4 inline-flex items-center border border-slate-900 px-3 py-2 font-mono text-xs font-bold uppercase md:hidden"
        ctaLabel={profile.contact.primaryAction.label}
        ctaHref="#contact"
        ctaClass="mr-2 hidden px-5 py-2.5 text-sm font-bold hover:opacity-90 sm:inline-flex"
        ctaStyle={{ backgroundColor: accent, color: contrastForeground(accent) }}
        drawerClass="border-t border-slate-200 bg-white px-6 py-3 md:hidden"
        drawerLinkClass="block py-2 font-mono text-sm font-bold uppercase tracking-wider"
      />

      {/* Hero — asymmetric architectural grid */}
      <header class="relative mx-auto grid w-full max-w-6xl gap-10 px-6 pt-14 pb-16 sm:px-10 lg:grid-cols-12 lg:gap-8">
        <div class="pointer-events-none absolute inset-0 hidden opacity-[0.35] lg:block" aria-hidden="true"
          style={{ backgroundImage: "linear-gradient(to right, rgb(15 23 42 / 0.06) 1px, transparent 1px)", backgroundSize: "25% 100%" }} />
        <div class="relative lg:col-span-7" data-reveal>
          <p class="inline-flex items-center gap-2 border border-slate-900 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em]">
            <span class="animate-pulse-beacon inline-block h-2 w-2 rounded-full" style={{ backgroundColor: accent }} aria-hidden="true" />
            {profile.identity.location ? `Available — ${profile.identity.location}` : "Available for new work"}
          </p>
          <h1 class="mt-6 text-[clamp(2.5rem,6vw,4.75rem)] leading-[0.98] font-extrabold tracking-tight">{profile.identity.fullName}</h1>
          <p class="mt-5 max-w-xl text-xl leading-relaxed text-slate-600">{profile.identity.headline}</p>
          <div class="mt-8 flex flex-wrap items-center gap-3">
            <SafeLink href={primaryHref} class="inline-flex items-center gap-2 px-6 py-3.5 font-bold hover:opacity-90" style={{ backgroundColor: accent, color: contrastForeground(accent) }} ariaLabel={profile.contact.primaryAction.label}>
              <ThemeIcon name={profile.contact.primaryAction.type} size={18} />
              {profile.contact.primaryAction.label}
            </SafeLink>
            {copyValue && (
              <button type="button" data-copy-text={copyValue} class="inline-flex items-center gap-2 border border-slate-900 px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider hover:bg-slate-900 hover:text-white">
                Copy email / link
              </button>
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
                    <SafeLink href={href} ariaLabel={label} class="inline-flex h-10 w-10 items-center justify-center border border-slate-300 hover:border-slate-900 hover:bg-slate-900 hover:text-white" title={label}>
                      <ThemeIcon name={link.platform} size={17} />
                      <span class="sr-only">{label}</span>
                    </SafeLink>
                  </li>
                );
              })}
            </ul>
          )}
          <p class="mt-10 font-mono text-[11px] tracking-[0.25em] text-slate-400 uppercase">
            {ROLE_PRESETS[profile.identity.preset].label} — {profile.identity.location ?? "Portfolio"}
          </p>
        </div>

        <div class="relative lg:col-span-5" data-reveal style={{ "--reveal-delay": "120ms" } as CSSProperties}>
          <div class="border-2 border-slate-900 bg-white p-6 shadow-[10px_10px_0_0_rgb(15_23_42)] sm:p-8">
            <div class="flex items-start justify-between gap-4">
              <MonogramAvatar avatar={profile.identity.avatar} fullName={profile.identity.fullName} size={112} previewAvatarDataUrl={previewAvatarDataUrl} class="rounded-none border-2 border-slate-900 object-cover" />
              <span class="font-mono text-[11px] font-bold tracking-[0.2em] text-slate-400 uppercase">ID / {profile.identity.avatar.initials}</span>
            </div>
            <dl class="mt-8 grid grid-cols-2 gap-px border border-slate-200 bg-slate-200 font-mono text-xs">
              <div class="bg-white p-3"><dt class="text-slate-400 uppercase tracking-wider">Name</dt><dd class="mt-1 font-bold">{profile.identity.fullName}</dd></div>
              <div class="bg-white p-3"><dt class="text-slate-400 uppercase tracking-wider">Focus</dt><dd class="mt-1 font-bold">{ROLE_PRESETS[profile.identity.preset].label}</dd></div>
              {profile.identity.location && (
                <div class="bg-white p-3"><dt class="text-slate-400 uppercase tracking-wider">Base</dt><dd class="mt-1 font-bold">{profile.identity.location}</dd></div>
              )}
              <div class="bg-white p-3"><dt class="text-slate-400 uppercase tracking-wider">Status</dt><dd class="mt-1 font-bold" style={{ color: accent }}>● Open</dd></div>
            </dl>
            {sections.includes("highlights") && (
              <div class="mt-6 border-t border-slate-200 pt-5">
                <HighlightItems profile={profile} class="grid grid-cols-3 gap-4 [&_dt]:font-mono [&_dt]:text-[10px] [&_dt]:uppercase [&_dt]:tracking-wider [&_dd]:font-mono [&_dd]:text-lg" />
              </div>
            )}
          </div>
        </div>
      </header>

      {tickerItems.length > 0 && (
        <div class="overflow-hidden border-y-2 border-slate-900" style={{ backgroundColor: accent }} aria-label="Specialties">
          <div class="ticker-track py-3" style={{ color: contrastForeground(accent) }}>
            {[0, 1].map((copy) => (
              <span key={copy} aria-hidden={copy === 1} class="flex shrink-0 items-center">
                {tickerItems.map((item, i) => (
                  <span key={`${copy}-${i}`} class="flex items-center font-mono text-xs font-bold uppercase tracking-[0.2em] whitespace-nowrap">
                    <span class="px-6">{item}</span><span aria-hidden="true">◆</span>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      )}

      <main class="mx-auto w-full max-w-6xl px-6 sm:px-10">
        {sections.map((key, idx) => {
          if (key === "contact") {
            return (
              <section key={key} data-section id="contact" data-reveal class="mt-16 bg-slate-950 px-6 py-10 text-white sm:px-10">
                <SectionHeading profile={profile} sectionKey="contact" index={idx} dark />
                <div class="mt-8"><SectionContent profile={profile} sectionKey={key} /></div>
                <FooterBadge showBadge={showBadge} class="mt-12 border-t border-white/15 pt-6 font-mono text-xs text-slate-400" />
              </section>
            );
          }
          return (
            <section key={key} data-section id={key} data-reveal class="mt-16">
              <SectionHeading profile={profile} sectionKey={key} index={idx} />
              <div class="mt-8"><SectionContent profile={profile} sectionKey={key} /></div>
            </section>
          );
        })}
      </main>
      <div class="h-16" />
      <ProjectModal accentColor={accent} />
    </div>
  );
}
