import type { CSSProperties } from "preact";
import type { SectionKey } from "../lib/schema/portfolio";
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

const CARD = "rounded-[28px] bg-white/80 p-6 shadow-[0_2px_24px_rgba(120,90,60,0.08)] sm:p-8";
const MIX = (accent: string, pct: number) => `color-mix(in srgb, ${accent} ${pct}%, transparent)`;
const pad = (n: number) => String(n + 1).padStart(2, "0");

export function WarmMinimal({ profile, showBadge, previewAvatarDataUrl }: ThemeProps) {
  const accent = profile.theme.accentColor;
  const fg = contrastForeground(accent);
  const sections = resolveOrderedSections(profile);
  const primaryHref = formatPrimaryActionHref(profile.contact.primaryAction);
  const copyValue = profile.contact.primaryAction.value?.trim() ?? "";
  const hasServices = sections.includes("services");
  const hasCredentials = sections.includes("credentials");
  const tabbed = hasServices && hasCredentials;
  let tabsRendered = false;

  const headingFor = (key: SectionKey) =>
    key === "contact" && profile.contact.ctaHeading?.trim()
      ? profile.contact.ctaHeading.trim()
      : resolveSectionHeading(profile, key);

  const tabbedBlock = (index: number) => (
    <section data-section id="services" data-reveal class={`${CARD} mt-6`}>
      <p class="font-mono text-[11px] font-bold tracking-[0.25em] uppercase" style={{ color: accent }}>Studio {pad(index)}</p>
      <h2 class="mt-2 font-serif text-3xl font-semibold text-stone-800">{headingFor("services")}</h2>
      <div class="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Services and credentials">
        <button
          type="button" data-tab-btn data-tab="services" data-active="true" aria-pressed="true" aria-selected="true" role="tab"
          class="rounded-full px-5 py-2.5 text-sm font-bold shadow-sm transition-colors"
        >{headingFor("services")}</button>
        <button
          type="button" data-tab-btn data-tab="credentials" data-active="false" aria-pressed="false" aria-selected="false" role="tab"
          class="rounded-full px-5 py-2.5 text-sm font-bold transition-colors"
        >{headingFor("credentials")}</button>
      </div>
      <div data-tab-panel="services" data-active="true" role="tabpanel" class="mt-6">
        <ServiceItems profile={profile} />
      </div>
      <div data-tab-panel="credentials" data-active="false" role="tabpanel" hidden class="mt-6">
        <CredentialItems profile={profile} />
      </div>
      <span data-section-anchor id="credentials" class="sr-only" aria-hidden="true" />
    </section>
  );

  const renderSection = (key: SectionKey, idx: number) => {
    if (tabbed && (key === "services" || key === "credentials")) {
      if (tabsRendered) return null;
      tabsRendered = true;
      return tabbedBlock(idx);
    }
    if (key === "contact") {
      return (
        <section key={key} data-section id="contact" data-reveal class="relative mt-6 overflow-hidden rounded-[28px] p-8 text-white shadow-[0_18px_50px_-20px_rgba(120,90,60,0.45)] sm:p-10" style={{ backgroundColor: accent }}>
          <div class="animate-ambient-float pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-white/15 blur-2xl" aria-hidden="true" />
          <p class="font-mono text-[11px] font-bold tracking-[0.25em] uppercase opacity-80">Invitation {pad(idx)}</p>
          <h2 class="mt-3 font-serif text-3xl font-semibold">{headingFor("contact")}</h2>
          <p class="mt-2 max-w-xl text-white/85">{profile.identity.headline}</p>
          <div class="relative mt-6">
            <ContactBlock
              profile={profile}
              primaryClass="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-bold shadow-sm hover:opacity-90"
              primaryStyle={{ color: accent }}
              linkClass="inline-flex items-center gap-2 rounded-full border border-white/45 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20"
              copyClass="inline-flex items-center rounded-full border border-white/45 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
            />
          </div>
        </section>
      );
    }
    return (
      <section key={key} data-section id={key} data-reveal class={`${CARD} glow-surface mt-6`} data-glow-surface>
        <p class="font-mono text-[11px] font-bold tracking-[0.25em] uppercase" style={{ color: accent }}>Studio {pad(idx)}</p>
        <h2 class="mt-2 font-serif text-3xl font-semibold text-stone-800">{headingFor(key)}</h2>
        <div class="mt-6">
          {key === "about" && <BioParagraphs bio={profile.about.bio} class="leading-relaxed text-stone-700 [&+p]:mt-4" />}
          {key === "highlights" && <HighlightItems profile={profile} class="grid grid-cols-2 gap-4 sm:grid-cols-4 [&>div]:rounded-2xl [&>div]:bg-[#FBF7F0] [&>div]:p-4" />}
          {key === "work" && (
            <>
              <WorkFilterPills
                profile={profile}
                btnClass="rounded-full bg-stone-100 px-4 py-1.5 text-xs font-bold tracking-wide text-stone-600 uppercase hover:bg-stone-200 aria-pressed:text-white"
              />
              <WorkItems
                profile={profile}
                featuredFirst
                coverVariant="warm"
                accentColor={accent}
                class="grid gap-6 sm:grid-cols-2 [&_article]:rounded-[24px] [&_article]:bg-stone-50 [&_article]:p-5 [&_article]:shadow-[0_2px_18px_rgba(120,90,60,0.06)]"
                coverClass="mb-4 aspect-[16/10] w-full overflow-hidden rounded-[20px]"
                buttonClass="mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold hover:opacity-90"
              />
            </>
          )}
          {key === "services" && <ServiceItems profile={profile} />}
          {key === "credentials" && <CredentialItems profile={profile} />}
        </div>
      </section>
    );
  };

  return (
    <div class="theme-warm-minimal relative min-h-full overflow-x-clip bg-[#FBF7F0] font-sans text-stone-800" id="top" style={{ "--accent": accent } as CSSProperties}>
      {/* Sunlit ambient backdrop */}
      <div class="pointer-events-none absolute inset-0" aria-hidden="true">
        <div class="animate-[ambientFloat_12s_ease-in-out_infinite] absolute -top-32 left-[12%] h-96 w-96 rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${MIX(accent, 26)}, transparent 70%)` }} />
        <div class="animate-[ambientFloat_16s_ease-in-out_infinite] absolute top-[45%] right-[-6rem] h-80 w-80 rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${MIX(accent, 16)}, transparent 70%)`, animationDelay: "-6s" }} />
      </div>

      <div class="relative mx-auto w-full max-w-4xl px-4 sm:px-8">
        <SiteNav
          profile={profile}
          brand={profile.identity.fullName}
          class="sticky top-4 z-50 mt-4 rounded-full border border-stone-200/80 bg-white/75 px-5 py-3 shadow-[0_14px_40px_-18px_rgba(120,90,60,0.4)] backdrop-blur-xl"
          brandClass="font-serif text-lg font-semibold text-stone-900"
          linksClass="hidden items-center gap-5 md:flex"
          linkClass="text-sm font-medium text-stone-600 opacity-85 hover:text-stone-900 hover:opacity-100"
          toggleClass="inline-flex items-center justify-center rounded-full bg-stone-100 px-3 py-1.5 text-sm font-semibold text-stone-700 md:hidden"
          ctaLabel={profile.contact.primaryAction.label}
          ctaHref="#contact"
          ctaClass="hidden rounded-full px-4 py-2 text-sm font-bold shadow-sm hover:opacity-90 sm:inline-flex"
          ctaStyle={{ backgroundColor: accent, color: fg }}
          drawerClass="mt-3 rounded-3xl border border-stone-200 bg-white/95 px-4 py-3 shadow-lg md:hidden"
          drawerLinkClass="block py-2 text-sm font-semibold text-stone-700"
        />

        {/* Sunlit atelier hero */}
        <header class="relative px-2 pt-16 pb-10 text-center sm:px-8" data-reveal>
          <div class="pointer-events-none absolute top-0 left-1/2 h-72 w-[36rem] max-w-full -translate-x-1/2 rounded-full blur-3xl" style={{ background: `radial-gradient(ellipse, ${MIX(accent, 24)}, transparent 70%)` }} aria-hidden="true" />
          <div class="relative inline-flex">
            <span class="animate-ambient-float absolute inset-[-16px] rounded-[999px] border border-dashed opacity-50" style={{ borderColor: MIX(accent, 55) }} aria-hidden="true" />
            <span class="absolute inset-[-30px] rotate-12 rounded-[999px] border opacity-30" style={{ borderColor: MIX(accent, 40) }} aria-hidden="true" />
            <MonogramAvatar avatar={profile.identity.avatar} fullName={profile.identity.fullName} size={150} previewAvatarDataUrl={previewAvatarDataUrl} class="relative rounded-full object-cover shadow-[0_20px_50px_-16px_rgba(120,90,60,0.45)] ring-4 ring-white" />
          </div>
          <h1 class="relative mt-10 font-serif text-[clamp(2.4rem,6vw,4rem)] leading-[1.08] font-semibold tracking-tight text-stone-900">{profile.identity.fullName}</h1>
          <p class="relative mx-auto mt-4 max-w-xl font-serif text-xl text-stone-500 italic">{profile.identity.headline}</p>
          {profile.identity.location && (
            <p class="relative mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-4 py-1.5 text-sm font-medium text-stone-600 shadow-sm">
              <ThemeIcon name="map-pin" size={14} />{profile.identity.location}
              <span class="animate-pulse-beacon ml-1 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: accent }} aria-hidden="true" />
            </p>
          )}
          <div class="relative mt-8 flex flex-wrap items-center justify-center gap-3">
            <SafeLink href={primaryHref} class="inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-bold shadow-[0_14px_36px_-12px_rgba(120,90,60,0.5)] hover:opacity-90" style={{ backgroundColor: accent, color: fg }} ariaLabel={profile.contact.primaryAction.label}>
              <ThemeIcon name={profile.contact.primaryAction.type} size={18} />
              {profile.contact.primaryAction.label}
            </SafeLink>
            {copyValue && (
              <button type="button" data-copy-text={copyValue} class="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white/80 px-5 py-3 text-sm font-bold text-stone-700 hover:bg-white">Copy email / link</button>
            )}
          </div>
          {profile.contact.links.length > 0 && (
            <ul class="relative mt-7 flex flex-wrap justify-center gap-2" aria-label="Social and profile links">
              {profile.contact.links.map((link) => {
                const href = formatSafeHttpsUrl(link.url);
                if (!href) return null;
                const label = link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform;
                return (
                  <li key={link.id}>
                    <SafeLink href={href} ariaLabel={label} class="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 text-sm font-medium text-stone-700 shadow-sm hover:bg-white">
                      <ThemeIcon name={link.platform} size={16} />{label}
                    </SafeLink>
                  </li>
                );
              })}
            </ul>
          )}
          {sections.includes("highlights") && (
            <div class="relative mx-auto mt-10 max-w-2xl rounded-full bg-white/70 px-6 py-4 shadow-[0_10px_36px_-16px_rgba(120,90,60,0.4)] backdrop-blur">
              <HighlightItems profile={profile} class="flex flex-wrap items-center justify-center gap-x-8 gap-y-2 [&_dt]:text-xs [&_dd]:text-base" />
            </div>
          )}
        </header>

        <main class="pb-8">
          {sections.map((key, idx) => (
            <div key={`${key}-${idx}`}>{renderSection(key, idx)}</div>
          ))}
        </main>

        <FooterBadge showBadge={showBadge} class="pb-12 text-center text-sm text-stone-500" />
      </div>
      <ProjectModal accentColor={accent} />
    </div>
  );
}
