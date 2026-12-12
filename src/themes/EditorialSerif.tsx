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
import { CoverArt, ProjectModal, SiteNav, WorkFilterPills } from "./components/CoverArt";
import { SafeLink, formatPrimaryActionHref, formatSafeHttpsUrl } from "./components/SafeLink";
import { PLATFORM_LABELS, ThemeIcon } from "./components/ThemeIcons";
import type { ThemeProps } from "./registry";
import { resolveOrderedSections, resolveSectionHeading } from "./registry";
import { ROLE_PRESETS } from "../lib/presets/roles";

const pad = (n: number) => String(n + 1).padStart(2, "0");

function FolioHeading({ profile, sectionKey, index }: { profile: PortfolioSchemaV1; sectionKey: SectionKey; index: number }) {
  const heading = sectionKey === "contact" && profile.contact.ctaHeading?.trim()
    ? profile.contact.ctaHeading.trim()
    : resolveSectionHeading(profile, sectionKey);
  return (
    <div class="flex items-end justify-between gap-6 border-b-2 border-[#18181B] pb-4">
      <div>
        <p class="font-mono text-[11px] font-medium tracking-[0.3em] text-[#9A3412] uppercase" style={{ color: profile.theme.accentColor }}>Folio {pad(index)}</p>
        <h2 class="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#18181B]">{heading}</h2>
      </div>
      <p class="hidden font-mono text-[11px] tracking-[0.25em] text-stone-400 uppercase sm:block">Plate {pad(index)} — {sectionKey}</p>
    </div>
  );
}

function FeaturedPlate({ profile }: { profile: PortfolioSchemaV1 }) {
  const item = profile.work.items[0];
  if (!item) return null;
  const accent = profile.theme.accentColor;
  const thumb = formatSafeHttpsUrl(item.thumbnailUrl);
  const url = formatSafeHttpsUrl(item.url);
  return (
    <article
      data-work-card
      data-tags={item.tag?.trim() ?? ""}
      data-filtered-out="false"
      data-project-title={item.title}
      data-project-subtitle={[item.subtitle, item.tag].filter(Boolean).join(" · ")}
      data-project-tag={item.tag?.trim() ?? ""}
      data-project-description={item.description}
      data-project-url={url ?? ""}
      data-reveal
      class="group grid gap-8 border border-[#18181B] bg-white/60 p-6 sm:p-8 lg:grid-cols-2"
    >
      <div data-card-cover class="aspect-[16/10] w-full overflow-hidden border border-[#18181B]/20">
        {thumb ? (
          <img src={thumb} alt="" width="640" height="400" loading="lazy" decoding="async" class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
        ) : (
          <CoverArt variant="editorial" index={0} accentColor={accent} class="h-full w-full transition-transform duration-700 group-hover:scale-105" />
        )}
      </div>
      <div>
        <p class="font-mono text-[11px] tracking-[0.3em] uppercase" style={{ color: accent }}>Featured Plate — No. 01</p>
        <h3 class="mt-3 font-serif text-3xl leading-tight font-semibold" data-card-title>
          {url ? (
            <SafeLink href={url} class="inline-flex items-start gap-2 hover:underline">{item.title}<ThemeIcon name="arrow-up-right" size={16} /></SafeLink>
          ) : item.title}
        </h3>
        {(item.subtitle || item.tag) && <p class="mt-2 font-serif text-base text-stone-500 italic">{[item.subtitle, item.tag].filter(Boolean).join(" · ")}</p>}
        {item.description && <p class="mt-4 font-serif text-lg leading-relaxed text-stone-700">{item.description}</p>}
        <button type="button" data-project-open class="mt-6 inline-flex items-center gap-2 border border-[#18181B] px-5 py-2.5 font-serif text-sm font-semibold italic hover:bg-[#18181B] hover:text-[#FAF8F2]">
          Explore case study <ThemeIcon name="arrow-up-right" size={14} />
        </button>
      </div>
    </article>
  );
}

