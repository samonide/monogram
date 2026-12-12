import { useEffect, useState } from "preact/hooks";
import {
  getSafeExternalHref,
  renderMonogramSvgString,
  STUDIO_FONT_PAIRINGS,
  type PortfolioWorkItem,
} from "../../schema/portfolio";
import type { StudioThemeRenderProps } from "./MonographTheme";

function BroadsheetPlate({
  src,
  alt,
  title,
  category,
  year,
  issueNum,
  accent,
  aspectClass = "aspect-[16/10]",
}: {
  src?: string;
  alt: string;
  title: string;
  category: string;
  year: string;
  issueNum: string;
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
        class={`relative flex w-full flex-col justify-between border border-[#141210]/20 bg-[#F2ECE0] p-6 ${aspectClass}`}
      >
        <div class="flex items-center justify-between border-b border-[#141210]/15 pb-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/55 studio-tabular">
          <span>Plate {issueNum}</span>
          <span>
            {category} · {year}
          </span>
        </div>
        <div class="my-auto py-4">
          <div class="mb-3 h-[1px] w-10" style={{ backgroundColor: accent }} />
          <p
            class="text-[28px] italic leading-[1.1] tracking-[-0.02em] text-[#141210]"
            style={{ fontFamily: '"Instrument Serif", "Cormorant Garamond", Georgia, serif' }}
          >
            {title}
          </p>
        </div>
        <div class="flex items-center justify-between border-t border-[#141210]/15 pt-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#141210]/45">
          <span>Archival Print Specimen</span>
          <span>Broadsheet Edition</span>
        </div>
      </div>
    );
  }

  return (
    <div class={`w-full overflow-hidden border border-[#141210]/15 bg-[#EAE3D5] ${aspectClass}`}>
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
 * THEME 4 — BROADSHEET (Pro)
 * New Yorker × Kinfolk Editorial Magazine:
 * Oversized high-contrast Instrument Serif masthead with issue/year metadata,
 * asymmetric editorial columns, classic typographic drop cap on biography,
 * italic pull-quote testimonials, ruled hairline dividers, and a multi-column
 * publication overlay spread.
 */
export function BroadsheetTheme({
  doc,
  viewportMode = "desktop",
  onSelectSection,
}: StudioThemeRenderProps) {
  const [spreadWork, setSpreadWork] = useState<PortfolioWorkItem | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [doc.identity.avatarUrl]);

  useEffect(() => {
    if (!spreadWork) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSpreadWork(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [spreadWork]);

  const fonts =
    STUDIO_FONT_PAIRINGS[doc.themeOptions.fontPairing] ??
    STUDIO_FONT_PAIRINGS["swiss-editorial"];
  const mastheadFace = '"Instrument Serif", "Cormorant Garamond", Georgia, serif';
  const accent = doc.themeOptions.accentColor || "#6B242B";
  const isMobile = viewportMode === "mobile";
  const isDesktop = viewportMode === "desktop";

  const padY =
    doc.themeOptions.density === "compact"
      ? "py-8"
      : doc.themeOptions.density === "airy"
        ? "py-14"
        : "py-11";

  const monogramSvg = renderMonogramSvgString(doc.identity.monogramConfig, accent, 44);

  const orderedVisible = doc.sectionOrder.filter(
    (s) => s !== "identity" && doc.sectionVisibility[s] !== false,
  );

  const bioParagraphs = doc.identity.bio.split(/\n{2,}/).filter(Boolean);
  const leadParagraph = bioParagraphs[0] ?? "";
  const leadFirstChar = leadParagraph.slice(0, 1);
  const leadRemainder = leadParagraph.slice(1);
  const followParagraphs = bioParagraphs.slice(1);

  const currentYear = new Date().getFullYear();

  const handleCopyEmail = () => {
    if (!doc.contact.email) return;
    navigator.clipboard?.writeText(doc.contact.email).catch(() => {});
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  return (
    <div
      class="relative min-h-full bg-[#FAF7F1] text-[#141210]"
      style={{ fontFamily: fonts.bodyFont }}
      data-theme="broadsheet"
    >
      {/* Editorial Issue Masthead */}
      <header class={`mx-auto max-w-[1080px] ${isMobile ? "px-5 pt-5" : "px-10 pt-8"}`}>
        {/* Running Publication Bar */}
        <div
          class="flex items-center justify-between gap-3 border-y border-[#141210]/25 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/65 studio-tabular"
          style={{ fontFamily: fonts.monoFont }}
        >
          <span class="truncate whitespace-nowrap">
            Vol. IV · Issue {currentYear}
          </span>
          {!isMobile && (
            <span class="hidden whitespace-nowrap sm:inline">
              {doc.identity.location}
            </span>
          )}
          <span class="shrink-0 whitespace-nowrap" style={{ color: accent }}>
            {doc.rolePreset} Dossier
          </span>
        </div>

        {/* Monumental Instrument Serif Masthead */}
        <div
          class={`border-b-2 border-[#141210] ${isMobile ? "py-6" : "py-8"} text-center`}
          onClick={() => onSelectSection?.("identity")}
        >
          <div class="mx-auto mb-3 flex items-center justify-center gap-3">
            <div class="h-px w-10 bg-[#141210]/20" aria-hidden="true" />
            <div
              class="h-10 w-10 shrink-0"
              dangerouslySetInnerHTML={{ __html: monogramSvg }}
            />
            <div class="h-px w-10 bg-[#141210]/20" aria-hidden="true" />
          </div>

          <h1
            class="mx-auto max-w-[16ch] text-[44px] font-normal leading-[0.95] tracking-[-0.03em] text-[#141210] sm:text-[74px]"
            style={{ fontFamily: mastheadFace, textWrap: "balance" }}
          >
            {doc.identity.name}
          </h1>

          <p
            class="mx-auto mt-3 max-w-[46ch] text-[20px] italic leading-[1.3] text-[#141210]/78 sm:text-[24px]"
            style={{ fontFamily: mastheadFace }}
          >
            {doc.identity.headline}
          </p>

          <div
            class="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/55"
            style={{ fontFamily: fonts.monoFont }}
          >
            <span>{doc.identity.availability}</span>
            {!isMobile && (
              <>
                <span aria-hidden="true">·</span>
                <span>{doc.slug}.monogram.cv</span>
              </>
            )}
          </div>
        </div>
        <div class="mt-[3px] h-px w-full bg-[#141210]/30" aria-hidden="true" />
      </header>

      {/* Lead Asymmetric Magazine Front Page (Identity + Portrait Plate) */}
      <main class={`mx-auto max-w-[1080px] ${isMobile ? "px-5" : "px-10"}`}>
        <section
          class={`border-b border-[#141210]/18 ${padY}`}
          onClick={() => onSelectSection?.("identity")}
        >
          <div
            class={`grid items-start gap-8 ${
              isDesktop ? "grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" : "grid-cols-1"
            }`}
          >
            {/* Left Editorial Essay Column with Classic Drop Cap */}
            <div class={isDesktop ? "border-r border-[#141210]/14 pr-8" : ""}>
              <div
                class="mb-4 font-mono text-[10px] uppercase tracking-[0.16em]"
                style={{ fontFamily: fonts.monoFont, color: accent }}
              >
                00 · Editorial Note & Practice
              </div>

              {leadParagraph && (
                <p class="text-[15.5px] leading-[1.74] text-[#141210]/88">
                  <span
                    class="float-left mr-3 mt-1 text-[58px] font-normal leading-[0.8] text-[#141210]"
                    style={{ fontFamily: mastheadFace }}
                  >
                    {leadFirstChar}
                  </span>
                  {leadRemainder}
                </p>
              )}

              {followParagraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  class="mt-4 text-[15px] leading-[1.74] text-[#141210]/76"
                >
                  {paragraph}
                </p>
              ))}

              <div class="mt-7 flex flex-wrap items-center gap-4 border-t border-[#141210]/14 pt-5">
                {getSafeExternalHref(doc.contact.bookingUrl) ? (
                  <a
                    href={getSafeExternalHref(doc.contact.bookingUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    class="studio-btn inline-flex items-center gap-3 bg-[#141210] px-5 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#FAF7F1] hover:opacity-90"
                  >
                    <span>{doc.contact.bookingLabel || "Direct Inquiry"}</span>
                    <span aria-hidden="true">→</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopyEmail();
                    }}
                    class="studio-btn inline-flex items-center gap-3 bg-[#141210] px-5 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#FAF7F1]"
                  >
                    <span>{copiedEmail ? "Address Copied" : "Copy Correspondence"}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                )}
                <span
                  class="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#141210]/55"
                  style={{ fontFamily: fonts.monoFont }}
                >
                  {doc.identity.location}
                </span>
              </div>
            </div>

            {/* Right Portrait Feature Plate */}
            <figure class="m-0">
              {doc.identity.avatarUrl && !avatarFailed ? (
                <div class="aspect-[4/5] w-full overflow-hidden border border-[#141210]/18 bg-[#EDE6D8] p-2">
                  <img
                    src={doc.identity.avatarUrl}
                    alt={doc.identity.name}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    class="h-full w-full object-cover object-top"
                  />
                </div>
              ) : (
                <div class="flex aspect-[4/5] w-full flex-col justify-between border border-[#141210]/18 bg-[#F2ECE0] p-7">
                  <div
                    class="flex items-center justify-between border-b border-[#141210]/15 pb-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/55"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    <span>Frontispiece</span>
                    <span>{currentYear}</span>
                  </div>
                  <div class="my-auto text-center">
                    <div
                      class="text-[84px] leading-none tracking-[-0.03em]"
                      style={{ fontFamily: mastheadFace, color: accent }}
                    >
                      {doc.identity.monogramConfig.initials}
                    </div>
                    <p
                      class="mt-3 text-[18px] italic text-[#141210]/70"
                      style={{ fontFamily: mastheadFace }}
                    >
                      {doc.identity.headline}
                    </p>
                  </div>
                  <div
                    class="border-t border-[#141210]/15 pt-3 text-center font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#141210]/50"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    {doc.identity.location}
                  </div>
                </div>
              )}
              <figcaption
                class="mt-2.5 flex items-baseline justify-between gap-2 text-[12px] italic text-[#141210]/60"
                style={{ fontFamily: mastheadFace }}
              >
                <span>Fig. 01 — {doc.identity.name}</span>
                <span
                  class="not-italic font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#141210]/45"
                  style={{ fontFamily: fonts.monoFont }}
                >
                  Portrait Plate
                </span>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Ordered Editorial Sections */}
        {orderedVisible.map((sectionId, idx) => {
          const secNum = String(idx + 1).padStart(2, "0");

          if (sectionId === "highlights") {
            return (
              <section
                key="highlights"
                class={`border-b border-[#141210]/18 ${padY}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSection?.("highlights")}
                  class="mb-6 flex w-full items-center justify-between text-left"
                >
                  <span
                    class="font-mono text-[10px] uppercase tracking-[0.16em]"
                    style={{ fontFamily: fonts.monoFont, color: accent }}
                  >
                    {secNum} · By The Numbers
                  </span>
                  <span
                    class="font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/45 studio-tabular"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    Verified Record
                  </span>
                </button>

                <div
                  class={`grid border-y border-[#141210]/18 ${
                    isMobile
                      ? "grid-cols-2 divide-y divide-[#141210]/14"
                      : "grid-cols-4 divide-x divide-[#141210]/14"
                  }`}
                >
                  {doc.highlights.map((item) => (
                    <div key={item.id} class="px-4 py-5 first:pl-1">
                      <div
                        class="text-[36px] leading-none tracking-[-0.025em] text-[#141210] studio-tabular"
                        style={{ fontFamily: mastheadFace }}
                      >
                        {item.value}
                      </div>
                      <div class="mt-2 text-[12px] font-medium text-[#141210]">
                        {item.label}
                      </div>
                      {item.context && (
                        <div class="mt-1 text-[11px] leading-[1.45] text-[#141210]/55">
                          {item.context}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (sectionId === "work") {
            const leadWork = doc.work[0];
            const secondaryWorks = doc.work.slice(1);
            return (
              <section key="work" class={`border-b border-[#141210]/18 ${padY}`}>
                <div class="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[#141210]/14 pb-4">
                  <button
                    type="button"
                    onClick={() => onSelectSection?.("work")}
                    class="text-left"
                  >
                    <span
                      class="block font-mono text-[10px] uppercase tracking-[0.16em]"
                      style={{ fontFamily: fonts.monoFont, color: accent }}
                    >
                      {secNum} · Feature Monographs
                    </span>
                    <h2
                      class="mt-1.5 text-[34px] font-normal leading-[1.04] tracking-[-0.025em] text-[#141210]"
                      style={{ fontFamily: mastheadFace }}
                    >
                      Selected Works & Publications
                    </h2>
                  </button>
                  <span
                    class="font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/45"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    Select any piece for full spread
                  </span>
                </div>

                {/* Tier 1: Lead Cover Story */}
                {leadWork && (
                  <article class="group pb-8">
                    <div
                      class={`grid items-center gap-7 ${
                        isDesktop
                          ? "grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
                          : "grid-cols-1"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSpreadWork(leadWork)}
                        class="studio-btn block w-full text-left"
                      >
                        <BroadsheetPlate
                          src={leadWork.coverUrl}
                          alt={leadWork.title}
                          title={leadWork.title}
                          category={leadWork.category}
                          year={leadWork.year}
                          issueNum="01"
                          accent={accent}
                          aspectClass="aspect-[16/10]"
                        />
                      </button>

                      <div>
                        <div
                          class="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/55 studio-tabular"
                          style={{ fontFamily: fonts.monoFont }}
                        >
                          <span style={{ color: accent }}>Cover Feature</span>
                          <span aria-hidden="true">·</span>
                          <span>{leadWork.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{leadWork.year}</span>
                        </div>

                        <h3
                          class="mt-3 text-[32px] font-normal leading-[1.08] tracking-[-0.02em] text-[#141210]"
                          style={{ fontFamily: mastheadFace }}
                        >
                          <button
                            type="button"
                            onClick={() => setSpreadWork(leadWork)}
                            class="text-left underline-offset-4 hover:underline"
                          >
                            {leadWork.title}
                          </button>
                        </h3>

                        <p class="mt-3 text-[14.5px] leading-[1.68] text-[#141210]/74">
                          {leadWork.summary}
                        </p>

                        {leadWork.metrics.length > 0 && (
                          <div class="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-y border-[#141210]/14 py-3 studio-tabular">
                            {leadWork.metrics.slice(0, 3).map((m, mi) => (
                              <div key={mi}>
                                <span
                                  class="block text-[18px] leading-none text-[#141210]"
                                  style={{ fontFamily: mastheadFace }}
                                >
                                  {m.value}
                                </span>
                                <span
                                  class="mt-1 block font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#141210]/50"
                                  style={{ fontFamily: fonts.monoFont }}
                                >
                                  {m.label}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => setSpreadWork(leadWork)}
                          class="studio-btn mt-5 inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#141210] underline decoration-[#141210]/35 underline-offset-4 hover:decoration-[#141210]"
                          style={{ fontFamily: fonts.monoFont }}
                        >
                          <span>Open Publication Spread</span>
                          <span aria-hidden="true">→</span>
                        </button>
                      </div>
                    </div>
                  </article>
                )}

                {/* Tier 2: Secondary Ruled Editorial Columns */}
                {secondaryWorks.length > 0 && (
                  <div
                    class={`grid border-t border-[#141210]/18 pt-7 ${
                      isMobile
                        ? "grid-cols-1 divide-y divide-[#141210]/14"
                        : "grid-cols-2 divide-x divide-[#141210]/14"
                    }`}
                  >
                    {secondaryWorks.map((work, wi) => (
                      <article
                        key={work.id}
                        class={`group flex flex-col justify-between ${
                          isMobile
                            ? "py-6 first:pt-0 last:pb-0"
                            : wi % 2 === 0
                              ? "pr-7"
                              : "pl-7"
                        }`}
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => setSpreadWork(work)}
                            class="studio-btn block w-full text-left"
                          >
                            <BroadsheetPlate
                              src={work.coverUrl}
                              alt={work.title}
                              title={work.title}
                              category={work.category}
                              year={work.year}
                              issueNum={String(wi + 2).padStart(2, "0")}
                              accent={accent}
                              aspectClass="aspect-[16/10]"
                            />
                          </button>

                          <div
                            class="mt-4 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/55 studio-tabular"
                            style={{ fontFamily: fonts.monoFont }}
                          >
                            <span>{String(wi + 2).padStart(2, "0")}</span>
                            <span aria-hidden="true">·</span>
                            <span>{work.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{work.year}</span>
                          </div>

                          <h3
                            class="mt-2 text-[25px] font-normal leading-[1.12] tracking-[-0.02em] text-[#141210]"
                            style={{ fontFamily: mastheadFace }}
                          >
                            <button
                              type="button"
                              onClick={() => setSpreadWork(work)}
                              class="text-left underline-offset-4 hover:underline"
                            >
                              {work.title}
                            </button>
                          </h3>

                          <p class="mt-2.5 text-[14px] leading-[1.66] text-[#141210]/72">
                            {work.summary}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSpreadWork(work)}
                          class="studio-btn mt-4 self-start font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/75 underline decoration-[#141210]/25 underline-offset-4 hover:text-[#141210]"
                          style={{ fontFamily: fonts.monoFont }}
                        >
                          Read Spread →
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            );
          }

          if (sectionId === "testimonials" && doc.testimonials.length > 0) {
            return (
              <section
                key="testimonials"
                class={`border-b border-[#141210]/18 ${padY}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSection?.("testimonials")}
                  class="mb-7 block font-mono text-[10px] uppercase tracking-[0.16em]"
                  style={{ fontFamily: fonts.monoFont, color: accent }}
                >
                  {secNum} · Critical Endorsements
                </button>

                <div class="space-y-9">
                  {doc.testimonials.map((t) => (
                    <figure
                      key={t.id}
                      class="m-0 border-y border-[#141210]/16 py-7 text-center"
                    >
                      <blockquote
                        class="mx-auto max-w-[34ch] text-[25px] italic leading-[1.34] tracking-[-0.015em] text-[#141210] sm:text-[31px]"
                        style={{ fontFamily: mastheadFace }}
                      >
                        “{t.quote}”
                      </blockquote>
                      <figcaption
                        class="mt-4 font-mono text-[10px] uppercase tracking-[0.15em] text-[#141210]/60"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        — {t.author} · {t.role}, {t.organization}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            );
          }

          if (sectionId === "services") {
            return (
              <section
                key="services"
                class={`border-b border-[#141210]/18 ${padY}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSection?.("services")}
                  class="mb-6 block font-mono text-[10px] uppercase tracking-[0.16em]"
                  style={{ fontFamily: fonts.monoFont, color: accent }}
                >
                  {secNum} · Practice & Advisory Directory
                </button>

                <div
                  class={`grid gap-7 ${
                    isDesktop ? "grid-cols-3 divide-x divide-[#141210]/14" : "grid-cols-1 divide-y divide-[#141210]/14"
                  }`}
                >
                  {doc.services.map((srv, si) => (
                    <div
                      key={srv.id}
                      class={
                        isDesktop
                          ? si === 0
                            ? "pr-5"
                            : "pl-6 pr-3"
                          : "pt-5 first:pt-0"
                      }
                    >
                      <div
                        class="font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/50"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        {srv.cadence}
                      </div>
                      <h3
                        class="mt-2 text-[22px] font-normal leading-[1.18] text-[#141210]"
                        style={{ fontFamily: mastheadFace }}
                      >
                        {srv.title}
                      </h3>
                      <p class="mt-2.5 text-[13.5px] leading-[1.68] text-[#141210]/72">
                        {srv.description}
                      </p>
                      {srv.feeHint && (
                        <div
                          class="mt-3 font-mono text-[10px] uppercase tracking-[0.12em]"
                          style={{ fontFamily: fonts.monoFont, color: accent }}
                        >
                          {srv.feeHint}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (sectionId === "credentials") {
            return (
              <section
                key="credentials"
                class={`border-b border-[#141210]/18 ${padY}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSection?.("credentials")}
                  class="mb-6 block font-mono text-[10px] uppercase tracking-[0.16em]"
                  style={{ fontFamily: fonts.monoFont, color: accent }}
                >
                  {secNum} · Appointments & Record
                </button>

                <div class="divide-y divide-[#141210]/14 border-y border-[#141210]/18">
                  {doc.credentials.map((cred) => (
                    <div
                      key={cred.id}
                      class={`grid gap-2 py-4 ${
                        isMobile
                          ? "grid-cols-1"
                          : "grid-cols-[140px_minmax(0,1fr)] items-baseline gap-6"
                      }`}
                    >
                      <span
                        class="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#141210]/55 studio-tabular"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        {cred.period}
                      </span>
                      <div>
                        <div
                          class="text-[20px] leading-[1.2] text-[#141210]"
                          style={{ fontFamily: mastheadFace }}
                        >
                          {cred.title}
                        </div>
                        <div class="mt-1 text-[13px] text-[#141210]/68">
                          {cred.institution}
                          {cred.detail ? ` — ${cred.detail}` : ""}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (sectionId === "contact") {
            return (
              <section key="contact" class={padY}>
                <button
                  type="button"
                  onClick={() => onSelectSection?.("contact")}
                  class="mb-6 block font-mono text-[10px] uppercase tracking-[0.16em]"
                  style={{ fontFamily: fonts.monoFont, color: accent }}
                >
                  {secNum} · Colophon & Correspondence
                </button>

                <div
                  class={`grid gap-8 border-t-2 border-[#141210] pt-7 ${
                    isMobile ? "grid-cols-1" : "grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"
                  }`}
                >
                  <div>
                    <a
                      href={`mailto:${doc.contact.email}`}
                      class="block text-[28px] leading-tight tracking-[-0.02em] text-[#141210] underline decoration-[#141210]/30 underline-offset-4 hover:decoration-[#141210]"
                      style={{ fontFamily: mastheadFace }}
                    >
                      {doc.contact.email}
                    </a>
                    {doc.contact.phone && (
                      <div
                        class="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-[#141210]/65 studio-tabular"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        {doc.contact.phone}
                      </div>
                    )}
                    {doc.contact.locationNote && (
                      <div class="mt-1.5 text-[13px] text-[#141210]/60">
                        {doc.contact.locationNote}
                      </div>
                    )}
                  </div>

                  <div class="space-y-2.5">
                    {doc.contact.links.map((link) => {
                      const href = getSafeExternalHref(link.url);
                      if (!href) return null;
                      return (
                        <a
                          key={link.id}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          class="flex items-center justify-between border-b border-[#141210]/14 pb-2 text-[13px] text-[#141210]/80 hover:text-[#141210]"
                        >
                          <span>{link.label}</span>
                          <span aria-hidden="true">↗</span>
                        </a>
                      );
                    })}
                  </div>
                </div>

                {!doc.themeOptions.hideFooterBadge && (
                  <div
                    class="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-[#141210]/14 pt-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/45"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    <span>Set in Broadsheet · monogram.cv</span>
                    <span>
                      © {currentYear} {doc.identity.name}
                    </span>
                  </div>
                )}
              </section>
            );
          }

          return null;
        })}
      </main>

      {/* Bespoke Multi-Column Editorial Publication Spread Overlay */}
      {spreadWork && (
        <div
          class="fixed inset-0 z-50 overflow-y-auto bg-[#FAF7F1] text-[#141210] studio-sheet-in"
          role="dialog"
          aria-modal="true"
          aria-label={`Publication spread: ${spreadWork.title}`}
        >
          <div class="sticky top-0 z-10 border-b border-[#141210]/18 bg-[#FAF7F1]/95 backdrop-blur-sm">
            <div class="mx-auto flex max-w-[1040px] items-center justify-between gap-4 px-6 py-3.5 sm:px-10">
              <span
                class="truncate font-mono text-[10px] uppercase tracking-[0.15em] text-[#141210]/60 studio-tabular"
                style={{ fontFamily: fonts.monoFont }}
              >
                {doc.identity.name} · {spreadWork.category} · {spreadWork.year}
              </span>
              <button
                type="button"
                onClick={() => setSpreadWork(null)}
                class="studio-btn shrink-0 border border-[#141210]/25 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210] hover:bg-[#141210] hover:text-[#FAF7F1]"
                style={{ fontFamily: fonts.monoFont }}
              >
                Close Spread [Esc]
              </button>
            </div>
          </div>

          <article class="mx-auto max-w-[960px] px-6 py-10 sm:px-10 sm:py-14">
            <div class="border-b-2 border-[#141210] pb-7 text-center">
              <div
                class="font-mono text-[10px] uppercase tracking-[0.16em]"
                style={{ fontFamily: fonts.monoFont, color: accent }}
              >
                Feature Monograph · {spreadWork.year}
              </div>
              <h2
                class="mx-auto mt-3 max-w-[18ch] text-[40px] font-normal leading-[1.03] tracking-[-0.025em] text-[#141210] sm:text-[58px]"
                style={{ fontFamily: mastheadFace, textWrap: "balance" }}
              >
                {spreadWork.title}
              </h2>
              <p
                class="mx-auto mt-4 max-w-[48ch] text-[20px] italic leading-[1.38] text-[#141210]/72"
                style={{ fontFamily: mastheadFace }}
              >
                {spreadWork.summary}
              </p>
            </div>

            <div class="mt-8">
              <BroadsheetPlate
                src={spreadWork.coverUrl}
                alt={spreadWork.title}
                title={spreadWork.title}
                category={spreadWork.category}
                year={spreadWork.year}
                issueNum="01"
                accent={accent}
                aspectClass="aspect-[16/9]"
              />
            </div>

            {spreadWork.metrics.length > 0 && (
              <div class="mt-8 grid grid-cols-1 divide-y divide-[#141210]/15 border-y border-[#141210]/18 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {spreadWork.metrics.map((m, idx) => (
                  <div key={idx} class="px-5 py-4 text-center studio-tabular">
                    <div
                      class="text-[32px] leading-none text-[#141210]"
                      style={{ fontFamily: mastheadFace }}
                    >
                      {m.value}
                    </div>
                    <div
                      class="mt-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141210]/55"
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      {m.label}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Multi-Column Newspaper Body Spread */}
            <div class="mt-10 md:columns-2 md:gap-10">
              {spreadWork.caseStudyBody
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((para, idx) => (
                  <p
                    key={idx}
                    class="mb-5 break-inside-avoid text-[15px] leading-[1.78] text-[#141210]/84"
                  >
                    {idx === 0 ? (
                      <>
                        <span
                          class="float-left mr-2.5 mt-1 text-[48px] leading-[0.82] text-[#141210]"
                          style={{ fontFamily: mastheadFace }}
                        >
                          {para.slice(0, 1)}
                        </span>
                        {para.slice(1)}
                      </>
                    ) : (
                      para
                    )}
                  </p>
                ))}
            </div>

            {getSafeExternalHref(spreadWork.link) && (
              <div class="mt-10 border-t border-[#141210]/18 pt-6 text-center">
                <a
                  href={getSafeExternalHref(spreadWork.link)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="studio-btn inline-flex items-center gap-2 bg-[#141210] px-6 py-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#FAF7F1]"
                >
                  <span>Inspect Published Reference</span>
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
