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

function linkLabel(link: { label?: string; platform: string }): string {
  return link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform;
}

export function Monograph({
  profile,
  showBadge,
  previewAvatarDataUrl,
  appHost,
  portfolioId,
  portfolioSlug,
  inquiryFormState,
  disableIds = false,
}: ThemeProps) {
  const tid = (id: string) => (disableIds ? undefined : id);
  const accent = accentOf(profile);
  const identity = profile.identity;
  const contact = profile.contact;
  const availability = availabilityLabel(profile);
  const actionHref = formatPrimaryActionHref(contact.primaryAction);
  const avatarSrc =
    identity.avatar.mode === "image"
      ? identity.avatar.imageUrl ?? null
      : previewAvatarDataUrl ?? null;
  const avatarMonogram = identity.avatar.initials || initialsOf(identity.fullName);
  const bio = isSectionVisible(profile, "about") ? bioParagraphs(profile.about.bio) : [];
  const highlights = isSectionVisible(profile, "highlights") ? profile.highlights.items : [];
  const workItems = isSectionVisible(profile, "work") ? profile.work.items : [];
  const services = isSectionVisible(profile, "services") ? profile.services.items : [];
  const credentials = isSectionVisible(profile, "credentials") ? profile.credentials.items : [];
  const showContact = isSectionVisible(profile, "contact");
  const publications = profile.publications ?? [];
  const testimonials = profile.testimonials ?? [];
  const faq = profile.faq ?? [];
  const languages = profile.languages ?? [];
  const cvUrl = formatSafeHttpsUrl(profile.cvUrl);
  const inquiry = profile.inquiry;
  const inquiryEnabled = inquiry?.enabled === true;
  const hasRecords = credentials.length > 0 || publications.length > 0 || Boolean(cvUrl);
  const hasInquiryBlock = inquiryEnabled || inquiry?.enabled === false;
  const contactHeading =
    (inquiryEnabled && inquiry?.heading?.trim()) || contact.ctaHeading?.trim() || "Correspondence";
  const recordsHeading =
    credentials.length > 0
      ? profile.credentials.titleOverride?.trim() || "Notes and records"
      : publications.length > 0
        ? "Publications"
        : "Curriculum vitae";
  const byline = [identity.location, languages.join("; ")].filter(Boolean).join(" · ");

  const style = {
    "--accent": accent,
    "--accent-ink": accentInkOf(accent),
    "--paper": "#FBF8F0",
    "--ink": "#1C1A17",
    "--muted": "#6A6255",
    "--line": "#DCD3C3",
    "--media-bg": "#EEE8DB",
    "--media-ink": "#5D5446",
  } as CSSProperties;

  const portrait = (
    <figure class="mono-frontispiece">
      <FramedMedia
        src={avatarSrc}
        alt={"Portrait of " + identity.fullName}
        ratio="4 / 5"
        slotLabel="Portrait"
        monogram={avatarMonogram}
        accentColor={accent}
        eager
      />
      <figcaption>Frontispiece — {identity.fullName}</figcaption>
    </figure>
  );

  return (
    <ThemeFrame profile={profile}>
    <div id={tid("top")} class="theme-monograph" style={style}>
      <a class="mg-skip-link" href={disableIds ? undefined : "#mono-main"}>Skip to content</a>
      <div class="mono-page">
        <header class="mono-runninghead" data-reveal="runninghead">
          <span class="mono-runninghead-title">Monograph</span>
          <span class="mono-runninghead-issue">{identity.fullName} · Portfolio</span>
          <span class="mono-runninghead-meta">{identity.location || "Selected works"}</span>
        </header>

        <div class="mono-column">
          <header class="mono-hero" data-reveal="hero" data-editor-section="identity">
            <p class="mono-kicker">Portfolio</p>
            <h1 class="mono-title" data-editor-field="fullName">{identity.fullName}</h1>
            <p class="mono-subtitle" data-editor-field="headline">{identity.headline}</p>
            {byline && <p class="mono-byline">{byline}</p>}
            {availability && (
              <p class="mono-availability" data-availability={profile.availability?.status}>
                {availability}
              </p>
            )}
            <div class="mono-frontmatter mono-frontmatter--solo">{portrait}</div>
            <div class="mono-hero-actions">
              <SafeLink href={actionHref} class="mono-button" ariaLabel={contact.primaryAction.label}>
                <ThemeIcon name={contact.primaryAction.type} size={16} />
                {contact.primaryAction.label}
              </SafeLink>
            </div>
          </header>

          <main id={tid("mono-main")}>
          <OrderedSections order={profile.sectionOrder}>
          {bio.length > 0 && (
            <section id={tid("about")} class="mono-section" aria-labelledby={tid("mono-about-heading")} data-reveal="section" data-editor-section="about" data-editor-field="bio">
              <div class="mono-abstract">
                <h2 id={tid("mono-about-heading")} class="mono-abstract-label">
                  {profile.about.titleOverride?.trim() || "Abstract"}
                </h2>
                {bio.map((para, i) => (
                  <p key={i} class={i === 0 ? "mono-abstract-lede" : undefined}>
                    {para}
                  </p>
                ))}
              </div>
            </section>
          )}

          {highlights.length > 0 && (
            <section
              id={tid("figures")}
              class="mono-figures-section"
              aria-labelledby={tid("mono-figures-heading")}
              data-reveal="figures"
              data-editor-section="highlights"
            >
              <h2 id={tid("mono-figures-heading")} class="mono-sr-only">
                Key figures
              </h2>
              <dl class="mono-figures">
                {highlights.map((item) => (
                  <div class="mono-figure" key={item.id}>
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

          {workItems.length > 0 && (
            <section id={tid("work")} class="mono-section" aria-labelledby={tid("mono-work-heading")} data-reveal="section" data-editor-section="work">
              <div class="mono-section-head">
                <p class="mono-section-label">Works</p>
                <h2 id={tid("mono-work-heading")} class="mono-section-title">
                  {profile.work.titleOverride?.trim() || "Selected works"}
                </h2>
              </div>
              <ol class="mono-works">
                {workItems.map((item, i) => {
                  const media = workImage(item);
                  const url = formatSafeHttpsUrl(item.url);
                  const documentUrl = formatSafeHttpsUrl(item.documentUrl);
                  const metrics = item.metrics ?? [];
                  const body = item.body ? bioParagraphs(item.body) : [];
                  const meta = [item.role, item.subtitle, item.period, item.tag]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <li
                      key={item.id}
                      class="mono-work"
                      data-work-card
                      data-reveal="work"
                      style={{ "--reveal-delay": Math.min(i, 4) * 55 + "ms" } as CSSProperties}
                    >
                      <div class="mono-work-head">
                        <span class="mono-work-no" aria-hidden="true">
                          {i + 1}.
                        </span>
                        <div class="mono-work-heading">
                          <h3 class="mono-work-title">{item.title}</h3>
                          {meta && <p class="mono-work-meta">{meta}</p>}
                        </div>
                      </div>
                      {media && (
                        <figure class="mono-work-media">
                          <FramedMedia
                            src={media}
                            alt={item.title}
                            ratio="3 / 2"
                            slotLabel="Plate"
                            monogram={avatarMonogram}
                            accentColor={accent}
                          />
                          <figcaption>{item.title}</figcaption>
                        </figure>
                      )}
                      {item.description && <p class="mono-work-abstract">{item.description}</p>}
                      {body.length > 0 && (
                        <div class="mono-essay">
                          {body.map((para, idx) => (
                            <p key={idx}>{para}</p>
                          ))}
                        </div>
                      )}
                      {metrics.length > 0 && (
                        <dl class="mono-work-metrics">
                          {metrics.map((metric, idx) => (
                            <div key={idx}>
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
                      {item.gallery && item.gallery.length > 0 && (
                        <div class="mono-gallery">
                          {item.gallery.map((mediaItem, idx) => (
                            <figure key={idx}>
                              <FramedMedia
                                src={mediaItem.url}
                                alt={mediaItem.alt ?? item.title}
                                ratio="3 / 2"
                                slotLabel="Plate"
                                caption={mediaItem.caption}
                                monogram={avatarMonogram}
                                accentColor={accent}
                              />
                              {(mediaItem.caption || mediaItem.alt) && (
                                <figcaption>
                                  {mediaItem.caption ?? mediaItem.alt}
                                </figcaption>
                              )}
                            </figure>
                          ))}
                        </div>
                      )}
                      {(url || documentUrl) && (
                        <div class="mono-work-links">
                          {documentUrl && (
                            <SafeLink href={documentUrl} class="mono-link">
                              Document
                              <ThemeIcon name="arrow-up-right" size={13} />
                            </SafeLink>
                          )}
                          {url && (
                            <SafeLink href={url} class="mono-link">
                              Source
                              <ThemeIcon name="arrow-up-right" size={13} />
                            </SafeLink>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {services.length > 0 && (
            <section id={tid("services")} class="mono-section" aria-labelledby={tid("mono-services-heading")} data-reveal="section" data-editor-section="services">
              <div class="mono-section-head">
                <p class="mono-section-label">Services</p>
                <h2 id={tid("mono-services-heading")} class="mono-section-title">
                  {profile.services.titleOverride?.trim() || "Services"}
                </h2>
              </div>
              <ol class="mono-services">
                {services.map((item, i) => (
                  <li
                    key={item.id}
                    class="mono-service"
                    data-reveal="service"
                    style={{ "--reveal-delay": Math.min(i, 5) * 45 + "ms" } as CSSProperties}
                  >
                    <span class="mono-service-no" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div class="mono-service-main">
                      <h3>{item.name}</h3>
                      {item.description && <p>{item.description}</p>}
                    </div>
                    {item.meta && <span class="mono-service-meta">{item.meta}</span>}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {hasRecords && (
            <section id={tid("notes")} class="mono-section" aria-labelledby={tid("mono-notes-heading")} data-reveal="section" data-editor-section="credentials">
              <div class="mono-section-head">
                <p class="mono-section-label">Notes</p>
                <h2 id={tid("mono-notes-heading")} class="mono-section-title">
                  {recordsHeading}
                </h2>
              </div>
              {credentials.length > 0 && (
                <>
                  <h3 class="mono-notes-heading">
                    {profile.credentials.titleOverride?.trim() || "Appointments and qualifications"}
                  </h3>
                  <ol class="mono-footnotes">
                    {credentials.map((item, i) => (
                      <li
                        key={item.id}
                        class="mono-footnote"
                        data-reveal="footnote"
                        style={{ "--reveal-delay": Math.min(i, 5) * 40 + "ms" } as CSSProperties}
                      >
                        <span class="mono-footnote-title">{item.title}</span>
                        <span class="mono-footnote-detail">
                          {item.organization}
                          {item.period && (
                            <span class="mono-footnote-period"> · {item.period}</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              {publications.length > 0 && (
                <>
                  {credentials.length > 0 && <h3 class="mono-notes-heading">Publications</h3>}
                  <ol class="mono-footnotes">
                    {publications.map((pub, i) => {
                      const href = formatSafeHttpsUrl(pub.url);
                      const detail = [pub.venue, pub.year].filter(Boolean).join(" · ");
                      return (
                        <li
                          key={i}
                          class="mono-footnote"
                          data-reveal="footnote"
                          style={{ "--reveal-delay": Math.min(i, 5) * 35 + "ms" } as CSSProperties}
                        >
                          <span class="mono-footnote-title">{pub.title}</span>
                          {(detail || pub.doi) && (
                            <span class="mono-footnote-detail">
                              {detail}
                              {pub.doi && (
                                <span class="mono-footnote-period">
                                  {detail ? " · " : ""}DOI {pub.doi}
                                </span>
                              )}
                            </span>
                          )}
                          {href && (
                            <span class="mono-footnote-link">
                              <SafeLink
                                href={href}
                                class="mono-link"
                                ariaLabel={"Open " + pub.title}
                              >
                                Read
                                <ThemeIcon name="arrow-up-right" size={13} />
                              </SafeLink>
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </>
              )}
              {cvUrl && (
                <p class="mono-cv">
                  <SafeLink href={cvUrl} class="mono-link">
                    Download CV
                    <ThemeIcon name="arrow-up-right" size={13} />
                  </SafeLink>
                </p>
              )}
            </section>
          )}

          {testimonials.length > 0 && (
            <section id={tid("voices")} class="mono-section" aria-labelledby={tid("mono-voices-heading")} data-reveal="section">
              <div class="mono-section-head">
                <p class="mono-section-label">Testimony</p>
                <h2 id={tid("mono-voices-heading")} class="mono-section-title">
                  In their words
                </h2>
              </div>
              <div class="mono-voices">
                {testimonials.map((item, i) => (
                  <figure
                    key={i}
                    class="mono-voice"
                    data-reveal="voice"
                    style={{ "--reveal-delay": Math.min(i, 3) * 55 + "ms" } as CSSProperties}
                  >
                    <blockquote>
                      <p>{item.quote}</p>
                    </blockquote>
                    <figcaption>
                      <span class="mono-voice-author">{item.author}</span>
                      {item.role && <span class="mono-voice-role">{item.role}</span>}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          {faq.length > 0 && (
            <section id={tid("questions")} class="mono-section" aria-labelledby={tid("mono-faq-heading")} data-reveal="section">
              <div class="mono-section-head">
                <p class="mono-section-label">Queries</p>
                <h2 id={tid("mono-faq-heading")} class="mono-section-title">
                  Questions &amp; answers
                </h2>
              </div>
              <div class="mono-faq">
                {faq.map((entry, i) => (
                  <details
                    key={i}
                    class="mono-faq-item"
                    data-reveal="faq"
                    style={{ "--reveal-delay": Math.min(i, 5) * 35 + "ms" } as CSSProperties}
                  >
                    <summary>
                      <span class="mono-faq-no" aria-hidden="true">
                        Q{i + 1}
                      </span>
                      <span>{entry.question}</span>
                    </summary>
                    <p class="mono-faq-answer">{entry.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {showContact && (
          <section
            id={tid("contact")}
            class="mono-section mono-contact"
            aria-labelledby={tid("mono-contact-heading")}
            data-reveal="contact"
            data-editor-section="contact"
          >
            <div class="mono-section-head">
              <p class="mono-section-label">Correspondence</p>
              <h2 id={tid("mono-contact-heading")} class="mono-section-title">
                {contactHeading}
              </h2>
            </div>
            <div class={"mono-contact-grid" + (hasInquiryBlock ? "" : " mono-contact-grid--solo")}>
              {hasInquiryBlock && (
                <div class="mono-contact-form">
                  {inquiry?.intro?.trim() && (
                    <p class="mono-contact-intro">{inquiry.intro}</p>
                  )}
                  {inquiryEnabled ? (
                    <InquiryForm
                      profile={profile}
                      appHost={appHost}
                      portfolioId={portfolioId}
                      portfolioSlug={portfolioSlug}
                      state={inquiryFormState}
                      idPrefix="monograph-inquiry"
                    />
                  ) : (
                    <p class="mono-closed">
                      Inquiries are closed right now. You are welcome to write directly using the details opposite.
                    </p>
                  )}
                </div>
              )}
              <aside class="mono-contact-direct" aria-label="Direct correspondence">
                <p class="mono-direct-label">Direct</p>
                <SafeLink href={actionHref} class="mono-button" ariaLabel={contact.primaryAction.label}>
                  <ThemeIcon name={contact.primaryAction.type} size={16} />
                  {contact.primaryAction.label}
                </SafeLink>
                {contact.links.length > 0 && (
                  <ul class="mono-contact-links">
                    {contact.links.map((link) => (
                      <li key={link.id}>
                        <SafeLink
                          href={link.url}
                          class="mono-contact-link"
                          ariaLabel={linkLabel(link)}
                        >
                          <ThemeIcon name={link.platform} size={14} />
                          {linkLabel(link)}
                        </SafeLink>
                      </li>
                    ))}
                  </ul>
                )}
              </aside>
            </div>
          </section>
          )}
          </OrderedSections>
          </main>

          <div class="mono-colophon" data-reveal="colophon">
            <div class="mono-colophon-id">
              <MonogramAvatar
                avatar={identity.avatar}
                fullName={identity.fullName}
                size={40}
                previewAvatarDataUrl={previewAvatarDataUrl}
                class="mono-colophon-avatar"
              />
              <div>
                <p class="mono-colophon-name">{identity.fullName}</p>
                <p class="mono-colophon-role">{identity.headline}</p>
              </div>
            </div>
            <FooterBadge showBadge={showBadge} class="mono-footer" />
          </div>
        </div>
      </div>
    </div>
    </ThemeFrame>
  );
}

export default Monograph;
