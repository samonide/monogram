import { useEffect, useState } from "preact/hooks";
import {
  getSafeExternalHref,
  renderMonogramSvgString,
  STUDIO_FONT_PAIRINGS,
  type PortfolioWorkItem,
} from "../../schema/portfolio";
import type { StudioThemeRenderProps } from "./MonographTheme";

function SpecularModule({
  children,
  className = "",
  accent,
  onClick,
  asButton = false,
}: {
  children: preact.ComponentChildren;
  className?: string;
  accent: string;
  onClick?: () => void;
  asButton?: boolean;
}) {
  const [coords, setCoords] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const handleMove = (e: MouseEvent) => {
    const el = e.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  const borderStyle = coords.active
    ? {
        background: `radial-gradient(280px circle at ${coords.x}px ${coords.y}px, ${accent}55, rgba(255,255,255,0.08) 55%, rgba(255,255,255,0.06) 100%)`,
      }
    : {
        background: "rgba(255,255,255,0.08)",
      };

  if (asButton) {
    return (
      <button
        type="button"
        onClick={onClick}
        onMouseMove={handleMove}
        onMouseLeave={() => setCoords((c) => ({ ...c, active: false }))}
        class="studio-btn group relative block w-full rounded-[6px] p-[1px] text-left"
        style={borderStyle}
      >
        <div class={`h-full w-full rounded-[5px] bg-[#111318] ${className}`}>
          {children}
        </div>
      </button>
    );
  }

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setCoords((c) => ({ ...c, active: false }))}
      class="relative rounded-[6px] p-[1px]"
      style={borderStyle}
    >
      <div class={`h-full w-full rounded-[5px] bg-[#111318] ${className}`}>
        {children}
      </div>
    </div>
  );
}

