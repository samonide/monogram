import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_ID,
  FREE_THEME_IDS,
  LEGACY_THEME_ID_MAP,
  migrateProfileTheme,
  migrateThemeId,
} from "../src/lib/schema/theme-migration";
import {
  ALL_THEME_IDS,
  PortfolioSchemaV1,
  enforcePlanEntitlements,
} from "../src/lib/schema/portfolio";
import { deriveEffectiveThemeId } from "../src/lib/cache/tenant-resolver";
import { makeValidProfile } from "./fixtures";

const LEGACY_BUILTINS = [
  ["clean-swiss", "precision-index"],
  ["compact-showcase", "field-notes"],
  ["editorial-serif", "editorial-profile"],
  ["warm-minimal", "field-notes"],
] as const;

const LEGACY_STUDIO_IDS = [
  "monograph",
  "obsidian",
  "atelier",
  "broadsheet",
  "galleria",
  "archival",
] as const;

describe("legacy theme migration", () => {
  it("registry exposes exactly the 4 real themes with Free/Pro tiers", () => {
    expect(ALL_THEME_IDS).toEqual([
      "precision-index",
      "field-notes",
      "gallery-room",
      "editorial-profile",
    ]);
    expect(FREE_THEME_IDS).toEqual(["precision-index", "field-notes"]);
  });

  it.each(LEGACY_BUILTINS)("maps old built-in %s → %s", (oldId, newId) => {
    expect(migrateThemeId(oldId)).toBe(newId);
    expect(LEGACY_THEME_ID_MAP[oldId]).toBe(newId);
  });

  it.each(LEGACY_STUDIO_IDS)("maps retired Studio id %s → precision-index", (oldId) => {
    expect(migrateThemeId(oldId)).toBe("precision-index");
  });

  it("falls back to precision-index for unknown or missing ids", () => {
    expect(migrateThemeId("not-a-theme")).toBe(DEFAULT_THEME_ID);
    expect(migrateThemeId(null)).toBe(DEFAULT_THEME_ID);
    expect(migrateThemeId(42)).toBe(DEFAULT_THEME_ID);
  });

  it.each([...LEGACY_BUILTINS.map(([oldId]) => oldId), ...LEGACY_STUDIO_IDS])(
    "migrates persisted profile with %s into a schema-valid profile",
    (oldId) => {
      const legacy = { ...makeValidProfile(), theme: { id: oldId, accentColor: "#0F172A", hideFooterBadge: false } };
      const migrated = migrateProfileTheme(legacy) as { theme: { id: string } };
      const parsed = PortfolioSchemaV1.safeParse(migrated);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(ALL_THEME_IDS).toContain(parsed.data.theme.id);
        if (parsed.data.theme.id === "gallery-room" || parsed.data.theme.id === "editorial-profile") {
          // Free normalization still runs after migration.
          const free = enforcePlanEntitlements(parsed.data, "free");
          expect(FREE_THEME_IDS).toContain(free.profile.theme.id);
          expect(deriveEffectiveThemeId(parsed.data, "free")).toBe("precision-index");
        }
      }
    },
  );
});
