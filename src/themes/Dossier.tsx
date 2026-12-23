import type { CSSProperties } from "preact";
import { isSectionVisible } from "../lib/schema/portfolio";
import type { ThemeProps } from "./registry";
import { OrderedSections, ThemeFrame } from "./components/ThemeFrame";
import { FooterBadge } from "./components/FooterBadge";
import { FramedMedia } from "./components/FramedMedia";
import { InquiryForm } from "./components/InquiryForm";
import { SafeLink, formatPrimaryActionHref } from "./components/SafeLink";
import { PLATFORM_LABELS, ThemeIcon } from "./components/ThemeIcons";
import { workImage } from "./components/CoverArt";
import {
  accentInkOf,
  availabilityLabel,
  bioParagraphs,
  initialsOf,
} from "./components/ThemeText";

const DEFAULT_ACCENT = "#0B4A6F";

function themeAccent(profile: ThemeProps["profile"]): string {
  const raw = profile.theme.accentColor?.trim();
  return raw && /^#[0-9A-Fa-f]{6}$/.test(raw) ? raw : DEFAULT_ACCENT;
}

export function Dossier({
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
  const hasLedger = credentials.length > 0 || publications.length > 0 || Boolean(profile.cvUrl);
  const contactHeading =
    profile.contact.ctaHeading?.trim() || inquiry?.heading?.trim() || "Start a conversation";

  const style = {
    "--accent": accent,
    "--accent-ink": accentInkOf(accent),
    "--paper": "#E9EEF2",
    "--ink": "#13212B",
    "--muted": "#566670",
    "--line": "#C6D1DA",
    "--media-bg": "#D6DFE6",
    "--media-ink": "#2C4150",
    "--danger": "#B42318",
    "--theme-display": "'Syne', 'Plus Jakarta Sans', ui-sans-serif, sans-serif",
    "--theme-body": "'Plus Jakarta Sans', 'Inter', ui-sans-serif, system-ui, sans-serif",
    "--theme-label": "'IBM Plex Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    "--reveal-ease": "cubic-bezier(0.22, 1, 0.36, 1)",
  } as CSSProperties;

  return (
    <ThemeFrame profile={profile}>
    <div id={tid("top")} class="theme-dossier min-h-screen" style={style}>
      <a class="mg-skip-link" href={disableIds ? undefined : "#dossier-main"}>Skip to content</a>
      <div class="dossier-shell">
        <aside class="dossier-rail" aria-label="Profile summary" data-reveal="rail" data-editor-section="identity">
          <div class="dossier-rail-card">
            <div class="dossier-rail-top">
              <span class="dossier-wordmark">Dossier</span>
              <span class="dossier-rail-code" aria-hidden="true">
                Ref. {String(Math.max(workItems.length, 1)).padStart(2, "0")}
              </span>
            </div>
            <div class="dossier-portrait">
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
            <h1 class="dossier-name" data-editor-field="fullName">{identity.fullName}</h1>
            <p class="dossier-headline" data-editor-field="headline">{identity.headline}</p>
            {(identity.location || availability || languages.length > 0) && (
              <dl class="dossier-facts">
                {identity.location && (
                  <div>
                    <dt>Based</dt>
                    <dd>
                      <span class="dossier-fact-inline">
                        <ThemeIcon name="map-pin" size={14} />
                        <span>{identity.location}</span>
                      </span>
                    </dd>
                  </div>
                )}
                {availability && (
                  <div>
                    <dt>Status</dt>
                    <dd data-availability={profile.availability?.status}>{availability}</dd>
                  </div>
                )}
                {languages.length > 0 && (
                  <div>
                    <dt>Languages</dt>
                    <dd>{languages.join(" · ")}</dd>
                  </div>
                )}
              </dl>
            )}
            <SafeLink
              href={actionHref}
              class="dossier-action dossier-action--solid"
              ariaLabel={action.label}
            >
              <ThemeIcon name={action.type} size={16} />
              <span>{action.label}</span>
            </SafeLink>
            <nav class="dossier-nav" aria-label="Dossier sections">
              {highlights.length > 0 && <a href="#metrics">Metrics</a>}
              {bio.length > 0 && <a href="#brief">Brief</a>}
              {workItems.length > 0 && <a href="#cases">Case matrix</a>}
              {services.length > 0 && <a href="#capabilities">Capabilities</a>}
              {hasLedger && <a href="#ledger">Evidence ledger</a>}
              {testimonials.length > 0 && <a href="#testimony">Testimony</a>}
              {faq.length > 0 && <a href="#questions">Questions</a>}
              <a href="#contact">Contact</a>
            </nav>
          </div>
        </aside>

        <main id={tid("dossier-main")} class="dossier-main">
          <OrderedSections order={profile.sectionOrder}>
          {highlights.length > 0 && (
            <section id={tid("metrics")} data-section aria-labelledby={tid("dossier-metrics-heading")} class="dossier-band" data-editor-section="highlights">
              <header class="dossier-head">
                <p class="dossier-kicker">Metrics band</p>
                <h2 id={tid("dossier-metrics-heading")} class="dossier-h2">
                  {profile.highlights.titleOverride?.trim() || "Key metrics"}
                </h2>
              </header>
              <dl class="dossier-metrics">
                {highlights.map((item, i) => (
                  <div
                    key={item.id}
                    class="dossier-metric"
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
            <section id={tid("brief")} data-section aria-labelledby={tid("dossier-brief-heading")} class="dossier-section" data-editor-section="about" data-editor-field="bio">
              <header class="dossier-head">
                <p class="dossier-kicker">Executive brief</p>
                <h2 id={tid("dossier-brief-heading")} class="dossier-h2">
                  {profile.about.titleOverride?.trim() || "Brief"}
                </h2>
              </header>
              <div class="dossier-brief-copy" data-reveal="brief">
                {bio.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </section>
          )}

          {workItems.length > 0 && (
            <section id={tid("cases")} data-section aria-labelledby={tid("dossier-work-heading")} class="dossier-section" data-editor-section="work">
              <header class="dossier-head">
                <p class="dossier-kicker">Case study matrix</p>
                <h2 id={tid("dossier-work-heading")} class="dossier-h2">
                  {profile.work.titleOverride?.trim() || "Selected case studies"}
                </h2>
              </header>
              <div class="dossier-matrix-head" aria-hidden="true">
                <span>Ref</span>
                <span>Case</span>
                <span>Evidence</span>
              </div>
              <ol class="dossier-matrix">
                {workItems.map((item, i) => {
                  const metaParts = [item.tag, item.role, item.period ?? item.subtitle].filter(Boolean);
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
                      class="dossier-case"
                      data-work-card
                      data-reveal="case-row"
                      style={{ "--reveal-delay": `${Math.min(i, 4) * 50}ms` } as CSSProperties}
                    >
                      <span class="dossier-case-ref" aria-hidden="true">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <div class="dossier-case-main">
                        {metaParts.length > 0 && (
                          <p class="dossier-case-meta">{metaParts.join(" / ")}</p>
                        )}
                        <h3 class="dossier-case-title">{item.title}</h3>
                        {item.description && (
                          <p class="dossier-case-desc">{item.description}</p>
                        )}
                        {hasDetails && (
                          <details class="dossier-case-details">
                            <summary>Open case file</summary>
                            <div class="dossier-case-file">
                              {body.map((para, idx) => (
                                <p key={idx}>{para}</p>
                              ))}
                              {gallery.length > 0 && (
                                <div class="dossier-gallery">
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
                                <div class="dossier-case-links">
                                  {item.documentUrl && (
                                    <SafeLink href={item.documentUrl} class="dossier-inline-link">
                                      Document
                                      <ThemeIcon name="arrow-up-right" size={14} />
                                    </SafeLink>
                                  )}
                                  {item.url && (
                                    <SafeLink href={item.url} class="dossier-inline-link">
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
                      <div class="dossier-case-evidence">
                        <div class="dossier-case-media">
                          <FramedMedia
                            src={workImage(item)}
                            alt={item.title}
                            ratio="4 / 3"
                            slotLabel="Case image"
                            monogram={monogram}
                            accentColor={accent}
                          />
                        </div>
                        {metrics.length > 0 && (
                          <dl class="dossier-case-metrics">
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
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {services.length > 0 && (
            <section id={tid("capabilities")} data-section aria-labelledby={tid("dossier-services-heading")} class="dossier-section" data-editor-section="services">
              <header class="dossier-head">
                <p class="dossier-kicker">Capabilities</p>
                <h2 id={tid("dossier-services-heading")} class="dossier-h2">
                  {profile.services.titleOverride?.trim() || "Capabilities"}
                </h2>
              </header>
              <ol class="dossier-capabilities">
                {services.map((item, i) => (
                  <li
                    key={item.id}
                    class="dossier-capability"
                    data-reveal="capability"
                    style={{ "--reveal-delay": `${Math.min(i, 5) * 50}ms` } as CSSProperties}
                  >
                    <span class="dossier-capability-no" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div class="dossier-capability-body">
                      <h3>{item.name}</h3>
                      {item.description && <p>{item.description}</p>}
                    </div>
                    {item.meta && <span class="dossier-capability-meta">{item.meta}</span>}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {hasLedger && (
            <section id={tid("ledger")} data-section aria-labelledby={tid("dossier-ledger-heading")} class="dossier-section" data-editor-section="credentials">
              <header class="dossier-head">
                <p class="dossier-kicker">Evidence ledger</p>
                <h2 id={tid("dossier-ledger-heading")} class="dossier-h2">
                  {profile.credentials.titleOverride?.trim() || "Credentials & publications"}
                </h2>
              </header>
              <div class="dossier-ledger" data-reveal="ledger">
                {credentials.length > 0 && (
                  <div class="dossier-ledger-group">
                    <h3 class="dossier-ledger-title">Appointments & qualifications</h3>
                    <ol class="dossier-ledger-list">
                      {credentials.map((item, i) => (
                        <li key={item.id} class="dossier-ledger-row">
                          <span class="dossier-ledger-key" aria-hidden="true">
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <span class="dossier-ledger-main">
                            <strong>{item.title}</strong>
                            <span>{item.organization}</span>
                          </span>
                          <span class="dossier-ledger-period">{item.period ?? "—"}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
                {publications.length > 0 && (
                  <div class="dossier-ledger-group">
                    <h3 class="dossier-ledger-title">Publications</h3>
                    <ol class="dossier-ledger-list">
                      {publications.map((pub, i) => (
                        <li key={`pub-${i}`} class="dossier-ledger-row">
                          <span class="dossier-ledger-key">{pub.year ?? "—"}</span>
                          <span class="dossier-ledger-main">
                            <strong>{pub.title}</strong>
                            <span>
                              {[pub.venue, pub.doi ? `DOI ${pub.doi}` : null]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </span>
                          {pub.url && (
                            <span class="dossier-ledger-link">
                              <SafeLink
                                href={pub.url}
                                class="dossier-inline-link"
                                ariaLabel={`Read ${pub.title}`}
                              >
                                Read
                                <ThemeIcon name="arrow-up-right" size={14} />
                              </SafeLink>
                            </span>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
                {profile.cvUrl && (
                  <p class="dossier-cv">
                    <SafeLink href={profile.cvUrl} class="dossier-inline-link">
                      Download CV
                      <ThemeIcon name="arrow-up-right" size={14} />
                    </SafeLink>
                  </p>
                )}
              </div>
            </section>
          )}

          {testimonials.length > 0 && (
            <section id={tid("testimony")} data-section aria-labelledby={tid("dossier-testimony-heading")} class="dossier-section">
              <header class="dossier-head">
                <p class="dossier-kicker">Field notes</p>
                <h2 id={tid("dossier-testimony-heading")} class="dossier-h2">
                  Testimony
                </h2>
              </header>
              <div class="dossier-testimonials">
                {testimonials.map((entry, i) => (
                  <figure
                    key={`testimonial-${i}`}
                    class="dossier-quote"
                    data-reveal="quote"
                    style={{ "--reveal-delay": `${Math.min(i, 3) * 60}ms` } as CSSProperties}
                  >
                    <blockquote>“{entry.quote}”</blockquote>
                    <figcaption>
                      <span class="dossier-quote-author">{entry.author}</span>
                      {entry.role && <span class="dossier-quote-role">{entry.role}</span>}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          {faq.length > 0 && (
            <section id={tid("questions")} data-section aria-labelledby={tid("dossier-faq-heading")} class="dossier-section">
              <header class="dossier-head">
                <p class="dossier-kicker">Questions</p>
                <h2 id={tid("dossier-faq-heading")} class="dossier-h2">Common questions</h2>
              </header>
              <div class="dossier-faq">
                {faq.map((entry, i) => (
                  <details
                    key={`faq-${i}`}
                    class="dossier-faq-item"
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
            aria-labelledby={tid("dossier-contact-heading")}
            class="dossier-contact"
            data-editor-section="contact"
          >
            <header class="dossier-head">
              <p class="dossier-kicker">Agenda</p>
              <h2 id={tid("dossier-contact-heading")} class="dossier-h2">{contactHeading}</h2>
            </header>
            <div class={`dossier-agenda${inquiryEnabled ? "" : " dossier-agenda--solo"}`}>
              <div class="dossier-agenda-brief" data-reveal="contact">
                {inquiry?.intro?.trim() && (
                  <p class="dossier-contact-intro">{inquiry.intro}</p>
                )}
                <div class="dossier-contact-actions">
                  <SafeLink
                    href={actionHref}
                    class="dossier-action dossier-action--solid"
                    ariaLabel={action.label}
                  >
                    <ThemeIcon name={action.type} size={16} />
                    <span>{action.label}</span>
                  </SafeLink>
                </div>
                {links.length > 0 && (
                  <>
                    <p class="dossier-agenda-label">Direct lines</p>
                    <ul class="dossier-links">
                      {links.map((link) => {
                        const label = link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform;
                        return (
                          <li key={link.id}>
                            <SafeLink href={link.url} class="dossier-link" ariaLabel={label}>
                              <span class="dossier-link-icon">
                                <ThemeIcon name={link.platform} size={17} />
                              </span>
                              <span>{label}</span>
                              <span class="dossier-link-arrow">
                                <ThemeIcon name="arrow-up-right" size={15} />
                              </span>
                            </SafeLink>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>
              {inquiryEnabled && (
                <div class="dossier-agenda-side" data-reveal="contact-form">
                  <InquiryForm
                    profile={profile}
                    appHost={appHost}
                    portfolioId={portfolioId}
                    portfolioSlug={portfolioSlug}
                    state={inquiryFormState}
                    idPrefix="dossier-inquiry"
                  />
                </div>
              )}
            </div>
            {!inquiryEnabled && inquiry?.enabled === false && (
              <p class="dossier-closed-note" data-reveal="contact-note">
                Inquiries are closed right now. Use the direct action above to get in touch.
              </p>
            )}
          </section>
          )}
          </OrderedSections>

          <FooterBadge showBadge={showBadge} class="dossier-footer" />
        </main>
      </div>
    </div>
    </ThemeFrame>
  );
}

export default Dossier;
