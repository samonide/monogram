import { useEffect, useState } from "preact/hooks";
import {
  getSafeExternalHref,
  renderMonogramSvgString,
  STUDIO_FONT_PAIRINGS,
  type PortfolioWorkItem,
} from "../../schema/portfolio";
import type { StudioThemeRenderProps } from "./MonographTheme";

type ArchivalTabId = "dossier" | "works" | "practice" | "correspondence";

const ARCHIVAL_TABS: { id: ArchivalTabId; code: string; label: string }[] = [
  { id: "dossier", code: "01", label: "Dossier" },
  { id: "works", code: "02", label: "Selected Works" },
  { id: "practice", code: "03", label: "Practice & Credentials" },
  { id: "correspondence", code: "04", label: "Correspondence" },
];

function ArchivalSpecimenPlate({
  src,
  alt,
  title,
  category,
  year,
  exhibitCode,
  accent,
  aspectClass = "aspect-[16/10]",
}: {
  src?: string;
  alt: string;
  title: string;
  category: string;
  year: string;
  exhibitCode: string;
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
        class={`relative flex w-full flex-col justify-between border border-[#1D1B18]/20 bg-[#EAE3D4] p-6 ${aspectClass}`}
      >
        <div class="flex items-center justify-between border-b border-[#1D1B18]/14 pb-2 font-mono text-[10px] uppercase tracking-[0.15em] text-[#1D1B18]/55 studio-tabular">
          <span>Exhibit {exhibitCode}</span>
          <span>{year}</span>
        </div>
        <div class="my-auto py-3">
          <div class="mb-2.5 h-[1px] w-8" style={{ backgroundColor: accent }} />
          <p
            class="text-[24px] leading-[1.15] tracking-[-0.02em] text-[#1D1B18]"
            style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
          >
            {title}
          </p>
        </div>
        <div class="border-t border-[#1D1B18]/14 pt-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#1D1B18]/50">
          {category} · Cotton Paper Filing
        </div>
      </div>
    );
  }

  return (
    <div class={`w-full overflow-hidden border border-[#1D1B18]/20 bg-[#E6DFCE] p-1.5 ${aspectClass}`}>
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
 * THEME 6 — ARCHIVAL (Pro)
 * Embossed Stationery & Dossier:
 * Fine warm cotton paper (#F2EDE2) with subtle procedural SVG paper-fiber
 * grain, prominent stamped geometric monogram seal header, tactile folder-tab
 * navigation (01 Dossier, 02 Selected Works, 03 Practice & Credentials,
 * 04 Correspondence), crisp letterpress borders, and a refined print-ready
 * correspondence card.
 */
export function ArchivalTheme({
  doc,
  viewportMode = "desktop",
  onSelectSection,
}: StudioThemeRenderProps) {
  const [activeTab, setActiveTab] = useState<ArchivalTabId>("dossier");
  const [openExhibit, setOpenExhibit] = useState<PortfolioWorkItem | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [doc.identity.avatarUrl]);

  useEffect(() => {
    if (!openExhibit) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenExhibit(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openExhibit]);

  const fonts =
    STUDIO_FONT_PAIRINGS[doc.themeOptions.fontPairing] ??
    STUDIO_FONT_PAIRINGS["aman-serif"];
  const serifFace = '"Cormorant Garamond", "Instrument Serif", Georgia, serif';
  const accent = doc.themeOptions.accentColor || "#1F3A34";
  const isMobile = viewportMode === "mobile";
  const isDesktop = viewportMode === "desktop";

  const sealSvg = renderMonogramSvgString(doc.identity.monogramConfig, accent, 48);
  const cardSealSvg = renderMonogramSvgString(doc.identity.monogramConfig, accent, 44);
  const currentYear = new Date().getFullYear();

  const handleCopyContactCard = () => {
    const summary = [
      doc.identity.name,
      doc.identity.headline,
      doc.identity.location,
      doc.contact.email,
      doc.contact.phone,
      `https://${doc.slug}.monogram.cv`,
    ]
      .filter(Boolean)
      .join("\n");
    navigator.clipboard?.writeText(summary).catch(() => {});
    setCopiedCard(true);
    window.setTimeout(() => setCopiedCard(false), 2000);
  };

  return (
    <div
      class="relative min-h-full overflow-x-hidden bg-[#F2EDE2] text-[#1D1B18]"
      style={{ fontFamily: fonts.bodyFont }}
      data-theme="archival"
    >
      {/* Procedural Cotton Paper Fiber Grain Overlay */}
      <svg
        aria-hidden="true"
        class="pointer-events-none fixed inset-0 h-full w-full opacity-[0.045] mix-blend-multiply"
      >
        <filter id="archival-cotton-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves={3}
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#archival-cotton-grain)" />
      </svg>

      <div class={`relative mx-auto max-w-[960px] ${isMobile ? "px-4 py-6" : "px-10 py-10"}`}>
        {/* Outer Embossed Letterpress Stationery Sheet */}
        <div class="border border-[#1D1B18]/22 bg-[#F2EDE2] p-1.5">
          <div class="border border-[#1D1B18]/12 bg-[#F2EDE2]">
            {/* Stamped Geometric Monogram Seal Letterhead */}
            <header
              class={`border-b border-[#1D1B18]/16 text-center ${
                isMobile ? "px-5 py-7" : "px-10 py-10"
              }`}
              onClick={() => onSelectSection?.("identity")}
            >
              <div
                class="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1D1B18]/50 studio-tabular"
                style={{ fontFamily: fonts.monoFont }}
              >
                Dossier No. {currentYear}-{doc.identity.monogramConfig.initials} · Personal Record
              </div>

              {/* Embossed Concentric Seal Ring */}
              <div class="mx-auto mt-5 flex h-[90px] w-[90px] items-center justify-center rounded-full border border-[#1D1B18]/18 bg-[#EAE3D4]/80 p-1.5 shadow-[inset_0_1px_2px_rgba(255,255,255,0.75),inset_0_-1px_2px_rgba(29,27,24,0.1)]">
                <div class="flex h-full w-full items-center justify-center rounded-full border border-[#1D1B18]/12">
                  <div
                    class="h-[48px] w-[48px]"
                    dangerouslySetInnerHTML={{ __html: sealSvg }}
                  />
                </div>
              </div>

              <h1
                class="mt-5 text-[38px] font-normal leading-[1.06] tracking-[-0.025em] text-[#1D1B18] sm:text-[52px]"
                style={{ fontFamily: serifFace, textWrap: "balance" }}
              >
                {doc.identity.name}
              </h1>

              <p
                class="mx-auto mt-2 max-w-[44ch] text-[19px] italic leading-[1.35] text-[#1D1B18]/75 sm:text-[21px]"
                style={{ fontFamily: serifFace }}
              >
                {doc.identity.headline}
              </p>

              <div
                class="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1D1B18]/55"
                style={{ fontFamily: fonts.monoFont }}
              >
                <span>{doc.identity.location}</span>
                <span aria-hidden="true">·</span>
                <span style={{ color: accent }}>{doc.identity.availability}</span>
              </div>
            </header>

            {/* Tactile Archival Folder-Tab Navigation */}
            <nav
              aria-label="Archival dossier folders"
              class="bg-[#E6DFCE]/85 px-3 pt-3 sm:px-6"
            >
              <div
                role="tablist"
                class="flex flex-wrap items-end gap-1.5 border-b border-[#1D1B18]/18"
              >
                {ARCHIVAL_TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      class={`studio-btn relative whitespace-nowrap rounded-t-[3px] border px-3.5 py-2.5 text-left font-mono text-[10px] uppercase tracking-[0.13em] transition-colors studio-tabular ${
                        active
                          ? "-mb-px border-[#1D1B18]/22 border-b-[#F2EDE2] bg-[#F2EDE2] font-semibold text-[#1D1B18]"
                          : "border-transparent bg-[#DFD7C4]/75 text-[#1D1B18]/60 hover:bg-[#EAE3D4] hover:text-[#1D1B18]"
                      }`}
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      <span
                        class="mr-1.5"
                        style={{ color: active ? accent : undefined }}
                      >
                        {tab.code}
                      </span>
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* Active Folder Body */}
            <main class={isMobile ? "px-5 py-7" : "px-10 py-10"}>
              {/* TAB 01: DOSSIER (Statement, Portrait, Highlights, Endorsements) */}
              {activeTab === "dossier" && (
                <div class="space-y-10">
                  <div
                    class={`grid items-start gap-8 ${
                      isDesktop
                        ? "grid-cols-[minmax(0,1.4fr)_minmax(0,0.85fr)]"
                        : "grid-cols-1"
                    }`}
                  >
                    <div onClick={() => onSelectSection?.("identity")}>
                      <div
                        class="font-mono text-[10px] uppercase tracking-[0.16em]"
                        style={{ fontFamily: fonts.monoFont, color: accent }}
                      >
                        File 01.A · Practice Statement
                      </div>
                      <div class="mt-4 space-y-4 text-[15px] leading-[1.76] text-[#1D1B18]/84">
                        {doc.identity.bio
                          .split(/\n{2,}/)
                          .filter(Boolean)
                          .map((para, i) => (
                            <p key={i}>{para}</p>
                          ))}
                      </div>
                    </div>

                    {/* Framed Archival Portrait */}
                    <div class="border border-[#1D1B18]/16 bg-[#EAE3D4] p-2.5">
                      {doc.identity.avatarUrl && !avatarFailed ? (
                        <div class="aspect-[4/5] w-full overflow-hidden border border-[#1D1B18]/12 bg-[#DFD7C4]">
                          <img
                            src={doc.identity.avatarUrl}
                            alt={doc.identity.name}
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarFailed(true)}
                            class="h-full w-full object-cover object-top"
                          />
                        </div>
                      ) : (
                        <div class="flex aspect-[4/5] w-full flex-col justify-between border border-[#1D1B18]/12 bg-[#F2EDE2] p-5 text-center">
                          <span
                            class="font-mono text-[9.5px] uppercase tracking-[0.15em] text-[#1D1B18]/50"
                            style={{ fontFamily: fonts.monoFont }}
                          >
                            Identity Plate
                          </span>
                          <span
                            class="text-[64px] leading-none"
                            style={{ fontFamily: serifFace, color: accent }}
                          >
                            {doc.identity.monogramConfig.initials}
                          </span>
                          <span
                            class="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#1D1B18]/55"
                            style={{ fontFamily: fonts.monoFont }}
                          >
                            {doc.identity.location}
                          </span>
                        </div>
                      )}
                      <div
                        class="mt-2.5 flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#1D1B18]/55"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        <span>Ref. {doc.identity.monogramConfig.initials}</span>
                        <span>{currentYear}</span>
                      </div>
                    </div>
                  </div>

                  {/* Key Quantitative Benchmarks Ledger */}
                  {doc.sectionVisibility.highlights !== false && doc.highlights.length > 0 && (
                    <section class="border-t border-[#1D1B18]/16 pt-8">
                      <button
                        type="button"
                        onClick={() => onSelectSection?.("highlights")}
                        class="font-mono text-[10px] uppercase tracking-[0.16em]"
                        style={{ fontFamily: fonts.monoFont, color: accent }}
                      >
                        File 01.B · Recorded Benchmarks
                      </button>

                      <div
                        class={`mt-4 grid border border-[#1D1B18]/16 bg-[#EAE3D4]/45 ${
                          isMobile
                            ? "grid-cols-2 divide-y divide-[#1D1B18]/14"
                            : "grid-cols-4 divide-x divide-[#1D1B18]/14"
                        }`}
                      >
                        {doc.highlights.map((h) => (
                          <div key={h.id} class="p-4 studio-tabular">
                            <div
                              class="text-[30px] leading-none text-[#1D1B18]"
                              style={{ fontFamily: serifFace }}
                            >
                              {h.value}
                            </div>
                            <div class="mt-2 text-[12px] font-medium text-[#1D1B18]">
                              {h.label}
                            </div>
                            {h.context && (
                              <div class="mt-1 text-[11px] text-[#1D1B18]/58">
                                {h.context}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Attributed Peer Endorsements */}
                  {doc.sectionVisibility.testimonials !== false &&
                    doc.testimonials.length > 0 && (
                      <section class="border-t border-[#1D1B18]/16 pt-8">
                        <button
                          type="button"
                          onClick={() => onSelectSection?.("testimonials")}
                          class="font-mono text-[10px] uppercase tracking-[0.16em]"
                          style={{ fontFamily: fonts.monoFont, color: accent }}
                        >
                          File 01.C · Letters of Reference
                        </button>

                        <div class="mt-5 space-y-6">
                          {doc.testimonials.map((t) => (
                            <figure
                              key={t.id}
                              class="m-0 border border-[#1D1B18]/14 bg-[#EAE3D4]/35 p-6"
                            >
                              <blockquote
                                class="text-[21px] italic leading-[1.45] text-[#1D1B18]"
                                style={{ fontFamily: serifFace }}
                              >
                                “{t.quote}”
                              </blockquote>
                              <figcaption
                                class="mt-3.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1D1B18]/60"
                                style={{ fontFamily: fonts.monoFont }}
                              >
                                {t.author} · {t.role}, {t.organization}
                              </figcaption>
                            </figure>
                          ))}
                        </div>
                      </section>
                    )}
                </div>
              )}

              {/* TAB 02: SELECTED WORKS (Archival Exhibits) */}
              {activeTab === "works" && (
                <div class="space-y-7">
                  <div class="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#1D1B18]/16 pb-4">
                    <button
                      type="button"
                      onClick={() => onSelectSection?.("work")}
                      class="text-left"
                    >
                      <span
                        class="block font-mono text-[10px] uppercase tracking-[0.16em]"
                        style={{ fontFamily: fonts.monoFont, color: accent }}
                      >
                        File 02 · Indexed Exhibits
                      </span>
                      <h2
                        class="mt-1 text-[30px] font-normal leading-tight text-[#1D1B18]"
                        style={{ fontFamily: serifFace }}
                      >
                        Selected Works & Case Records
                      </h2>
                    </button>
                    <span
                      class="font-mono text-[10px] uppercase tracking-[0.14em] text-[#1D1B18]/50 studio-tabular"
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      {doc.work.length} Filed Exhibits
                    </span>
                  </div>

                  <div class="space-y-6">
                    {doc.work.map((work, idx) => {
                      const code = String(idx + 1).padStart(2, "0");
                      return (
                        <article
                          key={work.id}
                          class="group border border-[#1D1B18]/16 bg-[#EAE3D4]/35 p-5"
                        >
                          <div
                            class={`grid items-center gap-6 ${
                              isDesktop
                                ? "grid-cols-[240px_minmax(0,1fr)]"
                                : "grid-cols-1"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setOpenExhibit(work)}
                              class="studio-btn block w-full text-left"
                            >
                              <ArchivalSpecimenPlate
                                src={work.coverUrl}
                                alt={work.title}
                                title={work.title}
                                category={work.category}
                                year={work.year}
                                exhibitCode={code}
                                accent={accent}
                                aspectClass="aspect-[4/3]"
                              />
                            </button>

                            <div>
                              <div
                                class="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1D1B18]/55 studio-tabular"
                                style={{ fontFamily: fonts.monoFont }}
                              >
                                <span>
                                  Exhibit {code} · {work.category}
                                </span>
                                <span>{work.year}</span>
                              </div>

                              <h3
                                class="mt-2 text-[26px] font-normal leading-[1.15] text-[#1D1B18]"
                                style={{ fontFamily: serifFace }}
                              >
                                <button
                                  type="button"
                                  onClick={() => setOpenExhibit(work)}
                                  class="text-left hover:underline underline-offset-4"
                                >
                                  {work.title}
                                </button>
                              </h3>

                              <p class="mt-2 text-[14px] leading-[1.68] text-[#1D1B18]/75">
                                {work.summary}
                              </p>

                              <div class="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#1D1B18]/12 pt-3.5">
                                <div class="flex flex-wrap gap-5 studio-tabular">
                                  {work.metrics.slice(0, 2).map((m, mi) => (
                                    <div key={mi}>
                                      <span
                                        class="font-mono text-[12px] font-semibold text-[#1D1B18]"
                                        style={{ fontFamily: fonts.monoFont }}
                                      >
                                        {m.value}
                                      </span>
                                      <span class="ml-1.5 text-[11px] text-[#1D1B18]/55">
                                        {m.label}
                                      </span>
                                    </div>
                                  ))}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setOpenExhibit(work)}
                                  class="studio-btn border border-[#1D1B18]/25 bg-[#F2EDE2] px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1D1B18] hover:bg-[#1D1B18] hover:text-[#F2EDE2]"
                                  style={{ fontFamily: fonts.monoFont }}
                                >
                                  Open Exhibit Folio →
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 03: PRACTICE & CREDENTIALS */}
              {activeTab === "practice" && (
                <div class="space-y-10">
                  {doc.sectionVisibility.services !== false && doc.services.length > 0 && (
                    <section>
                      <button
                        type="button"
                        onClick={() => onSelectSection?.("services")}
                        class="font-mono text-[10px] uppercase tracking-[0.16em]"
                        style={{ fontFamily: fonts.monoFont, color: accent }}
                      >
                        File 03.A · Advisory & Commission Terms
                      </button>

                      <div class="mt-4 divide-y divide-[#1D1B18]/14 border-y border-[#1D1B18]/18">
                        {doc.services.map((srv, si) => (
                          <div
                            key={srv.id}
                            class={`grid gap-3 py-5 ${
                              isMobile
                                ? "grid-cols-1"
                                : "grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-8"
                            }`}
                          >
                            <div>
                              <div
                                class="font-mono text-[10px] uppercase tracking-[0.14em] text-[#1D1B18]/50 studio-tabular"
                                style={{ fontFamily: fonts.monoFont }}
                              >
                                Mandate 0{si + 1} · {srv.cadence}
                              </div>
                              <h3
                                class="mt-1.5 text-[23px] font-normal leading-tight text-[#1D1B18]"
                                style={{ fontFamily: serifFace }}
                              >
                                {srv.title}
                              </h3>
                              {srv.feeHint && (
                                <div
                                  class="mt-2 font-mono text-[10px] uppercase tracking-[0.12em]"
                                  style={{ fontFamily: fonts.monoFont, color: accent }}
                                >
                                  {srv.feeHint}
                                </div>
                              )}
                            </div>
                            <p class="text-[14px] leading-[1.72] text-[#1D1B18]/78">
                              {srv.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {doc.sectionVisibility.credentials !== false &&
                    doc.credentials.length > 0 && (
                      <section>
                        <button
                          type="button"
                          onClick={() => onSelectSection?.("credentials")}
                          class="font-mono text-[10px] uppercase tracking-[0.16em]"
                          style={{ fontFamily: fonts.monoFont, color: accent }}
                        >
                          File 03.B · Appointments & Curriculum Vitae
                        </button>

                        <div class="mt-4 divide-y divide-[#1D1B18]/14 border-y border-[#1D1B18]/18">
                          {doc.credentials.map((cred) => (
                            <div
                              key={cred.id}
                              class={`grid gap-2 py-4 ${
                                isMobile
                                  ? "grid-cols-1"
                                  : "grid-cols-[150px_minmax(0,1fr)] items-baseline gap-6"
                              }`}
                            >
                              <span
                                class="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#1D1B18]/55 studio-tabular"
                                style={{ fontFamily: fonts.monoFont }}
                              >
                                {cred.period}
                              </span>
                              <div>
                                <div
                                  class="text-[21px] leading-snug text-[#1D1B18]"
                                  style={{ fontFamily: serifFace }}
                                >
                                  {cred.title}
                                </div>
                                <div class="mt-1 text-[13.5px] text-[#1D1B18]/70">
                                  {cred.institution}
                                  {cred.detail ? ` — ${cred.detail}` : ""}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}
                </div>
              )}

              {/* TAB 04: PRINT-READY CORRESPONDENCE CARD */}
              {activeTab === "correspondence" && (
                <div class="space-y-7" onClick={() => onSelectSection?.("contact")}>
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span
                        class="block font-mono text-[10px] uppercase tracking-[0.16em]"
                        style={{ fontFamily: fonts.monoFont, color: accent }}
                      >
                        File 04 · Print-Ready Stationery
                      </span>
                      <h2
                        class="mt-1 text-[30px] font-normal leading-tight text-[#1D1B18]"
                        style={{ fontFamily: serifFace }}
                      >
                        Correspondence Card
                      </h2>
                    </div>

                    <div class="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyContactCard();
                        }}
                        class="studio-btn border border-[#1D1B18]/25 bg-[#EAE3D4] px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1D1B18] hover:bg-[#1D1B18] hover:text-[#F2EDE2]"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        {copiedCard ? "Card Copied" : "Copy Contact Card"}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          window.print?.();
                        }}
                        class="studio-btn bg-[#1D1B18] px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F2EDE2] hover:opacity-90"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        Print Sheet
                      </button>
                    </div>
                  </div>

                  {/* Embossed Calling & Correspondence Card */}
                  <div class="mx-auto max-w-[660px] border border-[#1D1B18]/25 bg-[#F7F3EA] p-2 shadow-[0_1px_0_rgba(255,255,255,0.75)]">
                    <div class="border border-[#1D1B18]/14 p-6 sm:p-9">
                      <div class="flex items-start justify-between gap-4 border-b border-[#1D1B18]/14 pb-6">
                        <div>
                          <div
                            class="text-[28px] leading-tight tracking-[-0.02em] text-[#1D1B18]"
                            style={{ fontFamily: serifFace }}
                          >
                            {doc.identity.name}
                          </div>
                          <div
                            class="mt-1 text-[16px] italic text-[#1D1B18]/70"
                            style={{ fontFamily: serifFace }}
                          >
                            {doc.identity.headline}
                          </div>
                        </div>
                        <div
                          class="h-11 w-11 shrink-0"
                          dangerouslySetInnerHTML={{ __html: cardSealSvg }}
                        />
                      </div>

                      <dl class="mt-6 grid gap-4 text-[13px] sm:grid-cols-2">
                        <div>
                          <dt
                            class="font-mono text-[9.5px] uppercase tracking-[0.15em] text-[#1D1B18]/50"
                            style={{ fontFamily: fonts.monoFont }}
                          >
                            Electronic Mail
                          </dt>
                          <dd class="mt-1">
                            <a
                              href={`mailto:${doc.contact.email}`}
                              onClick={(e) => e.stopPropagation()}
                              class="font-medium text-[#1D1B18] underline decoration-[#1D1B18]/30 underline-offset-4"
                            >
                              {doc.contact.email}
                            </a>
                          </dd>
                        </div>

                        {doc.contact.phone && (
                          <div>
                            <dt
                              class="font-mono text-[9.5px] uppercase tracking-[0.15em] text-[#1D1B18]/50"
                              style={{ fontFamily: fonts.monoFont }}
                            >
                              Direct Line
                            </dt>
                            <dd
                              class="mt-1 font-mono text-[12px] text-[#1D1B18] studio-tabular"
                              style={{ fontFamily: fonts.monoFont }}
                            >
                              {doc.contact.phone}
                            </dd>
                          </div>
                        )}

                        <div>
                          <dt
                            class="font-mono text-[9.5px] uppercase tracking-[0.15em] text-[#1D1B18]/50"
                            style={{ fontFamily: fonts.monoFont }}
                          >
                            Chambers / Practice
                          </dt>
                          <dd class="mt-1 text-[#1D1B18]/80">
                            {doc.contact.locationNote || doc.identity.location}
                          </dd>
                        </div>

                        <div>
                          <dt
                            class="font-mono text-[9.5px] uppercase tracking-[0.15em] text-[#1D1B18]/50"
                            style={{ fontFamily: fonts.monoFont }}
                          >
                            Digital Dossier
                          </dt>
                          <dd
                            class="mt-1 font-mono text-[11px] uppercase tracking-[0.06em]"
                            style={{ fontFamily: fonts.monoFont, color: accent }}
                          >
                            {doc.slug}.monogram.cv
                          </dd>
                        </div>
                      </dl>

                      {doc.contact.links.length > 0 && (
                        <div class="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#1D1B18]/14 pt-4">
                          {doc.contact.links.map((l) => {
                            const href = getSafeExternalHref(l.url);
                            if (!href) return null;
                            return (
                              <a
                                key={l.id}
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                class="font-mono text-[10px] uppercase tracking-[0.13em] text-[#1D1B18]/75 underline decoration-[#1D1B18]/25 underline-offset-4 hover:text-[#1D1B18]"
                                style={{ fontFamily: fonts.monoFont }}
                              >
                                {l.label} ↗
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </main>

            {/* Archival Colophon Footer */}
            {!doc.themeOptions.hideFooterBadge && (
              <footer
                class="flex flex-wrap items-center justify-between gap-2 border-t border-[#1D1B18]/14 bg-[#EAE3D4]/45 px-6 py-3.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1D1B18]/50 sm:px-10"
                style={{ fontFamily: fonts.monoFont }}
              >
                <span>Archival Cotton Edition · monogram.cv</span>
                <span>
                  © {currentYear} {doc.identity.name}
                </span>
              </footer>
            )}
          </div>
        </div>
      </div>

      {/* Bespoke Embossed Archival Exhibit Folio Overlay */}
      {openExhibit && (
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-[#1D1B18]/65 p-4 backdrop-blur-[3px] sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`Archival exhibit: ${openExhibit.title}`}
          onClick={() => setOpenExhibit(null)}
        >
          <div
            class="studio-sheet-in max-h-[90vh] w-full max-w-[780px] overflow-y-auto border border-[#1D1B18]/30 bg-[#F2EDE2] p-2 text-[#1D1B18]"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="border border-[#1D1B18]/15 p-6 sm:p-10">
              <div class="flex items-center justify-between gap-4 border-b border-[#1D1B18]/16 pb-4">
                <span
                  class="font-mono text-[10px] uppercase tracking-[0.16em]"
                  style={{ fontFamily: fonts.monoFont, color: accent }}
                >
                  Archival Exhibit · {openExhibit.category} · {openExhibit.year}
                </span>
                <button
                  type="button"
                  onClick={() => setOpenExhibit(null)}
                  class="studio-btn border border-[#1D1B18]/25 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1D1B18] hover:bg-[#1D1B18] hover:text-[#F2EDE2]"
                  style={{ fontFamily: fonts.monoFont }}
                >
                  Return to Folder [Esc]
                </button>
              </div>

              <h3
                class="mt-6 text-[34px] font-normal leading-[1.08] tracking-[-0.02em] text-[#1D1B18] sm:text-[42px]"
                style={{ fontFamily: serifFace }}
              >
                {openExhibit.title}
              </h3>

              <p
                class="mt-3 text-[18px] italic leading-[1.4] text-[#1D1B18]/72"
                style={{ fontFamily: serifFace }}
              >
                {openExhibit.summary}
              </p>

              <div class="mt-6">
                <ArchivalSpecimenPlate
                  src={openExhibit.coverUrl}
                  alt={openExhibit.title}
                  title={openExhibit.title}
                  category={openExhibit.category}
                  year={openExhibit.year}
                  exhibitCode="FOLIO"
                  accent={accent}
                  aspectClass="aspect-[16/9]"
                />
              </div>

              {openExhibit.metrics.length > 0 && (
                <div class="mt-6 grid grid-cols-1 divide-y divide-[#1D1B18]/14 border border-[#1D1B18]/16 bg-[#EAE3D4]/45 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  {openExhibit.metrics.map((m, i) => (
                    <div key={i} class="p-4 studio-tabular">
                      <div
                        class="text-[26px] leading-none text-[#1D1B18]"
                        style={{ fontFamily: serifFace }}
                      >
                        {m.value}
                      </div>
                      <div
                        class="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#1D1B18]/55"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        {m.label}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div class="mt-7 space-y-4 text-[15px] leading-[1.78] text-[#1D1B18]/84">
                {openExhibit.caseStudyBody
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
              </div>

              {getSafeExternalHref(openExhibit.link) && (
                <div class="mt-7 border-t border-[#1D1B18]/16 pt-5">
                  <a
                    href={getSafeExternalHref(openExhibit.link)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="studio-btn inline-flex items-center gap-2 bg-[#1D1B18] px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F2EDE2]"
                  >
                    <span>Reference Document</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
