import { z } from "zod";

/**
 * Unified Portfolio Schema v1 — the single data contract every theme,
 * wizard preset and console editor consumes (DESIGN.md §4).
 * Adding themes/presets never requires a DB migration: new fields land
 * here as optional, enforced by schemaVersion bumps only when breaking.
 */

export const ProfessionPresetSchema = z.enum([
  "doctor",
  "researcher",
  "consultant",
  "freelancer",
  "educator",
  "general",
]);
export type ProfessionPreset = z.infer<typeof ProfessionPresetSchema>;

import {
  ALL_THEME_IDS,
  DEFAULT_THEME_ID,
  FREE_THEME_IDS,
  NEW_THEME_IDS,
  migrateProfileTheme,
  migrateThemeId,
  type ThemeId,
} from "./theme-migration";

export const ThemeIdSchema = z.enum(NEW_THEME_IDS);
export type { ThemeId };
export { ALL_THEME_IDS, DEFAULT_THEME_ID, FREE_THEME_IDS, migrateProfileTheme, migrateThemeId };

export const SectionKeySchema = z.enum([
  "about",
  "highlights",
  "work",
  "services",
  "credentials",
  "contact",
]);
export type SectionKey = z.infer<typeof SectionKeySchema>;

export const FontPairingSchema = z.enum(["editorial", "swiss", "mono", "modern"]);
export type FontPairing = z.infer<typeof FontPairingSchema>;

export const DensityScaleSchema = z.enum(["compact", "comfortable", "airy"]);
export type DensityScale = z.infer<typeof DensityScaleSchema>;

export const RadiusScaleSchema = z.enum(["sharp", "soft", "rounded"]);
export type RadiusScale = z.infer<typeof RadiusScaleSchema>;

export const StyleTokensSchema = z.object({
  fontPairing: FontPairingSchema.optional(),
  density: DensityScaleSchema.optional(),
  radius: RadiusScaleSchema.optional(),
});
export type StyleTokens = z.infer<typeof StyleTokensSchema>;

export type Plan = "free" | "pro";
export const PlanSchema = z.enum(["free", "pro"]);

export const FREE_WORK_ITEM_LIMIT = 4;
export const PRO_WORK_ITEM_LIMIT = 8;

/** https:// URLs only — rejects javascript:, data:, http:, //host, bare hosts. */
export function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.length > 0;
  } catch {
    return false;
  }
}

export const safeHttpsUrlSchema = z
  .string()
  .trim()
  .max(2048, "URL is too long")
  .refine(isHttpsUrl, { message: "Must be a valid https:// URL" });

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Must be a 6-digit hex color like #0F172A");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** E.164: leading +, country code starting 1-9, 8–15 digits total. */
export const E164_RE = /^\+[1-9]\d{7,14}$/;

function trimmedString(min: number, max: number) {
  return z.string().trim().min(min).max(max);
}

const idSchema = z.string().trim().min(1).max(64);

/** Optional text field: empty/whitespace-only strings normalize to absent. */
function optionalText(max: number) {
  return z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().max(max).optional(),
  );
}

/** Optional https URL: empty strings normalize to absent. */
const optionalHttpsUrl = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  safeHttpsUrlSchema.optional(),
);

export const ContactPrimaryActionSchema = z
  .object({
    type: z.enum(["email", "whatsapp", "phone", "booking", "url"]),
    label: trimmedString(1, 80),
    value: trimmedString(1, 512),
  })
  .superRefine((action, ctx) => {
    if (action.type === "email") {
      if (!EMAIL_RE.test(action.value)) {
        ctx.addIssue({
          code: "custom",
          path: ["value"],
          message: "Email action requires a valid email address",
        });
      }
    } else if (action.type === "whatsapp" || action.type === "phone") {
      if (!E164_RE.test(action.value)) {
        ctx.addIssue({
          code: "custom",
          path: ["value"],
          message: `${action.type} action requires an E.164 number like +447700900000`,
        });
      }
    } else if (action.type === "booking" || action.type === "url") {
      if (!isHttpsUrl(action.value)) {
        ctx.addIssue({
          code: "custom",
          path: ["value"],
          message: `${action.type} action requires a valid https:// URL`,
        });
      }
    }
  });

export const ContactLinkPlatformSchema = z.enum([
  "linkedin",
  "scholar",
  "orcid",
  "github",
  "x",
  "youtube",
  "instagram",
  "website",
]);

