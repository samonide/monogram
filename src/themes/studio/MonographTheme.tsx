import { useEffect, useState } from "preact/hooks";
import {
  getSafeExternalHref,
  renderMonogramSvgString,
  STUDIO_FONT_PAIRINGS,
  type PortfolioDocument,
  type PortfolioWorkItem,
  type StudioSectionId,
} from "../../schema/portfolio";

export interface StudioThemeRenderProps {
  doc: PortfolioDocument;
  viewportMode?: "desktop" | "tablet" | "mobile";
  onSelectSection?: (section: StudioSectionId) => void;
  interactive?: boolean;
}

function ArchivalPlate({
  src,
  alt,
  title,
  indexLabel,
  year,
  accent,
  aspectClass = "aspect-[4/3]",
}: {
  src?: string;
  alt: string;
  title: string;
  indexLabel: string;
  year?: string;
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
        class={`relative flex w-full flex-col justify-between overflow-hidden border border-[#111214]/12 bg-[#EFEFE9] p-5 ${aspectClass}`}
      >
        <div class="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#111214]/55 studio-tabular">
          <span>Plate {indexLabel}</span>
          {year && <span>{year}</span>}
        </div>
        <div>
          <div class="mb-2 h-px w-8" style={{ backgroundColor: accent }} />
          <p class="font-serif text-lg leading-snug tracking-[-0.02em] text-[#111214]">
            {title}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div class={`relative w-full overflow-hidden border border-[#111214]/12 bg-[#ECECE6] ${aspectClass}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        class="h-full w-full object-cover"
      />
    </div>
  );
}

/**
 * Monograph (Free — Swiss Architectural Ledger)
 * Crisp gallery white #F8F8F6, razor-sharp 1px grid rules, 0-2px radii,
 * sticky left identity spine, 01-06 tabular monospace indexing, smooth hover
 * image preview on work index rows, and a bespoke slide-over architectural dossier.
 */
export function MonographTheme({
  doc,
  viewportMode = "desktop",
  onSelectSection,
}: StudioThemeRenderProps) {
  const [hoveredWorkId, setHoveredWorkId] = useState<string | null>(null);
  const [activeDossier, setActiveDossier] = useState<PortfolioWorkItem | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [doc.identity.avatarUrl]);

  useEffect(() => {
    if (!activeDossier) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveDossier(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeDossier]);

  const fonts = STUDIO_FONT_PAIRINGS[doc.themeOptions.fontPairing] ?? STUDIO_FONT_PAIRINGS["swiss-editorial"];
  const accent = doc.themeOptions.accentColor || "#1F3A34";
  const densityPad =
    doc.themeOptions.density === "compact"
      ? "py-8"
      : doc.themeOptions.density === "airy"
        ? "py-14"
        : "py-11";

  const isDesktop = viewportMode === "desktop";
  const isMobile = viewportMode === "mobile";

  const orderedVisible = doc.sectionOrder.filter(
    (s) => s !== "identity" && doc.sectionVisibility[s] !== false,
  );

  const monogramSvg = renderMonogramSvgString(doc.identity.monogramConfig, accent, 44);
  const hoveredWork = doc.work.find((w) => w.id === hoveredWorkId) ?? null;

  const sectionTrigger = (section: StudioSectionId) =>
    onSelectSection
      ? {
          onClick: () => onSelectSection(section),
          title: `Edit ${section} in Studio`,
        }
      : {};

  const handleCopyEmail = () => {
    if (!doc.contact.email) return;
    navigator.clipboard?.writeText(doc.contact.email).catch(() => {});
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  return (
    <div
      class="relative min-h-full bg-[#F8F8F6] text-[#111214]"
      style={{ fontFamily: fonts.bodyFont }}
      data-theme="monograph"
    >
      {/* Top architectural register bar */}
      <div class="flex items-center justify-between border-b border-[#111214]/12 px-5 py-3 text-[10px] uppercase tracking-[0.14em] text-[#111214]/60 studio-tabular">
        <span style={{ fontFamily: fonts.monoFont }}>
          {doc.slug}.monogram.cv
        </span>
        <span style={{ fontFamily: fonts.monoFont }}>
          {doc.identity.location}
        </span>
      </div>

      {/* Main Swiss two-column grid (sticky left spine + right ledger) */}
      <div
        class={
          isDesktop
            ? "grid grid-cols-[296px_minmax(0,1fr)] items-start"
            : "flex flex-col"
        }
      >
        {/* Left Identity Spine */}
        <aside
          class={
            isDesktop
              ? "sticky top-0 flex min-h-full flex-col justify-between border-r border-[#111214]/12 p-7"
              : "border-b border-[#111214]/12 p-6"
          }
        >
          <div>
            <div class="flex items-center justify-between">
              <div
                class="h-11 w-11 shrink-0"
                dangerouslySetInnerHTML={{ __html: monogramSvg }}
              />
              <span
                class="text-[10px] uppercase tracking-[0.14em] text-[#111214]/55 studio-tabular"
                style={{ fontFamily: fonts.monoFont }}
              >
                Index 00
              </span>
            </div>

            {/* Portrait Plate */}
            <div class="mt-6">
              {doc.identity.avatarUrl && !avatarFailed ? (
                <div class="aspect-[4/5] w-full overflow-hidden border border-[#111214]/12 bg-[#EAEAE4]">
                  <img
                    src={doc.identity.avatarUrl}
                    alt={doc.identity.name}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    class="h-full w-full object-cover object-top"
                  />
                </div>
              ) : (
                <div class="flex aspect-[4/3] w-full flex-col justify-between border border-[#111214]/12 bg-[#EFEFE9] p-5">
                  <span
                    class="text-[10px] uppercase tracking-[0.14em] text-[#111214]/50 studio-tabular"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    Dossier Identity
                  </span>
                  <span
                    class="text-4xl tracking-[-0.03em] text-[#111214]"
                    style={{ fontFamily: fonts.displayFont }}
                  >
                    {doc.identity.monogramConfig.initials}
                  </span>
                </div>
              )}
            </div>

            <div class="mt-6" {...sectionTrigger("identity")}>
              <h1
                class="text-[28px] leading-[1.08] tracking-[-0.025em] text-[#111214]"
                style={{ fontFamily: fonts.displayFont }}
              >
                {doc.identity.name}
              </h1>
              <p class="mt-2 text-[13px] leading-[1.55] text-[#111214]/70">
                {doc.identity.headline}
              </p>
            </div>

            <div class="mt-5 border-t border-[#111214]/12 pt-4 text-[11px] leading-[1.55] text-[#111214]/65">
              <div
                class="text-[10px] uppercase tracking-[0.12em] text-[#111214]/45"
                style={{ fontFamily: fonts.monoFont }}
              >
                Availability
              </div>
              <div class="mt-1 text-[#111214]">{doc.identity.availability}</div>
            </div>

            {/* Numbered Spine Navigation */}
            <nav
              aria-label="Monograph sections"
              class="mt-6 border-t border-[#111214]/12 pt-4"
            >
              <ul class="space-y-2">
                {orderedVisible.map((sec, idx) => (
                  <li key={sec}>
                    <a
                      href={`#monograph-${sec}`}
                      onClick={(e) => {
                        if (onSelectSection) {
                          e.preventDefault();
                          onSelectSection(sec);
                          const el = document.getElementById(`monograph-${sec}`);
                          el?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }
                      }}
                      class="group flex items-center justify-between text-[12px] text-[#111214]/70 transition-colors duration-150 hover:text-[#111214]"
                    >
                      <span>
                        {sec === "highlights"
                          ? "Key Metrics"
                          : sec === "work"
                            ? "Selected Works"
                            : sec === "services"
                              ? "Practice & Advisory"
                              : sec === "credentials"
                                ? "Credentials"
                                : sec === "testimonials"
                                  ? "Endorsements"
                                  : "Correspondence"}
                      </span>
                      <span
                        class="text-[10px] text-[#111214]/45 studio-tabular group-hover:text-[#111214]"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div class="mt-7 border-t border-[#111214]/12 pt-5">
            {getSafeExternalHref(doc.contact.bookingUrl) ? (
              <a
                href={getSafeExternalHref(doc.contact.bookingUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                class="studio-btn flex w-full items-center justify-between rounded-[2px] px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#F8F8F6]"
                style={{ backgroundColor: accent }}
              >
                <span>{doc.contact.bookingLabel || "Correspondence"}</span>
                <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={handleCopyEmail}
                class="studio-btn flex w-full items-center justify-between rounded-[2px] px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#F8F8F6]"
                style={{ backgroundColor: accent }}
              >
                <span>{copiedEmail ? "Email Copied" : "Copy Email"}</span>
                <span aria-hidden="true">↗</span>
              </button>
            )}
          </div>
        </aside>

        {/* Right Architectural Ledger */}
        <main class="min-w-0">
          {/* Editorial Opening Statement */}
          <section
            class={`border-b border-[#111214]/12 ${isMobile ? "px-5" : "px-9"} ${densityPad}`}
            {...sectionTrigger("identity")}
          >
            <div class="flex items-center justify-between">
              <span
                class="text-[10px] uppercase tracking-[0.14em] text-[#111214]/50 studio-tabular"
                style={{ fontFamily: fonts.monoFont }}
              >
                00 · Practice Statement
              </span>
              <span
                class="text-[10px] uppercase tracking-[0.14em] text-[#111214]/50"
                style={{ fontFamily: fonts.monoFont }}
              >
                {doc.rolePreset}
              </span>
            </div>
            <div class="mt-6 max-w-[62ch] space-y-4">
              {doc.identity.bio
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((paragraph, i) => (
                  <p
                    key={i}
                    class={
                      i === 0
                        ? "text-[22px] leading-[1.48] tracking-normal text-[#111214]"
                        : "text-[14.5px] leading-[1.7] text-[#111214]/72"
                    }
                    style={i === 0 ? { fontFamily: fonts.displayFont } : undefined}
                  >
                    {paragraph}
                  </p>
                ))}
            </div>
          </section>

          {/* Dynamic Ordered Sections */}
          {orderedVisible.map((sectionId, idx) => {
            const indexCode = String(idx + 1).padStart(2, "0");

            if (sectionId === "highlights") {
              return (
                <section
                  id="monograph-highlights"
                  key="highlights"
                  class={`border-b border-[#111214]/12 ${isMobile ? "px-5" : "px-9"} ${densityPad}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSection?.("highlights")}
                    class="flex w-full items-center justify-between text-left"
                  >
                    <span
                      class="text-[10px] uppercase tracking-[0.14em] text-[#111214]/50 studio-tabular"
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      {indexCode} · Key Metrics
                    </span>
                    <span
                      class="text-[10px] uppercase tracking-[0.12em] text-[#111214]/40 studio-tabular"
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      {doc.highlights.length} entries
                    </span>
                  </button>

                  <div
                    class={`mt-6 grid gap-px border border-[#111214]/12 bg-[#111214]/12 ${
                      isMobile ? "grid-cols-2" : "grid-cols-4"
                    }`}
                  >
                    {doc.highlights.map((item) => (
                      <div key={item.id} class="bg-[#F8F8F6] p-4">
                        <div
                          class="text-[26px] font-medium leading-none tracking-[-0.03em] text-[#111214] studio-tabular"
                          style={{ fontFamily: fonts.displayFont }}
                        >
                          {item.value}
                        </div>
                        <div class="mt-2.5 text-[11px] font-medium text-[#111214]">
                          {item.label}
                        </div>
                        {item.context && (
                          <div class="mt-1 text-[11px] leading-[1.45] text-[#111214]/55">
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
              return (
                <section
                  id="monograph-work"
                  key="work"
                  class={`border-b border-[#111214]/12 ${isMobile ? "px-5" : "px-9"} ${densityPad}`}
                >
                  <div class="flex items-end justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => onSelectSection?.("work")}
                      class="text-left"
                    >
                      <span
                        class="block text-[10px] uppercase tracking-[0.14em] text-[#111214]/50 studio-tabular"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        {indexCode} · Selected Works & Dossiers
                      </span>
                      <h2
                        class="mt-2 text-[26px] leading-[1.1] tracking-[-0.025em] text-[#111214]"
                        style={{ fontFamily: fonts.displayFont }}
                      >
                        Archive Ledger
                      </h2>
                    </button>
                    <span
                      class="text-[10px] uppercase tracking-[0.12em] text-[#111214]/45"
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      Select row for dossier
                    </span>
                  </div>

                  {/* Smooth Hover Preview Plate (desktop fine-pointer) */}
                  {isDesktop && (
                    <div class="mt-6 grid grid-cols-[minmax(0,1fr)_220px] items-start gap-6">
                      <div class="divide-y divide-[#111214]/12 border-y border-[#111214]/12">
                        {doc.work.map((work, wIdx) => {
                          const isHovered = hoveredWorkId === work.id;
                          return (
                            <button
                              key={work.id}
                              type="button"
                              onMouseEnter={() => setHoveredWorkId(work.id)}
                              onFocus={() => setHoveredWorkId(work.id)}
                              onClick={() => setActiveDossier(work)}
                              class={`studio-btn group block w-full py-4 text-left transition-colors ${
                                isHovered ? "bg-[#FFFFFF] px-3 -mx-3" : ""
                              }`}
                            >
                              <div class="flex items-baseline justify-between gap-4">
                                <div class="flex items-baseline gap-3 min-w-0">
                                  <span
                                    class="shrink-0 text-[10px] text-[#111214]/45 studio-tabular"
                                    style={{ fontFamily: fonts.monoFont }}
                                  >
                                    {String(wIdx + 1).padStart(2, "0")}
                                  </span>
                                  <span class="truncate text-[15px] font-medium tracking-[-0.015em] text-[#111214] group-hover:underline underline-offset-4">
                                    {work.title}
                                  </span>
                                </div>
                                <div
                                  class="flex shrink-0 items-center gap-3 text-[10px] uppercase tracking-[0.12em] text-[#111214]/55 studio-tabular"
                                  style={{ fontFamily: fonts.monoFont }}
                                >
                                  <span>{work.category}</span>
                                  <span>·</span>
                                  <span>{work.year}</span>
                                </div>
                              </div>
                              <p class="mt-1.5 pl-6 text-[13px] leading-[1.6] text-[#111214]/65">
                                {work.summary}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      {/* Persistent architectural specimen preview */}
                      <div class="sticky top-6">
                        {(() => {
                          const specimen = hoveredWork ?? doc.work[0];
                          if (!specimen) return null;
                          const sIdx = doc.work.findIndex((w) => w.id === specimen.id);
                          return (
                            <div class="transition-opacity duration-200">
                              <ArchivalPlate
                                src={specimen.coverUrl}
                                alt={specimen.title}
                                title={specimen.title}
                                indexLabel={String(sIdx + 1).padStart(2, "0")}
                                year={specimen.year}
                                accent={accent}
                              />
                              <div class="mt-2.5 flex items-center justify-between text-[10px] uppercase tracking-[0.12em] text-[#111214]/55 studio-tabular" style={{ fontFamily: fonts.monoFont }}>
                                <span class="truncate">{specimen.category}</span>
                                <span>Open ↗</span>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {/* Tablet / Mobile Ledger List */}
                  {!isDesktop && (
                    <div class="mt-5 divide-y divide-[#111214]/12 border-y border-[#111214]/12">
                      {doc.work.map((work, wIdx) => (
                        <button
                          key={work.id}
                          type="button"
                          onClick={() => setActiveDossier(work)}
                          class="studio-btn block w-full py-4 text-left"
                        >
                          <div class="flex items-center justify-between text-[10px] uppercase tracking-[0.12em] text-[#111214]/50 studio-tabular" style={{ fontFamily: fonts.monoFont }}>
                            <span>
                              {String(wIdx + 1).padStart(2, "0")} · {work.category}
                            </span>
                            <span>{work.year}</span>
                          </div>
                          <div class="mt-1.5 text-[15px] font-medium tracking-[-0.015em] text-[#111214]">
                            {work.title}
                          </div>
                          <p class="mt-1 text-[13px] leading-[1.6] text-[#111214]/65">
                            {work.summary}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              );
            }

            if (sectionId === "services") {
              return (
                <section
                  id="monograph-services"
                  key="services"
                  class={`border-b border-[#111214]/12 ${isMobile ? "px-5" : "px-9"} ${densityPad}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSection?.("services")}
                    class="text-left"
                  >
                    <span
                      class="block text-[10px] uppercase tracking-[0.14em] text-[#111214]/50 studio-tabular"
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      {indexCode} · Practice & Advisory
                    </span>
                  </button>
                  <div class="mt-6 divide-y divide-[#111214]/12 border-t border-[#111214]/12">
                    {doc.services.map((srv) => (
                      <div
                        key={srv.id}
                        class={`grid gap-3 py-5 ${isMobile ? "grid-cols-1" : "grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"}`}
                      >
                        <div>
                          <h3 class="text-[14px] font-semibold tracking-[-0.01em] text-[#111214]">
                            {srv.title}
                          </h3>
                          <div
                            class="mt-1.5 text-[10px] uppercase tracking-[0.12em] text-[#111214]/50"
                            style={{ fontFamily: fonts.monoFont }}
                          >
                            {srv.cadence}
                            {srv.feeHint ? ` · ${srv.feeHint}` : ""}
                          </div>
                        </div>
                        <p class="text-[13.5px] leading-[1.65] text-[#111214]/72">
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
                <section
                  id="monograph-credentials"
                  key="credentials"
                  class={`border-b border-[#111214]/12 ${isMobile ? "px-5" : "px-9"} ${densityPad}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSection?.("credentials")}
                    class="text-left"
                  >
                    <span
                      class="block text-[10px] uppercase tracking-[0.14em] text-[#111214]/50 studio-tabular"
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      {indexCode} · Appointments & Credentials
                    </span>
                  </button>
                  <div class="mt-5 divide-y divide-[#111214]/12 border-t border-[#111214]/12">
                    {doc.credentials.map((cred) => (
                      <div
                        key={cred.id}
                        class={`flex flex-wrap items-baseline justify-between gap-2 py-4`}
                      >
                        <div>
                          <div class="text-[14px] font-medium text-[#111214]">
                            {cred.title}
                          </div>
                          <div class="mt-0.5 text-[12.5px] text-[#111214]/65">
                            {cred.institution}
                            {cred.detail ? ` — ${cred.detail}` : ""}
                          </div>
                        </div>
                        <span
                          class="text-[11px] text-[#111214]/55 studio-tabular"
                          style={{ fontFamily: fonts.monoFont }}
                        >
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
                <section
                  id="monograph-testimonials"
                  key="testimonials"
                  class={`border-b border-[#111214]/12 ${isMobile ? "px-5" : "px-9"} ${densityPad}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSection?.("testimonials")}
                    class="text-left"
                  >
                    <span
                      class="block text-[10px] uppercase tracking-[0.14em] text-[#111214]/50 studio-tabular"
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      {indexCode} · Peer Endorsements
                    </span>
                  </button>
                  <div class="mt-6 grid gap-6">
                    {doc.testimonials.map((t) => (
                      <figure key={t.id} class="border border-[#111214]/12 bg-[#FFFFFF] p-6">
                        <blockquote
                          class="text-[18px] italic leading-[1.55] text-[#111214]"
                          style={{ fontFamily: fonts.displayFont }}
                        >
                          “{t.quote}”
                        </blockquote>
                        <figcaption class="mt-4 flex flex-wrap items-center gap-x-2 text-[11px] text-[#111214]/65">
                          <span class="font-semibold text-[#111214]">{t.author}</span>
                          <span aria-hidden="true">·</span>
                          <span>{t.role}</span>
                          <span aria-hidden="true">·</span>
                          <span>{t.organization}</span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </section>
              );
            }

            if (sectionId === "contact") {
              return (
                <section
                  id="monograph-contact"
                  key="contact"
                  class={`${isMobile ? "px-5" : "px-9"} ${densityPad}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSection?.("contact")}
                    class="text-left"
                  >
                    <span
                      class="block text-[10px] uppercase tracking-[0.14em] text-[#111214]/50 studio-tabular"
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      {indexCode} · Direct Correspondence
                    </span>
                  </button>

                  <div class="mt-6 grid gap-5 sm:grid-cols-2">
                    <div class="border border-[#111214]/12 bg-[#FFFFFF] p-5">
                      <div
                        class="text-[10px] uppercase tracking-[0.12em] text-[#111214]/45"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        Electronic Mail
                      </div>
                      <div class="mt-2 flex items-center justify-between gap-2">
                        <a
                          href={`mailto:${doc.contact.email}`}
                          class="truncate text-[14px] font-medium text-[#111214] underline decoration-[#111214]/25 underline-offset-4 hover:decoration-[#111214]"
                        >
                          {doc.contact.email}
                        </a>
                        <button
                          type="button"
                          onClick={handleCopyEmail}
                          class="studio-btn shrink-0 border border-[#111214]/15 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-[#111214]/75 hover:border-[#111214]"
                          style={{ fontFamily: fonts.monoFont }}
                        >
                          {copiedEmail ? "Copied" : "Copy"}
                        </button>
                      </div>
                      {doc.contact.phone && (
                        <div
                          class="mt-3 text-[12px] text-[#111214]/65 studio-tabular"
                          style={{ fontFamily: fonts.monoFont }}
                        >
                          {doc.contact.phone}
                        </div>
                      )}
                      {doc.contact.locationNote && (
                        <div class="mt-1 text-[12px] text-[#111214]/55">
                          {doc.contact.locationNote}
                        </div>
                      )}
                    </div>

                    <div class="border border-[#111214]/12 bg-[#FFFFFF] p-5">
                      <div
                        class="text-[10px] uppercase tracking-[0.12em] text-[#111214]/45"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        Public Registry & Links
                      </div>
                      <ul class="mt-3 space-y-2">
                        {doc.contact.links.map((link) => {
                          const href = getSafeExternalHref(link.url);
                          return (
                            <li key={link.id}>
                              {href ? (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  class="flex items-center justify-between text-[13px] text-[#111214]/80 hover:text-[#111214]"
                                >
                                  <span>{link.label}</span>
                                  <span class="text-[11px] text-[#111214]/45">↗</span>
                                </a>
                              ) : (
                                <span class="text-[13px] text-[#111214]/60">{link.label}</span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>

                  {!doc.themeOptions.hideFooterBadge && (
                    <footer class="mt-10 flex items-center justify-between border-t border-[#111214]/12 pt-5 text-[10px] uppercase tracking-[0.14em] text-[#111214]/45">
                      <span style={{ fontFamily: fonts.monoFont }}>
                        Set in Monograph · monogram.cv
                      </span>
                      <span style={{ fontFamily: fonts.monoFont }} class="studio-tabular">
                        © {new Date().getFullYear()} {doc.identity.name}
                      </span>
                    </footer>
                  )}
                </section>
              );
            }

            return null;
          })}
        </main>
      </div>

      {/* Bespoke Slide-Over Architectural Dossier Drawer */}
      {activeDossier && (
        <div
          class="fixed inset-0 z-50 flex justify-end bg-[#111214]/45 backdrop-blur-[2px] studio-backdrop-in"
          role="dialog"
          aria-modal="true"
          aria-label={`Dossier: ${activeDossier.title}`}
          onClick={() => setActiveDossier(null)}
        >
          <div
            class="studio-drawer-in flex h-full w-full max-w-[540px] flex-col overflow-y-auto border-l border-[#111214]/15 bg-[#F8F8F6] text-[#111214]"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="sticky top-0 z-10 flex items-center justify-between border-b border-[#111214]/12 bg-[#F8F8F6]/95 px-7 py-4 backdrop-blur-sm">
              <div
                class="text-[10px] uppercase tracking-[0.14em] text-[#111214]/60 studio-tabular"
                style={{ fontFamily: fonts.monoFont }}
              >
                Architectural Dossier · {activeDossier.year}
              </div>
              <button
                type="button"
                onClick={() => setActiveDossier(null)}
                class="studio-btn border border-[#111214]/15 px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-[#111214] hover:border-[#111214]"
                style={{ fontFamily: fonts.monoFont }}
              >
                Close [Esc]
              </button>
            </div>

            <div class="p-7">
              <div
                class="text-[10px] uppercase tracking-[0.14em] text-[#111214]/55"
                style={{ fontFamily: fonts.monoFont }}
              >
                {activeDossier.category}
              </div>
              <h2
                class="mt-2 text-[32px] leading-[1.08] tracking-[-0.025em] text-[#111214]"
                style={{ fontFamily: fonts.displayFont }}
              >
                {activeDossier.title}
              </h2>
              <p class="mt-3 text-[14.5px] leading-[1.65] text-[#111214]/75">
                {activeDossier.summary}
              </p>

              <div class="mt-6">
                <ArchivalPlate
                  src={activeDossier.coverUrl}
                  alt={activeDossier.title}
                  title={activeDossier.title}
                  indexLabel="01"
                  year={activeDossier.year}
                  accent={accent}
                />
              </div>

              {activeDossier.metrics.length > 0 && (
                <div class="mt-6 grid grid-cols-3 gap-px border border-[#111214]/12 bg-[#111214]/12">
                  {activeDossier.metrics.map((m, i) => (
                    <div key={i} class="bg-[#FFFFFF] p-3.5">
                      <div
                        class="text-[18px] font-medium tracking-[-0.02em] text-[#111214] studio-tabular"
                        style={{ fontFamily: fonts.displayFont }}
                      >
                        {m.value}
                      </div>
                      <div
                        class="mt-1 text-[10px] uppercase tracking-[0.1em] text-[#111214]/55"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        {m.label}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div class="mt-7 space-y-4 border-t border-[#111214]/12 pt-6 text-[14.5px] leading-[1.7] text-[#111214]/82">
                {activeDossier.caseStudyBody
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
              </div>

              {getSafeExternalHref(activeDossier.link) && (
                <div class="mt-8 border-t border-[#111214]/12 pt-6">
                  <a
                    href={getSafeExternalHref(activeDossier.link)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="studio-btn inline-flex items-center gap-2 rounded-[2px] px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#F8F8F6]"
                    style={{ backgroundColor: accent }}
                  >
                    <span>View Published Reference</span>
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
