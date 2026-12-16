/**
 * Honest responsive-image planning for FramedMedia.
 *
 * Current stack limitation: there is no image-resizing service. R2 media
 * objects (users/<userId>/avatar.webp, projects/<itemId>.webp) and the
 * KV-backed /media/<key> route each serve exactly one immutable WebP per
 * object, and neither supports width params or format conversion.
 *
 * To avoid broken URLs or invented width variants, we expose one real
 * candidate in srcset using the frame's width descriptor, plus sizes. If a
 * resizing service (Cloudflare Image Resizing, imgproxy, etc.) is added
 * later, return real width-specific candidates from here instead.
 */

export type ResponsiveImageFormat = "avif" | "webp" | "other";
export type ResponsiveSourceType = "image/avif" | "image/webp";

export interface ResponsiveImageSource {
  type: ResponsiveSourceType;
  srcset: string;
  sizes: string;
}

export interface ResponsiveImagePlan {
  format: ResponsiveImageFormat;
  sources: ResponsiveImageSource[];
  srcset?: string;
  sizes?: string;
}

export const DEFAULT_RESPONSIVE_SIZES = "(min-width: 1024px) 50vw, 100vw";

/** Detect the real format from data URLs, file extensions, or our /media route. */
export function detectImageFormat(src: string): ResponsiveImageFormat {
  const trimmed = src.trim();
  if (trimmed.startsWith("data:image/avif")) return "avif";
  if (trimmed.startsWith("data:image/webp")) return "webp";
  try {
    const url = new URL(trimmed);
    const path = url.pathname.toLowerCase();
    if (path.endsWith(".avif")) return "avif";
    if (path.endsWith(".webp")) return "webp";
    // /media/<key> always returns the stored WebP bytes.
    if (path.startsWith("/media/")) return "webp";
  } catch {
    // Non-URL values are rejected upstream; treat as unknown here.
  }
  return "other";
}

export function buildResponsiveImagePlan(
  src: string,
  width: number,
  sizes: string = DEFAULT_RESPONSIVE_SIZES,
): ResponsiveImagePlan {
  const format = detectImageFormat(src);
  // Inline data URLs are self-contained (preview avatar only) and cannot be
  // meaningfully described by a srcset candidate list.
  if (src.trim().startsWith("data:")) {
    return { format, sources: [] };
  }

  // Single real candidate only. Never add ?w= or alternate paths that the
  // current storage cannot serve.
  const srcset = `${src} ${width}w`;
  const sources: ResponsiveImageSource[] =
    format === "avif"
      ? [{ type: "image/avif", srcset, sizes }]
      : format === "webp"
        ? [{ type: "image/webp", srcset, sizes }]
        : [];

  return { format, sources, srcset, sizes };
}