export function EditorialSerif({ profile, showBadge, previewAvatarDataUrl }: ThemeProps) {
  const accent = profile.theme.accentColor;
  const sections = resolveOrderedSections(profile);
  const primaryHref = formatPrimaryActionHref(profile.contact.primaryAction);
  const copyValue = profile.contact.primaryAction.value?.trim() ?? "";
  const archiveProfile: PortfolioSchemaV1 = {
    ...profile,
    work: { ...profile.work, items: profile.work.items.slice(1) },
  };

  const body = (key: SectionKey) => {
    switch (key) {
      case "about":
        return <BioParagraphs bio={profile.about.bio} dropCap class="font-serif text-lg leading-relaxed text-stone-800 [&+p]:mt-5" />;
      case "highlights":
        return <HighlightItems profile={profile} class="grid grid-cols-2 gap-8 sm:grid-cols-4 [&>div]:border-t [&>div]:border-[#18181B]/30 [&>div]:pt-3 [&_dt]:font-mono [&_dt]:text-[11px] [&_dt]:uppercase [&_dt]:tracking-wider [&_dd]:font-serif [&_dd]:text-3xl" />;
      case "work":
        return (
          <>
            <WorkFilterPills
              profile={profile}
              btnClass="border-b-2 border-transparent px-1 py-1 font-serif text-base italic opacity-70 hover:opacity-100 aria-pressed:border-[#18181B] aria-pressed:opacity-100"
            />
            <FeaturedPlate profile={profile} />
            {archiveProfile.work.items.length > 0 && (
              <div class="mt-10">
                <WorkItems
                  profile={archiveProfile}
                  numbered
                  coverVariant="editorial"
                  accentColor={accent}
                  class="grid gap-8 sm:grid-cols-2"
                  coverClass="mb-4 aspect-[16/10] w-full overflow-hidden border border-[#18181B]/20"
                  buttonClass="mt-4 inline-flex items-center gap-1.5 border-b border-[#18181B] pb-0.5 font-serif text-sm font-semibold italic hover:opacity-70"
                />
              </div>
            )}
          </>
        );
      case "services":
        return <ServiceItems profile={profile} class="flex flex-col gap-0 [&>li]:border-0 [&>li]:border-b [&>li]:border-[#18181B]/15 [&>li]:px-0 [&>li]:py-5" />;
      case "credentials":
        return <CredentialItems profile={profile} numbered class="divide-y divide-[#18181B]/15" />;
      case "contact":
        return (
          <ContactBlock
            profile={profile}
            primaryClass="inline-flex items-center gap-2 border px-6 py-3 font-serif text-base font-semibold italic hover:opacity-85"
            primaryStyle={{ backgroundColor: accent, color: contrastForeground(accent), borderColor: accent }}
            linksClass="mt-8 flex flex-wrap gap-x-6 gap-y-3"
            linkClass="inline-flex items-center gap-2 border-b border-[#18181B]/60 pb-0.5 font-serif text-base text-[#18181B] italic hover:border-[#18181B]"
            copyClass="inline-flex items-center rounded-full border border-[#18181B]/40 px-3 py-1 font-mono text-[11px] font-bold tracking-wide uppercase hover:bg-[#18181B] hover:text-[#FAF8F2]"
          />
        );
    }
  };

  return (
    <div class="theme-editorial-serif min-h-full bg-[#FAF8F2] font-sans text-[#18181B]" id="top" style={{ "--accent": accent } as CSSProperties}>
      <SiteNav
        profile={profile}
        brand={profile.identity.fullName}
        class="sticky top-0 z-50 border-b-4 border-double border-[#18181B] bg-[#FAF8F2]/92 backdrop-blur-md"
        brandClass="px-6 py-4 font-serif text-xl font-semibold italic sm:px-10"
        linksClass="hidden items-center gap-6 pr-6 md:flex"
        linkClass="font-serif text-base italic opacity-75 hover:opacity-100"
        toggleClass="mr-4 inline-flex items-center border border-[#18181B] px-3 py-1.5 font-serif text-sm italic md:hidden"
        ctaLabel="Contact"
        ctaHref="#contact"
        ctaClass="hidden border border-[#18181B] px-4 py-1.5 font-serif text-sm font-semibold italic hover:bg-[#18181B] hover:text-[#FAF8F2] lg:inline-flex"
        drawerClass="border-t border-[#18181B]/20 bg-[#FAF8F2] px-6 py-3 md:hidden"
        drawerLinkClass="block py-2 font-serif text-lg italic"
      />

      <div class="mx-auto w-full max-w-5xl px-6 sm:px-10">
        {/* Magazine cover split hero */}
        <header class="pt-12 pb-4" data-reveal>
          <div class="flex items-center justify-between border-b border-[#18181B]/30 pb-3 font-mono text-[11px] tracking-[0.25em] text-stone-500 uppercase">
            <span>{ROLE_PRESETS[profile.identity.preset].label}</span>
            <span class="font-serif text-base tracking-normal normal-case italic sm:text-lg">{profile.identity.fullName}</span>
            <span>Est. MMXXVI</span>
          </div>
          <div class="mt-10 grid items-start gap-10 lg:grid-cols-12">
            <div class="lg:col-span-5">
              <div class="border-4 border-double border-[#18181B] bg-white/50 p-2.5">
                <div class="border border-[#18181B]/40 p-2">
                  <MonogramAvatar avatar={profile.identity.avatar} fullName={profile.identity.fullName} size={288} previewAvatarDataUrl={previewAvatarDataUrl} class="h-auto w-full object-cover" />
                </div>
              </div>
              <p class="mt-3 flex items-center justify-between font-mono text-[11px] tracking-[0.2em] text-stone-500 uppercase">
                <span>Portrait — {profile.identity.avatar.initials}</span>
                <span style={{ color: accent }}>{profile.identity.location ?? ""}</span>
              </p>
            </div>
            <div class="lg:col-span-7">
              <p class="font-mono text-[11px] tracking-[0.3em] uppercase" style={{ color: accent }}>Folio 01 — Cover Story</p>
              <h1 class="mt-4 font-serif text-5xl leading-[1.05] font-semibold tracking-tight sm:text-6xl">{profile.identity.fullName}</h1>
              <p class="mt-5 font-serif text-2xl leading-snug text-stone-600 italic">{profile.identity.headline}</p>
              <div class="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-[#18181B]/30 py-4 font-mono text-xs tracking-wider uppercase">
                {profile.identity.location && <span class="flex items-center gap-1.5"><ThemeIcon name="map-pin" size={13} />{profile.identity.location}</span>}
                <SafeLink href={primaryHref} class="inline-flex items-center gap-1.5 font-serif text-base normal-case italic" style={{ color: accent }} ariaLabel={profile.contact.primaryAction.label}>
                  <ThemeIcon name={profile.contact.primaryAction.type} size={16} />{profile.contact.primaryAction.label}
                </SafeLink>
                {copyValue && (
                  <button type="button" data-copy-text={copyValue} class="inline-flex items-center gap-1.5 rounded-full border border-[#18181B]/40 px-3 py-1 font-mono text-[11px] font-bold tracking-wide uppercase hover:bg-[#18181B] hover:text-[#FAF8F2]">Copy email / link</button>
                )}
              </div>
              {profile.contact.links.length > 0 && (
                <ul class="mt-5 flex flex-wrap gap-x-5 gap-y-2" aria-label="Social and profile links">
                  {profile.contact.links.map((link) => {
                    const href = formatSafeHttpsUrl(link.url);
                    if (!href) return null;
                    const label = link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform;
                    return (
                      <li key={link.id}>
                        <SafeLink href={href} ariaLabel={label} class="inline-flex items-center gap-1.5 border-b border-[#18181B]/50 pb-0.5 font-serif text-base italic hover:border-[#18181B]">
                          <ThemeIcon name={link.platform} size={15} />{label}
                        </SafeLink>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </header>

        <main class="pb-16">
          {sections.map((key, idx) => (
            <section key={key} data-section id={key} data-reveal class="mt-16">
              <FolioHeading profile={profile} sectionKey={key} index={idx} />
              <div class="mt-8">{body(key)}</div>
            </section>
          ))}
        </main>

        <footer class="border-t-4 border-double border-[#18181B] pt-6 pb-12">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <p class="font-serif text-lg italic">— Finis —</p>
            <p class="font-mono text-[11px] tracking-[0.25em] text-stone-400 uppercase">{profile.identity.fullName} · {profile.identity.location ?? "Portfolio"}</p>
          </div>
          <FooterBadge showBadge={showBadge} class="mt-6 text-center font-serif text-sm text-stone-500 italic" />
        </footer>
      </div>
      <ProjectModal accentColor={accent} />
    </div>
  );
}
