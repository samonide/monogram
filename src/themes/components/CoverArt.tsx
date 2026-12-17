import type { PortfolioSchemaV1, ThemeId } from "../../lib/schema/portfolio";

export type CoverVariant = ThemeId;

function safeAccent(accentColor?: string): string {
  return accentColor && /^#[0-9A-Fa-f]{6}$/.test(accentColor.trim())
    ? accentColor.trim()
    : "#0F172A";
}

function PrecisionArt({ accent, i }: { accent: string; i: number }) {
  const rows = [104, 152, 200, 248, 296];
  return (
    <>
      <rect width="640" height="400" fill="#F7F7F3" />
      {[80, 160, 240, 320, 400, 480, 560].map((x) => (
        <line key={x} x1={x} y1="36" x2={x} y2="364" stroke="#101418" stroke-opacity="0.08" />
      ))}
      {rows.map((y, idx) => (
        <g key={y}>
          <line x1="48" y1={y} x2="592" y2={y} stroke="#101418" stroke-opacity="0.22" />
          <text x="48" y={y - 10} fontFamily="monospace" fontSize="11" fill="#52606D">
            {String(idx + 1).padStart(2, "0")}
          </text>
          <rect
            x="84"
            y={y - 22}
            width={[(i + 2) * 110, 230, 170, 290, 210][idx] % 430 + 70}
            height="12"
            fill={idx === i ? accent : "#101418"}
            opacity={idx === i ? 0.95 : 0.14 + idx * 0.04}
          />
        </g>
      ))}
      <rect x="48" y="52" width="8" height="300" fill={accent} />
      <rect x="548" y="52" width="44" height="44" fill="none" stroke="#101418" stroke-width="1.5" />
      <path d="M548 74h44M570 52v44" stroke="#101418" stroke-width="1" />
      <circle cx={548 - i * 28} cy="332" r="10" fill={accent} />
    </>
  );
}

function FieldNotesArt({ accent, i }: { accent: string; i: number }) {
  return (
    <>
      <rect width="640" height="400" fill="#F4EEDF" />
      {Array.from({ length: 11 }).map((_, k) => (
        <line key={k} x1="54" y1={54 + k * 29} x2="586" y2={54 + k * 29} stroke="#8C7E65" stroke-opacity="0.24" />
      ))}
      <line x1="118" y1="28" x2="118" y2="372" stroke={accent} stroke-opacity="0.42" stroke-width="1.5" />
      <text x="62" y="88" fontFamily="monospace" fontSize="12" fill="#6B6253">
        {["NOTE 01", "NOTE 02", "NOTE 03", "NOTE 04"][i]}
      </text>
      <path d="M150 156 C230 108, 310 194, 392 142 S520 126, 574 164" fill="none" stroke={accent} stroke-width="2" />
      <circle cx={372 + i * 24} cy="250" r={52 - i * 6} fill={accent} opacity="0.14" />
      <circle cx={372 + i * 24} cy="250" r={28 - i * 3} fill="none" stroke={accent} stroke-width="1.5" />
      <rect x="150" y="286" width="214" height="10" fill="#2A261F" opacity="0.72" />
      <rect x="150" y="310" width="130" height="8" fill="#2A261F" opacity="0.38" />
      <path d="M470 314 l20 20 34-42" fill="none" stroke={accent} stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    </>
  );
}

function GalleryArt({ accent, i }: { accent: string; i: number }) {
  return (
    <>
      <rect width="640" height="400" fill="#141414" />
      <rect x="46" y="42" width={i % 2 === 0 ? 348 : 252} height="316" fill={accent} opacity="0.82" />
      <rect
        x={i % 2 === 0 ? 418 : 322}
        y="72"
        width={i % 2 === 0 ? 176 : 272}
        height="132"
        fill="#F2EFE8"
        opacity="0.92"
      />
      <rect
        x={i % 2 === 0 ? 418 : 322}
        y="228"
        width={i % 2 === 0 ? 176 : 172}
        height="130"
        fill="none"
        stroke="#F2EFE8"
        stroke-width="1.5"
        opacity="0.75"
      />
      <circle cx="220" cy="196" r={64 - i * 8} fill="#141414" opacity="0.24" />
      <path d="M70 330h280" stroke="#141414" stroke-width="2" opacity="0.5" />
      <path d="M46 42h18M46 42v18M606 42h-18M606 42v18M46 358h18M46 358v-18M606 358h-18M606 358v-18" stroke="#F2EFE8" stroke-width="1.5" opacity="0.7" />
    </>
  );
}

function EditorialArt({ accent, i }: { accent: string; i: number }) {
  return (
    <>
      <rect width="640" height="400" fill="#FAF6EC" />
      <rect x="34" y="30" width="572" height="340" fill="none" stroke="#161513" stroke-width="1.5" />
      <line x1="320" y1="54" x2="320" y2="346" stroke="#161513" stroke-opacity="0.16" />
      {Array.from({ length: 7 }).map((_, k) => (
        <rect
          key={k}
          x="64"
          y={76 + k * 32}
          width={k === 0 ? 196 : 148 + ((k + i) % 3) * 32}
          height={k === 0 ? 18 : 8}
          fill="#161513"
          opacity={k === 0 ? 0.9 : 0.3}
        />
      ))}
      <text x="354" y="170" fontFamily="Georgia, serif" fontStyle="italic" fontSize="74" fill={accent}>
        {["I", "II", "III", "IV"][i]}
      </text>
      <circle cx="454" cy="270" r="62" fill="none" stroke="#161513" stroke-width="1.5" opacity="0.55" />
      <path d="M354 302h214M354 322h154" stroke="#161513" stroke-width="1.5" opacity="0.35" />
      <rect x="354" y="78" width="10" height="10" fill={accent} />
    </>
  );
}

export interface CoverArtProps {
  accentColor?: string;
  color?: string;
  variant?: CoverVariant;
  index?: number;
  seed?: number;
  class?: string;
  className?: string;
}

/** Deterministic inline-SVG cover artwork — never an image element, aria-hidden. */
export function CoverArt({
  accentColor,
  color,
  variant = "aurelia",
  index = 0,
  seed,
  class: cls,
  className,
}: CoverArtProps) {
  const accent = safeAccent(accentColor ?? color);
  const rawIndex = seed ?? index;
  const i = ((rawIndex % 4) + 4) % 4;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 640 400"
      preserveAspectRatio="xMidYMid slice"
      data-cover-art={variant}
      data-cover-index={i}
      class={cls ?? className ?? "h-full w-full"}
      role="presentation"
    >
      {(variant === "meridian" || variant === "folio" || variant === "dossier" || !variant) && (
        <PrecisionArt accent={accent} i={i} />
      )}
      {(variant === "monograph" || variant === "signal") && <FieldNotesArt accent={accent} i={i} />}
      {(variant === "nocturne" || variant === "salon") && <GalleryArt accent={accent} i={i} />}
      {(variant === "aurelia" || variant === "kinetic") && <EditorialArt accent={accent} i={i} />}
    </svg>
  );
}

export function workImage(
  item: PortfolioSchemaV1["work"]["items"][number],
): string | null {
  const first = item.gallery?.find((entry) => entry.url)?.url;
  return item.thumbnailUrl || first || null;
}
