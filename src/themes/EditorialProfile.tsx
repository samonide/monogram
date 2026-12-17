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

export function EditorialProfile({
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
  const bio = profile.about.enabled ? bioParagraphs(profile.about.bio) : [];
  const workItems = profile.work.enabled ? profile.work.items : [];
  const services = profile.services.enabled ? profile.services.items : [];
  const credentials = profile.credentials.enabled ? profile.credentials.items : [];
  const publications = profile.publications ?? [];
  const testimonials = profile.testimonials ?? [];
  const faq = profile.faq ?? [];
  const inquiry = profile.inquiry;
  const inquiryEnabled = inquiry?.enabled === true;
  const essayFigure = workItems[0] ? workImage(workItems[0]) : null;
  const hasNotes = credentials.length > 0 || publications.length > 0 || Boolean(profile.cvUrl) || faq.length > 0;
  const style = {
    "--accent": accent,
    "--accent-ink": accentInkOf(accent),
    "--paper": "#FAF6EC",
    "--ink": "#161513",
    "--muted": "#6D6254",
    "--line": "#DED4C0",
    "--media-bg": "#EFE7D8",
    "--media-ink": "#615443",
  } as CSSProperties;
  const monogram = identity.avatar.initials || initialsOf(identity.fullName);

  return (
    <div id="top" class="theme-editorial-profile min-h-screen" style={style}>
      <div class="editorial-progress" aria-hidden="true">
        <span data-editorial-progress />
      </div>

      <header class="editorial-spread mx-auto max-w-[1200px] px-5 pt-10 pb-12 sm:px-8 sm:pt-14">
        <div class="grid gap-8 md:grid-cols-[minmax(0,3fr)_minmax(220px,1fr)] md:items-end">
          <div>
            <p class="editorial-eyebrow" data-reveal="opening-line">Editorial Profile</p>
            <Heading class="editorial-title mt-4">
              <span class="block" data-reveal="opening-line" style={{ "--reveal-delay": "0ms" } as CSSProperties}>
                {identity.fullName}
              </span>
              <span class="editorial-title-sub block" data-reveal="opening-line" style={{ "--reveal-delay": "70ms" } as CSSProperties}>
                {identity.headline}
              </span>
            </Heading>
            {bio[0] && (
              <p class="editorial-deck mt-5 max-w-[52ch]" data-reveal="opening-line" style={{ "--reveal-delay": "140ms" } as CSSProperties}>
                {bio[0]}
              </p>
            )}
            <div class="editorial-byline mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              {identity.location && (
                <span class="inline-flex items-center gap-1.5">
                  <ThemeIcon name="map-pin" size={14} />
                  {identity.location}
                </span>
              )}
              {availability && <span>{availability}</span>}
              {profile.languages?.length ? <span>{profile.languages.join(" · ")}</span> : null}
            </div>
            <div class="mt-5">
              <SafeLink href={actionHref} class="editorial-primary" ariaLabel={profile.contact.primaryAction.label}>
                <ThemeIcon name={profile.contact.primaryAction.type} size={16} />
                {profile.contact.primaryAction.label}
              </SafeLink>
            </div>
          </div>
          <div class="editorial-portrait">
            <FramedMedia
              src={avatarSrc}
              alt={identity.fullName}
              ratio="4 / 5"
              slotLabel="Portrait"
              monogram={monogram}
              accentColor={accent}
              eager
              class="editorial-portrait-media"
            />
          </div>
        </div>
      </header>

      <main class="mx-auto max-w-[1200px] px-5 pb-14 sm:px-8">
        {bio.length > 0 && (
          <section id="about" data-section aria-labelledby="editorial-profile-heading" class="editorial-section">
            <h2 id="editorial-profile-heading" class="editorial-section-heading">
              {profile.about.titleOverride?.trim() || "Profile"}
            </h2>
            <div class="editorial-essay mt-5">
              {bio.map((para, i) => (
                <p
                  key={i}
                  class={`editorial-essay-p ${i === 0 ? "editorial-dropcap" : ""}`}
                  data-reveal="essay-column"
                  style={{ "--reveal-delay": `${Math.min(i, 3) * 50}ms` } as CSSProperties}
                >
                  {para}
                </p>
              ))}
            </div>
            {essayFigure && (
              <figure class="editorial-essay-figure mt-8" data-reveal="essay-figure">
                <FramedMedia
                  src={essayFigure}
                  alt={workItems[0]?.title ?? identity.fullName}
                  ratio="3 / 2"
                  slotLabel="Essay figure"
                  monogram={monogram}
                  accentColor={accent}
                />
              </figure>
            )}
          </section>
        )}

        {workItems.length > 0 && (
          <section id="work" data-section aria-labelledby="editorial-work-heading" class="editorial-section">
            <h2 id="editorial-work-heading" class="editorial-section-heading">
              {profile.work.titleOverride?.trim() || "Selected work"}
            </h2>
            <div class="mt-8 space-y-14">
              {workItems.map((item, i) => {
                const body = item.body ? bioParagraphs(item.body) : [];
                const metrics = item.metrics ?? [];
                const gallery = item.gallery ?? [];
                return (
                  <article key={item.id} class="editorial-chapter" data-work-card>
                    <div class="editorial-chapter-meta">
                      <span>{String(i + 1).padStart(2, "0")}</span>
                      {[item.role, item.period ?? item.subtitle, item.tag].filter(Boolean).length > 0 && (
                        <span>{[item.role, item.period ?? item.subtitle, item.tag].filter(Boolean).join(" · ")}</span>
                      )}
                    </div>
                    <div class="editorial-chapter-opener mt-3" data-reveal="chapter-figure">
                      <FramedMedia
                        src={workImage(item)}
                        alt={item.title}
                        ratio="16 / 9"
                        slotLabel="Chapter image"
                        monogram={monogram}
                        accentColor={accent}
                      />
                    </div>
                    <div class="editorial-chapter-grid mt-5">
                      <div>
                        <h3 class="editorial-chapter-title">{item.title}</h3>
                        {item.description && <p class="editorial-chapter-abstract mt-3">{item.description}</p>}
                        {body.length > 0 && (
                          <div class="mt-4 space-y-4 text-[15px] leading-[1.85]">
                            {body.map((para, idx) => (
                              <p key={idx}>{para}</p>
                            ))}
                          </div>
                        )}
                      </div>
                      <aside class="editorial-chapter-notes" data-reveal="chapter-note">
                        {metrics.length > 0 && (
                          <dl class="space-y-3">
                            {metrics.slice(0, 6).map((metric, idx) => (
                              <div key={idx}>
                                <dt class="editorial-note-label">{metric.label}</dt>
                                <dd class="font-mono text-base font-bold">
                                  <span data-count-value aria-label={metric.value}>{metric.value}</span>
                                </dd>
                              </div>
                            ))}
                          </dl>
                        )}
                        <div class="mt-4 flex flex-col gap-2 text-sm">
                          {item.documentUrl && (
                            <SafeLink href={item.documentUrl} class="editorial-inline-link">
                              Document <ThemeIcon name="arrow-up-right" size={13} />
                            </SafeLink>
                          )}
                          {item.url && (
                            <SafeLink href={item.url} class="editorial-inline-link">
                              Source <ThemeIcon name="arrow-up-right" size={13} />
                            </SafeLink>
                          )}
                        </div>
                      </aside>
                    </div>
                    {gallery.length > 0 && (
                      <div class="editorial-gallery mt-6">
                        {gallery.map((media, idx) => (
                          <figure key={idx} data-reveal="chapter-figure" style={{ "--reveal-delay": `${Math.min(idx, 3) * 50}ms` } as CSSProperties}>
                            <FramedMedia
                              src={media.url}
                              alt={media.alt ?? item.title}
                              ratio="3 / 2"
                              slotLabel="Chapter figure"
                              caption={media.caption}
                              monogram={monogram}
                              accentColor={accent}
                            />
                            {media.caption && <figcaption class="mt-1 text-xs opacity-65">{media.caption}</figcaption>}
                          </figure>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {services.length > 0 && (
          <section id="services" data-section aria-labelledby="editorial-services-heading" class="editorial-section">
            <h2 id="editorial-services-heading" class="editorial-section-heading">
              {profile.services.titleOverride?.trim() || "Services"}
            </h2>
            <ol class="editorial-services mt-5">
              {services.map((item, i) => (
                <li key={item.id} data-reveal style={{ "--reveal-delay": `${i * 45}ms` } as CSSProperties}>
                  <span class="editorial-note-label">{String(i + 1).padStart(2, "0")}</span>
                  <span class="min-w-0 flex-1">
                    <span class="block font-serif text-xl font-semibold">{item.name}</span>
                    {item.description && <span class="mt-1 block text-sm leading-relaxed opacity-80">{item.description}</span>}
                  </span>
                  {item.meta && <span class="editorial-note-label whitespace-nowrap">{item.meta}</span>}
                </li>
              ))}
            </ol>
          </section>
        )}

        {testimonials.length > 0 && (
          <section id="testimonials" data-section aria-labelledby="editorial-testimonials-heading" class="editorial-section">
            <h2 id="editorial-testimonials-heading" class="editorial-section-heading">In their words</h2>
            <div class="mt-6 grid gap-6 md:grid-cols-2">
              {testimonials.map((item, i) => (
                <blockquote
                  key={i}
                  class="editorial-quote"
                  data-reveal="pull-quote"
                  style={{ "--reveal-delay": `${Math.min(i, 3) * 60}ms` } as CSSProperties}
                >
                  <div class="editorial-quote-portrait">
                    <FramedMedia
                      ratio="1 / 1"
                      slotLabel="Portrait"
                      monogram={initialsOf(item.author)}
                      accentColor={accent}
                    />
                  </div>
                  <div>
                    <p class="font-serif text-2xl leading-[1.25]">“{item.quote}”</p>
                    <footer class="mt-3 text-sm">
                      <span class="font-semibold">{item.author}</span>
                      {item.role && <span class="opacity-65"> · {item.role}</span>}
                    </footer>
                  </div>
                </blockquote>
              ))}
            </div>
          </section>
        )}

        {hasNotes && (
          <section id="credentials" data-section aria-labelledby="editorial-credentials-heading" class="editorial-section">
            <h2 id="editorial-credentials-heading" class="editorial-section-heading">
              {profile.credentials.titleOverride?.trim() || "Notes & bibliography"}
            </h2>
            {credentials.length > 0 && (
              <ol class="editorial-bibliography mt-5">
                {credentials.map((item, i) => (
                  <li key={item.id} data-reveal>
                    <span class="editorial-bib-index">[{i + 1}]</span>
                    <span>
                      <span class="font-semibold">{item.title}</span>
                      <span class="opacity-75"> — {item.organization}</span>
                      {item.period && <span class="font-mono text-xs opacity-60"> · {item.period}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {publications.length > 0 && (
              <div class="mt-6">
                <h3 class="editorial-note-label">Publications</h3>
                <ol class="editorial-bibliography mt-3">
                  {publications.map((pub, i) => (
                    <li key={i} data-reveal>
                      <span class="editorial-bib-index">[{credentials.length + i + 1}]</span>
                      <span>
                        <span class="font-semibold">{pub.title}</span>
                        {[pub.venue, pub.year].filter(Boolean).length > 0 && (
                          <span class="opacity-75"> — {[pub.venue, pub.year].filter(Boolean).join(", ")}</span>
                        )}
                        {pub.doi && <span class="font-mono text-xs opacity-60"> · DOI {pub.doi}</span>}
                        {pub.url && (
                          <>
                            {" · "}
                            <SafeLink href={pub.url} class="editorial-inline-link">Read</SafeLink>
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {faq.length > 0 && (
              <div class="mt-6">
                <h3 class="editorial-note-label">Questions</h3>
                <div class="mt-3 space-y-2">
                  {faq.map((entry, i) => (
                    <details key={i} class="editorial-details" data-reveal>
                      <summary><span class="font-semibold">{entry.question}</span></summary>
                      <p class="mt-2 text-sm leading-relaxed opacity-80">{entry.answer}</p>
                    </details>
                  ))}
                </div>
              </div>
            )}
            {profile.cvUrl && (
              <p class="mt-5">
                <SafeLink href={profile.cvUrl} class="editorial-inline-link">
                  Download CV <ThemeIcon name="arrow-up-right" size={14} />
                </SafeLink>
              </p>
            )}
          </section>
        )}

        <section id="inquiry" data-section aria-labelledby="editorial-inquiry-heading" class="editorial-inquiry editorial-section">
          <h2 id="editorial-inquiry-heading" class="editorial-section-heading">
            {inquiry?.heading?.trim() || profile.contact.ctaHeading?.trim() || "A closing note"}
          </h2>
          {inquiry?.intro?.trim() && <p class="mt-2 max-w-[58ch] text-[15px] leading-relaxed opacity-80">{inquiry.intro}</p>}
          {inquiryEnabled ? (
            <div class="mt-5" data-reveal>
              <InquiryForm
                profile={profile}
                appHost={appHost}
                portfolioId={portfolioId}
                portfolioSlug={portfolioSlug}
                state={inquiryFormState}
                idPrefix="editorial-inquiry"
              />
              <div class="mt-6 border-t border-[color:var(--line)] pt-4">
                <p class="editorial-note-label">Or write directly</p>
                <div class="mt-2 flex flex-wrap items-center gap-3">
                  <SafeLink href={actionHref} class="editorial-inline-link" ariaLabel={profile.contact.primaryAction.label}>
                    <ThemeIcon name={profile.contact.primaryAction.type} size={15} />
                    {profile.contact.primaryAction.label}
                  </SafeLink>
                  {profile.contact.links.map((link) => (
                    <SafeLink key={link.id} href={link.url} class="editorial-inline-link" ariaLabel={link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}>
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
                <p class="text-sm opacity-75">The inquiry form is closed right now. You can get in touch directly using the details below.</p>
              )}
              <div class="mt-3 flex flex-wrap items-center gap-3">
                <SafeLink href={actionHref} class="editorial-primary" ariaLabel={profile.contact.primaryAction.label}>
                  <ThemeIcon name={profile.contact.primaryAction.type} size={16} />
                  {profile.contact.primaryAction.label}
                </SafeLink>
                {profile.contact.links.map((link) => (
                  <SafeLink key={link.id} href={link.url} class="editorial-inline-link" ariaLabel={link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}>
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
  );
}

export default EditorialProfile;
