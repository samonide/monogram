import { isValidElement, toChildArray, type ComponentChildren, type CSSProperties, type VNode } from "preact";
import type {
  DensityScale,
  FontPairing,
  PortfolioSchemaV1,
  RadiusScale,
  SectionKey,
  StyleTokens,
} from "../../lib/schema/portfolio";

const DEFAULT_SECTION_KEYS: readonly SectionKey[] = [
  "about",
  "highlights",
  "work",
  "services",
  "credentials",
  "contact",
];

const REORDERABLE_SET = new Set<string>(DEFAULT_SECTION_KEYS);

/**
 * Returns the deduplicated section order for rendering, preserving
 * `profile.sectionOrder` and appending any omitted canonical keys.
 */
export function orderedSectionKeys(order?: readonly SectionKey[]): SectionKey[] {
  const seen = new Set<SectionKey>();
  const out: SectionKey[] = [];
  for (const key of order ?? []) {
    if (!seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  for (const key of DEFAULT_SECTION_KEYS) {
    if (!seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

/**
 * Reorders direct child section VNodes with `data-editor-section` according to
 * `profile.sectionOrder` without adding any wrapper DOM node. Non-reorderable
 * children (e.g. voices/FAQ) remain right before `contact` (or at the end).
 */
export function OrderedSections({
  order,
  children,
}: {
  order?: readonly SectionKey[];
  children: ComponentChildren;
}) {
  const flat = toChildArray(children);
  const keyed = new Map<SectionKey, VNode[]>();
  const extras: ComponentChildren[] = [];

  for (const child of flat) {
    if (isValidElement(child)) {
      const section = (child.props as Record<string, unknown>)["data-editor-section"];
      if (typeof section === "string" && REORDERABLE_SET.has(section)) {
        const list = keyed.get(section as SectionKey) ?? [];
        list.push(child);
        keyed.set(section as SectionKey, list);
        continue;
      }
    }
    extras.push(child);
  }

  const keys = orderedSectionKeys(order);
  const out: ComponentChildren[] = [];
  let extrasPlaced = false;
  for (const key of keys) {
    if (key === "contact" && !extrasPlaced && extras.length > 0) {
      out.push(...extras);
      extrasPlaced = true;
    }
    const nodes = keyed.get(key);
    if (nodes) out.push(...nodes);
  }
  if (!extrasPlaced && extras.length > 0) {
    out.push(...extras);
  }
  return <>{out}</>;
}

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
