import type { CSSProperties } from "preact";
import { isSafeWebpDataUrl } from "../../lib/media/webp-data-url";
import { formatSafeHttpsUrl } from "./SafeLink";
import { buildResponsiveImagePlan } from "./responsive-image";

export interface FramedMediaProps {
  src?: string | null;
  alt?: string;
  /** CSS aspect ratio, e.g. "4 / 3" or "4 / 3". */
  ratio?: string;
  /** Optional Tailwind aspect utility for responsive ratios (overrides ratio inline). */
  aspectClass?: string;
  slotLabel?: string;
  caption?: string;
  monogram?: string;
  accentColor?: string;
  eager?: boolean;
  /** Optional sizes hint for responsive selection; defaults to half-width desktop/full-width mobile. */
  sizes?: string;
  class?: string;
  captionClass?: string;
}

function ratioDisplay(ratio?: string): string {
  return (ratio ?? "16 / 9").replace(/\s+/g, "").replace("/", ":");
}

function dimensionsFor(ratio?: string): { width: number; height: number } {
  const match = (ratio ?? "16 / 9").match(/^\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*$/);
  if (!match) return { width: 1200, height: 800 };
  const a = Number(match[1]);
  const b = Number(match[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
    return { width: 1200, height: 800 };
  }
  const width = 1200;
  return { width, height: Math.round((width * b) / a) };
}

function safeMediaSrc(src?: string | null): string | null {
  if (!src) return null;
  if (isSafeWebpDataUrl(src)) return src;
  return formatSafeHttpsUrl(src);
}

/**
 * Shared honest media slot: aspect-correct frame, real <picture>/<img> when a
 * valid URL exists, and a framed tonal fallback with monogram + neutral
 * caption when it is absent or fails to load (the inline runtime swaps to the
 * fallback on error).
 *
 * Responsive delivery notes: see responsive-image.ts. The current KV/R2 media
 * stack stores one immutable WebP per object and has no resizing service, so
 * we emit one real srcset candidate (width descriptor) plus format sources
 * only when the URL is honestly AVIF/WebP. No invented width URLs.
 */
export function FramedMedia({
  src,
  alt,
  ratio,
  aspectClass,
  slotLabel = "Image",
  caption,
  monogram,
  accentColor,
  eager = false,
  sizes,
  class: cls,
  captionClass,
}: FramedMediaProps) {
  const safeSrc = safeMediaSrc(src);
  const dims = dimensionsFor(ratio);
  const label = caption ?? `${slotLabel} · ${ratioDisplay(ratio)}`;
  const plan = safeSrc ? buildResponsiveImagePlan(safeSrc, dims.width, sizes) : null;
  const style: CSSProperties & Record<string, string | number | undefined> = {
    ...(aspectClass ? {} : { aspectRatio: ratio ?? "16 / 9" }),
    ...(accentColor ? { "--media-accent": accentColor } : {}),
  };
  const fallback = (
    <div
      data-media-fallback
      class="m-media__fallback"
      hidden={Boolean(safeSrc)}
      aria-hidden={safeSrc ? "true" : undefined}
    >
      {monogram && (
        <span class="m-media__monogram" aria-hidden="true">
          {monogram}
        </span>
      )}
      <span class={`m-media__caption ${captionClass ?? ""}`.trim()}>{label}</span>
    </div>
  );
  return (
    <div
      data-framed-media
      data-media-ratio={ratioDisplay(ratio)}
      class={`m-media ${aspectClass ?? ""} ${cls ?? ""}`.trim()}
      style={style as CSSProperties}
    >
      {safeSrc && plan ? (
        <picture style={{ display: "contents" }}>
          {plan.sources.map((source) => (
            <source
              key={source.type}
              type={source.type}
              srcset={source.srcset}
              sizes={source.sizes}
            />
          ))}
          <img
            data-media-img
            src={safeSrc}
            srcset={plan.srcset}
            sizes={plan.sizes}
            alt={alt ?? ""}
            width={dims.width}
            height={dims.height}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={eager ? "high" : undefined}
            class="m-media__img"
          />
        </picture>
      ) : (
        fallback
      )}
      {safeSrc ? fallback : null}
    </div>
  );
}

export default FramedMedia;
