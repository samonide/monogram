import { isSafeWebpDataUrl } from "../../lib/media/webp-data-url";
import type { PortfolioSchemaV1 } from "../../lib/schema/portfolio";
import { formatSafeHttpsUrl } from "./SafeLink";

export type Avatar = PortfolioSchemaV1["identity"]["avatar"];

const DARK = "#0F172A";

function channel(hex: string, start: number): number {
  const v = parseInt(hex.slice(start, start + 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** WCAG relative luminance of a #RRGGBB color (0–1). */
export function relativeLuminance(hex: string): number {
  const clean = hex.trim();
  if (!/^#[0-9A-Fa-f]{6}$/.test(clean)) return 0;
  return 0.2126 * channel(clean, 1) + 0.7152 * channel(clean, 3) + 0.0722 * channel(clean, 5);
}

function contrastRatio(a: number, b: number): number {
  const [hi, lo] = a >= b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** Pick #FFFFFF or #0F172A — whichever contrasts more on `accentColor`. */
export function contrastForeground(accentColor: string): string {
  const lum = relativeLuminance(accentColor);
  const vsWhite = contrastRatio(lum, 1);
  const vsDark = contrastRatio(lum, relativeLuminance(DARK));
  return vsWhite >= vsDark ? "#FFFFFF" : DARK;
}

export interface MonogramAvatarProps {
  avatar: Avatar;
  fullName?: string;
  /** Square pixel size rendered as explicit width/height attrs. */
  size?: number;
  class?: string;
  className?: string;
  /**
   * Pre-signup preview avatar (compressed WebP data URL). Rendered
   * only when it passes `isSafeWebpDataUrl` AND the profile has no
   * valid https image — published profiles never carry this.
   */
  previewAvatarDataUrl?: string;
}

export function MonogramAvatar({
  avatar,
  fullName,
  size = 96,
  class: cls,
  className,
  previewAvatarDataUrl,
}: MonogramAvatarProps) {
  const classes = cls ?? className;
  const imageUrl =
    avatar.mode === "image" ? formatSafeHttpsUrl(avatar.imageUrl) : null;
  const previewUrl =
    !imageUrl && previewAvatarDataUrl && isSafeWebpDataUrl(previewAvatarDataUrl)
      ? previewAvatarDataUrl
      : null;

  if (imageUrl || previewUrl) {
    return (
      <img
        src={(imageUrl ?? previewUrl) as string}
        alt={fullName ?? avatar.initials}
        width={size}
        height={size}
        loading="eager"
        decoding="async"
        class={classes ?? "object-cover rounded-full"}
        style={{ width: size, height: size }}
      />
    );
  }

  const accent = /^#[0-9A-Fa-f]{6}$/.test(avatar.accentColor)
    ? avatar.accentColor
    : DARK;
  return (
    <span
      role="img"
      aria-label={fullName ?? avatar.initials}
      class={classes ?? "grid place-items-center rounded-full font-bold select-none"}
      style={{
        width: size,
        height: size,
        backgroundColor: accent,
        color: contrastForeground(accent),
        fontSize: Math.max(14, Math.round(size * 0.34)),
      }}
    >
      {avatar.initials}
    </span>
  );
}
