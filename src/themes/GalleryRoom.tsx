import type { CSSProperties } from "preact";
import type { ThemeProps } from "./registry";
import { FooterBadge } from "./components/FooterBadge";
import { FramedMedia } from "./components/FramedMedia";
import { InquiryForm } from "./components/InquiryForm";
import { SafeLink, formatPrimaryActionHref } from "./components/SafeLink";
import { PLATFORM_LABELS, ThemeIcon } from "./components/ThemeIcons";
import { workImage } from "./components/CoverArt";
import {
  accentInkOf,
  accentOf,
  availabilityLabel,
  bioParagraphs,
  initialsOf,
} from "./components/ThemeText";

const MOSAIC_SPANS = [
  "md:col-span-7",
  "md:col-span-5",
  "md:col-span-4",
  "md:col-span-4",
  "md:col-span-4",
  "md:col-span-5",
  "md:col-span-7",
];

const WIPE_DIRECTIONS = ["left", "right", "bottom", "right", "left"] as const;

export function GalleryRoom({
  profile,
  showBadge,
  headingAs,
  previewAvatarDataUrl,
  appHost,
  portfolioId,
  portfolioSlug,
  inquiryFormState,
}: ThemeProps) {
  const Heading = headingAs ?? "h1";
  const accent = accentOf(profile);
  const identity = profile.identity;
  const availability = availabilityLabel(profile);
  const actionHref = formatPrimaryActionHref(profile.contact.primaryAction);
  const avatarSrc =
    identity.avatar.mode === "image"
      ? identity.avatar.imageUrl ?? null
      : previewAvatarDataUrl ?? null;
  const workItems = profile.work.enabled ? profile.work.items : [];
  const bio = profile.about.enabled ? bioParagraphs(profile.about.bio) : [];
  const credentials = profile.credentials.enabled ? profile.credentials.items : [];
  const publications = profile.publications ?? [];
  const faq = profile.faq ?? [];
  const inquiry = profile.inquiry;
  const inquiryEnabled = inquiry?.enabled === true;
  const coverImage = (workItems[0] && workImage(workItems[0])) || avatarSrc;
  const hasCredentials = credentials.length > 0 || publications.length > 0 || faq.length > 0 || Boolean(profile.cvUrl);
  const style = {
    "--accent": accent,
    "--paper": "#101112",
    "--ink": "#F3F0E9",
    "--muted": "#B8B2A8",
    "--line": "#2A2C2E",
    "--media-bg": "#1B1D1F",
    "--media-ink": "#CFC9BD",
    "--accent-ink": accentInkOf(accent),
  } as CSSProperties;
  const monogram = identity.avatar.initials || initialsOf(identity.fullName);

  return (
    <div id="top" class="theme-gallery-room min-h-screen" style={style}>
      <header class="gallery-cover" data-gallery-cover>
        <FramedMedia
          src={coverImage}
          alt={workItems[0]?.title ?? identity.fullName}
          ratio="16 / 9"
          aspectClass="aspect-[4/5] md:aspect-[16/9]"
          slotLabel="Cover image"
          monogram={monogram}
          accentColor={accent}
          eager
          class="gallery-cover-media"
        />
        <div class="gallery-cover-overlay">
          <p class="gallery-eyebrow">Gallery Room</p>
          <Heading class="mt-3 text-4xl leading-[0.98] font-black tracking-[-0.04em] sm:text-6xl">
            {identity.fullName}
          </Heading>
          <p class="mt-2 max-w-[34rem] text-base font-medium opacity-90 sm:text-lg">{identity.headline}</p>
          <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm opacity-75">
            {identity.location && (
              <span class="inline-flex items-center gap-1.5">
                <ThemeIcon name="map-pin" size={15} />
                {identity.location}
              </span>
            )}
            {availability && <span>{availability}</span>}
            {profile.languages?.length ? <span>{profile.languages.join(" · ")}</span> : null}
          </div>
          <div class="mt-4">
            <SafeLink href={actionHref} class="gallery-primary" ariaLabel={profile.contact.primaryAction.label}>
              <ThemeIcon name={profile.contact.primaryAction.type} size={16} />
              {profile.contact.primaryAction.label}
            </SafeLink>
          </div>
        </div>
      </header>

      <main class="mx-auto max-w-[1400px] px-5 py-12 sm:px-8">
        {workItems.length > 0 && (
          <section id="work" data-section aria-labelledby="gallery-work-heading">
            <div class="flex flex-wrap items-end justify-between gap-3">
              <h2 id="gallery-work-heading" class="gallery-section-heading">
                {profile.work.titleOverride?.trim() || "Selected gallery"}
              </h2>
              <p class="gallery-meta">Images lead. Text supports.</p>
            </div>
            <div class="mt-6 grid grid-cols-1 gap-3 md:grid-cols-12">
              {workItems.map((item, i) => (
                <a
                  key={item.id}
                  href={`#chapter-${item.id}`}
                  class={`gallery-tile group ${MOSAIC_SPANS[i % MOSAIC_SPANS.length]}`}
                  data-work-card
                  data-reveal="gallery-tile"
                  data-wipe={WIPE_DIRECTIONS[i % WIPE_DIRECTIONS.length]}
                  style={{ "--reveal-delay": `${Math.min(i, 5) * 50}ms` } as CSSProperties}
                >
                  <FramedMedia
                    src={workImage(item)}
                    alt={item.title}
                    ratio="1 / 1"
                    slotLabel="Gallery image"
                    monogram={monogram}
                    accentColor={accent}
                    class="gallery-tile-media"
                  />
                  <span class="gallery-tile-caption">
                    <span class="font-semibold">{item.title}</span>
                    {(item.role || item.period) && (
                      <span class="opacity-65"> · {[item.role, item.period].filter(Boolean).join(" · ")}</span>
                    )}
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}

        {workItems.length > 0 && (
          <section id="chapters" data-section aria-labelledby="gallery-chapters-heading" class="mt-20">
            <h2 id="gallery-chapters-heading" class="gallery-section-heading">
              Project chapters
            </h2>
            <div class="mt-8 space-y-16">
              {workItems.map((item, i) => {
                const body = item.body ? bioParagraphs(item.body) : [];
                const metrics = item.metrics ?? [];
                const gallery = item.gallery ?? [];
                const reverse = i % 2 === 1;
                return (
                  <article key={item.id} id={`chapter-${item.id}`} class="gallery-chapter" data-work-card>
                    <div class="gallery-chapter-opener" data-reveal="chapter-media">
                      <FramedMedia
                        src={workImage(item)}
                        alt={item.title}
                        ratio="3 / 2"
                        slotLabel="Chapter image"
                        monogram={monogram}
                        accentColor={accent}
                      />
                    </div>
                    <div class={`gallery-chapter-body ${reverse ? "gallery-chapter-body--reverse" : ""}`}>
                      <div class="gallery-chapter-text">
                        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          {item.role && <span class="gallery-meta">{item.role}</span>}
                          {item.period && <span class="gallery-meta">{item.period}</span>}
                          {item.tag && <span class="gallery-meta">{item.tag}</span>}
                        </div>
                        <h3 class="mt-2 text-3xl leading-[1.02] font-black tracking-[-0.03em]">{item.title}</h3>
                        {item.description && <p class="mt-4 text-lg leading-relaxed opacity-85">{item.description}</p>}
                        {body.length > 0 && (
                          <div class="mt-4 space-y-3 text-[15px] leading-[1.8] opacity-80">
                            {body.map((para, idx) => (
                              <p key={idx}>{para}</p>
                            ))}
                          </div>
                        )}
                        {metrics.length > 0 && (
                          <dl
                            class="mt-5 grid gap-3 border-y border-[color:var(--line)] py-4 sm:grid-cols-3"
                            data-reveal="chapter-metrics"
                          >
                            {metrics.slice(0, 6).map((metric, idx) => (
                              <div key={idx}>
                                <dt class="gallery-meta">{metric.label}</dt>
                                <dd class="mt-1 font-mono text-lg font-bold">
                                  <span data-count-value aria-label={metric.value}>{metric.value}</span>
                                </dd>
                              </div>
                            ))}
                          </dl>
                        )}
                        <div class="mt-4 flex flex-wrap gap-4 text-sm">
                          {item.documentUrl && (
                            <SafeLink href={item.documentUrl} class="gallery-inline-link">
                              Document <ThemeIcon name="arrow-up-right" size={14} />
                            </SafeLink>
                          )}
                          {item.url && (
                            <SafeLink href={item.url} class="gallery-inline-link">
                              Project link <ThemeIcon name="arrow-up-right" size={14} />
                            </SafeLink>
                          )}
                        </div>
                      </div>
                      {gallery.length > 0 && (
                        <div class="gallery-chapter-gallery">
                          {gallery.map((media, idx) => (
                            <figure key={idx} data-reveal="chapter-media" style={{ "--reveal-delay": `${Math.min(idx, 3) * 50}ms` } as CSSProperties}>
                              <FramedMedia
                                src={media.url}
                                alt={media.alt ?? item.title}
                                ratio={idx % 2 === 0 ? "4 / 5" : "1 / 1"}
                                slotLabel="Chapter image"
                                caption={media.caption}
                                monogram={monogram}
                                accentColor={accent}
                              />
                              {media.caption && <figcaption class="mt-1 text-xs opacity-60">{media.caption}</figcaption>}
                            </figure>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {bio.length > 0 && (
          <section id="about" data-section aria-labelledby="gallery-about-heading" class="mt-20">
            <h2 id="gallery-about-heading" class="gallery-section-heading">
              {profile.about.titleOverride?.trim() || "Practice notes"}
            </h2>
            <div class="mt-6 grid gap-4 md:grid-cols-2">
              {bio.slice(0, 4).map((para, i) => (
                <article
                  key={i}
                  class="gallery-note"
                  data-reveal
                  style={{ "--reveal-delay": `${Math.min(i, 3) * 50}ms` } as CSSProperties}
                >
                  <span class="gallery-meta">Note {String(i + 1).padStart(2, "0")}</span>
                  <p class="mt-2 text-[15px] leading-[1.8] opacity-85">{para}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {hasCredentials && (
          <section id="credentials" data-section aria-labelledby="gallery-credentials-heading" class="mt-20">
            <h2 id="gallery-credentials-heading" class="gallery-section-heading">
              {profile.credentials.titleOverride?.trim() || "Credentials"}
            </h2>
            <div class="mt-6 grid gap-8 md:grid-cols-2">
              {credentials.length > 0 && (
                <ul class="space-y-2">
                  {credentials.map((item) => (
                    <li key={item.id} class="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-[color:var(--line)] py-2 text-sm">
                      <span>
                        <span class="font-semibold">{item.title}</span>
                        <span class="opacity-65"> · {item.organization}</span>
                      </span>
                      {item.period && <span class="font-mono text-xs opacity-60">{item.period}</span>}
                    </li>
                  ))}
                </ul>
              )}
              <div class="space-y-6">
                {publications.length > 0 && (
                  <div>
                    <h3 class="gallery-meta">Publications</h3>
                    <ul class="mt-2 space-y-2 text-sm">
                      {publications.map((pub, i) => (
                        <li key={i}>
                          <span class="font-semibold">{pub.title}</span>
                          {[pub.venue, pub.year].filter(Boolean).length > 0 && (
                            <span class="opacity-65"> · {[pub.venue, pub.year].filter(Boolean).join(", ")}</span>
                          )}
                          {pub.doi && <span class="font-mono text-xs opacity-55"> · DOI {pub.doi}</span>}
                          {pub.url && (
                            <>
                              {" · "}
                              <SafeLink href={pub.url} class="gallery-inline-link">Link</SafeLink>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {profile.cvUrl && (
                  <p>
                    <SafeLink href={profile.cvUrl} class="gallery-inline-link">
                      Download CV <ThemeIcon name="arrow-up-right" size={14} />
                    </SafeLink>
                  </p>
                )}
                {faq.length > 0 && (
                  <div>
                    <h3 class="gallery-meta">Before you ask</h3>
                    <div class="mt-2 space-y-2">
                      {faq.map((entry, i) => (
                        <details key={i} class="gallery-details">
                          <summary>{entry.question}</summary>
                          <p class="mt-2 text-sm leading-relaxed opacity-80">{entry.answer}</p>
                        </details>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        <section id="inquiry" data-section aria-labelledby="gallery-inquiry-heading" class="gallery-inquiry mt-20">
          <div class="gallery-inquiry-panel">
            <p class="gallery-eyebrow">Studio appointment</p>
            <h2 id="gallery-inquiry-heading" class="gallery-section-heading mt-2">
              {inquiry?.heading?.trim() || profile.contact.ctaHeading?.trim() || "Request an appointment"}
            </h2>
            {inquiry?.intro?.trim() && <p class="mt-2 max-w-[52ch] text-sm leading-relaxed opacity-75">{inquiry.intro}</p>}
            {inquiryEnabled ? (
              <div class="mt-5" data-reveal>
                <InquiryForm
                  profile={profile}
                  appHost={appHost}
                  portfolioId={portfolioId}
                  portfolioSlug={portfolioSlug}
                  state={inquiryFormState}
                  idPrefix="gallery-inquiry"
                />
                <div class="mt-6 border-t border-[color:var(--line)] pt-4">
                  <p class="gallery-meta">Prefer direct contact?</p>
                  <div class="mt-2 flex flex-wrap items-center gap-3">
                    <SafeLink href={actionHref} class="gallery-inline-link" ariaLabel={profile.contact.primaryAction.label}>
                      <ThemeIcon name={profile.contact.primaryAction.type} size={15} />
                      {profile.contact.primaryAction.label}
                    </SafeLink>
                    {profile.contact.links.map((link) => (
                      <SafeLink key={link.id} href={link.url} class="gallery-inline-link" ariaLabel={link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}>
                        <ThemeIcon name={link.platform} size={15} />
                        {link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}
                      </SafeLink>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div class="mt-4" data-reveal>
                {inquiry && inquiry.enabled === false && (
                  <p class="text-sm opacity-75">Appointment requests are closed right now. You can contact the studio directly below.</p>
                )}
                <div class="mt-3 flex flex-wrap items-center gap-3">
                  <SafeLink href={actionHref} class="gallery-primary" ariaLabel={profile.contact.primaryAction.label}>
                    <ThemeIcon name={profile.contact.primaryAction.type} size={16} />
                    {profile.contact.primaryAction.label}
                  </SafeLink>
                  {profile.contact.links.map((link) => (
                    <SafeLink key={link.id} href={link.url} class="gallery-inline-link" ariaLabel={link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}>
                      <ThemeIcon name={link.platform} size={15} />
                      {link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}
                    </SafeLink>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <div class="mt-12 flex justify-center">
          <FooterBadge showBadge={showBadge} class="text-xs opacity-55" />
        </div>
      </main>
    </div>
  );
}

export default GalleryRoom;