function ObsidianPlate({
  src,
  alt,
  title,
  category,
  year,
  accent,
  aspectClass = "aspect-[16/10]",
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
        class={`relative flex w-full flex-col justify-between overflow-hidden rounded-[4px] border border-white/10 bg-[#0D0F14] p-5 ${aspectClass}`}
      >
        <div class="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-white/45 studio-tabular">
          <span>{category}</span>
          <span>{year}</span>
        </div>
        <div>
          <div class="mb-2 h-[1px] w-10" style={{ backgroundColor: accent }} />
          <p class="text-[16px] font-medium tracking-[-0.02em] text-[#F3F2EE]">
            {title}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div class={`relative w-full overflow-hidden rounded-[4px] border border-white/10 bg-[#0D0F14] ${aspectClass}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        class="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
      />
      <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090A0D]/70 via-transparent to-transparent" />
    </div>
  );
}

/**
 * Obsidian (Free — Dark Hardware Studio)
 * Matte obsidian #090A0D, precision hairline bento grid, live pulsing availability
 * indicator, subtle cursor-tracking specular card borders, crisp monospace telemetry
 * tags, and a bespoke dark frosted-glass project lightbox.
 */
export function ObsidianTheme({
  doc,
  viewportMode = "desktop",
  onSelectSection,
}: StudioThemeRenderProps) {
  const [lightboxWork, setLightboxWork] = useState<PortfolioWorkItem | null>(null);
  const [activeGalleryIdx, setActiveGalleryIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [doc.identity.avatarUrl]);

  useEffect(() => {
    setActiveGalleryIdx(0);
  }, [lightboxWork?.id]);

  useEffect(() => {
    if (!lightboxWork) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxWork(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxWork]);

  const fonts = STUDIO_FONT_PAIRINGS[doc.themeOptions.fontPairing] ?? STUDIO_FONT_PAIRINGS["hardware-mono"];
  const accent = doc.themeOptions.accentColor || "#C8A97E";
  const isMobile = viewportMode === "mobile";
  const isDesktop = viewportMode === "desktop";

  const gapClass =
    doc.themeOptions.density === "compact"
      ? "gap-3"
      : doc.themeOptions.density === "airy"
        ? "gap-5"
        : "gap-4";

  const orderedVisible = doc.sectionOrder.filter(
    (s) => s !== "identity" && doc.sectionVisibility[s] !== false,
  );

  const monogramSvg = renderMonogramSvgString(
    doc.identity.monogramConfig,
    accent,
    40,
  );

  const copyEmail = () => {
    if (!doc.contact.email) return;
    navigator.clipboard?.writeText(doc.contact.email).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      class="relative min-h-full bg-[#090A0D] text-[#F3F2EE]"
      style={{ fontFamily: fonts.bodyFont }}
      data-theme="obsidian"
    >
      {/* Hardware Instrument Top Strip */}
      <header class="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="h-8 w-8 shrink-0"
            dangerouslySetInnerHTML={{ __html: monogramSvg }}
          />
          <span
            class="truncate text-[11px] uppercase tracking-[0.14em] text-white/75"
            style={{ fontFamily: fonts.monoFont }}
          >
            {doc.slug}.monogram.cv
          </span>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <span
            class="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-white/75"
            style={{ fontFamily: fonts.monoFont }}
          >
            <span class="relative flex h-2 w-2">
              <span
                class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
                style={{ backgroundColor: accent }}
              />
              <span
                class="relative inline-flex h-2 w-2 rounded-full"
                style={{ backgroundColor: accent }}
              />
            </span>
            <span class={isMobile ? "hidden" : "inline"}>{doc.identity.location}</span>
          </span>
        </div>
      </header>

      <div class={`mx-auto max-w-[1080px] ${isMobile ? "px-4 py-5" : "px-7 py-8"}`}>
        {/* Bento Identity Header */}
        <section
          class={`grid ${gapClass} ${isDesktop ? "grid-cols-[minmax(0,8fr)_minmax(0,4fr)]" : "grid-cols-1"}`}
          onClick={() => onSelectSection?.("identity")}
        >
          <SpecularModule accent={accent} className="flex flex-col justify-between p-6 sm:p-7">
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span
                  class="text-[10px] uppercase tracking-[0.14em] text-white/45"
                  style={{ fontFamily: fonts.monoFont }}
                >
                  PRINCIPAL DOSSIER · {doc.rolePreset}
                </span>
                <span
                  class="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.12em]"
                  style={{ fontFamily: fonts.monoFont, color: accent }}
                >
                  <span class="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} />
                  {doc.identity.availability}
                </span>
              </div>

              <h1
                class="mt-5 text-[36px] font-semibold leading-[1.04] tracking-[-0.035em] text-[#F3F2EE] sm:text-[44px]"
                style={{ fontFamily: fonts.displayFont }}
              >
                {doc.identity.name}
              </h1>
              <p class="mt-2.5 text-[15px] leading-[1.5] text-white/70">
                {doc.identity.headline}
              </p>

              <div class="mt-5 max-w-[60ch] space-y-3 text-[14px] leading-[1.68] text-white/62">
                {doc.identity.bio
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
              </div>
            </div>

            <div class="mt-7 flex flex-wrap items-center gap-3 border-t border-white/[0.08] pt-5">
              {getSafeExternalHref(doc.contact.bookingUrl) ? (
                <a
                  href={getSafeExternalHref(doc.contact.bookingUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  class="studio-btn inline-flex items-center gap-2 rounded-[4px] px-4 py-2 text-[11px] font-medium uppercase tracking-[0.12em] text-[#090A0D]"
                  style={{ backgroundColor: accent }}
                >
                  <span>{doc.contact.bookingLabel || "Initiate Inquiry"}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              ) : null}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  copyEmail();
                }}
                class="studio-btn rounded-[4px] border border-white/12 bg-white/[0.03] px-3.5 py-2 text-[11px] uppercase tracking-[0.12em] text-white/80 hover:border-white/25"
                style={{ fontFamily: fonts.monoFont }}
              >
                {copied ? "Copied Address" : doc.contact.email}
              </button>
            </div>
          </SpecularModule>

          {/* Right Portrait / Monogram Hardware Plate */}
          <SpecularModule accent={accent} className="flex flex-col justify-between overflow-hidden p-4">
            {doc.identity.avatarUrl && !avatarFailed ? (
              <div class="relative aspect-[4/5] w-full overflow-hidden rounded-[4px] border border-white/10 bg-[#0D0F14]">
                <img
                  src={doc.identity.avatarUrl}
                  alt={doc.identity.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  class="h-full w-full object-cover object-top"
                />
              </div>
            ) : (
              <div class="flex flex-1 flex-col items-center justify-center rounded-[4px] border border-white/[0.08] bg-[#0B0C10] py-12">
                <div
                  class="h-24 w-24"
                  dangerouslySetInnerHTML={{
                    __html: renderMonogramSvgString(
                      { ...doc.identity.monogramConfig, finish: "brass" },
                      accent,
                      96,
                    ),
                  }}
                />
                <span
                  class="mt-4 text-[10px] uppercase tracking-[0.16em] text-white/45"
                  style={{ fontFamily: fonts.monoFont }}
                >
                  {doc.identity.location}
                </span>
              </div>
            )}
            <div
              class="mt-3 flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-white/45 studio-tabular"
              style={{ fontFamily: fonts.monoFont }}
            >
              <span>SIG / {doc.identity.monogramConfig.initials}</span>
              <span>{doc.work.length} WORKS</span>
            </div>
          </SpecularModule>
        </section>

        {/* Ordered Bento Sections */}
        <div class={`mt-5 flex flex-col ${gapClass}`}>
          {orderedVisible.map((sectionId, idx) => {
            const code = String(idx + 1).padStart(2, "0");

            if (sectionId === "highlights") {
              return (
                <section key="highlights" onClick={() => onSelectSection?.("highlights")}>
                  <div
                    class="mb-2.5 flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-white/45 studio-tabular"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    <span>{code} / TELEMETRY & BENCHMARKS</span>
                    <span>VERIFIED METRICS</span>
                  </div>
                  <div
                    class={`grid ${gapClass} ${isMobile ? "grid-cols-2" : "grid-cols-4"}`}
                  >
                    {doc.highlights.map((h) => (
                      <SpecularModule key={h.id} accent={accent} className="p-4">
                        <div
                          class="text-[10px] uppercase tracking-[0.12em] text-white/45"
                          style={{ fontFamily: fonts.monoFont }}
                        >
                          {h.label}
                        </div>
                        <div
                          class="mt-2.5 text-[26px] font-semibold leading-none tracking-[-0.03em] text-[#F3F2EE] studio-tabular"
                          style={{ fontFamily: fonts.displayFont }}
                        >
                          {h.value}
                        </div>
                        {h.context && (
                          <div class="mt-2 text-[11px] leading-[1.45] text-white/50">
                            {h.context}
                          </div>
                        )}
                      </SpecularModule>
                    ))}
                  </div>
                </section>
              );
            }

            if (sectionId === "work") {
              return (
                <section key="work" class="mt-2">
                  <button
                    type="button"
                    onClick={() => onSelectSection?.("work")}
                    class="mb-3 flex w-full items-center justify-between text-[10px] uppercase tracking-[0.14em] text-white/45 studio-tabular"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    <span>{code} / SELECTED WORKS & INSTRUMENTS</span>
                    <span>CLICK MODULE TO INSPECT</span>
                  </button>
                  <div
                    class={`grid ${gapClass} ${isMobile ? "grid-cols-1" : "grid-cols-2"}`}
                  >
                    {doc.work.map((work, wIdx) => (
                      <SpecularModule
                        key={work.id}
                        accent={accent}
                        asButton
                        onClick={() => setLightboxWork(work)}
                        className="flex flex-col justify-between p-4"
                      >
                        <div>
                          <ObsidianPlate
                            src={work.coverUrl}
                            alt={work.title}
                            title={work.title}
                            category={work.category}
                            year={work.year}
                            accent={accent}
                          />
                          <div
                            class="mt-4 flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-white/45 studio-tabular"
                            style={{ fontFamily: fonts.monoFont }}
                          >
                            <span>
                              {String(wIdx + 1).padStart(2, "0")} · {work.category}
                            </span>
                            <span>{work.year}</span>
                          </div>
                          <h3 class="mt-1.5 text-[16px] font-medium tracking-[-0.02em] text-[#F3F2EE]">
                            {work.title}
                          </h3>
                          <p class="mt-1.5 text-[13px] leading-[1.6] text-white/60">
                            {work.summary}
                          </p>
                        </div>

                        {work.metrics.length > 0 && (
                          <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/[0.07] pt-3 text-[11px] studio-tabular" style={{ fontFamily: fonts.monoFont }}>
                            {work.metrics.slice(0, 3).map((m, mi) => (
                              <span key={mi} class="text-white/50">
                                <span style={{ color: accent }}>{m.value}</span> {m.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </SpecularModule>
                    ))}
                  </div>
                </section>
              );
            }

            if (sectionId === "services") {
              return (
                <section key="services" class="mt-2">
                  <button
                    type="button"
                    onClick={() => onSelectSection?.("services")}
                    class="mb-2.5 block text-[10px] uppercase tracking-[0.14em] text-white/45 studio-tabular"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    {code} / ADVISORY & CAPABILITIES
                  </button>
                  <div class={`grid ${gapClass} ${isMobile ? "grid-cols-1" : "grid-cols-2"}`}>
                    {doc.services.map((srv) => (
                      <SpecularModule key={srv.id} accent={accent} className="p-5">
                        <div class="flex items-start justify-between gap-3">
                          <h3 class="text-[14.5px] font-medium tracking-[-0.015em] text-[#F3F2EE]">
                            {srv.title}
                          </h3>
                          <span
                            class="shrink-0 text-[10px] uppercase tracking-[0.12em] text-white/45"
                            style={{ fontFamily: fonts.monoFont }}
                          >
                            {srv.cadence}
                          </span>
                        </div>
                        <p class="mt-2.5 text-[13px] leading-[1.65] text-white/60">
                          {srv.description}
                        </p>
                      </SpecularModule>
                    ))}
                  </div>
                </section>
              );
            }

            if (sectionId === "credentials") {
              return (
                <section key="credentials" class="mt-2">
                  <button
                    type="button"
                    onClick={() => onSelectSection?.("credentials")}
                    class="mb-2.5 block text-[10px] uppercase tracking-[0.14em] text-white/45 studio-tabular"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    {code} / APPOINTMENTS & RECORD
                  </button>
                  <SpecularModule accent={accent} className="divide-y divide-white/[0.07]">
                    {doc.credentials.map((cred) => (
                      <div
                        key={cred.id}
                        class="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4"
                      >
                        <div>
                          <div class="text-[14px] font-medium text-[#F3F2EE]">
                            {cred.title}
                          </div>
                          <div class="mt-0.5 text-[12.5px] text-white/55">
                            {cred.institution}
                            {cred.detail ? ` · ${cred.detail}` : ""}
                          </div>
                        </div>
                        <span
                          class="text-[11px] text-white/45 studio-tabular"
                          style={{ fontFamily: fonts.monoFont }}
                        >
                          {cred.period}
                        </span>
                      </div>
                    ))}
                  </SpecularModule>
                </section>
              );
            }

            if (sectionId === "testimonials" && doc.testimonials.length > 0) {
              return (
                <section key="testimonials" class="mt-2">
                  <button
                    type="button"
                    onClick={() => onSelectSection?.("testimonials")}
                    class="mb-2.5 block text-[10px] uppercase tracking-[0.14em] text-white/45 studio-tabular"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    {code} / PEER VERIFICATION
                  </button>
                  <div class={`grid ${gapClass}`}>
                    {doc.testimonials.map((t) => (
                      <SpecularModule key={t.id} accent={accent} className="p-5">
                        <blockquote class="text-[14.5px] leading-[1.68] text-white/85">
                          “{t.quote}”
                        </blockquote>
                        <div
                          class="mt-3 text-[11px] uppercase tracking-[0.1em] text-white/50"
                          style={{ fontFamily: fonts.monoFont }}
                        >
                          {t.author} · {t.role} · {t.organization}
                        </div>
                      </SpecularModule>
                    ))}
                  </div>
                </section>
              );
            }

            if (sectionId === "contact") {
              return (
                <section key="contact" class="mt-2">
                  <SpecularModule accent={accent} className="p-6">
                    <div class="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectSection?.("contact")}
                          class="text-[10px] uppercase tracking-[0.14em] text-white/45 studio-tabular"
                          style={{ fontFamily: fonts.monoFont }}
                        >
                          {code} / DIRECT CHANNEL
                        </button>
                        <div class="mt-2 text-[18px] font-medium tracking-[-0.02em] text-[#F3F2EE]">
                          {doc.contact.email}
                        </div>
                        {doc.contact.locationNote && (
                          <div class="mt-1 text-[12.5px] text-white/50">
                            {doc.contact.locationNote}
                          </div>
                        )}
                      </div>
                      <div class="flex flex-wrap items-center gap-3">
                        {doc.contact.links.map((l) => {
                          const href = getSafeExternalHref(l.url);
                          return href ? (
                            <a
                              key={l.id}
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              class="studio-btn rounded-[4px] border border-white/12 px-3 py-1.5 text-[11px] text-white/75 hover:border-white/30 hover:text-white"
                            >
                              {l.label} ↗
                            </a>
                          ) : null;
                        })}
                      </div>
                    </div>
                  </SpecularModule>

                  {!doc.themeOptions.hideFooterBadge && (
                    <footer
                      class="mt-6 flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-white/35 studio-tabular"
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      <span>OBSIDIAN · MONOGRAM.CV</span>
                      <span>{doc.identity.name}</span>
                    </footer>
                  )}
                </section>
              );
            }

            return null;
          })}
        </div>
      </div>

      {/* Bespoke Dark Frosted-Glass Project Lightbox */}
      {lightboxWork && (
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-[#040507]/78 p-4 backdrop-blur-[18px] studio-backdrop-in sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`Project Lightbox: ${lightboxWork.title}`}
          onClick={() => setLightboxWork(null)}
        >
          <div
            class="studio-popover-in flex max-h-[90vh] w-full max-w-[820px] flex-col overflow-hidden rounded-[8px] border border-white/15 bg-[#0F1116]/95 text-[#F3F2EE]"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="flex items-center justify-between border-b border-white/10 px-6 py-3.5">
              <div
                class="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-white/55 studio-tabular"
                style={{ fontFamily: fonts.monoFont }}
              >
                <span style={{ color: accent }}>{lightboxWork.year}</span>
                <span>/</span>
                <span>{lightboxWork.category}</span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxWork(null)}
                class="studio-btn rounded-[4px] border border-white/15 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-white/80 hover:border-white/35"
                style={{ fontFamily: fonts.monoFont }}
              >
                Close ✕
              </button>
            </div>

            <div class="studio-scroll overflow-y-auto p-6">
              {(() => {
                const imgs = lightboxWork.gallery.length
                  ? lightboxWork.gallery
                  : lightboxWork.coverUrl
                    ? [lightboxWork.coverUrl]
                    : [];
                const currentImg = imgs[activeGalleryIdx] ?? "";
                return (
                  <div>
                    <ObsidianPlate
                      src={currentImg}
                      alt={lightboxWork.title}
                      title={lightboxWork.title}
                      category={lightboxWork.category}
                      year={lightboxWork.year}
                      accent={accent}
                      aspectClass="aspect-[16/9]"
                    />
                    {imgs.length > 1 && (
                      <div class="mt-3 flex items-center gap-2">
                        {imgs.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setActiveGalleryIdx(idx)}
                            class={`studio-btn rounded-[3px] border px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] studio-tabular ${
                              activeGalleryIdx === idx
                                ? "border-white/40 bg-white/12 text-white"
                                : "border-white/10 text-white/45 hover:text-white/80"
                            }`}
                            style={{ fontFamily: fonts.monoFont }}
                          >
                            Plate {String(idx + 1).padStart(2, "0")}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              <h2
                class="mt-6 text-[28px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#F3F2EE]"
                style={{ fontFamily: fonts.displayFont }}
              >
                {lightboxWork.title}
              </h2>
              <p class="mt-2.5 text-[14.5px] leading-[1.65] text-white/72">
                {lightboxWork.summary}
              </p>

              {lightboxWork.metrics.length > 0 && (
                <div class="mt-5 grid grid-cols-3 gap-3">
                  {lightboxWork.metrics.map((m, i) => (
                    <div
                      key={i}
                      class="rounded-[4px] border border-white/10 bg-white/[0.03] p-3.5"
                    >
                      <div
                        class="text-[10px] uppercase tracking-[0.12em] text-white/45"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        {m.label}
                      </div>
                      <div
                        class="mt-1.5 text-[20px] font-semibold tracking-[-0.02em] studio-tabular"
                        style={{ color: accent, fontFamily: fonts.displayFont }}
                      >
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div class="mt-6 space-y-3.5 border-t border-white/10 pt-5 text-[14px] leading-[1.7] text-white/72">
                {lightboxWork.caseStudyBody
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
              </div>

              {getSafeExternalHref(lightboxWork.link) && (
                <div class="mt-6 border-t border-white/10 pt-5">
                  <a
                    href={getSafeExternalHref(lightboxWork.link)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="studio-btn inline-flex items-center gap-2 rounded-[4px] px-4 py-2 text-[11px] font-medium uppercase tracking-[0.12em] text-[#090A0D]"
                    style={{ backgroundColor: accent }}
                  >
                    <span>Open Source Publication</span>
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
