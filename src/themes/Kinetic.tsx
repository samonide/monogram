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

const DEFAULT_ACCENT = "#E2B93B";

function themeAccent(profile: ThemeProps["profile"]): string {
  const raw = profile.theme.accentColor?.trim();
  return raw && /^#[0-9A-Fa-f]{6}$/.test(raw) ? raw : DEFAULT_ACCENT;
}

export function Kinetic({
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
    profile.contact.ctaHeading?.trim() || inquiry?.heading?.trim() || "Let's work together";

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
    "--paper": "#F3EBDD",
    "--ink": "#0A0A0A",
    "--muted": "#6B6457",
    "--line": "#D8D0C1",
    "--media-bg": "#E7DCC8",
    "--media-ink": "#3A342A",
    "--danger": "#B42318",
    "--theme-display": "'Syne', 'Plus Jakarta Sans', ui-sans-serif, sans-serif",
    "--theme-body": "'Plus Jakarta Sans', 'Inter', ui-sans-serif, system-ui, sans-serif",
    "--theme-label": "'JetBrains Mono', 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace",
    "--reveal-ease": "cubic-bezier(0.22, 1, 0.36, 1)",
  } as CSSProperties;

  return (
    <ThemeFrame profile={profile}>
    <div id={tid("top")} class="theme-kinetic min-h-screen" style={style}>
      <a class="mg-skip-link" href={disableIds ? undefined : "#kinetic-main"}>Skip to content</a>
      <header class="kinetic-hero" data-editor-section="identity">
        <div class="kinetic-topline">
          <div class="kinetic-brand">
            <MonogramAvatar
              avatar={identity.avatar}
              fullName={identity.fullName}
              size={44}
              previewAvatarDataUrl={previewAvatarDataUrl}
              class="kinetic-stamp"
            />
            <span class="kinetic-brand-label">Portfolio</span>
          </div>
          {availability && (
            <p class="kinetic-status" data-availability={profile.availability?.status}>
              {availability}
            </p>
          )}
        </div>

        <h1 class="kinetic-name" data-reveal="hero-name" data-editor-field="fullName">
          {identity.fullName}
        </h1>

        <div class="kinetic-hero-grid">
          <div class="kinetic-hero-copy" data-reveal="hero-copy">
            <p class="kinetic-hero-kicker">Selected portfolio</p>
            <p class="kinetic-hero-headline" data-editor-field="headline">{identity.headline}</p>
            {bio[0] && <p class="kinetic-hero-bio">{bio[0]}</p>}
            <div class="kinetic-hero-actions">
              <SafeLink
                href={actionHref}
                class="kinetic-cta"
                ariaLabel={action.label}
              >
                <ThemeIcon name={action.type} size={17} />
                <span>{action.label}</span>
              </SafeLink>
              {workItems.length > 0 && (
                <a href="#work" class="kinetic-ghost">
                  See the work
                  <ThemeIcon name="arrow-up-right" size={15} />
                </a>
              )}
            </div>
            {(identity.location || languages.length > 0) && (
              <ul class="kinetic-hero-facts">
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

          <div class="kinetic-hero-portrait" data-reveal="hero-portrait">
            <span class="kinetic-portrait-block" aria-hidden="true" />
            <div class="kinetic-portrait-media">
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
        </div>
      </header>

      <main id={tid("kinetic-main")} class="kinetic-main">
        <OrderedSections order={profile.sectionOrder}>
        {highlights.length > 0 && (
          <section
            id={tid("figures")}
            class="kinetic-band"
            aria-labelledby={tid("kinetic-figures-heading")}
            data-editor-section="highlights"
          >
            <h2 id={tid("kinetic-figures-heading")} class="kinetic-visually-hidden">
              {profile.highlights.titleOverride?.trim() || "Key figures"}
            </h2>
            <dl class="kinetic-metrics">
              {highlights.map((item, i) => (
                <div
                  key={item.id}
                  class="kinetic-metric"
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
            aria-labelledby={tid("kinetic-about-heading")}
            class="kinetic-section kinetic-about"
            data-editor-section="about"
            data-editor-field="bio"
          >
            <header class="kinetic-section-head" data-reveal="section-head">
              <span class="kinetic-section-no" aria-hidden="true">
                {nAbout}
              </span>
              <div>
                <p class="kinetic-section-kicker">Profile</p>
                <h2 id={tid("kinetic-about-heading")} class="kinetic-h2">
                  {profile.about.titleOverride?.trim() || "About"}
                </h2>
              </div>
            </header>
            <div class="kinetic-about-body">
              {bio.map((para, i) => (
                <p
                  key={i}
                  class={i === 0 ? "kinetic-about-lead" : "kinetic-about-para"}
                  data-reveal="about-para"
                  style={{ "--reveal-delay": `${Math.min(i, 4) * 60}ms` } as CSSProperties}
                >
                  {para}
                </p>
              ))}
            </div>
          </section>
        )}

        {workItems.length > 0 && (
          <section
            id={tid("work")}
            data-section
            aria-labelledby={tid("kinetic-work-heading")}
            class="kinetic-section kinetic-work"
            data-editor-section="work"
          >
            <header class="kinetic-section-head" data-reveal="section-head">
              <span class="kinetic-section-no" aria-hidden="true">
                {nWork}
              </span>
              <div>
                <p class="kinetic-section-kicker">Selected work</p>
                <h2 id={tid("kinetic-work-heading")} class="kinetic-h2">
                  {profile.work.titleOverride?.trim() || "The work"}
                </h2>
              </div>
            </header>
            <ol class="kinetic-work-list">
              {workItems.map((item, i) => {
                const meta = [item.tag, item.role, item.period ?? item.subtitle]
                  .filter(Boolean)
                  .join(" · ");
                const metrics = (item.metrics ?? []).slice(0, 4);
                const body = item.body ? bioParagraphs(item.body) : [];
                const gallery = item.gallery ?? [];
                const hasDetails =
                  body.length > 0 ||
                  gallery.length > 0 ||
                  Boolean(item.documentUrl) ||
                  Boolean(item.url);
                return (
                  <li
                    key={item.id}
                    class="kinetic-work-row"
                    data-work-card
                    data-reveal="work-row"
                    style={{ "--reveal-delay": `${Math.min(i, 4) * 50}ms` } as CSSProperties}
                  >
                    <article class="kinetic-work-card">
                      <div class="kinetic-work-head">
                        <span class="kinetic-work-no" aria-hidden="true">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <div class="kinetic-work-title-wrap">
                          {meta && <p class="kinetic-work-meta">{meta}</p>}
                          <h3 class="kinetic-work-title">{item.title}</h3>
                        </div>
                        <div class="kinetic-thumb">
                          <FramedMedia
                            src={workImage(item)}
                            alt={item.title}
                            ratio="1 / 1"
                            slotLabel="Project image"
                            monogram={monogram}
                            accentColor={accent}
                          />
                        </div>
                      </div>
                      <div class="kinetic-work-body">
                        {item.description && (
                          <p class="kinetic-work-desc">{item.description}</p>
                        )}
                        {metrics.length > 0 && (
                          <dl class="kinetic-work-metrics">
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
                          <details class="kinetic-details">
                            <summary>Read case</summary>
                            <div class="kinetic-case-file">
                              {body.map((para, idx) => (
                                <p key={idx}>{para}</p>
                              ))}
                              {gallery.length > 0 && (
                                <div class="kinetic-gallery">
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
                                <div class="kinetic-case-links">
                                  {item.documentUrl && (
                                    <SafeLink href={item.documentUrl} class="kinetic-link">
                                      Document
                                      <ThemeIcon name="arrow-up-right" size={14} />
                                    </SafeLink>
                                  )}
                                  {item.url && (
                                    <SafeLink href={item.url} class="kinetic-link">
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
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {services.length > 0 && (
          <section
            id={tid("services")}
            data-section
            aria-labelledby={tid("kinetic-services-heading")}
            class="kinetic-section kinetic-services-section"
            data-editor-section="services"
          >
            <header class="kinetic-section-head" data-reveal="section-head">
              <span class="kinetic-section-no" aria-hidden="true">
                {nServices}
              </span>
              <div>
                <p class="kinetic-section-kicker">Capabilities</p>
                <h2 id={tid("kinetic-services-heading")} class="kinetic-h2">
                  {profile.services.titleOverride?.trim() || "Services"}
                </h2>
              </div>
            </header>
            <div class="kinetic-services">
              {services.map((item, i) => (
                <article
                  key={item.id}
                  class="kinetic-service"
                  data-reveal="service"
                  style={{ "--reveal-delay": `${Math.min(i, 5) * 50}ms` } as CSSProperties}
                >
                  <span class="kinetic-service-no" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3>{item.name}</h3>
                  {item.description && <p>{item.description}</p>}
                  {item.meta && <p class="kinetic-service-meta">{item.meta}</p>}
                </article>
              ))}
            </div>
          </section>
        )}

        {hasRecord && (
          <section
            id={tid("record")}
            data-section
            aria-labelledby={tid("kinetic-record-heading")}
            class="kinetic-section kinetic-record-section"
            data-editor-section="credentials"
          >
            <header class="kinetic-section-head" data-reveal="section-head">
              <span class="kinetic-section-no" aria-hidden="true">
                {nRecord}
              </span>
              <div>
                <p class="kinetic-section-kicker">Record</p>
                <h2 id={tid("kinetic-record-heading")} class="kinetic-h2">
                  {profile.credentials.titleOverride?.trim() || "Experience & publications"}
                </h2>
              </div>
            </header>
            <div class="kinetic-record">
              {credentials.length > 0 && (
                <div class="kinetic-record-col">
                  <h3 class="kinetic-subhead">Experience</h3>
                  <ol class="kinetic-record-list">
                    {credentials.map((item, i) => (
                      <li
                        key={item.id}
                        class="kinetic-record-row"
                        data-reveal="record"
                        style={{ "--reveal-delay": `${Math.min(i, 5) * 40}ms` } as CSSProperties}
                      >
                        <span class="kinetic-record-period">{item.period ?? "—"}</span>
                        <span class="kinetic-record-main">
                          <strong>{item.title}</strong>
                          <span>{item.organization}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {publications.length > 0 && (
                <div class="kinetic-record-col">
                  <h3 class="kinetic-subhead">Publications</h3>
                  <ol class="kinetic-record-list">
                    {publications.map((pub, i) => (
                      <li
                        key={`pub-${i}`}
                        class="kinetic-record-row"
                        data-reveal="record"
                        style={{ "--reveal-delay": `${Math.min(i, 5) * 40}ms` } as CSSProperties}
                      >
                        <span class="kinetic-record-period">{pub.year ?? "—"}</span>
                        <span class="kinetic-record-main">
                          <strong>{pub.title}</strong>
                          <span>
                            {[pub.venue, pub.doi ? `DOI ${pub.doi}` : null]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                          {pub.url && (
                            <SafeLink
                              href={pub.url}
                              class="kinetic-link"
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
                <p class="kinetic-cv">
                  <SafeLink href={profile.cvUrl} class="kinetic-link">
                    Download CV
                    <ThemeIcon name="arrow-up-right" size={14} />
                  </SafeLink>
                </p>
              )}
            </div>
          </section>
        )}

        {testimonials.length > 0 && (
          <section
            id={tid("testimonials")}
            data-section
            aria-labelledby={tid("kinetic-testimonials-heading")}
            class="kinetic-section kinetic-testimonials-section"
          >
            <header class="kinetic-section-head" data-reveal="section-head">
              <span class="kinetic-section-no" aria-hidden="true">
                {nTestimonials}
              </span>
              <div>
                <p class="kinetic-section-kicker">Testimonials</p>
                <h2 id={tid("kinetic-testimonials-heading")} class="kinetic-h2">
                  In their words
                </h2>
              </div>
            </header>
            <div class="kinetic-testimonials">
              {testimonials.map((entry, i) => (
                <figure
                  key={`testimonial-${i}`}
                  class="kinetic-quote"
                  data-reveal="quote"
                  style={{ "--reveal-delay": `${Math.min(i, 3) * 60}ms` } as CSSProperties}
                >
                  <blockquote>“{entry.quote}”</blockquote>
                  <figcaption>
                    <span class="kinetic-quote-author">{entry.author}</span>
                    {entry.role && <span class="kinetic-quote-role">{entry.role}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {faq.length > 0 && (
          <section
            id={tid("questions")}
            data-section
            aria-labelledby={tid("kinetic-faq-heading")}
            class="kinetic-section kinetic-faq-section"
          >
            <header class="kinetic-section-head" data-reveal="section-head">
              <span class="kinetic-section-no" aria-hidden="true">
                {nFaq}
              </span>
              <div>
                <p class="kinetic-section-kicker">Questions</p>
                <h2 id={tid("kinetic-faq-heading")} class="kinetic-h2">
                  Common questions
                </h2>
              </div>
            </header>
            <div class="kinetic-faq">
              {faq.map((entry, i) => (
                <details
                  key={`faq-${i}`}
                  class="kinetic-faq-item"
                  data-reveal="faq"
                  style={{ "--reveal-delay": `${Math.min(i, 4) * 40}ms` } as CSSProperties}
                >
                  <summary>{entry.question}</summary>
                  <p>{entry.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {showContact && (
        <section
          id={tid("contact")}
          data-section
          aria-labelledby={tid("kinetic-contact-heading")}
          class="kinetic-contact"
          data-editor-section="contact"
        >
          <div class="kinetic-contact-head" data-reveal="contact-head">
            <span class="kinetic-section-no" aria-hidden="true">
              {nContact}
            </span>
            <div>
              <p class="kinetic-contact-kicker">Next step</p>
              <h2 id={tid("kinetic-contact-heading")} class="kinetic-contact-title">
                {contactHeading}
              </h2>
            </div>
          </div>
          <div class="kinetic-contact-body">
            <div class="kinetic-contact-copy" data-reveal="contact-copy">
              {inquiry?.intro?.trim() && (
                <p class="kinetic-contact-intro">{inquiry.intro}</p>
              )}
              <div class="kinetic-contact-actions">
                <SafeLink
                  href={actionHref}
                  class="kinetic-cta"
                  ariaLabel={action.label}
                >
                  <ThemeIcon name={action.type} size={17} />
                  <span>{action.label}</span>
                </SafeLink>
              </div>
              {links.length > 0 && (
                <ul class="kinetic-contact-links">
                  {links.map((link) => {
                    const label = link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform;
                    return (
                      <li key={link.id}>
                        <SafeLink
                          href={link.url}
                          class="kinetic-contact-link"
                          ariaLabel={label}
                        >
                          <ThemeIcon name={link.platform} size={16} />
                          <span>{label}</span>
                          <span class="kinetic-contact-link-arrow">
                            <ThemeIcon name="arrow-up-right" size={14} />
                          </span>
                        </SafeLink>
                      </li>
                    );
                  })}
                </ul>
              )}
              {!inquiryEnabled && inquiry?.enabled === false && (
                <p class="kinetic-contact-note">
                  Inquiries are closed right now. Use the direct action above to get in touch.
                </p>
              )}
            </div>
            {inquiryEnabled && (
              <div class="kinetic-contact-form" data-reveal="contact-form">
                <InquiryForm
                  profile={profile}
                  appHost={appHost}
                  portfolioId={portfolioId}
                  portfolioSlug={portfolioSlug}
                  state={inquiryFormState}
                  idPrefix="kinetic-inquiry"
                />
              </div>
            )}
          </div>
        </section>
        )}
        </OrderedSections>

        <FooterBadge showBadge={showBadge} class="kinetic-footer" />
      </main>
    </div>
    </ThemeFrame>
  );
}

export default Kinetic;
