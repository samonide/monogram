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
import { workImage } from "./components/CoverArt";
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

export function Nocturne({
  profile,
  showBadge,
  appHost,
  portfolioId,
  portfolioSlug,
  inquiryFormState,
  previewAvatarDataUrl,
  disableIds = false,
}: ThemeProps) {
  const tid = (id: string) => (disableIds ? undefined : id);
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

  const hasHighlights = highlights.length > 0;
  const hasAbout = bio.length > 0;
  const hasWork = workItems.length > 0;
  const hasServices = services.length > 0;
  const hasRecord = credentials.length > 0 || publications.length > 0;
  const hasVoices = testimonials.length > 0;
  const hasQuestions = faq.length > 0;
  const hasAboutAside = Boolean(
    identity.location || profile.languages?.length || availability,
  );

  const presentKeys: string[] = [];
  if (hasHighlights) presentKeys.push("measures");
  if (hasAbout) presentKeys.push("about");
  if (hasWork) presentKeys.push("work");
  if (hasServices) presentKeys.push("services");
  if (hasRecord) presentKeys.push("record");
  if (hasVoices) presentKeys.push("voices");
  if (hasQuestions) presentKeys.push("questions");
  presentKeys.push("contact");
  const numberOf = (key: string): string => {
    const index = presentKeys.indexOf(key);
    return String(index + 1).padStart(2, "0");
  };
  const contactHeading =
    (inquiryEnabled ? inquiry?.heading?.trim() : undefined) ||
    profile.contact.ctaHeading?.trim() ||
    "Start a conversation";

  const style = {
    "--accent": accent,
    "--accent-ink": accentInkOf(accent),
    "--paper": "#0E0D0C",
    "--ink": "#F2ECE2",
    "--muted": "#A89F93",
    "--line": "#2B2825",
    "--media-bg": "#1A1816",
    "--media-ink": "#8F8476",
    "--font-display": '"Instrument Serif", "Newsreader", Georgia, serif',
    "--font-body": '"Newsreader", Georgia, "Times New Roman", serif',
    "--font-label": '"JetBrains Mono", "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
    "--font-sans": '"Newsreader", Georgia, serif',
    "--font-serif": '"Instrument Serif", "Newsreader", Georgia, serif',
    "--font-mono": '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
    "--surface": "#141210",
    "--danger": "#F0A28E",
  } as CSSProperties;

  return (
    <ThemeFrame profile={profile}>
    <div id={tid("top")} class="theme-nocturne" style={style}>
      {!disableIds && <a class="noct-skip" href="#noct-main">Skip to content</a>}
      <header class="noct-hero" data-editor-section="identity">
        <div class="noct-hero-top" data-reveal="hero-top">
          <p class="noct-wordmark">
            <span class="noct-wordmark-mark" aria-hidden="true" />
            Nocturne
          </p>
          {availability && (
            <p
              class="noct-availability"
              data-availability={profile.availability?.status}
            >
              <span class="noct-availability-dot" aria-hidden="true" />
              {availability}
            </p>
          )}
        </div>

        <div class="noct-hero-name" data-reveal="hero-name">
          <h1 class="noct-name" data-editor-field="fullName">{identity.fullName}</h1>
        </div>

        <div class="noct-hero-grid">
          <div class="noct-hero-intro">
            <p class="noct-headline" data-reveal="hero-headline" data-editor-field="headline">
              {identity.headline}
            </p>
            {(identity.location || profile.languages?.length) && (
              <ul class="noct-identity-meta" data-reveal="hero-meta">
                {identity.location && (
                  <li class="noct-location">
                    <ThemeIcon name="map-pin" size={14} />
                    {identity.location}
                  </li>
                )}
                {profile.languages?.length ? (
                  <li>{profile.languages.join(" · ")}</li>
                ) : null}
              </ul>
            )}
            {bio[0] && (
              <p class="noct-hero-lede" data-reveal="hero-lede">
                {bio[0]}
              </p>
            )}
            <div class="noct-hero-actions" data-reveal="hero-actions">
              <SafeLink
                href={actionHref}
                class="noct-primary"
                ariaLabel={profile.contact.primaryAction.label}
              >
                <ThemeIcon name={profile.contact.primaryAction.type} size={15} />
                {profile.contact.primaryAction.label}
              </SafeLink>
              {hasWork && (
                <a class="noct-text-link" href="#work">
                  Selected work
                  <span aria-hidden="true">↓</span>
                </a>
              )}
            </div>
          </div>

          <figure class="noct-portrait-panel" data-reveal="hero-portrait">
            <FramedMedia
              src={avatarSrc}
              alt={`Portrait of ${identity.fullName}`}
              ratio="4 / 5"
              slotLabel="Portrait"
              monogram={monogram}
              accentColor={accent}
              eager
              class="noct-portrait-media"
            />
            <figcaption class="noct-portrait-caption">
              <span>Portrait</span>
              {availability && <span>{availability}</span>}
            </figcaption>
          </figure>
        </div>
      </header>

      <main id={tid("noct-main")} class="noct-main">
        <OrderedSections order={profile.sectionOrder}>
        {hasHighlights && (
          <section id={tid("measures")} data-section aria-labelledby={tid("noct-measures-heading")} data-editor-section="highlights">
            <div class="noct-section-head" data-reveal="section-head">
              <p class="noct-index">{numberOf("measures")}</p>
              <h2 id={tid("noct-measures-heading")} class="noct-section-title">
                {profile.highlights.titleOverride?.trim() || "At a glance"}
              </h2>
            </div>
            <dl
              class="noct-measures-grid"
              style={{ "--noct-measure-cols": Math.min(highlights.length, 4) } as CSSProperties}
            >
              {highlights.map((item, i) => (
                <div
                  key={item.id}
                  class="noct-measure"
                  data-reveal="measure"
                  style={{ "--reveal-delay": `${Math.min(i, 4) * 70}ms` } as CSSProperties}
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

        {hasAbout && (
          <section id={tid("about")} data-section aria-labelledby={tid("noct-about-heading")} data-editor-section="about" data-editor-field="bio">
            <div class="noct-section-head" data-reveal="section-head">
              <p class="noct-index">{numberOf("about")}</p>
              <h2 id={tid("noct-about-heading")} class="noct-section-title">
                {profile.about.titleOverride?.trim() || "About"}
              </h2>
            </div>
            <div
              class={`noct-about-grid${hasAboutAside ? "" : " noct-about-grid--solo"}`}
            >
              <div class="noct-about-body" data-reveal="section-body">
                {bio.map((para, i) => (
                  <p key={i} class={i === 0 ? "noct-about-lead" : "noct-about-para"}>
                    {para}
                  </p>
                ))}
              </div>
              {hasAboutAside && (
                <aside class="noct-about-aside" data-reveal="section-body">
                  {identity.location && (
                    <div>
                      <p class="noct-label">Based in</p>
                      <p class="noct-aside-value">{identity.location}</p>
                    </div>
                  )}
                  {profile.languages?.length ? (
                    <div>
                      <p class="noct-label">Languages</p>
                      <p class="noct-aside-value">
                        {profile.languages.join(" · ")}
                      </p>
                    </div>
                  ) : null}
                  {availability && (
                    <div>
                      <p class="noct-label">Availability</p>
                      <p class="noct-aside-value">{availability}</p>
                    </div>
                  )}
                </aside>
              )}
            </div>
          </section>
        )}

        {hasWork && (
          <section id={tid("work")} data-section aria-labelledby={tid("noct-work-heading")} data-editor-section="work">
            <div class="noct-section-head" data-reveal="section-head">
              <p class="noct-index">{numberOf("work")}</p>
              <h2 id={tid("noct-work-heading")} class="noct-section-title">
                {profile.work.titleOverride?.trim() || "Selected work"}
              </h2>
            </div>
            <div class="noct-work-list">
              {workItems.map((item, i) => {
                const cover = workImage(item);
                const gallery = item.gallery ?? [];
                const body = item.body ? bioParagraphs(item.body) : [];
                const metrics = item.metrics ?? [];
                const meta = [item.role, item.period, item.tag].filter(Boolean).join(" · ");
                return (
                  <article
                    key={item.id}
                    class={`noct-work-card${i % 2 === 1 ? " noct-work-card--flip" : ""}`}
                    data-work-card
                  >
                    <figure class="noct-work-media" data-reveal="work-media">
                      <FramedMedia
                        src={cover}
                        alt={`${item.title} — project image`}
                        ratio={i % 2 === 1 ? "4 / 3" : "16 / 9"}
                        slotLabel="Project image"
                        monogram={monogram}
                        accentColor={accent}
                        class="noct-work-framed"
                      />
                    </figure>
                    <div class="noct-work-detail">
                      <header class="noct-work-head" data-reveal="work-head">
                        <p class="noct-work-ordinal">
                          <span>{String(i + 1).padStart(2, "0")}</span>
                          <span>{item.tag || "Project"}</span>
                        </p>
                        <h3 class="noct-work-title">{item.title}</h3>
                        {item.subtitle && (
                          <p class="noct-work-subtitle">{item.subtitle}</p>
                        )}
                        {meta && <p class="noct-work-meta">{meta}</p>}
                      </header>
                      <div class="noct-work-copy" data-reveal="work-copy">
                        {item.description && (
                          <p class="noct-work-desc">{item.description}</p>
                        )}
                        {body.length > 0 && (
                          <div class="noct-work-body">
                            {body.map((para, idx) => (
                              <p key={idx}>{para}</p>
                            ))}
                          </div>
                        )}
                        {metrics.length > 0 && (
                          <dl class="noct-metrics">
                            {metrics.slice(0, 6).map((metric, idx) => (
                              <div key={idx} class="noct-metric">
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
                          <div class="noct-work-gallery">
                            {gallery.map((media, idx) => (
                              <figure key={idx} class="noct-gallery-figure">
                                <FramedMedia
                                  src={media.url}
                                  alt={media.alt ?? `${item.title} — gallery image ${idx + 1}`}
                                  ratio="4 / 3"
                                  slotLabel="Gallery image"
                                  monogram={monogram}
                                  accentColor={accent}
                                />
                                {media.caption && (
                                  <figcaption class="noct-figcaption">
                                    {media.caption}
                                  </figcaption>
                                )}
                              </figure>
                            ))}
                          </div>
                        )}
                        {(item.url || item.documentUrl) && (
                          <div class="noct-work-links">
                            {item.url && (
                              <SafeLink
                                href={item.url}
                                class="noct-text-link"
                                ariaLabel={`${item.title} — view project`}
                              >
                                View project
                                <ThemeIcon name="arrow-up-right" size={14} />
                              </SafeLink>
                            )}
                            {item.documentUrl && (
                              <SafeLink
                                href={item.documentUrl}
                                class="noct-text-link"
                                ariaLabel={`${item.title} — read document`}
                              >
                                Read document
                                <ThemeIcon name="arrow-up-right" size={14} />
                              </SafeLink>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {hasServices && (
          <section id={tid("services")} data-section aria-labelledby={tid("noct-services-heading")} data-editor-section="services">
            <div class="noct-section-head" data-reveal="section-head">
              <p class="noct-index">{numberOf("services")}</p>
              <h2 id={tid("noct-services-heading")} class="noct-section-title">
                {profile.services.titleOverride?.trim() || "Services"}
              </h2>
            </div>
            <ol class="noct-services">
              {services.map((service, i) => (
                <li
                  key={service.id}
                  class="noct-service"
                  data-reveal="service-row"
                  style={{ "--reveal-delay": `${Math.min(i, 5) * 60}ms` } as CSSProperties}
                >
                  <span class="noct-service-index" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div class="noct-service-main">
                    <h3 class="noct-service-name">{service.name}</h3>
                    {service.description && (
                      <p class="noct-service-desc">{service.description}</p>
                    )}
                  </div>
                  {service.meta && <p class="noct-service-meta">{service.meta}</p>}
                </li>
              ))}
            </ol>
          </section>
        )}

        {hasRecord && (
          <section id={tid("record")} data-section aria-labelledby={tid("noct-record-heading")} data-editor-section="credentials">
            <div class="noct-section-head" data-reveal="section-head">
              <p class="noct-index">{numberOf("record")}</p>
              <h2 id={tid("noct-record-heading")} class="noct-section-title">Record</h2>
            </div>
            <div class="noct-record-grid">
              {credentials.length > 0 && (
                <div class="noct-record-col" data-reveal="record-col">
                  <h3 class="noct-subheading">
                    {profile.credentials.titleOverride?.trim() || "Credentials"}
                  </h3>
                  <ul class="noct-cred-list">
                    {credentials.map((item) => (
                      <li key={item.id} class="noct-cred">
                        <div class="noct-cred-main">
                          <p class="noct-cred-title">{item.title}</p>
                          <p class="noct-cred-org">{item.organization}</p>
                        </div>
                        {item.period && (
                          <p class="noct-cred-period">{item.period}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {publications.length > 0 && (
                <div class="noct-record-col" data-reveal="record-col">
                  <h3 class="noct-subheading">Publications</h3>
                  <ul class="noct-pub-list">
                    {publications.map((pub, i) => {
                      const doiHref = doiHrefOf(pub.doi);
                      const pubHref = formatSafeHttpsUrl(pub.url);
                      return (
                        <li key={i} class="noct-pub">
                          <p class="noct-pub-title">{pub.title}</p>
                          {(pub.venue || pub.year) && (
                            <p class="noct-pub-meta">
                              {[pub.venue, pub.year].filter(Boolean).join(" · ")}
                            </p>
                          )}
                          {(pub.doi || pubHref) && (
                            <p class="noct-pub-links">
                              {doiHref ? (
                                <SafeLink href={doiHref} class="noct-inline-link">
                                  DOI {pub.doi}
                                </SafeLink>
                              ) : pub.doi ? (
                                <span class="noct-pub-plain">DOI {pub.doi}</span>
                              ) : null}
                              {pubHref && (
                                <SafeLink href={pubHref} class="noct-inline-link">
                                  Read
                                  <ThemeIcon name="arrow-up-right" size={12} />
                                </SafeLink>
                              )}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {hasVoices && (
          <section id={tid("voices")} data-section aria-labelledby={tid("noct-voices-heading")}>
            <div class="noct-section-head" data-reveal="section-head">
              <p class="noct-index">{numberOf("voices")}</p>
              <h2 id={tid("noct-voices-heading")} class="noct-section-title">
                In their words
              </h2>
            </div>
            <div class="noct-quotes">
              {testimonials.map((entry, i) => (
                <figure
                  key={i}
                  class="noct-quote"
                  data-reveal="quote"
                  style={{ "--reveal-delay": `${Math.min(i, 3) * 80}ms` } as CSSProperties}
                >
                  <blockquote>
                    <p>{entry.quote}</p>
                  </blockquote>
                  <figcaption>
                    <span class="noct-quote-author">{entry.author}</span>
                    {entry.role && <span class="noct-quote-role">{entry.role}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {hasQuestions && (
          <section id={tid("questions")} data-section aria-labelledby={tid("noct-questions-heading")}>
            <div class="noct-section-head" data-reveal="section-head">
              <p class="noct-index">{numberOf("questions")}</p>
              <h2 id={tid("noct-questions-heading")} class="noct-section-title">
                Common questions
              </h2>
            </div>
            <div class="noct-faq">
              {faq.map((entry, i) => (
                <details
                  key={i}
                  class="noct-faq-item"
                  data-reveal="faq-item"
                  style={{ "--reveal-delay": `${Math.min(i, 4) * 50}ms` } as CSSProperties}
                >
                  <summary>{entry.question}</summary>
                  <p class="noct-faq-answer">{entry.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {showContact && (
        <section id={tid("contact")} data-section aria-labelledby={tid("noct-contact-heading")} data-editor-section="contact">
          <div class="noct-section-head" data-reveal="section-head">
            <p class="noct-index">{numberOf("contact")}</p>
            <h2 id={tid("noct-contact-heading")} class="noct-section-title">
              {contactHeading}
            </h2>
          </div>
          <div class={`noct-contact-grid${inquiryEnabled ? "" : " noct-contact-grid--solo"}`}>
            <div class="noct-contact-copy" data-reveal="contact-copy">
              {inquiryEnabled && inquiry?.intro?.trim() && (
                <p class="noct-contact-intro">{inquiry.intro}</p>
              )}
              <div class="noct-contact-actions">
                <SafeLink
                  href={actionHref}
                  class="noct-primary"
                  ariaLabel={profile.contact.primaryAction.label}
                >
                  <ThemeIcon name={profile.contact.primaryAction.type} size={15} />
                  {profile.contact.primaryAction.label}
                </SafeLink>
                {links.map((link) => {
                  const label =
                    link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform;
                  return (
                    <SafeLink
                      key={link.id}
                      href={link.url}
                      class="noct-contact-link"
                      ariaLabel={label}
                    >
                      <ThemeIcon name={link.platform} size={15} />
                      <span>{label}</span>
                    </SafeLink>
                  );
                })}
                {safeCv && (
                  <SafeLink href={safeCv} class="noct-contact-link" ariaLabel="Download CV">
                    <ThemeIcon name="arrow-up-right" size={15} />
                    <span>Download CV</span>
                  </SafeLink>
                )}
              </div>
            </div>
            {inquiryEnabled && (
              <div class="noct-contact-form" data-reveal="contact-form">
                <InquiryForm
                  profile={profile}
                  appHost={appHost}
                  portfolioId={portfolioId}
                  portfolioSlug={portfolioSlug}
                  state={inquiryFormState}
                  idPrefix="nocturne-inquiry"
                />
              </div>
            )}
          </div>
        </section>
        )}
        </OrderedSections>

        <div class="noct-footer">
          <div class="noct-footer-mark" data-reveal="footer">
            <MonogramAvatar
              avatar={identity.avatar}
              fullName={identity.fullName}
              size={46}
              previewAvatarDataUrl={previewAvatarDataUrl}
              class="noct-footer-avatar"
            />
            <div>
              <p class="noct-footer-name">{identity.fullName}</p>
              <p class="noct-footer-note">{identity.headline}</p>
            </div>
          </div>
          <FooterBadge showBadge={showBadge} class="noct-footer-badge" />
        </div>
      </main>
    </div>
    </ThemeFrame>
  );
}

export default Nocturne;