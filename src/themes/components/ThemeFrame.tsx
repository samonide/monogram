import type { ComponentChildren, CSSProperties } from "preact";
import type {
  DensityScale,
  FontPairing,
  PortfolioSchemaV1,
  RadiusScale,
  StyleTokens,
} from "../../lib/schema/portfolio";

const FONT_PAIRING_VARS: Record<
  FontPairing,
  { "--mg-font-display": string; "--mg-font-body": string }
> = {
  editorial: {
    "--mg-font-display": '"Newsreader", Georgia, serif',
    "--mg-font-body": '"Plus Jakarta Sans", system-ui, sans-serif',
  },
  swiss: {
    "--mg-font-display": '"Plus Jakarta Sans", system-ui, sans-serif',
    "--mg-font-body": '"Plus Jakarta Sans", system-ui, sans-serif',
  },
  mono: {
    "--mg-font-display": '"IBM Plex Mono", ui-monospace, monospace',
    "--mg-font-body": '"Plus Jakarta Sans", system-ui, sans-serif',
  },
  modern: {
    "--mg-font-display": '"Newsreader", Georgia, serif',
    "--mg-font-body": '"IBM Plex Mono", ui-monospace, monospace',
  },
};

const DENSITY_VARS: Record<DensityScale, { "--mg-space-scale": string }> = {
  compact: { "--mg-space-scale": "0.85" },
  comfortable: { "--mg-space-scale": "1" },
  airy: { "--mg-space-scale": "1.2" },
};

const RADIUS_VARS: Record<
  RadiusScale,
  { "--mg-radius-card": string; "--mg-radius-btn": string }
> = {
  sharp: { "--mg-radius-card": "0px", "--mg-radius-btn": "2px" },
  soft: { "--mg-radius-card": "8px", "--mg-radius-btn": "8px" },
  rounded: { "--mg-radius-card": "16px", "--mg-radius-btn": "999px" },
};

export function styleTokensToCssVars(tokens?: StyleTokens): CSSProperties {
  const fontPairing: FontPairing = tokens?.fontPairing ?? "editorial";
  const density: DensityScale = tokens?.density ?? "comfortable";
  const radius: RadiusScale = tokens?.radius ?? "soft";
  return {
    ...FONT_PAIRING_VARS[fontPairing],
    ...DENSITY_VARS[density],
    ...RADIUS_VARS[radius],
  } as CSSProperties;
}

export interface ThemeFrameProps {
  profile: PortfolioSchemaV1;
  children: ComponentChildren;
}

/**
 * Shared wrapper for all 9 Monogram themes.
 * Applies global `styleTokens` CSS custom properties (`--mg-font-display`,
 * `--mg-font-body`, `--mg-space-scale`, `--mg-radius-card`, `--mg-radius-btn`)
 * without altering public tenant layout when `styleTokens` is unset.
 */
export function ThemeFrame({ profile, children }: ThemeFrameProps) {
  const vars = styleTokensToCssVars(profile.styleTokens);
  const tokens = profile.styleTokens;
  return (
    <div
      class="mg-theme-frame"
      data-font-pairing={tokens?.fontPairing ?? "editorial"}
      data-density={tokens?.density ?? "comfortable"}
      data-radius={tokens?.radius ?? "soft"}
      style={vars}
    >
      {children}
    </div>
  );
}
