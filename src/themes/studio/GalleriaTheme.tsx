import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  getSafeExternalHref,
  renderMonogramSvgString,
  STUDIO_FONT_PAIRINGS,
  type PortfolioWorkItem,
} from "../../schema/portfolio";
import type { StudioThemeRenderProps } from "./MonographTheme";

const ASPECT_CYCLE = [
  { frame: "w-[330px]", aspect: "aspect-[6/7]" },
  { frame: "w-[450px]", aspect: "aspect-[16/10]" },
  { frame: "w-[380px]", aspect: "aspect-[4/3]" },
] as const;

function GalleriaArtifactPlate({
  src,
  alt,
  title,
  category,
  year,
  accession,
  accent,
  aspectClass,
}: {
  src?: string;
  alt: string;
  title: string;
  category: string;
  year: string;
  accession: string;
  accent: string;
  aspectClass: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        class={`relative flex w-full flex-col justify-between border border-[#F2EFE9]/12 bg-[#1A1816] p-7 ${aspectClass}`}
      >
        <div class="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[#A8A298] studio-tabular">
          <span>{accession}</span>
          <span>{year}</span>
        </div>
        <div class="my-auto py-4">
          <div class="mb-3 h-[1px] w-10" style={{ backgroundColor: accent }} />
          <p
            class="text-[28px] font-normal leading-[1.12] tracking-[-0.02em] text-[#F2EFE9]"
            style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
          >
            {title}
          </p>
        </div>
        <div class="flex items-center justify-between border-t border-[#F2EFE9]/10 pt-3 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#A8A298]">
          <span>{category}</span>
          <span>Archive Plate</span>
        </div>
      </div>
    );
  }

  return (
    <div class={`relative w-full overflow-hidden bg-[#0D0D0C] ${aspectClass}`}>
      <img
        src={src}
        alt={alt}
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        class="h-full w-full select-none object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}

/**
 * THEME 5 — GALLERIA (Pro)
 * Curated Horizontal Exhibition:
 * Breaks standard vertical scrolling on desktop into a smooth horizontal
 * gallery room (wheel-to-horizontal scroll + pointer drag + subtle bottom
 * minimap scrubber) with variable aspect-ratio framed artifacts, museum wall
 * placards (Title · Year · Discipline), and ambient wall-tone shifts
 * (#111110 / #161412) as you move between works. Gracefully stacks vertically
 * on mobile viewports (< 768px or mobile preview mode).
 */
export function GalleriaTheme({
  doc,
  viewportMode = "desktop",
  onSelectSection,
}: StudioThemeRenderProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startScroll: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScroll: 0, moved: false });

  const [isDragging, setIsDragging] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeRoomIdx, setActiveRoomIdx] = useState(0);
  const [inspectedWork, setInspectedWork] = useState<PortfolioWorkItem | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [narrowScreen, setNarrowScreen] = useState(false);

  useEffect(() => {
    const check = () => setNarrowScreen(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    if (!inspectedWork) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInspectedWork(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inspectedWork]);

  const isVertical = viewportMode === "mobile" || narrowScreen;
  const fonts =
    STUDIO_FONT_PAIRINGS[doc.themeOptions.fontPairing] ??
    STUDIO_FONT_PAIRINGS["aman-serif"];
  const displayFace = '"Cormorant Garamond", "Instrument Serif", Georgia, serif';
  const accent = doc.themeOptions.accentColor || "#C8A97E";
  const monogramSvg = renderMonogramSvgString(doc.identity.monogramConfig, accent, 42);

  const showHighlights = doc.sectionVisibility.highlights !== false && doc.highlights.length > 0;
  const showWork = doc.sectionVisibility.work !== false && doc.work.length > 0;
  const showPractice =
    (doc.sectionVisibility.services !== false && doc.services.length > 0) ||
    (doc.sectionVisibility.credentials !== false && doc.credentials.length > 0) ||
    (doc.sectionVisibility.testimonials !== false && doc.testimonials.length > 0);
  const showContact = doc.sectionVisibility.contact !== false;

  const roomLabels = useMemo(() => {
    const list: string[] = ["00 · Entrance"];
    if (showWork) {
      doc.work.forEach((w, idx) => {
        list.push(`${String(idx + 1).padStart(2, "0")} · ${w.title}`);
      });
    }
    if (showPractice) list.push("Archive · Practice");
    if (showContact) list.push("Desk · Correspondence");
    return list;
  }, [doc.work, showWork, showPractice, showContact]);

  // Ambient wall-tone shift between #111110 and #161412 as visitor moves between rooms
  const wallBg = activeRoomIdx % 2 === 0 ? "#111110" : "#161412";

  const handleRailScroll = () => {
    const el = railRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    const ratio = Math.min(1, Math.max(0, el.scrollLeft / maxScroll));
    setScrollProgress(ratio);
    const roomIdx = Math.min(
      roomLabels.length - 1,
      Math.round(ratio * Math.max(1, roomLabels.length - 1)),
    );
    setActiveRoomIdx(roomIdx);
  };

  const handleWheel = (e: WheelEvent) => {
    if (isVertical || inspectedWork) return;
    const el = railRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) {
      e.preventDefault();
      el.scrollLeft += e.deltaY * 1.15;
    }
  };

  const handlePointerDown = (e: PointerEvent) => {
    if (isVertical) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input")) return;
    const el = railRef.current;
    if (!el) return;
    dragState.current = {
      active: true,
      startX: e.clientX,
      startScroll: el.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: PointerEvent) => {
    if (!dragState.current.active || !railRef.current) return;
    const dx = e.clientX - dragState.current.startX;
    if (Math.abs(dx) > 6) dragState.current.moved = true;
    railRef.current.scrollLeft = dragState.current.startScroll - dx;
  };

  const handlePointerUp = () => {
    dragState.current.active = false;
    setIsDragging(false);
  };

  const scrubTo = (ratio: number) => {
    const el = railRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollTo({ left: ratio * maxScroll, behavior: "smooth" });
  };

  const jumpByRoom = (delta: number) => {
    const next = Math.min(roomLabels.length - 1, Math.max(0, activeRoomIdx + delta));
    const ratio = roomLabels.length <= 1 ? 0 : next / (roomLabels.length - 1);
    scrubTo(ratio);
  };

  const handleCopyEmail = () => {
    if (!doc.contact.email) return;
    navigator.clipboard?.writeText(doc.contact.email).catch(() => {});
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  return (
    <div
      class={`relative flex flex-col text-[#F2EFE9] ${
        isVertical ? "min-h-full" : "h-[740px] min-h-[640px] overflow-hidden"
      }`}
      style={{
        fontFamily: fonts.bodyFont,
        backgroundColor: wallBg,
        transition: "background-color 600ms cubic-bezier(0.23, 1, 0.32, 1)",
      }}
      data-theme="galleria"
      data-wall-tone={wallBg}
    >
      {/* Curatorial Exhibition Header */}
      <header class="flex shrink-0 items-center justify-between gap-4 border-b border-[#F2EFE9]/10 px-6 py-4 sm:px-9">
        <div class="flex min-w-0 items-center gap-3.5">
          <div
            class="h-10 w-10 shrink-0"
            dangerouslySetInnerHTML={{ __html: monogramSvg }}
          />
          <div class="min-w-0">
            <div class="truncate text-[14px] font-medium tracking-[-0.01em] text-[#F2EFE9]">
              {doc.identity.name}
            </div>
            <div
              class="truncate font-mono text-[10px] uppercase tracking-[0.15em] text-[#A8A298]"
              style={{ fontFamily: fonts.monoFont }}
            >
              {doc.identity.location}
            </div>
          </div>
        </div>

        {!isVertical && (
          <div
            class="flex items-center gap-4 font-mono text-[10px] uppercase tracking-[0.15em] text-[#A8A298] studio-tabular"
            style={{ fontFamily: fonts.monoFont }}
          >
            <span>Exhibition Room {String(activeRoomIdx + 1).padStart(2, "0")} / {String(roomLabels.length).padStart(2, "0")}</span>
            <span class="hidden lg:inline text-[#F2EFE9]/30">·</span>
            <span class="hidden lg:inline">Scroll or Drag Horizontally →</span>
          </div>
        )}
      </header>

      {/* Main Gallery Track (Horizontal on Desktop/Tablet, Graceful Vertical Stack on Mobile) */}
      <div
        ref={railRef}
        onScroll={handleRailScroll}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        class={
          isVertical
            ? "flex flex-col divide-y divide-[#F2EFE9]/10 px-5 py-8"
            : `studio-scroll flex flex-1 items-center gap-16 overflow-x-auto overflow-y-hidden px-12 py-8 select-none ${
                isDragging ? "cursor-grabbing" : "cursor-grab"
              }`
        }
      >
        {/* ROOM 00: Exhibition Title Wall */}
        <section
          class={
            isVertical
              ? "pb-10"
              : "flex h-full w-[520px] shrink-0 flex-col justify-between border-r border-[#F2EFE9]/10 pr-12"
          }
          onClick={() => onSelectSection?.("identity")}
        >
          <div>
            <div
              class="font-mono text-[10px] uppercase tracking-[0.18em]"
              style={{ fontFamily: fonts.monoFont, color: accent }}
            >
              Exhibition 00 · {doc.rolePreset}
            </div>

            <h1
              class="mt-4 text-[44px] font-normal leading-[1.02] tracking-[-0.025em] text-[#F2EFE9] sm:text-[58px]"
              style={{ fontFamily: displayFace, textWrap: "balance" }}
            >
              {doc.identity.name}
            </h1>

            <p
              class="mt-3 text-[21px] italic leading-[1.3] text-[#F2EFE9]/75"
              style={{ fontFamily: displayFace }}
            >
              {doc.identity.headline}
            </p>

            <div class="mt-6 max-w-[48ch] space-y-3.5 text-[14px] leading-[1.7] text-[#F2EFE9]/70">
              {doc.identity.bio
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
            </div>
          </div>

          {showHighlights && (
            <div class="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[#F2EFE9]/12 pt-5 studio-tabular">
              {doc.highlights.slice(0, 4).map((h) => (
                <div key={h.id}>
                  <div
                    class="text-[28px] leading-none text-[#F2EFE9]"
                    style={{ fontFamily: displayFace }}
                  >
                    {h.value}
                  </div>
                  <div
                    class="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.13em] text-[#A8A298]"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    {h.label}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ROOM 01..N: Variable Aspect-Ratio Framed Artifacts + Museum Wall Placards */}
        {showWork &&
          doc.work.map((work, idx) => {
            const shape = ASPECT_CYCLE[idx % ASPECT_CYCLE.length];
            const accession = `ACC. ${work.year}.0${idx + 1}`;
            return (
              <article
                key={work.id}
                class={`group flex shrink-0 flex-col justify-center ${
                  isVertical ? "w-full py-10" : `${shape.frame}`
                }`}
              >
                {/* Recessed Museum Frame */}
                <button
                  type="button"
                  onClick={() => {
                    if (dragState.current.moved) return;
                    setInspectedWork(work);
                  }}
                  class="studio-btn block w-full border border-[#F2EFE9]/14 bg-[#181614] p-3 text-left transition-colors duration-200 hover:border-[#F2EFE9]/30"
                >
                  <GalleriaArtifactPlate
                    src={work.coverUrl}
                    alt={work.title}
                    title={work.title}
                    category={work.category}
                    year={work.year}
                    accession={accession}
                    accent={accent}
                    aspectClass={isVertical ? "aspect-[4/3]" : shape.aspect}
                  />
                </button>

                {/* Museum Wall Placard (Title · Year · Discipline) */}
                <div class="mt-4 flex items-start justify-between gap-4 border-t border-[#F2EFE9]/12 pt-3.5">
                  <div class="min-w-0">
                    <div
                      class="font-mono text-[10px] uppercase tracking-[0.15em] text-[#A8A298] studio-tabular"
                      style={{ fontFamily: fonts.monoFont }}
                    >
                      {work.year} · {work.category}
                    </div>
                    <h2
                      class="mt-1.5 text-[23px] font-normal leading-[1.15] tracking-[-0.015em] text-[#F2EFE9]"
                      style={{ fontFamily: displayFace }}
                    >
                      <button
                        type="button"
                        onClick={() => setInspectedWork(work)}
                        class="text-left hover:underline underline-offset-4"
                      >
                        {work.title}
                      </button>
                    </h2>
                    <p class="mt-1.5 line-clamp-2 text-[12.5px] leading-[1.6] text-[#A8A298]">
                      {work.summary}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedWork(work)}
                    class="studio-btn shrink-0 border border-[#F2EFE9]/18 px-2.5 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#F2EFE9] hover:border-[#F2EFE9]/45"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    Inspect ↗
                  </button>
                </div>
              </article>
            );
          })}

        {/* Practice, Credentials & Curatorial Endorsements Wall */}
        {showPractice && (
          <section
            class={
              isVertical
                ? "space-y-8 py-10"
                : "flex h-full w-[480px] shrink-0 flex-col justify-between border-l border-[#F2EFE9]/10 pl-12"
            }
          >
            {doc.sectionVisibility.services !== false && doc.services.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => onSelectSection?.("services")}
                  class="font-mono text-[10px] uppercase tracking-[0.16em]"
                  style={{ fontFamily: fonts.monoFont, color: accent }}
                >
                  Curatorial Practice & Advisory
                </button>
                <div class="mt-4 divide-y divide-[#F2EFE9]/10">
                  {doc.services.slice(0, 3).map((s) => (
                    <div key={s.id} class="py-3 first:pt-0">
                      <div class="flex items-baseline justify-between gap-2">
                        <h3 class="text-[14px] font-medium text-[#F2EFE9]">{s.title}</h3>
                        <span
                          class="shrink-0 font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#A8A298]"
                          style={{ fontFamily: fonts.monoFont }}
                        >
                          {s.cadence}
                        </span>
                      </div>
                      <p class="mt-1 text-[12.5px] leading-[1.58] text-[#A8A298]">
                        {s.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {doc.sectionVisibility.credentials !== false && doc.credentials.length > 0 && (
              <div class="mt-5 border-t border-[#F2EFE9]/10 pt-5">
                <button
                  type="button"
                  onClick={() => onSelectSection?.("credentials")}
                  class="font-mono text-[10px] uppercase tracking-[0.16em] text-[#A8A298]"
                  style={{ fontFamily: fonts.monoFont }}
                >
                  Appointments & Provenance
                </button>
                <div class="mt-3 space-y-2.5">
                  {doc.credentials.slice(0, 3).map((c) => (
                    <div
                      key={c.id}
                      class="flex items-baseline justify-between gap-3 text-[12.5px]"
                    >
                      <div class="min-w-0">
                        <span class="font-medium text-[#F2EFE9]">{c.title}</span>
                        <span class="text-[#A8A298]"> — {c.institution}</span>
                      </div>
                      <span
                        class="shrink-0 font-mono text-[10px] text-[#A8A298] studio-tabular"
                        style={{ fontFamily: fonts.monoFont }}
                      >
                        {c.period}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {doc.sectionVisibility.testimonials !== false && doc.testimonials[0] && (
              <blockquote class="mt-5 border-t border-[#F2EFE9]/10 pt-5">
                <p
                  class="text-[18px] italic leading-[1.4] text-[#F2EFE9]/88"
                  style={{ fontFamily: displayFace }}
                >
                  “{doc.testimonials[0].quote}”
                </p>
                <footer
                  class="mt-2.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#A8A298]"
                  style={{ fontFamily: fonts.monoFont }}
                >
                  {doc.testimonials[0].author} · {doc.testimonials[0].organization}
                </footer>
              </blockquote>
            )}
          </section>
        )}

        {/* Final Wall: Private Viewing & Correspondence */}
        {showContact && (
          <section
            class={
              isVertical
                ? "pt-10"
                : "flex h-full w-[380px] shrink-0 flex-col justify-between border-l border-[#F2EFE9]/10 pl-12 pr-6"
            }
            onClick={() => onSelectSection?.("contact")}
          >
            <div>
              <span
                class="font-mono text-[10px] uppercase tracking-[0.16em]"
                style={{ fontFamily: fonts.monoFont, color: accent }}
              >
                Private Viewing & Inquiries
              </span>
              <h2
                class="mt-4 text-[34px] font-normal leading-[1.08] tracking-[-0.02em] text-[#F2EFE9]"
                style={{ fontFamily: displayFace }}
              >
                Direct Correspondence
              </h2>
              <p class="mt-3 text-[13.5px] leading-[1.65] text-[#A8A298]">
                {doc.identity.availability}
              </p>

              <div class="mt-7 space-y-3 border-t border-[#F2EFE9]/12 pt-5">
                <a
                  href={`mailto:${doc.contact.email}`}
                  onClick={(e) => e.stopPropagation()}
                  class="block text-[20px] text-[#F2EFE9] underline decoration-[#F2EFE9]/25 underline-offset-4 hover:decoration-[#F2EFE9]"
                  style={{ fontFamily: displayFace }}
                >
                  {doc.contact.email}
                </a>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopyEmail();
                  }}
                  class="studio-btn border border-[#F2EFE9]/20 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F2EFE9] hover:border-[#F2EFE9]/45"
                  style={{ fontFamily: fonts.monoFont }}
                >
                  {copiedEmail ? "Email Copied" : "Copy Email Address"}
                </button>
                {doc.contact.phone && (
                  <div
                    class="pt-2 font-mono text-[11px] text-[#A8A298] studio-tabular"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    {doc.contact.phone}
                  </div>
                )}
              </div>

              <div class="mt-6 space-y-2">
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
                      class="flex items-center justify-between border-b border-[#F2EFE9]/10 py-1.5 text-[12.5px] text-[#F2EFE9]/75 hover:text-[#F2EFE9]"
                    >
                      <span>{l.label}</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  );
                })}
              </div>
            </div>

            {!doc.themeOptions.hideFooterBadge && (
              <div
                class="mt-8 border-t border-[#F2EFE9]/10 pt-4 font-mono text-[9.5px] uppercase tracking-[0.15em] text-[#A8A298]/70"
                style={{ fontFamily: fonts.monoFont }}
              >
                Galleria Exhibition · monogram.cv
              </div>
            )}
          </section>
        )}
      </div>

      {/* Subtle Bottom Minimap Scrubber (Desktop / Tablet Horizontal Mode) */}
      {!isVertical && (
        <footer class="flex shrink-0 items-center justify-between gap-6 border-t border-[#F2EFE9]/10 bg-black/25 px-9 py-3">
          <div class="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous gallery room"
              onClick={() => jumpByRoom(-1)}
              class="studio-btn flex h-7 w-7 items-center justify-center border border-[#F2EFE9]/15 font-mono text-[11px] text-[#F2EFE9]/80 hover:border-[#F2EFE9]/40"
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Next gallery room"
              onClick={() => jumpByRoom(1)}
              class="studio-btn flex h-7 w-7 items-center justify-center border border-[#F2EFE9]/15 font-mono text-[11px] text-[#F2EFE9]/80 hover:border-[#F2EFE9]/40"
            >
              →
            </button>
            <span
              class="ml-2 max-w-[220px] truncate font-mono text-[10px] uppercase tracking-[0.14em] text-[#A8A298]"
              style={{ fontFamily: fonts.monoFont }}
            >
              {roomLabels[activeRoomIdx] ?? "Gallery"}
            </span>
          </div>

          {/* Interactive Minimap Scrubber Rail */}
          <div class="flex flex-1 max-w-[360px] items-center gap-3">
            <input
              type="range"
              aria-label="Exhibition minimap scrubber"
              min={0}
              max={1000}
              value={Math.round(scrollProgress * 1000)}
              onInput={(e) => {
                const v = Number((e.currentTarget as HTMLInputElement).value) / 1000;
                scrubTo(v);
              }}
              class="h-1 w-full cursor-pointer appearance-none rounded-none bg-[#F2EFE9]/15 accent-[#C8A97E]"
            />
            <span
              class="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A8A298] studio-tabular"
              style={{ fontFamily: fonts.monoFont }}
            >
              {Math.round(scrollProgress * 100)}%
            </span>
          </div>

          <div
            class="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-[#A8A298]/70 lg:block studio-tabular"
            style={{ fontFamily: fonts.monoFont }}
          >
            Tone {wallBg}
          </div>
        </footer>
      )}

      {/* Bespoke Museum Inspection Reader */}
      {inspectedWork && (
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-[#090908]/92 p-4 backdrop-blur-md sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`Gallery inspection: ${inspectedWork.title}`}
          onClick={() => setInspectedWork(null)}
        >
          <div
            class="studio-popover-in grid max-h-[90vh] w-full max-w-[1060px] overflow-y-auto border border-[#F2EFE9]/15 bg-[#141311] text-[#F2EFE9] md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Left Framed Plate Stage */}
            <div class="flex flex-col justify-between border-b border-[#F2EFE9]/10 bg-[#0E0D0C] p-6 sm:p-9 md:border-r md:border-b-0">
              <div
                class="mb-4 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A8A298] studio-tabular"
                style={{ fontFamily: fonts.monoFont }}
              >
                Accession · {inspectedWork.year} · {inspectedWork.category}
              </div>
              <GalleriaArtifactPlate
                src={inspectedWork.coverUrl}
                alt={inspectedWork.title}
                title={inspectedWork.title}
                category={inspectedWork.category}
                year={inspectedWork.year}
                accession={`ACC. ${inspectedWork.year}`}
                accent={accent}
                aspectClass="aspect-[4/3]"
              />
              <div
                class="mt-4 flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.15em] text-[#A8A298]"
                style={{ fontFamily: fonts.monoFont }}
              >
                <span>{doc.identity.name}</span>
                <span>Gallery Plate</span>
              </div>
            </div>

            {/* Right Curatorial Wall Dossier */}
            <div class="flex flex-col justify-between p-6 sm:p-9">
              <div>
                <div class="flex items-center justify-between gap-3">
                  <span
                    class="font-mono text-[10px] uppercase tracking-[0.16em]"
                    style={{ fontFamily: fonts.monoFont, color: accent }}
                  >
                    Wall Dossier
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectedWork(null)}
                    class="studio-btn border border-[#F2EFE9]/20 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F2EFE9] hover:border-[#F2EFE9]/50"
                    style={{ fontFamily: fonts.monoFont }}
                  >
                    Close [Esc]
                  </button>
                </div>

                <h3
                  class="mt-5 text-[34px] font-normal leading-[1.08] tracking-[-0.02em] text-[#F2EFE9]"
                  style={{ fontFamily: displayFace }}
                >
                  {inspectedWork.title}
                </h3>

                <p class="mt-3 text-[14px] leading-[1.68] text-[#A8A298]">
                  {inspectedWork.summary}
                </p>

                {inspectedWork.metrics.length > 0 && (
                  <dl class="mt-6 grid grid-cols-2 gap-4 border-y border-[#F2EFE9]/12 py-4 studio-tabular">
                    {inspectedWork.metrics.map((m, i) => (
                      <div key={i}>
                        <dt
                          class="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#A8A298]"
                          style={{ fontFamily: fonts.monoFont }}
                        >
                          {m.label}
                        </dt>
                        <dd
                          class="mt-1 text-[24px] leading-none text-[#F2EFE9]"
                          style={{ fontFamily: displayFace }}
                        >
                          {m.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}

                <div class="mt-6 space-y-4 text-[14px] leading-[1.72] text-[#F2EFE9]/82">
                  {inspectedWork.caseStudyBody
                    .split(/\n{2,}/)
                    .filter(Boolean)
                    .map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                </div>
              </div>

              {getSafeExternalHref(inspectedWork.link) && (
                <div class="mt-8 border-t border-[#F2EFE9]/12 pt-5">
                  <a
                    href={getSafeExternalHref(inspectedWork.link)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="studio-btn inline-flex items-center gap-2 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#111110]"
                    style={{ backgroundColor: accent }}
                  >
                    <span>External Monograph</span>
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