export const PortfolioSchemaV1 = z
  .object({
    schemaVersion: z.literal(1),
    identity: z
      .object({
        fullName: trimmedString(2, 80),
        headline: trimmedString(4, 120),
        location: z.string().trim().max(80).optional(),
        preset: ProfessionPresetSchema,
        avatar: z
          .object({
            mode: z.enum(["monogram", "image"]),
            initials: z
              .string()
              .trim()
              .regex(/^[A-Z0-9]{1,3}$/, "Initials must be 1–3 uppercase characters"),
            accentColor: hexColorSchema,
            imageUrl: safeHttpsUrlSchema.optional(),
          })
          .superRefine((avatar, ctx) => {
            if (avatar.mode === "image" && !avatar.imageUrl) {
              ctx.addIssue({
                code: "custom",
                path: ["imageUrl"],
                message: "Avatar imageUrl is required when mode is 'image'",
              });
            }
          }),
      }),
    about: z.object({
      enabled: z.boolean(),
      titleOverride: z.string().trim().max(80).optional(),
      bio: z.string().max(1200),
    }),
    highlights: z.object({
      enabled: z.boolean(),
      titleOverride: z.string().trim().max(80).optional(),
      items: z
        .array(
          z.object({
            id: idSchema,
            label: trimmedString(1, 80),
            value: trimmedString(1, 40),
          }),
        )
        .max(4),
    }),
    work: z.object({
      enabled: z.boolean(),
      titleOverride: z.string().trim().max(80).optional(),
      // Absolute schema ceiling is the Pro limit; the Free limit (4) is
      // enforced per-plan by enforcePlanEntitlements() at publish time.
      items: z
        .array(
          z.object({
            id: idSchema,
            title: trimmedString(1, 100),
            subtitle: z.string().trim().max(80).optional(),
            description: z.string().max(320),
            url: optionalHttpsUrl,
            tag: z.string().trim().max(40).optional(),
            thumbnailUrl: optionalHttpsUrl,
            body: optionalText(6000),
            role: optionalText(80),
            period: optionalText(60),
            documentUrl: optionalHttpsUrl,
            metrics: z
              .array(
                z.object({
                  label: trimmedString(1, 80),
                  value: trimmedString(1, 40),
                }),
              )
              .max(6)
              .optional(),
            gallery: z
              .array(
                z.object({
                  url: safeHttpsUrlSchema,
                  alt: optionalText(160),
                  caption: optionalText(200),
                }),
              )
              .max(8)
              .optional(),
          }),
        )
        .max(PRO_WORK_ITEM_LIMIT),
    }),
    services: z.object({
      enabled: z.boolean(),
      titleOverride: z.string().trim().max(80).optional(),
      items: z
        .array(
          z.object({
            id: idSchema,
            name: trimmedString(1, 80),
            description: z.string().trim().max(200).optional(),
            meta: z.string().trim().max(80).optional(),
          }),
        )
        .max(6),
    }),
    credentials: z.object({
      enabled: z.boolean(),
      titleOverride: z.string().trim().max(80).optional(),
      items: z
        .array(
          z.object({
            id: idSchema,
            title: trimmedString(1, 100),
            organization: trimmedString(1, 100),
            period: z.string().trim().max(60).optional(),
          }),
        )
        .max(6),
    }),
    contact: z.object({
      ctaHeading: z.string().trim().max(80).optional(),
      primaryAction: ContactPrimaryActionSchema,
      links: z
        .array(
          z.object({
            id: idSchema,
            platform: ContactLinkPlatformSchema,
            label: z.string().trim().max(80).optional(),
            url: safeHttpsUrlSchema,
          }),
        )
        .max(6),
    }),
    sectionOrder: z
      .array(SectionKeySchema)
      .max(6)
      .refine((keys) => new Set(keys).size === keys.length, {
        message: "sectionOrder must not contain duplicates",
      }),
    hiddenSections: z
      .array(SectionKeySchema)
      .max(6)
      .refine((keys) => new Set(keys).size === keys.length, {
        message: "hiddenSections must not contain duplicates",
      })
      .optional(),
    styleTokens: StyleTokensSchema.optional(),
    availability: z
      .object({
        status: z.enum(["available", "limited", "unavailable"]),
        note: optionalText(160),
        updatedAt: optionalText(40),
      })
      .optional(),
    publications: z
      .array(
        z.object({
          title: trimmedString(1, 200),
          venue: optionalText(120),
          year: optionalText(20),
          doi: optionalText(120),
          url: optionalHttpsUrl,
        }),
      )
      .max(12)
      .optional(),
    testimonials: z
      .array(
        z.object({
          quote: trimmedString(10, 600),
          author: trimmedString(1, 80),
          role: optionalText(80),
        }),
      )
      .max(4)
      .optional(),
    faq: z
      .array(
        z.object({
          question: trimmedString(4, 200),
          answer: trimmedString(1, 800),
        }),
      )
      .max(8)
      .optional(),
    cvUrl: optionalHttpsUrl,
    languages: z.array(trimmedString(1, 40)).max(8).optional(),
    inquiry: z
      .object({
        enabled: z.boolean(),
        heading: optionalText(80),
        intro: optionalText(320),
        topics: z.array(trimmedString(1, 60)).max(8).optional(),
        allowPhone: z.boolean().optional(),
        allowOrganisation: z.boolean().optional(),
        successMessage: optionalText(200),
      })
      .optional(),
    theme: z.object({
      id: ThemeIdSchema,
      accentColor: hexColorSchema,
      hideFooterBadge: z.boolean(),
    }),
    seo: z
      .object({
        title: z.string().trim().max(160).optional(),
        description: z.string().trim().max(320).optional(),
        ogImageUrl: optionalHttpsUrl,
        noIndex: z.boolean().optional(),
      })
      .optional(),
  });

