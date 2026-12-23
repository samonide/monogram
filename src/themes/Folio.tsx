import type { CSSProperties } from "preact";
import { isSectionVisible } from "../lib/schema/portfolio";
import type { ThemeProps } from "./registry";
import { OrderedSections, ThemeFrame } from "./components/ThemeFrame";
import { FooterBadge } from "./components/FooterBadge";
import { FramedMedia } from "./components/FramedMedia";
import { InquiryForm } from "./components/InquiryForm";
import { MonogramAvatar } from "./components/MonogramAvatar";
import { SafeLink, formatPrimaryActionHref, formatSafeHttpsUrl } from "./components/SafeLink";
import { PLATFORM_LABELS, ThemeIcon } from "./components/ThemeIcons";
import {
  accentInkOf,
  accentOf,
  availabilityLabel,
  bioParagraphs,
  initialsOf,
} from "./components/ThemeText";

/** Resolve an optional DOI string to a safe https://doi.org link. */
function doiHrefOf(raw: string | undefined): string | null {
  const doi = raw?.trim();
  if (!doi) return null;
  const match = doi.match(/^(?:https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/\S+)$/i);
  const suffix = match?.[1];
  if (!suffix) return null;
  const encoded = suffix.split("/").map(encodeURIComponent).join("/");
  return formatSafeHttpsUrl(`https://doi.org/${encoded}`);
}

