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

export function PrecisionIndex({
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
  const position = bioParagraphs(profile.about.bio)[0] ?? null;
  const workItems = profile.work.enabled ? profile.work.items : [];
  const highlights = profile.highlights.enabled ? profile.highlights.items : [];
  const services = profile.services.enabled ? profile.services.items : [];
  const credentials = profile.credentials.enabled ? profile.credentials.items : [];
  const publications = profile.publications ?? [];
  const inquiry = profile.inquiry;
  const inquiryEnabled = inquiry?.enabled === true;
  const hasCredentials = credentials.length > 0 || publications.length > 0 || Boolean(profile.cvUrl);
  const style = {
    "--accent": accent,
    "--accent-ink": accentInkOf(accent),
    "--paper": "#F7F7F3",
    "--ink": "#101418",
    "--muted": "#5B6470",
    "--line": "#D5D9D3",
    "--media-bg": "#E9ECE6",
    "--media-ink": "#3B4540",
  } as CSSProperties;

  return (
    <div id="top" class="theme-precision-index min-h-screen" style={style}>
      <div class="mx-auto max-w-[1280px] px-5 py-6 sm:px-8 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-12">
        <aside class="precision-rail mb-10 lg:sticky lg:top-6 lg:mb-0 lg:self-start" data-reveal="rail-settle">
          <p class="precision-eyebrow">Precision Index</p>
          <div class="mt-4 w-36">
            <FramedMedia
              src={avatarSrc}
              alt={identity.fullName}
              ratio="3 / 4"
              slotLabel="Portrait"
              monogram={identity.avatar.initials || initialsOf(identity.fullName)}
              accentColor={accent}
              eager
            />
          </div>
          <Heading class="mt-5 text-3xl leading-[1.05] font-extrabold tracking-[-0.03em]">
            {identity.fullName}
          </Heading>
          <p class="mt-2 text-base leading-snug font-semibold">{identity.headline}</p>
          {identity.location && (
            <p class="mt-2 flex items-center gap-1.5 text-sm opacity-70">
              <ThemeIcon name="map-pin" size={15} />
              {identity.location}
            </p>
          )}
          {availability && (
            <p class="precision-availability mt-3" data-availability={profile.availability?.status}>
              {availability}
            </p>
          )}
          {position && <p class="mt-4 text-sm leading-relaxed opacity-80">{position}</p>}
          {profile.languages?.length ? (
            <p class="mt-3 text-xs tracking-wide uppercase opacity-65">
              {profile.languages.join(" · ")}
            </p>
          ) : null}
          <div class="mt-5 flex flex-wrap items-center gap-2">
            <SafeLink
              href={actionHref}
              class="precision-primary"
              ariaLabel={profile.contact.primaryAction.label}
            >
              <ThemeIcon name={profile.contact.primaryAction.type} size={16} />
              {profile.contact.primaryAction.label}
            </SafeLink>
          </div>
          <nav aria-label="Page sections" class="mt-6 hidden flex-col gap-1.5 text-xs tracking-wide uppercase lg:flex">
            {highlights.length > 0 && <a href="#evidence">Evidence</a>}
            {workItems.length > 0 && <a href="#work">Selected work</a>}
            {profile.about.enabled && profile.about.bio.trim() && <a href="#approach">How I work</a>}
            {hasCredentials && <a href="#credentials">Credentials</a>}
            {services.length > 0 && <a href="#services">Services</a>}
            <a href="#inquiry">Inquiry</a>
          </nav>
        </aside>

        <main class="min-w-0 max-w-[68ch] space-y-16">
          {highlights.length > 0 && (
            <section id="evidence" data-section aria-labelledby="precision-evidence-heading">
              <h2 id="precision-evidence-heading" class="precision-section-title">
                Evidence
              </h2>
              <dl class="precision-evidence-grid">
                {highlights.map((item, i) => (
                  <div
                    key={item.id}
                    class="precision-evidence-cell"
                    data-reveal="evidence-cell"
                    style={{ "--reveal-delay": `${Math.min(i, 6) * 60}ms` } as CSSProperties}
                  >
                    <dt>{item.label}</dt>
                    <dd>
                      <span data-count-value aria-label={item.value}>{item.value}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {workItems.length > 0 && (
            <section id="work" data-section aria-labelledby="precision-work-heading">
              <h2 id="precision-work-heading" class="precision-section-title">
                {profile.work.titleOverride?.trim() || "Selected work"}
              </h2>
              <div class="precision-work-grid">
                {workItems.map((item, i) => {
                  const cover = workImage(item);
                  const meta = [item.role, item.period ?? item.subtitle, item.tag]
                    .filter(Boolean)
                    .join(" · ");
                  const metrics = (item.metrics ?? []).slice(0, 3);
                  const hasDetails = Boolean(
                    item.body?.trim() || item.gallery?.length || item.documentUrl || item.url,
                  );
                  return (
                    <article
                      key={item.id}
                      class="precision-work-card"
                      data-work-card
                      data-reveal="work-card"
                      style={{ "--reveal-delay": `${Math.min(i, 4) * 50}ms` } as CSSProperties}
                    >
                      <FramedMedia
                        src={cover}
                        alt={item.title}
                        ratio="4 / 3"
                        slotLabel="Project image"
                        monogram={identity.avatar.initials || initialsOf(identity.fullName)}
                        accentColor={accent}
                      />
                      <div class="mt-4">
                        {meta && <p class="precision-meta">{meta}</p>}
                        <h3 class="mt-1 text-lg leading-snug font-bold">{item.title}</h3>
                        {item.description && <p class="mt-2 text-sm leading-relaxed opacity-80">{item.description}</p>}
                        {metrics.length > 0 && (
                          <dl class="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                            {metrics.map((metric, idx) => (
                              <div key={`${item.id}-metric-${idx}`}>
                                <dt class="text-[10px] tracking-wide uppercase opacity-60">{metric.label}</dt>
                                <dd class="font-mono text-sm font-bold">{metric.value}</dd>
                              </div>
                            ))}
                          </dl>
                        )}
                        {hasDetails && (
                          <details class="precision-details mt-3">
                            <summary>Case study</summary>
                            <div class="mt-3 space-y-3 text-sm leading-relaxed opacity-85">
                              {item.body &&
                                bioParagraphs(item.body).map((para, idx) => <p key={idx}>{para}</p>)}
                              {item.gallery && item.gallery.length > 0 && (
                                <div class="mt-3 grid gap-3 sm:grid-cols-2">
                                  {item.gallery.map((media, idx) => (
                                    <figure key={`${item.id}-gallery-${idx}`}>
                                      <FramedMedia
                                        src={media.url}
                                        alt={media.alt ?? item.title}
                                        ratio="3 / 2"
                                        slotLabel="Gallery image"
                                        caption={media.caption}
                                        monogram={identity.avatar.initials || initialsOf(identity.fullName)}
                                        accentColor={accent}
                                      />
                                      {media.caption && <figcaption class="mt-1 text-xs opacity-65">{media.caption}</figcaption>}
                                    </figure>
                                  ))}
                                </div>
                              )}
                              <div class="flex flex-wrap gap-3 pt-1">
                                {item.documentUrl && (
                                  <SafeLink href={item.documentUrl} class="precision-inline-link">
                                    Document <ThemeIcon name="arrow-up-right" size={14} />
                                  </SafeLink>
                                )}
                                {item.url && (
                                  <SafeLink href={item.url} class="precision-inline-link">
                                    Source <ThemeIcon name="arrow-up-right" size={14} />
                                  </SafeLink>
                                )}
                              </div>
                            </div>
                          </details>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {profile.about.enabled && profile.about.bio.trim() && (
            <section id="approach" data-section aria-labelledby="precision-approach-heading">
              <h2 id="precision-approach-heading" class="precision-section-title">
                {profile.about.titleOverride?.trim() || "How I work"}
              </h2>
              <div class="space-y-4 text-[15px] leading-[1.75]" data-reveal>
                {bioParagraphs(profile.about.bio).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </section>
          )}

          {hasCredentials && (
            <section id="credentials" data-section aria-labelledby="precision-credentials-heading">
              <h2 id="precision-credentials-heading" class="precision-section-title">
                {profile.credentials.titleOverride?.trim() || "Credentials"}
              </h2>
              {credentials.length > 0 && (
                <ol class="precision-timeline" data-timeline>
                  <span class="precision-timeline-line" data-timeline-line data-reveal="timeline-line" aria-hidden="true" />
                  {credentials.map((item, i) => (
                    <li
                      key={item.id}
                      class="precision-timeline-entry"
                      data-reveal="timeline-entry"
                      style={{ "--reveal-delay": `${Math.min(i, 5) * 60}ms` } as CSSProperties}
                    >
                      <span class="precision-timeline-period">{item.period ?? "—"}</span>
                      <span class="precision-timeline-title">{item.title}</span>
                      <span class="precision-timeline-org">{item.organization}</span>
                    </li>
                  ))}
                </ol>
              )}
              {publications.length > 0 && (
                <div class="mt-6">
                  <h3 class="precision-subheading">Publications</h3>
                  <ul class="mt-2 space-y-2 text-sm">
                    {publications.map((pub, i) => (
                      <li key={`pub-${i}`} class="flex flex-wrap gap-x-2">
                        <span class="font-semibold">{pub.title}</span>
                        {pub.venue && <span class="opacity-70">{pub.venue}</span>}
                        {pub.year && <span class="font-mono opacity-60">{pub.year}</span>}
                        {pub.doi && <span class="font-mono text-xs opacity-60">DOI {pub.doi}</span>}
                        {pub.url && <SafeLink href={pub.url} class="precision-inline-link">Link</SafeLink>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {profile.cvUrl && (
                <p class="mt-4">
                  <SafeLink href={profile.cvUrl} class="precision-inline-link">
                    Download CV / dossier <ThemeIcon name="arrow-up-right" size={14} />
                  </SafeLink>
                </p>
              )}
            </section>
          )}

          {services.length > 0 && (
            <section id="services" data-section aria-labelledby="precision-services-heading">
              <h2 id="precision-services-heading" class="precision-section-title">
                {profile.services.titleOverride?.trim() || "Services"}
              </h2>
              <ol class="precision-services">
                {services.map((item, i) => (
                  <li key={item.id} data-reveal style={{ "--reveal-delay": `${i * 50}ms` } as CSSProperties}>
                    <span class="precision-service-index">{String(i + 1).padStart(2, "0")}</span>
                    <span>
                      <span class="block font-semibold">{item.name}</span>
                      {item.description && <span class="mt-1 block text-sm opacity-75">{item.description}</span>}
                    </span>
                    {item.meta && <span class="precision-meta whitespace-nowrap">{item.meta}</span>}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {profile.faq && profile.faq.length > 0 && (
            <section id="questions" data-section aria-labelledby="precision-faq-heading">
              <h2 id="precision-faq-heading" class="precision-section-title">Common questions</h2>
              <div class="space-y-2">
                {profile.faq.map((entry, i) => (
                  <details key={`faq-${i}`} class="precision-details" data-reveal>
                    <summary>{entry.question}</summary>
                    <p class="mt-2 text-sm leading-relaxed opacity-80">{entry.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          <section id="inquiry" data-section aria-labelledby="precision-inquiry-heading" class="precision-inquiry">
            <h2 id="precision-inquiry-heading" class="precision-section-title">
              {inquiry?.heading?.trim() || profile.contact.ctaHeading?.trim() || "Inquiry"}
            </h2>
            {inquiry?.intro?.trim() && <p class="mt-2 max-w-[58ch] text-sm leading-relaxed opacity-75">{inquiry.intro}</p>}
            {inquiryEnabled ? (
              <div class="mt-5" data-reveal>
                <InquiryForm
                  profile={profile}
                  appHost={appHost}
                  portfolioId={portfolioId}
                  portfolioSlug={portfolioSlug}
                  state={inquiryFormState}
                  idPrefix="precision-inquiry"
                />
                <div class="mt-6 border-t border-[color:var(--line)] pt-4">
                  <p class="precision-meta">Prefer direct contact?</p>
                  <div class="mt-2 flex flex-wrap items-center gap-3">
                    <SafeLink href={actionHref} class="precision-inline-link" ariaLabel={profile.contact.primaryAction.label}>
                      <ThemeIcon name={profile.contact.primaryAction.type} size={15} />
                      {profile.contact.primaryAction.label}
                    </SafeLink>
                    {profile.contact.links.map((link) => (
                      <SafeLink key={link.id} href={link.url} class="precision-inline-link" ariaLabel={link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}>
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
                  <p class="text-sm opacity-75">Inquiries are closed right now. You can reach out directly using the details below.</p>
                )}
                <div class="mt-3 flex flex-wrap items-center gap-3">
                  <SafeLink href={actionHref} class="precision-primary" ariaLabel={profile.contact.primaryAction.label}>
                    <ThemeIcon name={profile.contact.primaryAction.type} size={16} />
                    {profile.contact.primaryAction.label}
                  </SafeLink>
                  {profile.contact.links.map((link) => (
                    <SafeLink key={link.id} href={link.url} class="precision-inline-link" ariaLabel={link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}>
                      <ThemeIcon name={link.platform} size={15} />
                      {link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}
                    </SafeLink>
                  ))}
                </div>
              </div>
            )}
          </section>

          <FooterBadge showBadge={showBadge} class="border-t border-[color:var(--line)] pt-5 text-xs opacity-60" />
        </main>
      </div>
    </div>
  );
}

export default PrecisionIndex;