export type PortfolioSchemaV1 = z.infer<typeof PortfolioSchemaV1>;
export type ContactPrimaryAction = z.infer<typeof ContactPrimaryActionSchema>;

/** Parse + validate an unknown value against the v1 contract (legacy themes migrated first). */
export function parsePortfolio(data: unknown): PortfolioSchemaV1 {
  return PortfolioSchemaV1.parse(migrateProfileTheme(data));
}

/** Safe parse with legacy theme migration applied first. */
export function safeParsePortfolio(data: unknown) {
  return PortfolioSchemaV1.safeParse(migrateProfileTheme(data));
}

/**
 * Single canonical section visibility truth:
 * - Returns `false` if `profile.hiddenSections` includes `key`.
 * - When `hiddenSections` is absent (legacy profile), falls back to the
 *   section's `enabled` boolean (for about/highlights/work/services/credentials).
 */
export function isSectionVisible(profile: PortfolioSchemaV1, key: SectionKey): boolean {
  if (profile.hiddenSections) {
    return !profile.hiddenSections.includes(key);
  }
  switch (key) {
    case "about":
      return profile.about.enabled;
    case "highlights":
      return profile.highlights.enabled;
    case "work":
      return profile.work.enabled;
    case "services":
      return profile.services.enabled;
    case "credentials":
      return profile.credentials.enabled;
    case "contact":
      return true;
  }
}

/**
 * Atomically update both `hiddenSections` and the section's `enabled` flag
 * (never mutating input) so legacy renderers and the visual editor stay in sync.
 */
export function setSectionVisibility(
  profile: PortfolioSchemaV1,
  key: SectionKey,
  visible: boolean,
): PortfolioSchemaV1 {
  const next = structuredClone(profile);
  const currentHidden = new Set<SectionKey>(
    next.hiddenSections ??
      (["about", "highlights", "work", "services", "credentials"] as const).filter(
        (k) => !next[k].enabled,
      ),
  );
  if (visible) {
    currentHidden.delete(key);
  } else {
    currentHidden.add(key);
  }
  next.hiddenSections = Array.from(currentHidden);
  if (key !== "contact") {
    next[key].enabled = visible;
  }
  return next;
}

// ---------------------------------------------------------------------------
// Slugs (DESIGN.md §6)
// ---------------------------------------------------------------------------

/** Literally the DESIGN.md §6 pattern: 1 char, or 3–32 chars. */
export const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$/;
export const SLUG_PATTERN = SLUG_REGEX;

const RESERVED_SLUG_LIST = [
  "www",
  "app",
  "api",
  "assets",
  "fallback",
  "admin",
  "mail",
  "smtp",
  "status",
  "blog",
  "docs",
  "cdn",
  "support",
  "help",
  "billing",
  "auth",
  "login",
  "signup",
  "dashboard",
  "wizard",
  "preview",
  "monogram",
] as const;

/**
 * Blocklist usable both ways: `RESERVED_SLUGS.includes(slug)` (array)
 * and `RESERVED_SLUGS.has(slug)` (Set-style).
 */
