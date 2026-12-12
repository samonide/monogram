import { useEffect, useState } from "preact/hooks";
import {
  getSafeExternalHref,
  renderMonogramSvgString,
  STUDIO_FONT_PAIRINGS,
  type PortfolioWorkItem,
} from "../../schema/portfolio";
import type { StudioThemeRenderProps } from "./MonographTheme";

function AtelierPlate({
  src,
  alt,
  title,
  category,
  year,
  accent,
  aspectClass = "aspect-[4/3]",
}: {
  src?: string;
  alt: string;
  title: string;
  category: string;
  year: string;
  accent: string;
  aspectClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        class={`relative flex w-full flex-col justify-between overflow-hidden border border-[#1E1A16]/12 bg-[#EAE4D8] p-7 ${aspectClass}`}
      >
        <div class="flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-[#1E1A16]/55 studio-tabular">
          <span>{category}</span>
          <span>{year}</span>
        </div>
        <div class="max-w-[26ch]">
          <div class="mb-3 h-px w-10" style={{ backgroundColor: accent }} />
          <p
            class="text-[26px] italic leading-[1.18] tracking-[-0.02em] text-[#1E1A16]"
            style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
          >
            {title}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div class={`relative w-full overflow-hidden bg-[#E7E0D3] p-2.5 sm:p-3.5 ${aspectClass}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        class="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
      />
    </div>
  );
}

/**
 * Atelier (Pro — Aman × Hermès Quiet Luxury)
 * Warm travertine stone #F4F0E8, refined Cormorant Garamond serif hierarchy
 * paired with tiny tracked uppercase sans labels, generous museum whitespace,
 * sculptural framing for works, and an editorial full-bleed reading sheet.
 */
export function AtelierTheme({
  doc,
  viewportMode = "desktop",
  onSelectSection,
}: StudioThemeRenderProps) {
  const [readingWork, setReadingWork] = useState<PortfolioWorkItem | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [doc.identity.avatarUrl]);

  useEffect(() => {
    if (!readingWork) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setReadingWork(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [readingWork]);

  const fonts = STUDIO_FONT_PAIRINGS[doc.themeOptions.fontPairing] ?? STUDIO_FONT_PAIRINGS["aman-serif"];
  const serifFace = '"Cormorant Garamond", "Instrument Serif", Georgia, serif';
  const accent = doc.themeOptions.accentColor || "#7A583B";
  const isMobile = viewportMode === "mobile";
  const isDesktop = viewportMode === "desktop";

  const sectionSpace =
    doc.themeOptions.density === "compact"
      ? "py-12"
      : doc.themeOptions.density === "airy"
        ? "py-20"
        : "py-16";

  const orderedVisible = doc.sectionOrder.filter(
    (s) => s !== "identity" && doc.sectionVisibility[s] !== false,
  );

  const monogramSvg = renderMonogramSvgString(
    doc.identity.monogramConfig,
    accent,
    46,
  );

  return (
    <div
      class="relative min-h-full bg-[#F4F0E8] text-[#1E1A16]"
      style={{ fontFamily: fonts.bodyFont }}
      data-theme="atelier"
    >
      {/* Quiet Museum Masthead */}
      <header class="border-b border-[#1E1A16]/12">
        <div
          class={`mx-auto flex max-w-[1040px] items-center justify-between gap-3 ${
            isMobile ? "px-5 py-3.5" : "px-10 py-5"
          }`}
        >
          <div class="flex min-w-0 items-center gap-3">
            <div
              class="h-10 w-10 shrink-0"
              dangerouslySetInnerHTML={{ __html: monogramSvg }}
            />
            <span class="truncate whitespace-nowrap text-[10px] uppercase tracking-[0.16em] text-[#1E1A16]/65">
              {doc.identity.location}
            </span>
          </div>
          {!isMobile && (
            <span class="hidden shrink-0 whitespace-nowrap text-[10px] uppercase tracking-[0.16em] text-[#1E1A16]/55 sm:inline">
              {doc.slug}.monogram.cv
            </span>
          )}
        </div>
      </header>

      {/* Sculptural Opening Spread */}
      <section
        class={`mx-auto max-w-[1040px] border-b border-[#1E1A16]/12 ${isMobile ? "px-5 py-10" : "px-10 py-16"}`}
        onClick={() => onSelectSection?.("identity")}
      >
        <div
          class={`grid items-center gap-10 ${
            isDesktop ? "grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" : "grid-cols-1"
          }`}
        >
          <div>
            <p class="text-[10px] uppercase tracking-[0.16em]" style={{ color: accent }}>
              {doc.identity.availability}
            </p>
            <h1
              class="mt-4 text-[44px] font-normal leading-[1.03] tracking-[-0.025em] text-[#1E1A16] sm:text-[58px]"
              style={{ fontFamily: serifFace }}
            >
              {doc.identity.name}
            </h1>
            <p
              class="mt-3 text-[22px] italic leading-[1.3] text-[#1E1A16]/75"
              style={{ fontFamily: serifFace }}
            >
              {doc.identity.headline}
            </p>

            <div class="mt-8 max-w-[54ch] space-y-4 text-[14.5px] leading-[1.72] text-[#1E1A16]/75">
              {doc.identity.bio
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
            </div>

            {getSafeExternalHref(doc.contact.bookingUrl) && (
              <div class="mt-9">
                <a
                  href={getSafeExternalHref(doc.contact.bookingUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  class="studio-btn inline-flex items-center gap-3 border border-[#1E1A16] bg-[#1E1A16] px-6 py-3 text-[10px] uppercase tracking-[0.16em] text-[#F4F0E8] hover:bg-transparent hover:text-[#1E1A16]"
                >
                  <span>{doc.contact.bookingLabel || "Private Correspondence"}</span>
                  <span aria-hidden="true">→</span>
                </a>
              </div>
            )}
          </div>

          <div>
            {doc.identity.avatarUrl && !avatarFailed ? (
              <div class="bg-[#FAF7F2] p-3.5 shadow-[0_1px_0_rgba(30,26,22,0.08)]">
                <div class="aspect-[3/4] w-full overflow-hidden bg-[#E7E0D3]">
                  <img
                    src={doc.identity.avatarUrl}
                    alt={doc.identity.name}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    class="h-full w-full object-cover object-top"
                  />
                </div>
                <div class="mt-3 flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-[#1E1A16]/50">
                  <span>Portrait · {doc.identity.monogramConfig.initials}</span>
                  <span>{doc.identity.location}</span>
                </div>
              </div>
            ) : (
              <div class="flex aspect-[3/4] flex-col items-center justify-center border border-[#1E1A16]/12 bg-[#FAF7F2] p-10 text-center">
                <div
                  class="h-24 w-24"
                  dangerouslySetInnerHTML={{
                    __html: renderMonogramSvgString(
                      { ...doc.identity.monogramConfig, finish: "travertine" },
                      accent,
                      96,
                    ),
                  }}
                />
                <p
                  class="mt-6 text-[20px] italic text-[#1E1A16]/70"
                  style={{ fontFamily: serifFace }}
                >
                  {doc.identity.location}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Ordered Curated Chapters */}
      <main class={`mx-auto max-w-[1040px] ${isMobile ? "px-5" : "px-10"}`}>
        {orderedVisible.map((sectionId, idx) => {
          const roman = ["I", "II", "III", "IV", "V", "VI", "VII"][idx] ?? String(idx + 1);

          if (sectionId === "highlights") {
            return (
              <section
                key="highlights"
                class={`border-b border-[#1E1A16]/12 ${sectionSpace}`}
                onClick={() => onSelectSection?.("highlights")}
              >
                <div class={`grid gap-8 ${isMobile ? "grid-cols-2" : "grid-cols-4"}`}>
                  {doc.highlights.map((h) => (
                    <div key={h.id} class="border-t border-[#1E1A16]/20 pt-4">
                      <div
                        class="text-[36px] font-normal leading-none tracking-[-0.02em] text-[#1E1A16] studio-tabular"
                        style={{ fontFamily: serifFace }}
                      >
                        {h.value}
                      </div>
                      <div class="mt-2.5 text-[10px] uppercase tracking-[0.14em] text-[#1E1A16]/75">
                        {h.label}
                      </div>
                      {h.context && (
                        <div class="mt-1 text-[12px] leading-[1.5] text-[#1E1A16]/55">
                          {h.context}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (sectionId === "work") {
            return (
              <section key="work" class={`border-b border-[#1E1A16]/12 ${sectionSpace}`}>
                <button
                  type="button"
                  onClick={() => onSelectSection?.("work")}
                  class="text-left"
                >
                  <span class="text-[10px] uppercase tracking-[0.16em]" style={{ color: accent }}>
                    Chapter {roman} · Selected Works
                  </span>
                  <h2
                    class="mt-2 text-[34px] font-normal leading-[1.08] tracking-[-0.025em] text-[#1E1A16]"
                    style={{ fontFamily: serifFace }}
                  >
                    Monographs & Commissions
                  </h2>
                </button>

                <div class="mt-10 space-y-14">
                  {doc.work.map((work, wIdx) => {
                    const reverse = isDesktop && wIdx % 2 === 1;
                    return (
                      <article
                        key={work.id}
                        class={`group grid items-center gap-8 ${
                          isDesktop ? "grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" : "grid-cols-1"
                        }`}
                      >
                        <div class={reverse ? "order-2" : ""}>
                          <button
                            type="button"
                            onClick={() => setReadingWork(work)}
                            class="studio-btn block w-full text-left"
                          >
                            <AtelierPlate
                              src={work.coverUrl}
                              alt={work.title}
                              title={work.title}
                              category={work.category}
                              year={work.year}
                              accent={accent}
                            />
                          </button>
                        </div>

                        <div class={reverse ? "order-1" : ""}>
                          <div class="flex items-center gap-2 text-[10px] uppercase tracking-[0.15em] text-[#1E1A16]/55 studio-tabular">
                            <span>Plate {String(wIdx + 1).padStart(2, "0")}</span>
                            <span aria-hidden="true">·</span>
                            <span>{work.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{work.year}</span>
                          </div>
                          <h3
                            class="mt-3 text-[30px] font-normal leading-[1.12] tracking-[-0.02em] text-[#1E1A16]"
                            style={{ fontFamily: serifFace }}
                          >
                            {work.title}
                          </h3>
                          <p class="mt-3 text-[14px] leading-[1.7] text-[#1E1A16]/72">
                            {work.summary}
                          </p>
                          <button
                            type="button"
                            onClick={() => setReadingWork(work)}
                            class="studio-btn mt-5 inline-flex items-center gap-2 border-b border-[#1E1A16]/35 pb-1 text-[10px] uppercase tracking-[0.16em] text-[#1E1A16] hover:border-[#1E1A16]"
                          >
                            <span>Read Monograph</span>
                            <span aria-hidden="true">→</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          }

          if (sectionId === "services") {
            return (
              <section key="services" class={`border-b border-[#1E1A16]/12 ${sectionSpace}`}>
                <button
                  type="button"
                  onClick={() => onSelectSection?.("services")}
                  class="text-left"
                >
                  <span class="text-[10px] uppercase tracking-[0.16em]" style={{ color: accent }}>
                    Chapter {roman} · Practice
                  </span>
                  <h2
                    class="mt-2 text-[32px] font-normal tracking-[-0.025em] text-[#1E1A16]"
                    style={{ fontFamily: serifFace }}
                  >
                    Engagements & Scope
                  </h2>
                </button>
                <div class={`mt-9 grid gap-8 ${isMobile ? "grid-cols-1" : "grid-cols-2"}`}>
                  {doc.services.map((srv) => (
                    <div key={srv.id} class="border-t border-[#1E1A16]/15 pt-5">
                      <div class="text-[10px] uppercase tracking-[0.14em] text-[#1E1A16]/50">
                        {srv.cadence}
                      </div>
                      <h3
                        class="mt-2 text-[24px] font-normal leading-[1.2] text-[#1E1A16]"
                        style={{ fontFamily: serifFace }}
                      >
                        {srv.title}
                      </h3>
                      <p class="mt-2.5 text-[14px] leading-[1.7] text-[#1E1A16]/72">
                        {srv.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (sectionId === "credentials") {
            return (
              <section key="credentials" class={`border-b border-[#1E1A16]/12 ${sectionSpace}`}>
                <button
                  type="button"
                  onClick={() => onSelectSection?.("credentials")}
                  class="text-left"
                >
                  <span class="text-[10px] uppercase tracking-[0.16em]" style={{ color: accent }}>
                    Chapter {roman} · Provenance
                  </span>
                </button>
                <div class="mt-7 divide-y divide-[#1E1A16]/12 border-t border-[#1E1A16]/12">
                  {doc.credentials.map((cred) => (
                    <div
                      key={cred.id}
                      class="flex flex-wrap items-baseline justify-between gap-3 py-5"
                    >
                      <div>
                        <div
                          class="text-[22px] font-normal text-[#1E1A16]"
                          style={{ fontFamily: serifFace }}
                        >
                          {cred.title}
                        </div>
                        <div class="mt-1 text-[13px] text-[#1E1A16]/65">
                          {cred.institution}
                          {cred.detail ? ` — ${cred.detail}` : ""}
                        </div>
                      </div>
                      <span class="text-[10px] uppercase tracking-[0.14em] text-[#1E1A16]/55 studio-tabular">
                        {cred.period}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (sectionId === "testimonials" && doc.testimonials.length > 0) {
            return (
              <section key="testimonials" class={`border-b border-[#1E1A16]/12 ${sectionSpace}`}>
                <button
                  type="button"
                  onClick={() => onSelectSection?.("testimonials")}
                  class="text-left"
                >
                  <span class="text-[10px] uppercase tracking-[0.16em]" style={{ color: accent }}>
                    Chapter {roman} · Notes & Reflections
                  </span>
                </button>
                <div class="mt-8 space-y-10">
                  {doc.testimonials.map((t) => (
                    <figure key={t.id} class="max-w-[60ch]">
                      <blockquote
                        class="text-[26px] italic leading-[1.42] tracking-[-0.015em] text-[#1E1A16]"
                        style={{ fontFamily: serifFace }}
                      >
                        “{t.quote}”
                      </blockquote>
                      <figcaption class="mt-4 text-[10px] uppercase tracking-[0.16em] text-[#1E1A16]/60">
                        {t.author} · {t.role} · {t.organization}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            );
          }

          if (sectionId === "contact") {
            return (
              <section key="contact" class={sectionSpace}>
                <div class="flex flex-col items-start justify-between gap-8 sm:flex-row sm:items-end">
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectSection?.("contact")}
                      class="text-[10px] uppercase tracking-[0.16em]"
                      style={{ color: accent }}
                    >
                      Chapter {roman} · Correspondence
                    </button>
                    <a
                      href={`mailto:${doc.contact.email}`}
                      class="mt-3 block text-[30px] font-normal tracking-[-0.02em] text-[#1E1A16] underline decoration-[#1E1A16]/25 underline-offset-8 hover:decoration-[#1E1A16] sm:text-[38px]"
                      style={{ fontFamily: serifFace }}
                    >
                      {doc.contact.email}
                    </a>
                    {doc.contact.locationNote && (
                      <p class="mt-3 text-[13px] text-[#1E1A16]/60">
                        {doc.contact.locationNote}
                        {doc.contact.phone ? ` · ${doc.contact.phone}` : ""}
                      </p>
                    )}
                  </div>

                  <div class="flex flex-wrap gap-5">
                    {doc.contact.links.map((l) => {
                      const href = getSafeExternalHref(l.url);
                      return href ? (
                        <a
                          key={l.id}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          class="text-[10px] uppercase tracking-[0.16em] text-[#1E1A16]/70 underline decoration-[#1E1A16]/20 underline-offset-4 hover:text-[#1E1A16]"
                        >
                          {l.label}
                        </a>
                      ) : null;
                    })}
                  </div>
                </div>

                {!doc.themeOptions.hideFooterBadge && (
                  <footer class="mt-14 flex items-center justify-between border-t border-[#1E1A16]/12 pt-6 text-[10px] uppercase tracking-[0.16em] text-[#1E1A16]/45">
                    <span>Atelier Edition · monogram.cv</span>
                    <span class="studio-tabular">{doc.identity.name}</span>
                  </footer>
                )}
              </section>
            );
          }

          return null;
        })}
      </main>

      {/* Bespoke Editorial Full-Bleed Reading Sheet */}
      {readingWork && (
        <div
          class="fixed inset-0 z-50 overflow-y-auto bg-[#F4F0E8] text-[#1E1A16] studio-sheet-in"
          role="dialog"
          aria-modal="true"
          aria-label={`Monograph: ${readingWork.title}`}
        >
          <div class="sticky top-0 z-10 flex items-center justify-between border-b border-[#1E1A16]/12 bg-[#F4F0E8]/92 px-6 py-4 backdrop-blur-md sm:px-12">
            <div class="flex items-center gap-3 text-[10px] uppercase tracking-[0.16em] text-[#1E1A16]/60 studio-tabular">
              <span>{doc.identity.name}</span>
              <span aria-hidden="true">·</span>
              <span>{readingWork.category}</span>
              <span aria-hidden="true">·</span>
              <span>{readingWork.year}</span>
            </div>
            <button
              type="button"
              onClick={() => setReadingWork(null)}
              class="studio-btn border border-[#1E1A16]/25 px-4 py-1.5 text-[10px] uppercase tracking-[0.16em] text-[#1E1A16] hover:border-[#1E1A16]"
            >
              Return to Portfolio
            </button>
          </div>

          <article class="mx-auto max-w-[920px] px-6 py-12 sm:px-12 sm:py-16">
            <header class="mx-auto max-w-[680px] text-center">
              <div class="text-[10px] uppercase tracking-[0.18em]" style={{ color: accent }}>
                {readingWork.category} · {readingWork.year}
              </div>
              <h2
                class="mt-4 text-[40px] font-normal leading-[1.06] tracking-[-0.025em] text-[#1E1A16] sm:text-[56px]"
                style={{ fontFamily: serifFace }}
              >
                {readingWork.title}
              </h2>
              <p
                class="mt-5 text-[21px] italic leading-[1.45] text-[#1E1A16]/72"
                style={{ fontFamily: serifFace }}
              >
                {readingWork.summary}
              </p>
            </header>

            <div class="mt-12">
              <AtelierPlate
                src={readingWork.coverUrl}
                alt={readingWork.title}
                title={readingWork.title}
                category={readingWork.category}
                year={readingWork.year}
                accent={accent}
                aspectClass="aspect-[16/10]"
              />
            </div>

            {readingWork.metrics.length > 0 && (
              <div class="mt-10 grid grid-cols-3 gap-6 border-y border-[#1E1A16]/12 py-7 text-center">
                {readingWork.metrics.map((m, i) => (
                  <div key={i}>
                    <div
                      class="text-[30px] font-normal leading-none text-[#1E1A16] studio-tabular"
                      style={{ fontFamily: serifFace }}
                    >
                      {m.value}
                    </div>
                    <div class="mt-2 text-[10px] uppercase tracking-[0.15em] text-[#1E1A16]/55">
                      {m.label}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div class="mx-auto mt-12 max-w-[62ch] space-y-6 text-[16px] leading-[1.78] text-[#1E1A16]/82">
              {readingWork.caseStudyBody
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
            </div>

            {getSafeExternalHref(readingWork.link) && (
              <div class="mx-auto mt-12 max-w-[62ch] border-t border-[#1E1A16]/12 pt-8">
                <a
                  href={getSafeExternalHref(readingWork.link)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="studio-btn inline-flex items-center gap-3 border border-[#1E1A16] bg-[#1E1A16] px-6 py-3 text-[10px] uppercase tracking-[0.16em] text-[#F4F0E8] hover:bg-transparent hover:text-[#1E1A16]"
                >
                  <span>Explore Complete Archive</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            )}
          </article>
        </div>
      )}
    </div>
  );
}
