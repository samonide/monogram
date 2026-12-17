/**
 * Explicit migration map for legacy theme ids (old built-in themes and the
 * retired Studio catalog). Old profiles are persisted in D1/KV with legacy
 * ids, so every load path migrates through this one module before schema
 * validation. Unknown ids fall back to the default theme.
 */
export const NEW_THEME_IDS = [
  "aurelia",
  "meridian",
  "monograph",
  "nocturne",
  "folio",
  "salon",
  "dossier",
  "kinetic",
  "signal",
] as const;
export type ThemeId = (typeof NEW_THEME_IDS)[number];

export const FREE_THEME_IDS: readonly ThemeId[] = ["aurelia", "meridian", "monograph"];
export const ALL_THEME_IDS: readonly ThemeId[] = NEW_THEME_IDS;
export const DEFAULT_THEME_ID: ThemeId = "aurelia";

/** Old built-in themes + all 6 retired Studio themes. */
export const LEGACY_THEME_ID_MAP: Readonly<Record<string, ThemeId>> = {
  "precision-index": "meridian",
  "field-notes": "monograph",
  "gallery-room": "salon",
  "editorial-profile": "aurelia",
  "clean-swiss": "meridian",
  "compact-showcase": "folio",
  "editorial-serif": "aurelia",
  "warm-minimal": "aurelia",
  obsidian: "nocturne",
  atelier: "salon",
  broadsheet: "aurelia",
  galleria: "salon",
  archival: "monograph",
};

export function isNewThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (NEW_THEME_IDS as readonly string[]).includes(value);
}

/** Deterministic legacy/unknown id mapping. Never throws. */
export function migrateThemeId(raw: unknown): ThemeId {
  if (isNewThemeId(raw)) return raw;
  if (typeof raw === "string") {
    const mapped = LEGACY_THEME_ID_MAP[raw.trim().toLowerCase()];
    if (mapped) return mapped;
  }
  return DEFAULT_THEME_ID;
}

/**
 * Returns a shallow-cloned profile payload with `theme.id` migrated.
 * Non-object input is returned unchanged so schema validation can report it.
 */
export function migrateProfileTheme(data: unknown): unknown {
  if (!data || typeof data !== "object" || Array.isArray(data)) return data;
  const record = data as Record<string, unknown>;
  const theme = record.theme;
  if (!theme || typeof theme !== "object" || Array.isArray(theme)) return data;
  const themeRecord = theme as Record<string, unknown>;
  const id = themeRecord.id;
  if (typeof id !== "string") return data;
  const migrated = migrateThemeId(id);
  if (migrated === id) return data;
  return { ...record, theme: { ...themeRecord, id: migrated } };
}