export function Folio({
  profile,
  showBadge,
  appHost,
  portfolioId,
  portfolioSlug,
  inquiryFormState,
  previewAvatarDataUrl,
}: ThemeProps) {
  const accent = accentOf(profile);
  const identity = profile.identity;
  const availability = availabilityLabel(profile);
  const actionHref = formatPrimaryActionHref(profile.contact.primaryAction);
  const avatarSrc =
    identity.avatar.mode === "image"
      ? identity.avatar.imageUrl ?? null
      : previewAvatarDataUrl ?? null;
  const monogram = identity.avatar.initials || initialsOf(identity.fullName);
  const bio = isSectionVisible(profile, "about") ? bioParagraphs(profile.about.bio) : [];
  const highlights = isSectionVisible(profile, "highlights") ? profile.highlights.items : [];
  const workItems = isSectionVisible(profile, "work") ? profile.work.items : [];
  const services = isSectionVisible(profile, "services") ? profile.services.items : [];
  const credentials = isSectionVisible(profile, "credentials") ? profile.credentials.items : [];
  const showContact = isSectionVisible(profile, "contact");
  const publications = profile.publications ?? [];
  const testimonials = profile.testimonials ?? [];
  const faq = profile.faq ?? [];
  const links = profile.contact.links;
  const safeCv = formatSafeHttpsUrl(profile.cvUrl);
  const inquiry = profile.inquiry;
  const inquiryEnabled = inquiry?.enabled === true;

  const hasAbout = bio.length > 0;
  const hasHighlights = highlights.length > 0;
  const hasServices = services.length > 0;
  const hasWork = workItems.length > 0;
  const hasCredentials = credentials.length > 0;
  const hasPublications = publications.length > 0;
  const hasTestimonials = testimonials.length > 0;
  const hasFaq = faq.length > 0;
  const hasSide = hasAbout || hasHighlights || hasServices;
  const hasChron =
    hasWork || hasCredentials || hasPublications || hasTestimonials || hasFaq;

  const presentKeys: string[] = [];
  if (hasAbout) presentKeys.push("about");
  if (hasHighlights) presentKeys.push("figures");
  if (hasServices) presentKeys.push("services");
  if (hasWork) presentKeys.push("work");
  if (hasCredentials) presentKeys.push("credentials");
  if (hasPublications) presentKeys.push("publications");
  if (hasTestimonials) presentKeys.push("testimonials");
  if (hasFaq) presentKeys.push("questions");
  presentKeys.push("contact");
  const numberOf = (key: string): string => {
    const index = presentKeys.indexOf(key);
    return String(index + 1).padStart(2, "0");
  };

  const contactHeading =
    (inquiryEnabled ? inquiry?.heading?.trim() : undefined) ||
    profile.contact.ctaHeading?.trim() ||
    "Get in touch";

  const renderContactLinks = (className: string) =>
    links.map((link) => {
      const label = link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform;
      return (
        <SafeLink
          key={link.id}
          href={link.url}
          class={className}
          ariaLabel={label}
        >
          <ThemeIcon name={link.platform} size={14} />
          <span>{label}</span>
        </SafeLink>
      );
    });

  const style = {
    "--accent": accent,
    "--accent-ink": accentInkOf(accent),
    "--paper": "#FDFCFA",
    "--ink": "#111111",
    "--muted": "#6B6B6B",
    "--line": "#E2DED6",
    "--media-bg": "#F1EDE6",
    "--media-ink": "#8A8378",
    "--font-display": '"Syne", "Plus Jakarta Sans", ui-sans-serif, sans-serif',
    "--font-body": '"Plus Jakarta Sans", "Inter", ui-sans-serif, system-ui, sans-serif',
    "--font-label": '"IBM Plex Mono", "JetBrains Mono", ui-monospace, monospace',
    "--font-sans": '"Plus Jakarta Sans", "Inter", ui-sans-serif, system-ui, sans-serif',
    "--font-serif": '"Syne", "Plus Jakarta Sans", ui-sans-serif, sans-serif',
    "--font-mono": '"IBM Plex Mono", "JetBrains Mono", ui-monospace, monospace',
    "--surface": "#F7F4EE",
    "--danger": "#A12A1E",
  } as CSSProperties;

  return (
    <ThemeFrame profile={profile}>
    <div id="top" class="theme-folio" style={style}>
      <a class="folio-skip" href="#folio-main">Skip to content</a>
      <div class="folio-sheet">
        <header class="folio-header" data-editor-section="identity">
          <div class="folio-header-main" data-reveal="masthead">
            <div class="folio-masthead">
              <MonogramAvatar
                avatar={identity.avatar}
                fullName={identity.fullName}
                size={34}
                previewAvatarDataUrl={previewAvatarDataUrl}
                class="folio-seal"
              />
              <p class="folio-kicker">
                Folio <span aria-hidden="true">·</span> Curriculum vitae
              </p>
            </div>
            {availability && (
              <p
                class="folio-availability"
                data-availability={profile.availability?.status}
              >
                <span class="folio-status-dot" aria-hidden="true" />
                {availability}
              </p>
            )}
            <h1 class="folio-name" data-editor-field="fullName">{identity.fullName}</h1>
            <p class="folio-headline" data-editor-field="headline">{identity.headline}</p>
            {(identity.location || profile.languages?.length) && (
              <p class="folio-identity-meta">
                {identity.location && (
                  <span class="folio-location">
                    <ThemeIcon name="map-pin" size={13} />
                    {identity.location}
                  </span>
                )}
                {profile.languages?.length ? (
                  <span>{profile.languages.join(" · ")}</span>
                ) : null}
              </p>
            )}
            <div class="folio-header-actions">
              <SafeLink
                href={actionHref}
                class="folio-action"
                ariaLabel={profile.contact.primaryAction.label}
              >
                <ThemeIcon name={profile.contact.primaryAction.type} size={15} />
                {profile.contact.primaryAction.label}
              </SafeLink>
              {renderContactLinks("folio-header-link")}
              {safeCv && (
                <SafeLink href={safeCv} class="folio-header-link" ariaLabel="Download CV">
                  <ThemeIcon name="arrow-up-right" size={14} />
                  <span>Download CV</span>
                </SafeLink>
              )}
            </div>
          </div>
          <figure class="folio-photo" data-reveal="photo">
            <FramedMedia
              src={avatarSrc}
              alt={`Portrait of ${identity.fullName}`}
              ratio="4 / 5"
              slotLabel="Portrait"
              monogram={monogram}
              accentColor={accent}
              eager
              class="folio-photo-media"
            />
          </figure>
        </header>

        <main id="folio-main" class="folio-main">
          {(hasSide || hasChron) && (
            <div class={`folio-columns${hasSide && hasChron ? " folio-columns--split" : ""}`}>
              {hasSide && (
                <aside class="folio-side" aria-label="Profile and details">
                  <OrderedSections order={profile.sectionOrder}>
                  {hasAbout && (
                    <section
                      id="about"
                      class="folio-section"
                      data-section
                      aria-labelledby="folio-about-heading"
                      data-editor-section="about"
                      data-editor-field="bio"
                    >
                      <div class="folio-section-head" data-reveal="section-head">
                        <span class="folio-section-no">{numberOf("about")}</span>
                        <h2 id="folio-about-heading" class="folio-section-title">
                          {profile.about.titleOverride?.trim() || "Profile"}
                        </h2>
                      </div>
                      <div class="folio-prose" data-reveal="section-body">
                        {bio.map((para, i) => (
                          <p key={i}>{para}</p>
                        ))}
                      </div>
                    </section>
                  )}

                  {hasHighlights && (
                    <section
                      id="figures"
                      class="folio-section"
                      data-section
                      aria-labelledby="folio-figures-heading"
                      data-editor-section="highlights"
                    >
                      <div class="folio-section-head" data-reveal="section-head">
                        <span class="folio-section-no">{numberOf("figures")}</span>
                        <h2 id="folio-figures-heading" class="folio-section-title">
                          {profile.highlights.titleOverride?.trim() || "Key figures"}
                        </h2>
                      </div>
                      <dl class="folio-figures" data-reveal="section-body">
                        {highlights.map((item, i) => (
                          <div
                            key={item.id}
                            class="folio-figure"
                            data-reveal="figure"
                            style={{ "--reveal-delay": `${Math.min(i, 4) * 60}ms` } as CSSProperties}
                          >
                            <dt>{item.label}</dt>
                            <dd>
                              <span data-count-value aria-label={item.value}>
                                {item.value}
                              </span>
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  )}

                  {hasServices && (
                    <section
                      id="services"
                      class="folio-section"
                      data-section
                      aria-labelledby="folio-services-heading"
                      data-editor-section="services"
                    >
                      <div class="folio-section-head" data-reveal="section-head">
                        <span class="folio-section-no">{numberOf("services")}</span>
                        <h2 id="folio-services-heading" class="folio-section-title">
                          {profile.services.titleOverride?.trim() || "Services"}
                        </h2>
                      </div>
                      <ol class="folio-services" data-reveal="section-body">
                        {services.map((service, i) => (
                          <li
                            key={service.id}
                            class="folio-service"
                            data-reveal="service"
                            style={{ "--reveal-delay": `${Math.min(i, 5) * 50}ms` } as CSSProperties}
                          >
                            <div class="folio-service-head">
                              <h3 class="folio-service-name">{service.name}</h3>
                              {service.meta && (
                                <span class="folio-service-meta">{service.meta}</span>
                              )}
                            </div>
                            {service.description && (
                              <p class="folio-service-desc">{service.description}</p>
                            )}
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}
                  </OrderedSections>
                </aside>
              )}

              {hasChron && (
                <div class="folio-chron">
                  <OrderedSections order={profile.sectionOrder}>
                  {hasWork && (
                    <section
                      id="work"
                      class="folio-section"
                      data-section
                      aria-labelledby="folio-work-heading"
                      data-editor-section="work"
                    >
                      <div class="folio-section-head" data-reveal="section-head">
                        <span class="folio-section-no">{numberOf("work")}</span>
                        <h2 id="folio-work-heading" class="folio-section-title">
                          {profile.work.titleOverride?.trim() || "Selected work"}
                        </h2>
                      </div>
                      <ol class="folio-entries">
                        {workItems.map((item, i) => {
                          const body = item.body ? bioParagraphs(item.body) : [];
                          const metrics = item.metrics ?? [];
                          const gallery = item.gallery ?? [];
                          return (
                            <li
                              key={item.id}
                              class="folio-entry-wrap"
                              data-reveal="entry"
                              style={{ "--reveal-delay": `${Math.min(i, 4) * 55}ms` } as CSSProperties}
                            >
                              <article
                                class={`folio-entry${item.thumbnailUrl ? " folio-entry--media" : ""}`}
                                data-work-card
                              >
                                <header class="folio-entry-head">
                                  {item.period && (
                                    <p class="folio-entry-period">{item.period}</p>
                                  )}
                                  <div class="folio-entry-heading">
                                    <h3 class="folio-entry-title">{item.title}</h3>
                                    {(item.subtitle || item.role || item.tag) && (
                                      <p class="folio-entry-org">
                                        {[item.subtitle, item.role, item.tag]
                                          .filter(Boolean)
                                          .join(" · ")}
                                      </p>
                                    )}
                                  </div>
                                  {item.thumbnailUrl && (
                                    <figure class="folio-entry-thumb">
                                      <FramedMedia
                                        src={item.thumbnailUrl}
                                        alt={`${item.title} — project image`}
                                        ratio="1 / 1"
                                        slotLabel="Project image"
                                        monogram={monogram}
                                        accentColor={accent}
                                      />
                                    </figure>
                                  )}
                                </header>
                                <div class="folio-entry-copy">
                                  {item.description && (
                                    <p class="folio-entry-desc">{item.description}</p>
                                  )}
                                  {body.length > 0 && (
                                    <div class="folio-entry-body">
                                      {body.map((para, idx) => (
                                        <p key={idx}>{para}</p>
                                      ))}
                                    </div>
                                  )}
                                  {metrics.length > 0 && (
                                    <dl class="folio-entry-metrics">
                                      {metrics.slice(0, 6).map((metric, idx) => (
                                        <div key={idx} class="folio-entry-metric">
                                          <dt>{metric.label}</dt>
                                          <dd>
                                            <span data-count-value aria-label={metric.value}>
                                              {metric.value}
                                            </span>
                                          </dd>
                                        </div>
                                      ))}
                                    </dl>
                                  )}
                                  {gallery.length > 0 && (
                                    <div class="folio-entry-gallery">
                                      {gallery.map((media, idx) => (
                                        <figure key={idx}>
                                          <FramedMedia
                                            src={media.url}
                                            alt={media.alt ?? `${item.title} — gallery image ${idx + 1}`}
                                            ratio="4 / 3"
                                            slotLabel="Gallery image"
                                            monogram={monogram}
                                            accentColor={accent}
                                          />
                                          {media.caption && (
                                            <figcaption class="folio-figcaption">
                                              {media.caption}
                                            </figcaption>
                                          )}
                                        </figure>
                                      ))}
                                    </div>
                                  )}
                                  {(item.url || item.documentUrl) && (
                                    <div class="folio-entry-links">
                                      {item.url && (
                                        <SafeLink
                                          href={item.url}
                                          class="folio-inline-link"
                                          ariaLabel={`${item.title} — view project`}
                                        >
                                          View project
                                          <ThemeIcon name="arrow-up-right" size={13} />
                                        </SafeLink>
                                      )}
                                      {item.documentUrl && (
                                        <SafeLink
                                          href={item.documentUrl}
                                          class="folio-inline-link"
                                          ariaLabel={`${item.title} — read document`}
                                        >
                                          Read document
                                          <ThemeIcon name="arrow-up-right" size={13} />
                                        </SafeLink>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </article>
                            </li>
                          );
                        })}
                      </ol>
                    </section>
                  )}

                  {hasCredentials && (
                    <section
                      id="credentials"
                      class="folio-section"
                      data-section
                      aria-labelledby="folio-credentials-heading"
                      data-editor-section="credentials"
                    >
                      <div class="folio-section-head" data-reveal="section-head">
                        <span class="folio-section-no">{numberOf("credentials")}</span>
                        <h2 id="folio-credentials-heading" class="folio-section-title">
                          {profile.credentials.titleOverride?.trim() || "Credentials"}
                        </h2>
                      </div>
                      <div class="folio-table-wrap" data-reveal="section-body">
                        <table class="folio-table">
                          <caption class="folio-visually-hidden">
                            {profile.credentials.titleOverride?.trim() || "Credentials"}
                            : period, credential and institution
                          </caption>
                          <thead>
                            <tr>
                              <th scope="col">Period</th>
                              <th scope="col">Credential</th>
                              <th scope="col">Institution</th>
                            </tr>
                          </thead>
                          <tbody>
                            {credentials.map((item) => (
                              <tr key={item.id}>
                                <td class="folio-table-period" data-label="Period">
                                  {item.period || "—"}
                                </td>
                                <th scope="row" data-label="Credential">
                                  {item.title}
                                </th>
                                <td data-label="Institution">{item.organization}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}

                  {hasPublications && (
                    <section
                      id="publications"
                      class="folio-section"
                      data-section
                      aria-labelledby="folio-publications-heading"
                    >
                      <div class="folio-section-head" data-reveal="section-head">
                        <span class="folio-section-no">{numberOf("publications")}</span>
                        <h2 id="folio-publications-heading" class="folio-section-title">
                          Publications
                        </h2>
                      </div>
                      <ol class="folio-pubs" data-reveal="section-body">
                        {publications.map((pub, i) => {
                          const doiHref = doiHrefOf(pub.doi);
                          const pubHref = formatSafeHttpsUrl(pub.url);
                          return (
                            <li key={i} class="folio-pub">
                              <span class="folio-pub-no" aria-hidden="true">
                                {String(i + 1).padStart(2, "0")}
                              </span>
                              <div class="folio-pub-main">
                                <p class="folio-pub-title">{pub.title}</p>
                                {(pub.venue || pub.year) && (
                                  <p class="folio-pub-meta">
                                    {[pub.venue, pub.year].filter(Boolean).join(" · ")}
                                  </p>
                                )}
                                {(pub.doi || pubHref) && (
                                  <p class="folio-pub-links">
                                    {doiHref ? (
                                      <SafeLink href={doiHref} class="folio-inline-link">
                                        DOI {pub.doi}
                                      </SafeLink>
                                    ) : pub.doi ? (
                                      <span class="folio-pub-plain">DOI {pub.doi}</span>
                                    ) : null}
                                    {pubHref && (
                                      <SafeLink href={pubHref} class="folio-inline-link">
                                        Read
                                        <ThemeIcon name="arrow-up-right" size={12} />
                                      </SafeLink>
                                    )}
                                  </p>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </section>
                  )}

                  {hasTestimonials && (
                    <section
                      id="testimonials"
                      class="folio-section"
                      data-section
                      aria-labelledby="folio-testimonials-heading"
                    >
                      <div class="folio-section-head" data-reveal="section-head">
                        <span class="folio-section-no">{numberOf("testimonials")}</span>
                        <h2 id="folio-testimonials-heading" class="folio-section-title">
                          References
                        </h2>
                      </div>
                      <div class="folio-quotes" data-reveal="section-body">
                        {testimonials.map((entry, i) => (
                          <figure key={i} class="folio-quote">
                            <blockquote>
                              <p>{entry.quote}</p>
                            </blockquote>
                            <figcaption>
                              <span class="folio-quote-author">{entry.author}</span>
                              {entry.role && (
                                <span class="folio-quote-role">{entry.role}</span>
                              )}
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    </section>
                  )}

                  {hasFaq && (
                    <section
                      id="questions"
                      class="folio-section"
                      data-section
                      aria-labelledby="folio-questions-heading"
                    >
                      <div class="folio-section-head" data-reveal="section-head">
                        <span class="folio-section-no">{numberOf("questions")}</span>
                        <h2 id="folio-questions-heading" class="folio-section-title">
                          Common questions
                        </h2>
                      </div>
                      <div class="folio-faq" data-reveal="section-body">
                        {faq.map((entry, i) => (
                          <details key={i} class="folio-details">
                            <summary>{entry.question}</summary>
                            <p class="folio-details-answer">{entry.answer}</p>
                          </details>
                        ))}
                      </div>
                    </section>
                  )}
                  </OrderedSections>
                </div>
              )}
            </div>
          )}

          {showContact && (
          <section
            id="contact"
            class="folio-contact"
            data-section
            aria-labelledby="folio-contact-heading"
            data-editor-section="contact"
          >
            <div class="folio-section-head" data-reveal="section-head">
              <span class="folio-section-no">{numberOf("contact")}</span>
              <h2 id="folio-contact-heading" class="folio-section-title">
                {contactHeading}
              </h2>
            </div>
            <div class={`folio-contact-grid${inquiryEnabled ? " folio-contact-grid--form" : ""}`}>
              <div class="folio-contact-direct" data-reveal="contact-direct">
                <div class="folio-contact-actions">
                  <SafeLink
                    href={actionHref}
                    class="folio-action"
                    ariaLabel={profile.contact.primaryAction.label}
                  >
                    <ThemeIcon name={profile.contact.primaryAction.type} size={15} />
                    {profile.contact.primaryAction.label}
                  </SafeLink>
                  {renderContactLinks("folio-contact-link")}
                  {safeCv && (
                    <SafeLink href={safeCv} class="folio-contact-link" ariaLabel="Download CV">
                      <ThemeIcon name="arrow-up-right" size={14} />
                      <span>Download CV</span>
                    </SafeLink>
                  )}
                </div>
              </div>
              {inquiryEnabled && (
                <div class="folio-contact-form" data-reveal="contact-form">
                  {inquiry?.intro?.trim() && (
                    <p class="folio-contact-intro">{inquiry.intro}</p>
                  )}
                  <InquiryForm
                    profile={profile}
                    appHost={appHost}
                    portfolioId={portfolioId}
                    portfolioSlug={portfolioSlug}
                    state={inquiryFormState}
                    idPrefix="folio-inquiry"
                  />
                </div>
              )}
            </div>
          </section>
          )}

          <div class="folio-footer">
            <p class="folio-colophon">
              <span class="folio-colophon-mark" aria-hidden="true" />
              {identity.fullName} <span aria-hidden="true">·</span> Folio
            </p>
            <FooterBadge showBadge={showBadge} class="folio-badge" />
          </div>
        </main>
      </div>
    </div>
    </ThemeFrame>
  );
}

export default Folio;