export const RESERVED_SLUGS: readonly string[] & {
  has(value: string): boolean;
} = Object.assign([...RESERVED_SLUG_LIST], {
  has: (value: string) => (RESERVED_SLUG_LIST as readonly string[]).includes(value),
});

export interface SlugValidationResult {
  ok: boolean;
  valid: boolean;
  /** Normalized (trimmed, lowercased) slug candidate. */
  slug: string;
  reserved: boolean;
  error: string | null;
}

/**
 * Validate a candidate handle for a portfolio path (`/p/<slug>`).
 * Normalizes surrounding whitespace and case before checking format
 * (`^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$`) and the reserved blocklist.
 */
export function validateSlug(raw: unknown): SlugValidationResult {
  if (typeof raw !== "string") {
    return { ok: false, valid: false, slug: "", reserved: false, error: "Slug must be a string" };
  }
  const slug = raw.trim().toLowerCase();
  if (slug.length === 0) {
    return { ok: false, valid: false, slug, reserved: false, error: "Slug is required" };
  }
  const reserved = RESERVED_SLUGS.includes(slug);
  if (reserved) {
    return { ok: false, valid: false, slug, reserved, error: "Slug is reserved" };
  }
  if (!SLUG_REGEX.test(slug)) {
    return {
      ok: false,
      valid: false,
      slug,
      reserved,
      error:
        "Slug must be 1 or 3–32 characters: lowercase letters, digits and hyphens, not starting or ending with a hyphen",
    };
  }
  return { ok: true, valid: true, slug, reserved, error: null };
}

export function isValidSlug(raw: unknown): boolean {
  return validateSlug(raw).ok;
}

// ---------------------------------------------------------------------------
// Plan entitlements (DESIGN.md §1 tier table)
// ---------------------------------------------------------------------------

export interface PlanEntitlementResult {
  ok: boolean;
  valid: boolean;
  /** Human-readable violations found in the *submitted* profile. */
  errors: string[];
  /** Normalized copy with Free-tier rules applied (never mutates input). */
  profile: PortfolioSchemaV1;
  /** Alias of `profile` (the normalized copy). */
  normalized: PortfolioSchemaV1;
}

/**
 * Enforce Free vs. Pro entitlements for a profile.
 *
 * - Free: only Aurelia / Meridian / Monograph, max 4 work items,
 *   `theme.hideFooterBadge` forced to `false`.
 * - Pro: all 9 themes, up to 8 work items, badge hiding allowed.
 *
 * Returns the violations found plus a normalized copy with the rules
 * applied (disallowed theme → a free theme, work items clamped,
 * badge flag forced off on Free), so publish flows can either reject
 * (`!ok`) or persist the normalized profile.
 */
export function enforcePlanEntitlements(
  profile: PortfolioSchemaV1,
  plan: Plan,
): PlanEntitlementResult {
  const errors: string[] = [];
  const normalized: PortfolioSchemaV1 = structuredClone(profile);
  normalized.theme.id = migrateThemeId(normalized.theme.id);

  if (plan === "free") {
    if (!FREE_THEME_IDS.includes(normalized.theme.id)) {
      errors.push(
        `Theme '${normalized.theme.id}' requires Pro; Free allows ${FREE_THEME_IDS.join(", ")}`,
      );
      normalized.theme.id = DEFAULT_THEME_ID;
    }
    const limit = FREE_WORK_ITEM_LIMIT;
    if (normalized.work.items.length > limit) {
      errors.push(
        `Free plan allows at most ${limit} work items; got ${normalized.work.items.length}`,
      );
      normalized.work.items = normalized.work.items.slice(0, limit);
    }
    if (normalized.theme.hideFooterBadge) {
      errors.push("Hiding the footer badge requires Pro");
      normalized.theme.hideFooterBadge = false;
    }
  } else {
    if (normalized.work.items.length > PRO_WORK_ITEM_LIMIT) {
      errors.push(
        `Pro plan allows at most ${PRO_WORK_ITEM_LIMIT} work items; got ${normalized.work.items.length}`,
      );
      normalized.work.items = normalized.work.items.slice(0, PRO_WORK_ITEM_LIMIT);
    }
  }

  return { ok: errors.length === 0, valid: errors.length === 0, errors, profile: normalized, normalized };
}

/** Convenience: violation messages only (empty array = compliant). */
export function validatePlanEntitlements(
  profile: PortfolioSchemaV1,
  plan: Plan,
): string[] {
  return enforcePlanEntitlements(profile, plan).errors;
}

