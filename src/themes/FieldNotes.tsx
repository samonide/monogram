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

export function FieldNotes({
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
  const bio = profile.about.enabled ? bioParagraphs(profile.about.bio) : [];
  const workItems = profile.work.enabled ? profile.work.items : [];
  const credentials = profile.credentials.enabled ? profile.credentials.items : [];
  const publications = profile.publications ?? [];
  const services = profile.services.enabled ? profile.services.items : [];
  const faq = profile.faq ?? [];
  const inquiry = profile.inquiry;
  const inquiryEnabled = inquiry?.enabled === true;
  const timelineCredentials = credentials.filter((item) => item.period || item.title);
  const timelinePublications = publications.filter((item) => item.year || item.title);
  const hasTimeline = timelineCredentials.length > 0 || timelinePublications.length > 0;
  const hasNotes = faq.length > 0 || Boolean(profile.cvUrl);
  const style = {
    "--accent": accent,
    "--accent-ink": accentInkOf(accent),
    "--paper": "#F6F1E4",
    "--ink": "#2A261F",
    "--muted": "#6B6253",
    "--line": "#D8CEBA",
    "--media-bg": "#EDE4D2",
    "--media-ink": "#5A5040",
  } as CSSProperties;

  return (
    <div id="top" class="theme-field-notes min-h-screen" style={style}>
      <div class="mx-auto max-w-[66ch] px-5 py-10 sm:px-8 sm:py-14">
        <header class="field-intro" data-reveal="intro-note">
          <p class="field-eyebrow">Field Notes</p>
          <div class="mt-5 grid gap-6 sm:grid-cols-[minmax(0,1fr)_9.5rem] sm:items-start">
            <div>
              <Heading class="font-serif text-4xl leading-[1.05] font-semibold tracking-[-0.02em]">
                {identity.fullName}
              </Heading>
              <p class="mt-2 text-lg font-semibold">{identity.headline}</p>
              {(identity.location || profile.languages?.length) && (
                <p class="mt-2 text-sm opacity-70">
                  {[identity.location, profile.languages?.join(" · ")].filter(Boolean).join(" · ")}
                </p>
              )}
              {bio.length > 0 && (
                <div class="mt-5 space-y-4 text-[15px] leading-[1.8]">
                  {bio.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              )}
            </div>
            <div class="order-first w-36 sm:order-none sm:w-full">
              <FramedMedia
                src={avatarSrc}
                alt={identity.fullName}
                ratio="4 / 5"
                slotLabel="Portrait"
                monogram={identity.avatar.initials || initialsOf(identity.fullName)}
                accentColor={accent}
                eager
              />
            </div>
          </div>
        </header>

        <section id="now" data-section aria-labelledby="field-now-heading" class="field-now mt-10" data-reveal="now-panel">
          <h2 id="field-now-heading" class="field-small-heading">Now</h2>
          <dl class="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[7rem_1fr]">
            <dt class="field-dt">Current role</dt>
            <dd class="font-semibold">{identity.headline}</dd>
            {bio[0] && (
              <>
                <dt class="field-dt">Current focus</dt>
                <dd class="leading-relaxed">{bio[0]}</dd>
              </>
            )}
            {availability && (
              <>
                <dt class="field-dt">Availability</dt>
                <dd>{availability}</dd>
              </>
            )}
            {identity.location && (
              <>
                <dt class="field-dt">Based in</dt>
                <dd>{identity.location}</dd>
              </>
            )}
            {profile.availability?.updatedAt && (
              <>
                <dt class="field-dt">Updated</dt>
                <dd class="font-mono text-xs opacity-65">{profile.availability.updatedAt}</dd>
              </>
            )}
          </dl>
        </section>

        {hasTimeline && (
          <section id="timeline" data-section aria-labelledby="field-timeline-heading" class="mt-14">
            <h2 id="field-timeline-heading" class="field-section-heading">Timeline</h2>
            <div class="field-timeline mt-5" data-timeline data-progress-track>
              <span class="field-timeline-marker" data-progress-marker aria-hidden="true" />
              {timelineCredentials.map((item, i) => (
                <article
                  key={item.id}
                  class="field-timeline-entry"
                  data-reveal="timeline-entry"
                  style={{ "--reveal-delay": `${Math.min(i, 5) * 70}ms` } as CSSProperties}
                >
                  <span class="field-year">{item.period ?? "—"}</span>
                  <details class="field-details">
                    <summary>
                      <span class="font-semibold">{item.title}</span>
                      <span class="opacity-65"> · {item.organization}</span>
                    </summary>
                    <p class="mt-2 text-sm leading-relaxed opacity-80">
                      {item.title} at {item.organization}{item.period ? `, ${item.period}` : ""}.
                    </p>
                  </details>
                </article>
              ))}
              {timelinePublications.map((pub, i) => (
                <article
                  key={`field-pub-${i}`}
                  class="field-timeline-entry"
                  data-reveal="timeline-entry"
                  style={{ "--reveal-delay": `${Math.min(timelineCredentials.length + i, 5) * 70}ms` } as CSSProperties}
                >
                  <span class="field-year">{pub.year ?? pub.venue ?? "—"}</span>
                  <details class="field-details">
                    <summary>
                      <span class="font-semibold">{pub.title}</span>
                      {pub.venue && <span class="opacity-65"> · {pub.venue}</span>}
                    </summary>
                    <div class="mt-2 space-y-1 text-sm leading-relaxed opacity-80">
                      {pub.doi && <p class="font-mono text-xs">DOI: {pub.doi}</p>}
                      {pub.url && (
                        <SafeLink href={pub.url} class="field-inline-link">
                          Read publication <ThemeIcon name="arrow-up-right" size={13} />
                        </SafeLink>
                      )}
                    </div>
                  </details>
                </article>
              ))}
            </div>
          </section>
        )}

        {workItems.length > 0 && (
          <section id="work" data-section aria-labelledby="field-work-heading" class="mt-14">
            <h2 id="field-work-heading" class="field-section-heading">
              {profile.work.titleOverride?.trim() || "Case notes"}
            </h2>
            <div class="mt-6 space-y-10">
              {workItems.map((item, i) => {
                const metaDate = item.period ?? item.subtitle;
                const media = workImage(item);
                const metrics = item.metrics ?? [];
                const body = item.body ? bioParagraphs(item.body) : [];
                return (
                  <article
                    key={item.id}
                    class="field-case-note"
                    data-work-card
                    data-reveal="case-note"
                    style={{ "--reveal-delay": `${Math.min(i, 4) * 60}ms` } as CSSProperties}
                  >
                    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      {metaDate && <span class="field-note-date">{metaDate}</span>}
                      {item.tag && <span class="field-note-tag">{item.tag}</span>}
                    </div>
                    <h3 class="mt-1.5 text-xl leading-snug font-bold">{item.title}</h3>
                    {item.role && <p class="mt-1 text-sm opacity-65">{item.role}</p>}
                    {media && (
                      <div class="mt-4">
                        <FramedMedia
                          src={media}
                          alt={item.title}
                          ratio="3 / 2"
                          slotLabel="Case note image"
                          monogram={identity.avatar.initials || initialsOf(identity.fullName)}
                          accentColor={accent}
                        />
                      </div>
                    )}
                    {item.description && <p class="mt-3 text-[15px] leading-[1.75]">{item.description}</p>}
                    {body.length > 0 && (
                      <div class="mt-3 space-y-3 text-[15px] leading-[1.8] opacity-90">
                        {body.map((para, idx) => (
                          <p key={idx}>{para}</p>
                        ))}
                      </div>
                    )}
                    {metrics.length > 0 && (
                      <dl class="mt-4 grid gap-3 border-y border-[color:var(--line)] py-3 sm:grid-cols-3">
                        {metrics.slice(0, 6).map((metric, idx) => (
                          <div key={idx}>
                            <dt class="text-[11px] tracking-wide uppercase opacity-60">{metric.label}</dt>
                            <dd class="font-mono text-base font-bold">
                              <span data-count-value aria-label={metric.value}>{metric.value}</span>
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {item.gallery && item.gallery.length > 0 && (
                      <div class="mt-4 grid gap-3 sm:grid-cols-2">
                        {item.gallery.map((mediaItem, idx) => (
                          <figure key={idx}>
                            <FramedMedia
                              src={mediaItem.url}
                              alt={mediaItem.alt ?? item.title}
                              ratio="3 / 2"
                              slotLabel="Case note image"
                              caption={mediaItem.caption}
                              monogram={identity.avatar.initials || initialsOf(identity.fullName)}
                              accentColor={accent}
                            />
                            {mediaItem.caption && <figcaption class="mt-1 text-xs opacity-65">{mediaItem.caption}</figcaption>}
                          </figure>
                        ))}
                      </div>
                    )}
                    <div class="mt-3 flex flex-wrap gap-4 text-sm">
                      {item.documentUrl && (
                        <SafeLink href={item.documentUrl} class="field-inline-link">
                          Document <ThemeIcon name="arrow-up-right" size={13} />
                        </SafeLink>
                      )}
                      {item.url && (
                        <SafeLink href={item.url} class="field-inline-link">
                          Reference <ThemeIcon name="arrow-up-right" size={13} />
                        </SafeLink>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {services.length > 0 && (
          <section id="services" data-section aria-labelledby="field-services-heading" class="mt-14">
            <h2 id="field-services-heading" class="field-section-heading">
              {profile.services.titleOverride?.trim() || "Ways to work together"}
            </h2>
            <ul class="mt-5 space-y-5">
              {services.map((item, i) => (
                <li key={item.id} class="field-service" data-reveal style={{ "--reveal-delay": `${i * 50}ms` } as CSSProperties}>
                  <div class="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 class="font-semibold">{item.name}</h3>
                    {item.meta && <span class="field-service-meta">{item.meta}</span>}
                  </div>
                  {item.description && <p class="mt-1 text-sm leading-relaxed opacity-80">{item.description}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {hasNotes && (
          <section id="notes" data-section aria-labelledby="field-notes-heading" class="mt-14">
            <h2 id="field-notes-heading" class="field-section-heading">Notes &amp; questions</h2>
            {faq.length > 0 && (
              <div class="mt-4 space-y-2">
                {faq.map((entry, i) => (
                  <details key={`field-faq-${i}`} class="field-details" data-reveal>
                    <summary><span class="font-semibold">{entry.question}</span></summary>
                    <p class="mt-2 text-sm leading-relaxed opacity-80">{entry.answer}</p>
                  </details>
                ))}
              </div>
            )}
            {profile.cvUrl && (
              <p class="mt-4">
                <SafeLink href={profile.cvUrl} class="field-inline-link">
                  <ThemeIcon name="arrow-up-right" size={14} /> Download CV
                </SafeLink>
              </p>
            )}
          </section>
        )}

        <section id="inquiry" data-section aria-labelledby="field-inquiry-heading" class="field-inquiry mt-14">
          <h2 id="field-inquiry-heading" class="field-section-heading">
            {inquiry?.heading?.trim() || profile.contact.ctaHeading?.trim() || "Send a note"}
          </h2>
          {inquiry?.intro?.trim() && <p class="mt-2 text-sm leading-relaxed opacity-75">{inquiry.intro}</p>}
          {inquiryEnabled ? (
            <div class="mt-5" data-reveal>
              <InquiryForm
                profile={profile}
                appHost={appHost}
                portfolioId={portfolioId}
                portfolioSlug={portfolioSlug}
                state={inquiryFormState}
                idPrefix="field-inquiry"
              />
              <div class="mt-6 border-t border-[color:var(--line)] pt-4">
                <p class="field-dt">Prefer direct contact?</p>
                <div class="mt-2 flex flex-wrap items-center gap-3">
                  <SafeLink href={actionHref} class="field-inline-link" ariaLabel={profile.contact.primaryAction.label}>
                    <ThemeIcon name={profile.contact.primaryAction.type} size={15} />
                    {profile.contact.primaryAction.label}
                  </SafeLink>
                  {profile.contact.links.map((link) => (
                    <SafeLink key={link.id} href={link.url} class="field-inline-link" ariaLabel={link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}>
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
                <p class="text-sm opacity-75">Inquiries are closed right now. You can write directly using the details below.</p>
              )}
              <div class="mt-3 flex flex-wrap items-center gap-3">
                <SafeLink href={actionHref} class="field-primary-link" ariaLabel={profile.contact.primaryAction.label}>
                  <ThemeIcon name={profile.contact.primaryAction.type} size={16} />
                  {profile.contact.primaryAction.label}
                </SafeLink>
                {profile.contact.links.map((link) => (
                  <SafeLink key={link.id} href={link.url} class="field-inline-link" ariaLabel={link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}>
                    <ThemeIcon name={link.platform} size={15} />
                    {link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}
                  </SafeLink>
                ))}
              </div>
            </div>
          )}
        </section>

        <FooterBadge showBadge={showBadge} class="mt-12 border-t border-[color:var(--line)] pt-5 text-xs opacity-60" />
      </div>
    </div>
  );
}

export default FieldNotes;
