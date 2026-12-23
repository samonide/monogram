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

export function Meridian({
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
  const hasOverview = bio.length > 0 || highlights.length > 0;
  const hasRecords = credentials.length > 0 || publications.length > 0 || Boolean(cvUrl);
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
  const nextNo = () => pad(++sectionSeq);
  const nOverview = hasOverview ? nextNo() : "";
  const nWork = workItems.length > 0 ? nextNo() : "";
  const nServices = services.length > 0 ? nextNo() : "";
  const nRecords = hasRecords ? nextNo() : "";
  const nVoices = testimonials.length > 0 ? nextNo() : "";
  const nFaq = faq.length > 0 ? nextNo() : "";
  const nContact = nextNo();

  const navEntries: Array<{ href: string; no: string; label: string }> = [];
  if (hasOverview) navEntries.push({ href: "#overview", no: nOverview, label: "Overview" });
  if (workItems.length > 0) navEntries.push({ href: "#work", no: nWork, label: "Work" });
  if (services.length > 0) navEntries.push({ href: "#services", no: nServices, label: "Services" });
  if (hasRecords) navEntries.push({ href: "#record", no: nRecords, label: "Record" });
  if (testimonials.length > 0) navEntries.push({ href: "#voices", no: nVoices, label: "Voices" });
  if (faq.length > 0) navEntries.push({ href: "#questions", no: nFaq, label: "FAQ" });
  navEntries.push({ href: "#contact", no: nContact, label: "Contact" });

  const style = {
    "--accent": accent,
    "--accent-ink": accentInkOf(accent),
    "--paper": "#F2F3F0",
    "--ink": "#0D1B2A",
    "--muted": "#556070",
    "--line": "#C9D0D6",
    "--media-bg": "#E2E6E3",
    "--media-ink": "#384350",
  } as CSSProperties;

  return (
    <ThemeFrame profile={profile}>
    <div id={tid("top")} class="theme-meridian" style={style}>
      <a class="mg-skip-link" href={disableIds ? undefined : "#mer-main"}>Skip to content</a>
      <div class="mer-topline" aria-hidden="true" />
      <div class="mer-shell">
        <aside class="mer-rail" aria-label="Portfolio index" data-reveal="rail">
          <p class="mer-rail-kicker">Meridian</p>
          <span class="mer-rail-mark" aria-hidden="true">
            <MonogramAvatar
              avatar={identity.avatar}
              fullName={identity.fullName}
              size={44}
              previewAvatarDataUrl={previewAvatarDataUrl}
              class="mer-rail-avatar"
            />
          </span>
          <nav class="mer-index" aria-label="Section index">
            <ol>
              {navEntries.map((entry) => (
                <li key={entry.href}>
                  <a href={entry.href}>
                    <span class="mer-index-no">{entry.no}</span>
                    <span>{entry.label}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div class="mer-rail-foot">
            {availability && (
              <p class="mer-status" data-availability={profile.availability?.status}>
                {availability}
              </p>
            )}
            {profile.availability?.updatedAt && (
              <p class="mer-updated">Updated {profile.availability.updatedAt}</p>
            )}
          </div>
        </aside>

        <main id={tid("mer-main")} class="mer-main">
          <header class="mer-hero" data-reveal="hero" data-editor-section="identity">
            <div class="mer-hero-grid">
              <div class="mer-hero-copy">
                <p class="mer-eyebrow">Portfolio / Index</p>
                <h1 class="mer-name" data-editor-field="fullName">{identity.fullName}</h1>
                <p class="mer-headline" data-editor-field="headline">{identity.headline}</p>
                {(identity.location || languages.length > 0) && (
                  <p class="mer-loc">
                    {identity.location && (
                      <>
                        <ThemeIcon name="map-pin" size={14} />
                        <span>{identity.location}</span>
                      </>
                    )}
                    {identity.location && languages.length > 0 && <span aria-hidden="true">/</span>}
                    {languages.length > 0 && <span>{languages.join(" / ")}</span>}
                  </p>
                )}
                <div class="mer-hero-actions">
                  <SafeLink href={actionHref} class="mer-button" ariaLabel={contact.primaryAction.label}>
                    <ThemeIcon name={contact.primaryAction.type} size={16} />
                    {contact.primaryAction.label}
                  </SafeLink>
                </div>
              </div>
              <figure class="mer-portrait">
                <FramedMedia
                  src={avatarSrc}
                  alt={"Portrait of " + identity.fullName}
                  ratio="1 / 1"
                  slotLabel="Portrait"
                  monogram={avatarMonogram}
                  accentColor={accent}
                  eager
                />
                <figcaption>
                  <span>Portrait</span>
                  <span>{identity.avatar.mode === "image" ? "Photograph" : "Monogram"}</span>
                </figcaption>
              </figure>
            </div>
          </header>

          <OrderedSections order={profile.sectionOrder}>
          {bio.length > 0 && (
            <section id={tid("overview")} class="mer-section" aria-labelledby={tid("mer-overview-heading")} data-reveal="section" data-editor-section="about" data-editor-field="bio">
              <div class="mer-section-head">
                <span class="mer-section-no">{nOverview}</span>
                <h2 id={tid("mer-overview-heading")} class="mer-section-title">
                  {profile.about.titleOverride?.trim() || "Overview"}
                </h2>
                <span class="mer-section-rule" aria-hidden="true" />
              </div>
              <div class="mer-about" data-reveal="about">
                {bio.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </section>
          )}

          {highlights.length > 0 && (
            <section id={tid("figures")} class="mer-section" aria-labelledby={tid("mer-figures-heading")} data-reveal="section" data-editor-section="highlights">
              <div class="mer-section-head">
                <span class="mer-section-no">{nOverview}</span>
                <h2 id={tid("mer-figures-heading")} class="mer-section-title">
                  {profile.highlights.titleOverride?.trim() || "At a glance"}
                </h2>
                <span class="mer-section-rule" aria-hidden="true" />
              </div>
              <dl class="mer-figures" data-reveal="figures">
                {highlights.map((item) => (
                  <div class="mer-figure" key={item.id}>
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
            <section id={tid("work")} class="mer-section" aria-labelledby={tid("mer-work-heading")} data-reveal="section" data-editor-section="work">
              <div class="mer-section-head">
                <span class="mer-section-no">{nWork}</span>
                <h2 id={tid("mer-work-heading")} class="mer-section-title">
                  {profile.work.titleOverride?.trim() || "Work"}
                </h2>
                <span class="mer-section-rule" aria-hidden="true" />
              </div>
              <div class="mer-matrix">
                <div class="mer-matrix-head" aria-hidden="true">
                  <span>No.</span>
                  <span>Project</span>
                  <span>Role / Year / Type</span>
                </div>
                <ol class="mer-matrix-list">
                  {workItems.map((item, i) => {
                    const media = workImage(item);
                    const url = formatSafeHttpsUrl(item.url);
                    const documentUrl = formatSafeHttpsUrl(item.documentUrl);
                    const metrics = item.metrics ?? [];
                    const hasDetails = Boolean(
                      item.body?.trim() ||
                        metrics.length > 0 ||
                        item.gallery?.length ||
                        documentUrl ||
                        url,
                    );
                    return (
                      <li
                        key={item.id}
                        class="mer-work-row"
                        data-work-card
                        data-reveal="work-row"
                        style={{ "--reveal-delay": Math.min(i, 4) * 50 + "ms" } as CSSProperties}
                      >
                        <span class="mer-work-index">{pad(i + 1)}</span>
                        <div class="mer-work-main">
                          <div class={"mer-work-lead" + (media ? "" : " mer-work-lead--text")}>
                            {media && (
                              <figure class="mer-work-thumb">
                                <FramedMedia
                                  src={media}
                                  alt={item.title}
                                  ratio="1 / 1"
                                  slotLabel="Project"
                                  monogram={avatarMonogram}
                                  accentColor={accent}
                                />
                              </figure>
                            )}
                            <div class="mer-work-copy">
                              <h3 class="mer-work-title">{item.title}</h3>
                              {item.subtitle && <p class="mer-work-sub">{item.subtitle}</p>}
                              {item.description && (
                                <p class="mer-work-desc">{item.description}</p>
                              )}
                            </div>
                          </div>
                          {hasDetails && (
                            <details class="mer-details">
                              <summary>Record</summary>
                              <div class="mer-detail-body">
                                {item.body &&
                                  bioParagraphs(item.body).map((para, idx) => (
                                    <p key={idx}>{para}</p>
                                  ))}
                                {metrics.length > 0 && (
                                  <dl class="mer-metrics">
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
                                  <div class="mer-gallery">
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
                                  <div class="mer-work-links">
                                    {documentUrl && (
                                      <SafeLink href={documentUrl} class="mer-inline-link">
                                        Document
                                        <ThemeIcon name="arrow-up-right" size={13} />
                                      </SafeLink>
                                    )}
                                    {url && (
                                      <SafeLink href={url} class="mer-inline-link">
                                        Source
                                        <ThemeIcon name="arrow-up-right" size={13} />
                                      </SafeLink>
                                    )}
                                  </div>
                                )}
                              </div>
                            </details>
                          )}
                        </div>
                        {(item.role || item.period || item.tag) && (
                          <dl class="mer-work-facts">
                            {item.role && (
                              <div>
                                <dt>Role</dt>
                                <dd>{item.role}</dd>
                              </div>
                            )}
                            {item.period && (
                              <div>
                                <dt>Year</dt>
                                <dd>{item.period}</dd>
                              </div>
                            )}
                            {item.tag && (
                              <div>
                                <dt>Type</dt>
                                <dd>{item.tag}</dd>
                              </div>
                            )}
                          </dl>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            </section>
          )}

          {services.length > 0 && (
            <section id={tid("services")} class="mer-section" aria-labelledby={tid("mer-services-heading")} data-reveal="section" data-editor-section="services">
              <div class="mer-section-head">
                <span class="mer-section-no">{nServices}</span>
                <h2 id={tid("mer-services-heading")} class="mer-section-title">
                  {profile.services.titleOverride?.trim() || "Services"}
                </h2>
                <span class="mer-section-rule" aria-hidden="true" />
              </div>
              <ol class="mer-services">
                {services.map((item, i) => (
                  <li
                    key={item.id}
                    class="mer-service"
                    data-reveal="service-row"
                    style={{ "--reveal-delay": Math.min(i, 5) * 40 + "ms" } as CSSProperties}
                  >
                    <span class="mer-service-no">{pad(i + 1)}</span>
                    <div class="mer-service-main">
                      <h3>{item.name}</h3>
                      {item.description && <p>{item.description}</p>}
                    </div>
                    {item.meta && <span class="mer-service-meta">{item.meta}</span>}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {hasRecords && (
            <section id={tid("record")} class="mer-section" aria-labelledby={tid("mer-record-heading")} data-reveal="section" data-editor-section="credentials">
              <div class="mer-section-head">
                <span class="mer-section-no">{nRecords}</span>
                <h2 id={tid("mer-record-heading")} class="mer-section-title">
                  {recordsHeading}
                </h2>
                <span class="mer-section-rule" aria-hidden="true" />
              </div>
              {credentials.length > 0 && (
                <div class="mer-ledger">
                  <div class="mer-ledger-head" aria-hidden="true">
                    <span>Period</span>
                    <span>Credential</span>
                    <span>Institution</span>
                  </div>
                  <ol class="mer-ledger-list">
                    {credentials.map((item, i) => (
                      <li
                        key={item.id}
                        class="mer-ledger-row"
                        data-reveal="ledger-row"
                        style={{ "--reveal-delay": Math.min(i, 5) * 40 + "ms" } as CSSProperties}
                      >
                        <span class="mer-ledger-period">{item.period ?? "—"}</span>
                        <span class="mer-ledger-title">{item.title}</span>
                        <span class="mer-ledger-org">{item.organization}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {publications.length > 0 && (
                <div class="mer-pubs">
                  {credentials.length > 0 && <h3 class="mer-subhead">Publications</h3>}
                  <ol class="mer-pub-list">
                    {publications.map((pub, i) => {
                      const href = formatSafeHttpsUrl(pub.url);
                      const meta = [pub.venue, pub.year, pub.doi ? "DOI " + pub.doi : null]
                        .filter(Boolean)
                        .join(" · ");
                      return (
                        <li
                          key={i}
                          class="mer-pub"
                          data-reveal="pub-row"
                          style={{ "--reveal-delay": Math.min(i, 5) * 35 + "ms" } as CSSProperties}
                        >
                          <span class="mer-pub-no">{pad(i + 1)}</span>
                          <div class="mer-pub-main">
                            <span class="mer-pub-title">{pub.title}</span>
                            {meta && <span class="mer-pub-meta">{meta}</span>}
                          </div>
                          {href && (
                            <SafeLink
                              href={href}
                              class="mer-inline-link"
                              ariaLabel={"Open " + pub.title}
                            >
                              Open
                              <ThemeIcon name="arrow-up-right" size={13} />
                            </SafeLink>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
              {cvUrl && (
                <p class="mer-cv">
                  <SafeLink href={cvUrl} class="mer-inline-link">
                    Download CV
                    <ThemeIcon name="arrow-up-right" size={13} />
                  </SafeLink>
                </p>
              )}
            </section>
          )}

          {testimonials.length > 0 && (
            <section id={tid("voices")} class="mer-section" aria-labelledby={tid("mer-voices-heading")} data-reveal="section">
              <div class="mer-section-head">
                <span class="mer-section-no">{nVoices}</span>
                <h2 id={tid("mer-voices-heading")} class="mer-section-title">
                  Testimonials
                </h2>
                <span class="mer-section-rule" aria-hidden="true" />
              </div>
              <div class="mer-voices">
                {testimonials.map((item, i) => (
                  <figure
                    key={i}
                    class="mer-voice"
                    data-reveal="voice"
                    style={{ "--reveal-delay": Math.min(i, 3) * 50 + "ms" } as CSSProperties}
                  >
                    <blockquote>
                      <p>{item.quote}</p>
                    </blockquote>
                    <figcaption>
                      <span class="mer-voice-author">{item.author}</span>
                      {item.role && <span class="mer-voice-role">{item.role}</span>}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          {faq.length > 0 && (
            <section id={tid("questions")} class="mer-section" aria-labelledby={tid("mer-faq-heading")} data-reveal="section">
              <div class="mer-section-head">
                <span class="mer-section-no">{nFaq}</span>
                <h2 id={tid("mer-faq-heading")} class="mer-section-title">
                  Common questions
                </h2>
                <span class="mer-section-rule" aria-hidden="true" />
              </div>
              <div class="mer-faq">
                {faq.map((entry, i) => (
                  <details
                    key={i}
                    class="mer-details"
                    data-reveal="faq-row"
                    style={{ "--reveal-delay": Math.min(i, 5) * 35 + "ms" } as CSSProperties}
                  >
                    <summary>{entry.question}</summary>
                    <p class="mer-answer">{entry.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {showContact && (
          <section
            id={tid("contact")}
            class="mer-section mer-contact"
            aria-labelledby={tid("mer-contact-heading")}
            data-reveal="contact"
            data-editor-section="contact"
          >
            <div class="mer-section-head">
              <span class="mer-section-no">{nContact}</span>
              <h2 id={tid("mer-contact-heading")} class="mer-section-title">
                {contactHeading}
              </h2>
              <span class="mer-section-rule" aria-hidden="true" />
            </div>
            <div class={"mer-contact-grid" + (hasInquiryBlock ? "" : " mer-contact-grid--solo")}>
              {hasInquiryBlock && (
                <div class="mer-contact-form">
                  {inquiry?.intro?.trim() && (
                    <p class="mer-contact-intro">{inquiry.intro}</p>
                  )}
                  {inquiryEnabled ? (
                    <InquiryForm
                      profile={profile}
                      appHost={appHost}
                      portfolioId={portfolioId}
                      portfolioSlug={portfolioSlug}
                      state={inquiryFormState}
                      idPrefix="meridian-inquiry"
                    />
                  ) : (
                    <p class="mer-closed">
                      Inquiries are closed right now. Reach out directly using the details beside this note.
                    </p>
                  )}
                </div>
              )}
              <aside class="mer-contact-direct" aria-label="Direct contact">
                <p class="mer-eyebrow">Direct</p>
                <SafeLink href={actionHref} class="mer-button" ariaLabel={contact.primaryAction.label}>
                  <ThemeIcon name={contact.primaryAction.type} size={16} />
                  {contact.primaryAction.label}
                </SafeLink>
                {contact.links.length > 0 && (
                  <ul class="mer-contact-links">
                    {contact.links.map((link) => (
                      <li key={link.id}>
                        <SafeLink
                          href={link.url}
                          class="mer-contact-link"
                          ariaLabel={linkLabel(link)}
                        >
                          <ThemeIcon name={link.platform} size={15} />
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

          <FooterBadge showBadge={showBadge} class="mer-footer" />
        </main>
      </div>
    </div>
    </ThemeFrame>
  );
}

export default Meridian;