function isSafeAssetPathSuffix(rest: string): boolean {
  if (!rest || rest.startsWith("/") || rest.includes("\\") || rest.includes("%")) {
    return false;
  }
  return rest.split("/").every(
    (segment) =>
      segment.length > 0 &&
      segment !== "." &&
      segment !== ".." &&
      /^[A-Za-z0-9_.-]+$/.test(segment),
  );
}

function isAllowedR2AssetUrl(url: URL, assetsBaseUrl: string, userId?: string): boolean {
  if (!isHttpsUrl(assetsBaseUrl)) return false;
  try {
    const base = new URL(assetsBaseUrl);
    if (url.origin !== base.origin) return false;
    const basePath = base.pathname.replace(/\/+$/, "");
    const expectedPrefix = userId
      ? `${basePath}/users/${userId}/`
      : `${basePath}/users/`;
    if (!url.pathname.startsWith(expectedPrefix)) return false;
    return isSafeAssetPathSuffix(url.pathname.slice(expectedPrefix.length));
  } catch {
    return false;
  }
}

const PAGES_DEV_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/** Project root for a Cloudflare Pages hostname: `<project>.pages.dev`. */
function pagesProjectRoot(hostname: string): string | null {
  const labels = hostname.toLowerCase().replace(/\.$/, "").split(".");
  if (labels.length < 3) return null;
  const root = labels.slice(-3);
  if (root[1] !== "pages" || root[2] !== "dev") return null;
  if (!PAGES_DEV_LABEL_RE.test(root[0] ?? "")) return null;
  return root.join(".");
}

/**
 * Match the configured app host or a same-project Cloudflare Pages preview
 * hostname (`<branch>.<project>.pages.dev`), e.g. preview deployments.
 */
function isSameKvMediaHost(hostname: string, appHostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  const app = appHostname.toLowerCase().replace(/\.$/, "");
  if (host === app) return true;
  const root = pagesProjectRoot(app);
  if (!root) return false;
  if (host === root) return true;
  const suffix = `.${root}`;
  if (!host.endsWith(suffix)) return false;
  const prefix = host.slice(0, -suffix.length);
  return prefix.split(".").every((label) => PAGES_DEV_LABEL_RE.test(label));
}

function isAllowedKvMediaUrl(url: URL, appHost: string | undefined, userId?: string): boolean {
  if (!userId || !appHost) return false;
  const raw = appHost.trim();
  if (!raw) return false;
  try {
    const app = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (
      app.protocol !== "https:" ||
      app.username ||
      app.password ||
      app.pathname !== "/" ||
      app.search ||
      app.hash
    ) {
      return false;
    }
    if (url.port !== app.port || !isSameKvMediaHost(url.hostname, app.hostname)) {
      return false;
    }
    const prefix = `/media/users/${userId}/`;
    if (!url.pathname.startsWith(prefix)) return false;
    const rest = url.pathname.slice(prefix.length);
    return rest.toLowerCase().endsWith(".webp") && isSafeAssetPathSuffix(rest);
  } catch {
    return false;
  }
}

/**
 * Verify that an image URL belongs to our R2 CDN (`assetsBaseUrl`, e.g.
 * `https://monogram-cv.pages.dev/media`), optionally scoped to `users/<userId>/`,
 * or to the KV media fallback served from the app host at
 * `https://<appHost>/media/users/<userId>/...webp`.
 * Publish-time validation and renderers use this to prevent external
 * tracking pixels or hotlinks in published portfolios.
 */
export function isAllowedAssetUrl(
  value: string,
  assetsBaseUrl: string,
  userId?: string,
  appHost?: string,
): boolean {
  if (!isHttpsUrl(value)) return false;
  try {
    const url = new URL(value);
    if (url.username || url.password) return false;
    if (isAllowedR2AssetUrl(url, assetsBaseUrl, userId)) return true;
    return isAllowedKvMediaUrl(url, appHost, userId);
  } catch {
    return false;
  }
}

/**
 * Strict external-FQDN validation for custom domains (Phase 5).
 * Implemented in `src/lib/routing/host.ts` (lightweight, middleware-safe)
 * and re-exported here so schema consumers can import it alongside the
 * portfolio contract.
 */
export { isValidExternalDomain } from "../routing/host.ts";
export type { ExternalDomainValidation } from "../routing/host.ts";
