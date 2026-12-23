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

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function linkLabel(link: { label?: string; platform: string }): string {
  return link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform;
}

export function Aurelia({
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
  const hasCredentials = credentials.length > 0 || publications.length > 0 || Boolean(cvUrl);
  const hasInquiryBlock = inquiryEnabled || inquiry?.enabled === false;
  const contactHeading =
    (inquiryEnabled && inquiry?.heading?.trim()) || contact.ctaHeading?.trim() || "Get in touch";
  const recordsHeading =
    credentials.length > 0
      ? profile.credentials.titleOverride?.trim() || "Credentials"
      : publications.length > 0
        ? "Publications"
        : "Curriculum vitae";

  let sectionSeq = 0;
  const nextSection = () => ++sectionSeq;
  const nWork = workItems.length > 0 ? nextSection() : 0;
  const nServices = services.length > 0 ? nextSection() : 0;
  const nRecords = hasCredentials ? nextSection() : 0;
  const nVoices = testimonials.length > 0 ? nextSection() : 0;
  const nFaq = faq.length > 0 ? nextSection() : 0;
  const nContact = nextSection();

  const style = {
    "--accent": accent,
    "--accent-ink": accentInkOf(accent),
    "--paper": "#F7F1E8",
    "--ink": "#241F1A",
    "--muted": "#6F6257",
    "--line": "#D8CCBE",
    "--media-bg": "#E9DECE",
    "--media-ink": "#5A4A3C",
  } as CSSProperties;

  return (
    <ThemeFrame profile={profile}>
    <div id={tid("top")} class="theme-aurelia" style={style}>
      <a class="mg-skip-link" href={disableIds ? undefined : "#aur-main"}>Skip to content</a>
      <div class="aur-page">
        <header class="aur-opening" data-reveal="opening" data-editor-section="identity">
          <div class="aur-masthead">
            <p class="aur-masthead-mark">Aurelia</p>
            <p class="aur-masthead-meta">{identity.location || "Portrait and selected work"}</p>
          </div>
          <div class="aur-opening-grid">
            <div class="aur-opening-copy">
              <p class="aur-eyebrow">Portrait</p>
              <h1 class="aur-name" data-editor-field="fullName">{identity.fullName}</h1>
              <p class="aur-headline" data-editor-field="headline">{identity.headline}</p>
              {availability && (
                <p class="aur-availability" data-availability={profile.availability?.status}>
                  {availability}
                </p>
              )}
              {languages.length > 0 && <p class="aur-languages">{languages.join(" · ")}</p>}
              <div class="aur-actions">
                <SafeLink href={actionHref} class="aur-button" ariaLabel={contact.primaryAction.label}>
                  <ThemeIcon name={contact.primaryAction.type} size={16} />
                  {contact.primaryAction.label}
                </SafeLink>
              </div>
            </div>
            <figure class="aur-plate">
              <div class="aur-plate-mat">
                <FramedMedia
                  src={avatarSrc}
                  alt={"Portrait of " + identity.fullName}
                  ratio="4 / 5"
                  slotLabel="Portrait"
                  monogram={avatarMonogram}
                  accentColor={accent}
                  eager
                />
              </div>
              <figcaption class="aur-plate-caption">
                <span>Portrait</span>
                <span>{identity.avatar.mode === "image" ? "Photograph" : "Monogram"}</span>
              </figcaption>
            </figure>
          </div>
        </header>

        <main id={tid("aur-main")}>
        <OrderedSections order={profile.sectionOrder}>
        {bio.length > 0 && (
          <section id={tid("about")} class="aur-section" aria-labelledby={tid("aur-about-heading")} data-reveal="section" data-editor-section="about" data-editor-field="bio">
            <h2 id={tid("aur-about-heading")} class="aur-section-title" style={{ marginBottom: "1rem" }}>
              {profile.about.titleOverride?.trim() || "About"}
            </h2>
            <div class="aur-biograph">
              {bio.map((para, i) => (
                <p key={i} class={i === 0 ? "aur-lede" : undefined}>
                  {para}
                </p>
              ))}
            </div>
          </section>
        )}

        {highlights.length > 0 && (
          <dl class="aur-highlights" data-reveal="highlights" data-editor-section="highlights">
            {highlights.map((item) => (
              <div class="aur-stat" key={item.id}>
                <dt>{item.label}</dt>
                <dd>
                  <span data-count-value aria-label={item.value}>
                    {item.value}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        )}

        {workItems.length > 0 && (
          <section id={tid("work")} class="aur-section" aria-labelledby={tid("aur-work-heading")} data-reveal="section" data-editor-section="work">
            <div class="aur-section-head">
              <span class="aur-section-no">{pad(nWork)}</span>
              <h2 id={tid("aur-work-heading")} class="aur-section-title">
                {profile.work.titleOverride?.trim() || "Selected work"}
              </h2>
            </div>
            <div class="aur-work-list">
              {workItems.map((item, i) => {
                const media = workImage(item);
                const url = formatSafeHttpsUrl(item.url);
                const documentUrl = formatSafeHttpsUrl(item.documentUrl);
                const meta = [item.role, item.period ?? item.subtitle, item.tag]
                  .filter(Boolean)
                  .join(" · ");
                const metrics = (item.metrics ?? []).slice(0, 6);
                const hasDetails = Boolean(
                  item.body?.trim() || item.gallery?.length || documentUrl || url,
                );
                return (
                  <article
                    key={item.id}
                    class={"aur-work" + (media ? "" : " aur-work--text")}
                    data-work-card
                    data-reveal="work-card"
                    style={{ "--reveal-delay": Math.min(i, 4) * 60 + "ms" } as CSSProperties}
                  >
                    <div class="aur-work-copy">
                      <p class="aur-work-no">{pad(i + 1)}</p>
                      {meta && <p class="aur-meta">{meta}</p>}
                      <h3 class="aur-work-title">{item.title}</h3>
                      {item.description && <p class="aur-work-desc">{item.description}</p>}
                      {metrics.length > 0 && (
                        <dl class="aur-metrics">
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
                      {hasDetails && (
                        <details class="aur-details">
                          <summary>Read the entry</summary>
                          <div class="aur-detail-body">
                            {item.body &&
                              bioParagraphs(item.body).map((para, idx) => (
                                <p key={idx}>{para}</p>
                              ))}
                            {item.gallery && item.gallery.length > 0 && (
                              <div class="aur-gallery">
                                {item.gallery.map((mediaItem, idx) => (
                                  <figure key={idx}>
                                    <FramedMedia
                                      src={mediaItem.url}
                                      alt={mediaItem.alt ?? item.title}
                                      ratio="3 / 2"
                                      slotLabel="Gallery image"
                                      caption={mediaItem.caption}
                                      monogram={avatarMonogram}
                                      accentColor={accent}
                                    />
                                    {mediaItem.caption && (
                                      <figcaption>{mediaItem.caption}</figcaption>
                                    )}
                                  </figure>
                                ))}
                              </div>
                            )}
                            {(documentUrl || url) && (
                              <div class="aur-work-links">
                                {documentUrl && (
                                  <SafeLink href={documentUrl} class="aur-link">
                                    Document <ThemeIcon name="arrow-up-right" size={14} />
                                  </SafeLink>
                                )}
                                {url && (
                                  <SafeLink href={url} class="aur-link">
                                    Source <ThemeIcon name="arrow-up-right" size={14} />
                                  </SafeLink>
                                )}
                              </div>
                            )}
                          </div>
                        </details>
                      )}
                    </div>
                    {media && (
                      <figure class="aur-work-media">
                        <FramedMedia
                          src={media}
                          alt={item.title}
                          ratio="4 / 3"
                          slotLabel="Project image"
                          monogram={avatarMonogram}
                          accentColor={accent}
                        />
                      </figure>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {services.length > 0 && (
          <section id={tid("services")} class="aur-section" aria-labelledby={tid("aur-services-heading")} data-reveal="section" data-editor-section="services">
            <div class="aur-section-head">
              <span class="aur-section-no">{pad(nServices)}</span>
              <h2 id={tid("aur-services-heading")} class="aur-section-title">
                {profile.services.titleOverride?.trim() || "Services"}
              </h2>
            </div>
            <ol class="aur-services">
              {services.map((item, i) => (
                <li
                  key={item.id}
                  class="aur-service"
                  data-reveal="service-row"
                  style={{ "--reveal-delay": Math.min(i, 5) * 50 + "ms" } as CSSProperties}
                >
                  <span class="aur-service-no">{pad(i + 1)}</span>
                  <div class="aur-service-copy">
                    <h3>{item.name}</h3>
                    {item.description && <p>{item.description}</p>}
                  </div>
                  {item.meta && <p class="aur-service-meta">{item.meta}</p>}
                </li>
              ))}
            </ol>
          </section>
        )}

        {hasCredentials && (
          <section id={tid("credentials")} class="aur-section" aria-labelledby={tid("aur-credentials-heading")} data-reveal="section" data-editor-section="credentials">
            <div class="aur-section-head">
              <span class="aur-section-no">{pad(nRecords)}</span>
              <h2 id={tid("aur-credentials-heading")} class="aur-section-title">
                {recordsHeading}
              </h2>
            </div>
            {credentials.length > 0 && (
              <ol class="aur-record">
                {credentials.map((item, i) => (
                  <li
                    key={item.id}
                    class="aur-record-row"
                    data-reveal="record-row"
                    style={{ "--reveal-delay": Math.min(i, 5) * 50 + "ms" } as CSSProperties}
                  >
                    <span class="aur-record-period">{item.period ?? "—"}</span>
                    <span class="aur-record-main">
                      <span class="aur-record-title">{item.title}</span>
                      <span class="aur-record-org">{item.organization}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {publications.length > 0 && (
              <div class="aur-publications">
                {credentials.length > 0 && <h3 class="aur-subheading">Publications</h3>}
                <ol class="aur-pub-list">
                  {publications.map((pub, i) => {
                    const href = formatSafeHttpsUrl(pub.url);
                    const meta = [pub.venue, pub.year, pub.doi ? "DOI " + pub.doi : null]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <li
                        key={i}
                        class="aur-pub"
                        data-reveal="record-row"
                        style={{ "--reveal-delay": Math.min(i, 5) * 40 + "ms" } as CSSProperties}
                      >
                        <span class="aur-pub-no">{pad(i + 1)}</span>
                        <span class="aur-pub-main">
                          <span class="aur-pub-title">{pub.title}</span>
                          {meta && <span class="aur-pub-meta">{meta}</span>}
                        </span>
                        {href && (
                          <SafeLink
                            href={href}
                            class="aur-link aur-pub-link"
                            ariaLabel={"Open " + pub.title}
                          >
                            View <ThemeIcon name="arrow-up-right" size={14} />
                          </SafeLink>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
            {cvUrl && (
              <p class="aur-cv">
                <SafeLink href={cvUrl} class="aur-link">
                  Download CV <ThemeIcon name="arrow-up-right" size={14} />
                </SafeLink>
              </p>
            )}
          </section>
        )}

        {testimonials.length > 0 && (
          <section id={tid("voices")} class="aur-section" aria-labelledby={tid("aur-voices-heading")} data-reveal="section">
            <div class="aur-section-head">
              <span class="aur-section-no">{pad(nVoices)}</span>
              <h2 id={tid("aur-voices-heading")} class="aur-section-title">
                In their words
              </h2>
            </div>
            <div class="aur-voices">
              {testimonials.map((item, i) => (
                <figure
                  key={i}
                  class="aur-voice"
                  data-reveal="voice"
                  style={{ "--reveal-delay": Math.min(i, 3) * 60 + "ms" } as CSSProperties}
                >
                  <blockquote>
                    <p>{item.quote}</p>
                  </blockquote>
                  <figcaption>
                    <span class="aur-voice-author">{item.author}</span>
                    {item.role && <span class="aur-voice-role">{item.role}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {faq.length > 0 && (
          <section id={tid("questions")} class="aur-section" aria-labelledby={tid("aur-faq-heading")} data-reveal="section">
            <div class="aur-section-head">
              <span class="aur-section-no">{pad(nFaq)}</span>
              <h2 id={tid("aur-faq-heading")} class="aur-section-title">
                Common questions
              </h2>
            </div>
            <div class="aur-faq">
              {faq.map((entry, i) => (
                <details
                  key={i}
                  class="aur-details"
                  data-reveal="faq-row"
                  style={{ "--reveal-delay": Math.min(i, 5) * 40 + "ms" } as CSSProperties}
                >
                  <summary>{entry.question}</summary>
                  <p class="aur-answer">{entry.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {showContact && (
        <section id={tid("contact")} class="aur-section aur-contact" aria-labelledby={tid("aur-contact-heading")} data-reveal="contact" data-editor-section="contact">
          <div class="aur-section-head">
            <span class="aur-section-no">{pad(nContact)}</span>
            <h2 id={tid("aur-contact-heading")} class="aur-section-title">
              {contactHeading}
            </h2>
          </div>
          <div class={"aur-contact-grid" + (hasInquiryBlock ? "" : " aur-contact-grid--solo")}>
            {hasInquiryBlock && (
              <div class="aur-contact-form">
                {inquiry?.intro?.trim() && <p class="aur-contact-intro">{inquiry.intro}</p>}
                {inquiryEnabled ? (
                  <InquiryForm
                    profile={profile}
                    appHost={appHost}
                    portfolioId={portfolioId}
                    portfolioSlug={portfolioSlug}
                    state={inquiryFormState}
                    idPrefix="aurelia-inquiry"
                  />
                ) : (
                  <p class="aur-closed">
                    Inquiries are closed right now. You are welcome to write directly using the details beside this note.
                  </p>
                )}
              </div>
            )}
            <aside class="aur-contact-direct" aria-label="Direct contact">
              <p class="aur-eyebrow">Direct</p>
              <SafeLink href={actionHref} class="aur-button" ariaLabel={contact.primaryAction.label}>
                <ThemeIcon name={contact.primaryAction.type} size={16} />
                {contact.primaryAction.label}
              </SafeLink>
              {contact.links.length > 0 && (
                <ul class="aur-contact-links">
                  {contact.links.map((link) => (
                    <li key={link.id}>
                      <SafeLink
                        href={link.url}
                        class="aur-link"
                        ariaLabel={linkLabel(link)}
                      >
                        <ThemeIcon name={link.platform} size={14} />
                        {linkLabel(link)}
                      </SafeLink>
                    </li>
                  ))}
                </ul>
              )}
              {profile.availability?.updatedAt && (
                <p class="aur-updated">Updated {profile.availability.updatedAt}</p>
              )}
            </aside>
          </div>
        </section>
        )}
        </OrderedSections>
        </main>

        <div class="aur-colophon" data-reveal="colophon">
          <div class="aur-colophon-id">
            <MonogramAvatar
              avatar={identity.avatar}
              fullName={identity.fullName}
              size={44}
              previewAvatarDataUrl={previewAvatarDataUrl}
              class="aur-colophon-avatar"
            />
            <div>
              <p class="aur-colophon-name">{identity.fullName}</p>
              <p class="aur-colophon-role">{identity.headline}</p>
            </div>
          </div>
          <FooterBadge showBadge={showBadge} class="aur-footer" />
        </div>
      </div>
    </div>
    </ThemeFrame>
  );
}

export default Aurelia;
