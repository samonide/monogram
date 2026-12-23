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

const WIPES = ["left", "right", "bottom"] as const;
const TILE_RATIOS = ["4 / 5", "3 / 4", "4 / 3", "1 / 1"] as const;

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

export function Salon({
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

  const hasAbout = bio.length > 0;
  const hasHighlights = highlights.length > 0;
  const hasWork = workItems.length > 0;
  const hasServices = services.length > 0;
  const hasRecord = credentials.length > 0 || publications.length > 0;
  const hasVoices = testimonials.length > 0;
  const hasQuestions = faq.length > 0;

  const presentKeys: string[] = [];
  if (hasAbout) presentKeys.push("about");
  if (hasHighlights) presentKeys.push("figures");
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

  const firstWork = workItems[0];
  const workCover = firstWork ? workImage(firstWork) : null;
  const coverSrc = workCover ?? avatarSrc;
  const coverLabel = workCover && firstWork ? firstWork.title : "Portrait";
  const coverAlt =
    workCover && firstWork
      ? `${firstWork.title} — cover image`
      : `Portrait of ${identity.fullName}`;
  const showPortraitTile = Boolean(workCover);

  const style = {
    "--accent": accent,
    "--accent-ink": accentInkOf(accent),
    "--paper": "#EFE9E1",
    "--ink": "#161412",
    "--muted": "#70685F",
    "--line": "#D6CCC0",
    "--media-bg": "#E3DCD2",
    "--media-ink": "#857B6F",
    "--font-display": '"Cormorant Garamond", "Instrument Serif", Georgia, serif',
    "--font-body": '"Plus Jakarta Sans", "Inter", ui-sans-serif, system-ui, sans-serif',
    "--font-label": '"IBM Plex Mono", "JetBrains Mono", ui-monospace, monospace',
    "--font-sans": '"Plus Jakarta Sans", "Inter", ui-sans-serif, system-ui, sans-serif',
    "--font-serif": '"Cormorant Garamond", "Instrument Serif", Georgia, serif',
    "--font-mono": '"IBM Plex Mono", "JetBrains Mono", ui-monospace, monospace',
    "--surface": "#E8E1D8",
    "--danger": "#A12A1E",
  } as CSSProperties;

  return (
    <ThemeFrame profile={profile}>
    <div id={tid("top")} class="theme-salon" style={style}>
      {!disableIds && <a class="salon-skip" href="#salon-main">Skip to content</a>}
      <header class="salon-cover" data-editor-section="identity">
        <div class="salon-cover-bar" data-reveal="salon-rise">
          <p class="salon-wordmark">Salon</p>
          <div class="salon-cover-meta">
            {identity.location && (
              <span>
                <ThemeIcon name="map-pin" size={13} />
                {identity.location}
              </span>
            )}
            {profile.languages?.length ? (
              <span>{profile.languages.join(" · ")}</span>
            ) : null}
            {availability && (
              <span data-availability={profile.availability?.status}>
                {availability}
              </span>
            )}
          </div>
        </div>

        <div class="salon-cover-stage">
          <figure class="salon-cover-main" data-reveal="salon-wipe" data-wipe="bottom">
            <FramedMedia
              src={coverSrc}
              alt={coverAlt}
              ratio="4 / 5"
              aspectClass="salon-cover-ratio"
              slotLabel="Cover image"
              monogram={monogram}
              accentColor={accent}
              eager
              class="salon-cover-media"
            />
            <figcaption class="salon-cover-credit">{coverLabel}</figcaption>
          </figure>

          <div
            class="salon-cover-card"
            data-reveal="salon-rise"
            style={{ "--reveal-delay": "90ms" } as CSSProperties}
          >
            <p class="salon-eyebrow">Portfolio</p>
            <h1 class="salon-name" data-editor-field="fullName">{identity.fullName}</h1>
            <p class="salon-cover-headline" data-editor-field="headline">{identity.headline}</p>
            <div class="salon-cover-actions">
              <SafeLink
                href={actionHref}
                class="salon-primary"
                ariaLabel={profile.contact.primaryAction.label}
              >
                <ThemeIcon name={profile.contact.primaryAction.type} size={15} />
                {profile.contact.primaryAction.label}
              </SafeLink>
              {hasWork && (
                <a class="salon-text-link" href="#work">
                  View selected work
                  <span aria-hidden="true">↓</span>
                </a>
              )}
            </div>
          </div>

          {showPortraitTile && (
            <figure
              class="salon-cover-portrait"
              data-reveal="salon-wipe"
              data-wipe="left"
              style={{ "--reveal-delay": "160ms" } as CSSProperties}
            >
              <FramedMedia
                src={avatarSrc}
                alt={`Portrait of ${identity.fullName}`}
                ratio="3 / 4"
                aspectClass="salon-portrait-ratio"
                slotLabel="Portrait"
                monogram={monogram}
                accentColor={accent}
              />
              <figcaption>Portrait</figcaption>
            </figure>
          )}
        </div>
      </header>

      <main id={tid("salon-main")} class="salon-main">
        <OrderedSections order={profile.sectionOrder}>
        {hasAbout && (
          <section id={tid("about")} data-section aria-labelledby={tid("salon-about-heading")} data-editor-section="about" data-editor-field="bio">
            <div class="salon-about-grid">
              <div class="salon-about-head" data-reveal="salon-rise">
                <p class="salon-eyebrow">
                  <span class="salon-index">{numberOf("about")}</span> / Profile
                </p>
                <h2 id={tid("salon-about-heading")} class="salon-about-title">
                  {profile.about.titleOverride?.trim() || "About"}
                </h2>
              </div>
              <div
                class="salon-about-body"
                data-reveal="salon-rise"
                style={{ "--reveal-delay": "80ms" } as CSSProperties}
              >
                {bio.map((para, i) => (
                  <p key={i} class={i === 0 ? "salon-about-lead" : "salon-about-para"}>
                    {para}
                  </p>
                ))}
              </div>
            </div>
          </section>
        )}

        {hasHighlights && (
          <section
            id={tid("figures")}
            data-section
            aria-labelledby={tid("salon-figures-heading")}
            data-editor-section="highlights"
          >
            <div class="salon-section-head" data-reveal="salon-rise">
              <p class="salon-eyebrow">
                <span class="salon-index">{numberOf("figures")}</span> / Figures
              </p>
              <h2
                id={tid("salon-figures-heading")}
                class="salon-display-heading salon-display-heading--small"
              >
                {profile.highlights.titleOverride?.trim() || "In numbers"}
              </h2>
            </div>
            <dl class="salon-stats">
              {highlights.map((item, i) => (
                <div
                  key={item.id}
                  class="salon-stat"
                  data-reveal="salon-rise"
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

        {hasWork && (
          <section id={tid("work")} data-section aria-labelledby={tid("salon-work-heading")} data-editor-section="work">
            <div class="salon-section-head" data-reveal="salon-rise">
              <p class="salon-eyebrow">
                <span class="salon-index">{numberOf("work")}</span> / Selected work
              </p>
              <h2 id={tid("salon-work-heading")} class="salon-display-heading">
                {profile.work.titleOverride?.trim() || "Works"}
              </h2>
            </div>
            <div class="salon-mosaic">
              {workItems.map((item, i) => (
                <a
                  key={item.id}
                  href={`#salon-project-${i + 1}`}
                  class="salon-tile"
                  data-work-card
                  data-reveal="salon-tile"
                  data-wipe={WIPES[i % WIPES.length]}
                  style={{ "--reveal-delay": `${Math.min(i, 5) * 60}ms` } as CSSProperties}
                >
                  <div class="salon-tile-frame">
                    <FramedMedia
                      src={workImage(item)}
                      alt={`${item.title} — project image`}
                      ratio={TILE_RATIOS[i % TILE_RATIOS.length]}
                      slotLabel="Project image"
                      monogram={monogram}
                      accentColor={accent}
                    />
                  </div>
                  <div class="salon-tile-caption">
                    <span class="salon-tile-no" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span class="salon-tile-title">{item.title}</span>
                    {(item.role || item.period) && (
                      <span class="salon-tile-meta">
                        {[item.role, item.period].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </div>
                </a>
              ))}
            </div>

            <div class="salon-projects">
              {workItems.map((item, i) => {
                const gallery = item.gallery ?? [];
                const body = item.body ? bioParagraphs(item.body) : [];
                const metrics = item.metrics ?? [];
                const meta = [item.role, item.period, item.tag].filter(Boolean).join(" · ");
                return (
                  <article
                    key={item.id}
                    id={tid(`salon-project-${i + 1}`)}
                    class="salon-project"
                    data-work-card
                  >
                    <header class="salon-project-head" data-reveal="salon-rise">
                      <p class="salon-project-no" aria-hidden="true">
                        {String(i + 1).padStart(2, "0")}
                      </p>
                      <div class="salon-project-heading">
                        {meta && <p class="salon-eyebrow">{meta}</p>}
                        <h3 class="salon-project-title">{item.title}</h3>
                        {item.subtitle && (
                          <p class="salon-project-subtitle">{item.subtitle}</p>
                        )}
                      </div>
                    </header>
                    <div
                      class={`salon-project-body${gallery.length > 0 ? " salon-project-body--split" : ""}`}
                    >
                      <div class="salon-project-copy" data-reveal="salon-rise">
                        {item.description && (
                          <p class="salon-project-lede">{item.description}</p>
                        )}
                        {body.map((para, idx) => (
                          <p key={idx} class="salon-project-para">
                            {para}
                          </p>
                        ))}
                        {metrics.length > 0 && (
                          <dl class="salon-project-metrics">
                            {metrics.slice(0, 6).map((metric, idx) => (
                              <div key={idx} class="salon-project-metric">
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
                        {(item.url || item.documentUrl) && (
                          <div class="salon-project-links">
                            {item.url && (
                              <SafeLink
                                href={item.url}
                                class="salon-inline-link"
                                ariaLabel={`${item.title} — view project`}
                              >
                                View project
                                <ThemeIcon name="arrow-up-right" size={14} />
                              </SafeLink>
                            )}
                            {item.documentUrl && (
                              <SafeLink
                                href={item.documentUrl}
                                class="salon-inline-link"
                                ariaLabel={`${item.title} — read document`}
                              >
                                Read document
                                <ThemeIcon name="arrow-up-right" size={14} />
                              </SafeLink>
                            )}
                          </div>
                        )}
                      </div>
                      {gallery.length > 0 && (
                        <div class="salon-project-gallery">
                          {gallery.map((media, idx) => (
                            <figure
                              key={idx}
                              class={`salon-gallery-figure${idx % 2 === 1 ? " salon-gallery-figure--offset" : ""}`}
                              data-reveal="salon-wipe"
                              data-wipe={WIPES[idx % WIPES.length]}
                              style={{ "--reveal-delay": `${Math.min(idx, 3) * 60}ms` } as CSSProperties}
                            >
                              <FramedMedia
                                src={media.url}
                                alt={media.alt ?? `${item.title} — gallery image ${idx + 1}`}
                                ratio={idx % 3 === 0 ? "4 / 5" : idx % 3 === 1 ? "1 / 1" : "4 / 3"}
                                slotLabel="Gallery image"
                                monogram={monogram}
                                accentColor={accent}
                              />
                              {media.caption && (
                                <figcaption class="salon-gallery-caption">
                                  {media.caption}
                                </figcaption>
                              )}
                            </figure>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {hasServices && (
          <section id={tid("services")} data-section aria-labelledby={tid("salon-services-heading")} data-editor-section="services">
            <div class="salon-section-head" data-reveal="salon-rise">
              <p class="salon-eyebrow">
                <span class="salon-index">{numberOf("services")}</span> / Services
              </p>
              <h2 id={tid("salon-services-heading")} class="salon-display-heading">
                {profile.services.titleOverride?.trim() || "Services"}
              </h2>
            </div>
            <ol class="salon-services">
              {services.map((service, i) => (
                <li
                  key={service.id}
                  class="salon-service"
                  data-reveal="salon-rise"
                  style={{ "--reveal-delay": `${Math.min(i, 5) * 55}ms` } as CSSProperties}
                >
                  <span class="salon-service-no" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div class="salon-service-main">
                    <h3 class="salon-service-name">{service.name}</h3>
                    {service.description && (
                      <p class="salon-service-desc">{service.description}</p>
                    )}
                  </div>
                  {service.meta && <p class="salon-service-meta">{service.meta}</p>}
                </li>
              ))}
            </ol>
          </section>
        )}

        {hasRecord && (
          <section id={tid("record")} data-section aria-labelledby={tid("salon-record-heading")} data-editor-section="credentials">
            <div class="salon-section-head" data-reveal="salon-rise">
              <p class="salon-eyebrow">
                <span class="salon-index">{numberOf("record")}</span> / Record
              </p>
              <h2 id={tid("salon-record-heading")} class="salon-display-heading">Record</h2>
            </div>
            <div class="salon-record-grid">
              {credentials.length > 0 && (
                <div class="salon-record-col" data-reveal="salon-rise">
                  <h3 class="salon-record-title">
                    {profile.credentials.titleOverride?.trim() || "Credentials"}
                  </h3>
                  <ul class="salon-record-list">
                    {credentials.map((item) => (
                      <li key={item.id} class="salon-record-item">
                        <div class="salon-record-main">
                          <p class="salon-record-item-title">{item.title}</p>
                          <p class="salon-record-item-org">{item.organization}</p>
                        </div>
                        {item.period && (
                          <p class="salon-record-period">{item.period}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {(publications.length > 0 || safeCv) && (
                <div
                  class="salon-record-col"
                  data-reveal="salon-rise"
                  style={{ "--reveal-delay": "80ms" } as CSSProperties}
                >
                  {publications.length > 0 && (
                    <h3 class="salon-record-title">Publications</h3>
                  )}
                  {publications.length > 0 && (
                    <ol class="salon-pub-list">
                      {publications.map((pub, i) => {
                        const doiHref = doiHrefOf(pub.doi);
                        const pubHref = formatSafeHttpsUrl(pub.url);
                        return (
                          <li key={i} class="salon-pub">
                            <p class="salon-pub-title">{pub.title}</p>
                            {(pub.venue || pub.year) && (
                              <p class="salon-pub-meta">
                                {[pub.venue, pub.year].filter(Boolean).join(" · ")}
                              </p>
                            )}
                            {(pub.doi || pubHref) && (
                              <p class="salon-pub-links">
                                {doiHref ? (
                                  <SafeLink href={doiHref} class="salon-inline-link">
                                    DOI {pub.doi}
                                  </SafeLink>
                                ) : pub.doi ? (
                                  <span class="salon-pub-plain">DOI {pub.doi}</span>
                                ) : null}
                                {pubHref && (
                                  <SafeLink href={pubHref} class="salon-inline-link">
                                    Read
                                    <ThemeIcon name="arrow-up-right" size={12} />
                                  </SafeLink>
                                )}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {hasVoices && (
          <section id={tid("voices")} data-section aria-labelledby={tid("salon-voices-heading")}>
            <div class="salon-section-head" data-reveal="salon-rise">
              <p class="salon-eyebrow">
                <span class="salon-index">{numberOf("voices")}</span> / Voices
              </p>
              <h2 id={tid("salon-voices-heading")} class="salon-display-heading">
                In their words
              </h2>
            </div>
            <div class="salon-quotes">
              {testimonials.map((entry, i) => (
                <figure
                  key={i}
                  class="salon-quote"
                  data-reveal="salon-rise"
                  style={{ "--reveal-delay": `${Math.min(i, 3) * 80}ms` } as CSSProperties}
                >
                  <blockquote>
                    <p>{entry.quote}</p>
                  </blockquote>
                  <figcaption>
                    <span class="salon-quote-author">{entry.author}</span>
                    {entry.role && <span class="salon-quote-role">{entry.role}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {hasQuestions && (
          <section id={tid("questions")} data-section aria-labelledby={tid("salon-questions-heading")}>
            <div class="salon-section-head" data-reveal="salon-rise">
              <p class="salon-eyebrow">
                <span class="salon-index">{numberOf("questions")}</span> / Questions
              </p>
              <h2 id={tid("salon-questions-heading")} class="salon-display-heading">
                Common questions
              </h2>
            </div>
            <div class="salon-faq">
              {faq.map((entry, i) => (
                <details
                  key={i}
                  class="salon-faq-item"
                  data-reveal="salon-rise"
                  style={{ "--reveal-delay": `${Math.min(i, 4) * 50}ms` } as CSSProperties}
                >
                  <summary>{entry.question}</summary>
                  <p class="salon-faq-answer">{entry.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        {showContact && (
        <section id={tid("contact")} data-section aria-labelledby={tid("salon-contact-heading")} data-editor-section="contact">
          <div class="salon-section-head" data-reveal="salon-rise">
            <p class="salon-eyebrow">
              <span class="salon-index">{numberOf("contact")}</span> / Contact
            </p>
            <h2 id={tid("salon-contact-heading")} class="salon-display-heading">
              {contactHeading}
            </h2>
          </div>
          <div
            class={`salon-contact-grid${inquiryEnabled ? " salon-contact-grid--form" : ""}`}
          >
            <div class="salon-contact-copy" data-reveal="salon-rise">
              {inquiryEnabled && inquiry?.intro?.trim() && (
                <p class="salon-contact-intro">{inquiry.intro}</p>
              )}
              <div class="salon-contact-actions">
                <SafeLink
                  href={actionHref}
                  class="salon-primary"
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
                      class="salon-contact-link"
                      ariaLabel={label}
                    >
                      <ThemeIcon name={link.platform} size={15} />
                      <span>{label}</span>
                    </SafeLink>
                  );
                })}
                {safeCv && (
                  <SafeLink href={safeCv} class="salon-contact-link" ariaLabel="Download CV">
                    <ThemeIcon name="arrow-up-right" size={15} />
                    <span>Download CV</span>
                  </SafeLink>
                )}
              </div>
            </div>
            {inquiryEnabled && (
              <div
                class="salon-contact-form"
                data-reveal="salon-rise"
                style={{ "--reveal-delay": "70ms" } as CSSProperties}
              >
                <InquiryForm
                  profile={profile}
                  appHost={appHost}
                  portfolioId={portfolioId}
                  portfolioSlug={portfolioSlug}
                  state={inquiryFormState}
                  idPrefix="salon-inquiry"
                />
              </div>
            )}
          </div>
        </section>
        )}
        </OrderedSections>

        <div class="salon-footer">
          <div class="salon-footer-mark" data-reveal="salon-rise">
            <MonogramAvatar
              avatar={identity.avatar}
              fullName={identity.fullName}
              size={44}
              previewAvatarDataUrl={previewAvatarDataUrl}
              class="salon-footer-avatar"
            />
            <div>
              <p class="salon-footer-name">{identity.fullName}</p>
              <p class="salon-footer-note">{identity.headline}</p>
            </div>
          </div>
          <FooterBadge showBadge={showBadge} class="salon-badge" />
        </div>
      </main>
    </div>
    </ThemeFrame>
  );
}

export default Salon;