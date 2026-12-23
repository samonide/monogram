import type { CSSProperties } from "preact";
import { isSectionVisible } from "../lib/schema/portfolio";
import type { ThemeProps } from "./registry";
import { OrderedSections, ThemeFrame } from "./components/ThemeFrame";
import { FooterBadge } from "./components/FooterBadge";
import { FramedMedia } from "./components/FramedMedia";
import { InquiryForm } from "./components/InquiryForm";
import { MonogramAvatar } from "./components/MonogramAvatar";
import { SafeLink, formatPrimaryActionHref } from "./components/SafeLink";
import { PLATFORM_LABELS, ThemeIcon } from "./components/ThemeIcons";
import { workImage } from "./components/CoverArt";
import {
  accentInkOf,
  availabilityLabel,
  bioParagraphs,
  initialsOf,
} from "./components/ThemeText";

const DEFAULT_ACCENT = "#E03131";

function themeAccent(profile: ThemeProps["profile"]): string {
  const raw = profile.theme.accentColor?.trim();
  return raw && /^#[0-9A-Fa-f]{6}$/.test(raw) ? raw : DEFAULT_ACCENT;
}

export function Signal({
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
  const accent = themeAccent(profile);
  const identity = profile.identity;
  const availability = availabilityLabel(profile);
  const action = profile.contact.primaryAction;
  const actionHref = formatPrimaryActionHref(action);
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
  const languages = profile.languages ?? [];
  const inquiry = profile.inquiry;
  const inquiryEnabled = inquiry?.enabled === true;
  const hasRecord =
    credentials.length > 0 || publications.length > 0 || Boolean(profile.cvUrl);
  const contactHeading =
    profile.contact.ctaHeading?.trim() || inquiry?.heading?.trim() || "Get in touch";

  let counter = 0;
  const nextNo = () => String(++counter).padStart(2, "0");
  const nAbout = bio.length > 0 ? nextNo() : "";
  const nWork = workItems.length > 0 ? nextNo() : "";
  const nServices = services.length > 0 ? nextNo() : "";
  const nRecord = hasRecord ? nextNo() : "";
  const nTestimonials = testimonials.length > 0 ? nextNo() : "";
  const nFaq = faq.length > 0 ? nextNo() : "";
  const nContact = nextNo();

  const style = {
    "--accent": accent,
    "--accent-ink": accentInkOf(accent),
    "--paper": "#F7F7F9",
    "--ink": "#0B0F14",
    "--muted": "#5B6470",
    "--line": "#D8DCE2",
    "--media-bg": "#E8EBEF",
    "--media-ink": "#3B4450",
    "--danger": "#B42318",
    "--theme-display": "'Instrument Serif', 'Cormorant Garamond', ui-serif, Georgia, serif",
    "--theme-body": "'Plus Jakarta Sans', 'Inter', ui-sans-serif, system-ui, sans-serif",
    "--theme-label": "'JetBrains Mono', 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace",
    "--reveal-ease": "cubic-bezier(0.22, 1, 0.36, 1)",
  } as CSSProperties;

  return (
    <ThemeFrame profile={profile}>
    <div id={tid("top")} class="theme-signal min-h-screen" style={style}>
      <a class="mg-skip-link" href={disableIds ? undefined : "#signal-main"}>Skip to content</a>
      <div class="signal-shell">
        <header class="signal-header" data-editor-section="identity">
          <div class="signal-topline">
            <div class="signal-brand">
              <MonogramAvatar
                avatar={identity.avatar}
                fullName={identity.fullName}
                size={40}
                previewAvatarDataUrl={previewAvatarDataUrl}
                class="signal-stamp"
              />
              <span class="signal-brand-label">Portfolio / Signal</span>
            </div>
            {availability && (
              <p class="signal-status" data-availability={profile.availability?.status}>
                {availability}
              </p>
            )}
          </div>

          <div class="signal-hero">
            <div class="signal-hero-copy" data-reveal="hero-copy">
              <p class="signal-hero-kicker">Chronology &amp; evidence</p>
              <h1 class="signal-name" data-editor-field="fullName">{identity.fullName}</h1>
              <p class="signal-headline" data-editor-field="headline">{identity.headline}</p>
              {bio[0] && <p class="signal-deck">{bio[0]}</p>}
              <div class="signal-hero-actions">
                <SafeLink
                  href={actionHref}
                  class="signal-cta"
                  ariaLabel={action.label}
                >
                  <ThemeIcon name={action.type} size={17} />
                  <span>{action.label}</span>
                </SafeLink>
                {workItems.length > 0 && (
                  <a href="#work" class="signal-text-link">
                    View chronology
                    <ThemeIcon name="arrow-up-right" size={15} />
                  </a>
                )}
              </div>
              {(identity.location || languages.length > 0) && (
                <ul class="signal-facts">
                  {identity.location && (
                    <li>
                      <ThemeIcon name="map-pin" size={14} />
                      <span>{identity.location}</span>
                    </li>
                  )}
                  {languages.length > 0 && <li>{languages.join(" / ")}</li>}
                </ul>
              )}
            </div>
            <div class="signal-portrait" data-reveal="hero-portrait">
              <FramedMedia
                src={avatarSrc}
                alt={`Portrait of ${identity.fullName}`}
                ratio="4 / 5"
                slotLabel="Portrait"
                monogram={monogram}
                accentColor={accent}
                eager
              />
            </div>
          </div>
        </header>

        <main id={tid("signal-main")} class="signal-main">
          <div class="signal-track">
            <OrderedSections order={profile.sectionOrder}>
            {highlights.length > 0 && (
              <section class="signal-metrics-wrap" aria-labelledby={tid("signal-metrics-heading")} data-editor-section="highlights">
                <h2 id={tid("signal-metrics-heading")} class="signal-visually-hidden">
                  {profile.highlights.titleOverride?.trim() || "Key metrics"}
                </h2>
                <dl class="signal-metrics">
                  {highlights.map((item, i) => (
                    <div
                      key={item.id}
                      class="signal-metric"
                      data-reveal="metric"
                      style={{ "--reveal-delay": `${Math.min(i, 6) * 60}ms` } as CSSProperties}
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

            {bio.length > 0 && (
              <section
                id={tid("about")}
                data-section
                aria-labelledby={tid("signal-about-heading")}
                class="signal-chapter"
                data-editor-section="about"
                data-editor-field="bio"
              >
                <span class="signal-rail" aria-hidden="true">
                  <span class="signal-node" />
                </span>
                <div class="signal-chapter-body">
                  <header class="signal-chapter-head" data-reveal="chapter-head">
                    <p class="signal-kicker">
                      <span class="signal-kicker-no" aria-hidden="true">
                        {nAbout}
                      </span>
                      <span class="signal-kicker-label">Profile</span>
                    </p>
                    <h2 id={tid("signal-about-heading")} class="signal-h2">
                      {profile.about.titleOverride?.trim() || "Profile"}
                    </h2>
                  </header>
                  <div class="signal-bio" data-reveal="chapter-body">
                    {bio.map((para, i) => (
                      <p key={i} class={i === 0 ? "signal-bio-lead" : "signal-bio-para"}>
                        {para}
                      </p>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {workItems.length > 0 && (
              <section
                id={tid("work")}
                data-section
                aria-labelledby={tid("signal-work-heading")}
                class="signal-chapter"
                data-editor-section="work"
              >
                <span class="signal-rail" aria-hidden="true">
                  <span class="signal-node" />
                </span>
                <div class="signal-chapter-body">
                  <header class="signal-chapter-head" data-reveal="chapter-head">
                    <p class="signal-kicker">
                      <span class="signal-kicker-no" aria-hidden="true">
                        {nWork}
                      </span>
                      <span class="signal-kicker-label">Work</span>
                    </p>
                    <h2 id={tid("signal-work-heading")} class="signal-h2">
                      {profile.work.titleOverride?.trim() || "Selected work"}
                    </h2>
                  </header>
                  <div class="signal-work-list">
                    {workItems.map((item, i) => {
                      const cover = workImage(item);
                      const meta = [item.role, item.subtitle].filter(Boolean).join(" · ");
                      const metrics = (item.metrics ?? []).slice(0, 4);
                      const body = item.body ? bioParagraphs(item.body) : [];
                      const gallery = item.gallery ?? [];
                      const hasDetails =
                        body.length > 0 ||
                        gallery.length > 0 ||
                        Boolean(item.documentUrl) ||
                        Boolean(item.url);
                      return (
                        <article
                          key={item.id}
                          class="signal-entry"
                          data-work-card
                          data-reveal="work-entry"
                          style={{ "--reveal-delay": `${Math.min(i, 4) * 50}ms` } as CSSProperties}
                        >
                          <p class="signal-entry-date">
                            <span>{item.period ?? "Case file"}</span>
                          </p>
                          <div class="signal-card">
                            <header class="signal-entry-head">
                              {item.tag && <span class="signal-tag">{item.tag}</span>}
                              <h3 class="signal-entry-title">{item.title}</h3>
                              {meta && <p class="signal-entry-meta">{meta}</p>}
                            </header>
                            {cover && (
                              <div class="signal-entry-media">
                                <FramedMedia
                                  src={cover}
                                  alt={item.title}
                                  ratio="16 / 9"
                                  slotLabel="Case image"
                                  monogram={monogram}
                                  accentColor={accent}
                                />
                              </div>
                            )}
                            {item.description && (
                              <p class="signal-entry-desc">{item.description}</p>
                            )}
                            {metrics.length > 0 && (
                              <dl class="signal-entry-metrics">
                                {metrics.map((metric, idx) => (
                                  <div key={`${item.id}-metric-${idx}`}>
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
                            {hasDetails && (
                              <details class="signal-details">
                                <summary>Open case file</summary>
                                <div class="signal-case-file">
                                  {body.map((para, idx) => (
                                    <p key={idx}>{para}</p>
                                  ))}
                                  {gallery.length > 0 && (
                                    <div class="signal-gallery">
                                      {gallery.map((media, idx) => (
                                        <figure key={`${item.id}-gallery-${idx}`}>
                                          <FramedMedia
                                            src={media.url}
                                            alt={media.alt ?? item.title}
                                            ratio="3 / 2"
                                            slotLabel="Gallery image"
                                            caption={media.caption}
                                            monogram={monogram}
                                            accentColor={accent}
                                          />
                                        </figure>
                                      ))}
                                    </div>
                                  )}
                                  {(item.documentUrl || item.url) && (
                                    <div class="signal-case-links">
                                      {item.documentUrl && (
                                        <SafeLink href={item.documentUrl} class="signal-link">
                                          Document
                                          <ThemeIcon name="arrow-up-right" size={14} />
                                        </SafeLink>
                                      )}
                                      {item.url && (
                                        <SafeLink href={item.url} class="signal-link">
                                          Source
                                          <ThemeIcon name="arrow-up-right" size={14} />
                                        </SafeLink>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </details>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {services.length > 0 && (
              <section
                id={tid("services")}
                data-section
                aria-labelledby={tid("signal-services-heading")}
                class="signal-chapter"
                data-editor-section="services"
              >
                <span class="signal-rail" aria-hidden="true">
                  <span class="signal-node" />
                </span>
                <div class="signal-chapter-body">
                  <header class="signal-chapter-head" data-reveal="chapter-head">
                    <p class="signal-kicker">
                      <span class="signal-kicker-no" aria-hidden="true">
                        {nServices}
                      </span>
                      <span class="signal-kicker-label">Capabilities</span>
                    </p>
                    <h2 id={tid("signal-services-heading")} class="signal-h2">
                      {profile.services.titleOverride?.trim() || "Services"}
                    </h2>
                  </header>
                  <ol class="signal-services">
                    {services.map((item, i) => (
                      <li
                        key={item.id}
                        class="signal-service"
                        data-reveal="service"
                        style={{ "--reveal-delay": `${Math.min(i, 5) * 50}ms` } as CSSProperties}
                      >
                        <span class="signal-service-no" aria-hidden="true">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <div class="signal-service-main">
                          <h3>{item.name}</h3>
                          {item.description && <p>{item.description}</p>}
                        </div>
                        {item.meta && <span class="signal-service-meta">{item.meta}</span>}
                      </li>
                    ))}
                  </ol>
                </div>
              </section>
            )}

            {hasRecord && (
              <section
                id={tid("record")}
                data-section
                aria-labelledby={tid("signal-record-heading")}
                class="signal-chapter"
                data-editor-section="credentials"
              >
                <span class="signal-rail" aria-hidden="true">
                  <span class="signal-node" />
                </span>
                <div class="signal-chapter-body">
                  <header class="signal-chapter-head" data-reveal="chapter-head">
                    <p class="signal-kicker">
                      <span class="signal-kicker-no" aria-hidden="true">
                        {nRecord}
                      </span>
                      <span class="signal-kicker-label">Record</span>
                    </p>
                    <h2 id={tid("signal-record-heading")} class="signal-h2">
                      {profile.credentials.titleOverride?.trim() || "Experience & publications"}
                    </h2>
                  </header>
                  <div class="signal-record">
                    {credentials.length > 0 && (
                      <div class="signal-record-group">
                        <h3 class="signal-subhead">Appointments</h3>
                        <ol class="signal-log">
                          {credentials.map((item, i) => (
                            <li
                              key={item.id}
                              class="signal-log-row"
                              data-reveal="record-row"
                              style={{ "--reveal-delay": `${Math.min(i, 5) * 40}ms` } as CSSProperties}
                            >
                              <span class="signal-log-date">{item.period ?? "—"}</span>
                              <span class="signal-log-main">
                                <strong>{item.title}</strong>
                                <span>{item.organization}</span>
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {publications.length > 0 && (
                      <div class="signal-record-group">
                        <h3 class="signal-subhead">Publications</h3>
                        <ol class="signal-log">
                          {publications.map((pub, i) => (
                            <li
                              key={`pub-${i}`}
                              class="signal-log-row"
                              data-reveal="record-row"
                              style={{ "--reveal-delay": `${Math.min(i, 5) * 40}ms` } as CSSProperties}
                            >
                              <span class="signal-log-date">{pub.year ?? "—"}</span>
                              <span class="signal-log-main">
                                <strong>{pub.title}</strong>
                                <span>
                                  {[pub.venue, pub.doi ? `DOI ${pub.doi}` : null]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                                {pub.url && (
                                  <SafeLink
                                    href={pub.url}
                                    class="signal-link"
                                    ariaLabel={`Read ${pub.title}`}
                                  >
                                    Read
                                    <ThemeIcon name="arrow-up-right" size={14} />
                                  </SafeLink>
                                )}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {profile.cvUrl && (
                      <p class="signal-cv">
                        <SafeLink href={profile.cvUrl} class="signal-link">
                          Download CV
                          <ThemeIcon name="arrow-up-right" size={14} />
                        </SafeLink>
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {testimonials.length > 0 && (
              <section
                id={tid("testimonials")}
                data-section
                aria-labelledby={tid("signal-testimonials-heading")}
                class="signal-chapter"
              >
                <span class="signal-rail" aria-hidden="true">
                  <span class="signal-node" />
                </span>
                <div class="signal-chapter-body">
                  <header class="signal-chapter-head" data-reveal="chapter-head">
                    <p class="signal-kicker">
                      <span class="signal-kicker-no" aria-hidden="true">
                        {nTestimonials}
                      </span>
                      <span class="signal-kicker-label">Testimonials</span>
                    </p>
                    <h2 id={tid("signal-testimonials-heading")} class="signal-h2">
                      In their words
                    </h2>
                  </header>
                  <div class="signal-testimonials">
                    {testimonials.map((entry, i) => (
                      <figure
                        key={`testimonial-${i}`}
                        class="signal-quote"
                        data-reveal="quote"
                        style={{ "--reveal-delay": `${Math.min(i, 3) * 60}ms` } as CSSProperties}
                      >
                        <blockquote>“{entry.quote}”</blockquote>
                        <figcaption>
                          <span class="signal-quote-author">{entry.author}</span>
                          {entry.role && <span class="signal-quote-role">{entry.role}</span>}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {faq.length > 0 && (
              <section
                id={tid("questions")}
                data-section
                aria-labelledby={tid("signal-faq-heading")}
                class="signal-chapter"
              >
                <span class="signal-rail" aria-hidden="true">
                  <span class="signal-node" />
                </span>
                <div class="signal-chapter-body">
                  <header class="signal-chapter-head" data-reveal="chapter-head">
                    <p class="signal-kicker">
                      <span class="signal-kicker-no" aria-hidden="true">
                        {nFaq}
                      </span>
                      <span class="signal-kicker-label">Questions</span>
                    </p>
                    <h2 id={tid("signal-faq-heading")} class="signal-h2">
                      Common questions
                    </h2>
                  </header>
                  <div class="signal-faq">
                    {faq.map((entry, i) => (
                      <details
                        key={`faq-${i}`}
                        class="signal-faq-item"
                        data-reveal="faq"
                        style={{ "--reveal-delay": `${Math.min(i, 4) * 40}ms` } as CSSProperties}
                      >
                        <summary>{entry.question}</summary>
                        <p>{entry.answer}</p>
                      </details>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {showContact && (
            <section
              id={tid("contact")}
              data-section
              aria-labelledby={tid("signal-contact-heading")}
              class="signal-chapter signal-chapter--contact"
              data-editor-section="contact"
            >
              <span class="signal-rail" aria-hidden="true">
                <span class="signal-node" />
              </span>
              <div class="signal-chapter-body">
                <header class="signal-chapter-head" data-reveal="chapter-head">
                  <p class="signal-kicker">
                    <span class="signal-kicker-no" aria-hidden="true">
                      {nContact}
                    </span>
                    <span class="signal-kicker-label">Now</span>
                  </p>
                  <h2 id={tid("signal-contact-heading")} class="signal-h2">
                    {contactHeading}
                  </h2>
                </header>
                <div class="signal-contact">
                  {inquiry?.intro?.trim() && (
                    <p class="signal-contact-intro">{inquiry.intro}</p>
                  )}
                  <div
                    class={`signal-contact-grid${inquiryEnabled ? "" : " signal-contact-grid--solo"}`}
                  >
                    <div class="signal-contact-card" data-reveal="contact-card">
                      <h3 class="signal-contact-label">Direct line</h3>
                      {availability && (
                        <p
                          class="signal-availability"
                          data-availability={profile.availability?.status}
                        >
                          {availability}
                        </p>
                      )}
                      {profile.availability?.updatedAt && (
                        <p class="signal-updated">
                          Availability updated {profile.availability.updatedAt}
                        </p>
                      )}
                      <div class="signal-contact-actions">
                        <SafeLink
                          href={actionHref}
                          class="signal-cta"
                          ariaLabel={action.label}
                        >
                          <ThemeIcon name={action.type} size={17} />
                          <span>{action.label}</span>
                        </SafeLink>
                      </div>
                      {links.length > 0 && (
                        <ul class="signal-links">
                          {links.map((link) => {
                            const label =
                              link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform;
                            return (
                              <li key={link.id}>
                                <SafeLink
                                  href={link.url}
                                  class="signal-contact-link"
                                  ariaLabel={label}
                                >
                                  <ThemeIcon name={link.platform} size={16} />
                                  <span>{label}</span>
                                  <span class="signal-contact-link-arrow">
                                    <ThemeIcon name="arrow-up-right" size={14} />
                                  </span>
                                </SafeLink>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      {!inquiryEnabled && inquiry?.enabled === false && (
                        <p class="signal-note">
                          Inquiries are closed right now. Use the direct action above to get in touch.
                        </p>
                      )}
                    </div>
                    {inquiryEnabled && (
                      <div class="signal-contact-form" data-reveal="contact-form">
                        <InquiryForm
                          profile={profile}
                          appHost={appHost}
                          portfolioId={portfolioId}
                          portfolioSlug={portfolioSlug}
                          state={inquiryFormState}
                          idPrefix="signal-inquiry"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
            )}
            </OrderedSections>
          </div>

          <FooterBadge showBadge={showBadge} class="signal-footer" />
        </main>
      </div>
    </div>
    </ThemeFrame>
  );
}

export default Signal;
