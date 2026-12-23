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
  ["clean-swiss", "meridian"],
  ["compact-showcase", "folio"],
  ["editorial-serif", "aurelia"],
  ["warm-minimal", "aurelia"],
  ["precision-index", "meridian"],
  ["field-notes", "monograph"],
  ["gallery-room", "salon"],
  ["editorial-profile", "aurelia"],
] as const;

const LEGACY_STUDIO_IDS = [
  ["obsidian", "nocturne"],
  ["atelier", "salon"],
  ["broadsheet", "aurelia"],
  ["galleria", "salon"],
  ["archival", "monograph"],
] as const;

describe("legacy theme migration", () => {
  it("registry exposes exactly the 9 real themes with Free/Pro tiers", () => {
    expect(ALL_THEME_IDS).toEqual([
      "aurelia",
      "meridian",
      "monograph",
      "nocturne",
      "folio",
      "salon",
      "dossier",
      "kinetic",
      "signal",
    ]);
    expect(FREE_THEME_IDS).toEqual(["aurelia", "meridian", "monograph"]);
  });

  it.each(LEGACY_BUILTINS)("maps old built-in %s → %s", (oldId, newId) => {
    expect(migrateThemeId(oldId)).toBe(newId);
    expect(LEGACY_THEME_ID_MAP[oldId]).toBe(newId);
  });

  it.each(LEGACY_STUDIO_IDS)("maps retired Studio id %s → %s", (oldId, newId) => {
    expect(migrateThemeId(oldId)).toBe(newId);
  });

  it("falls back to the default theme for unknown or missing ids", () => {
    expect(migrateThemeId("not-a-theme")).toBe(DEFAULT_THEME_ID);
    expect(migrateThemeId(null)).toBe(DEFAULT_THEME_ID);
    expect(migrateThemeId(42)).toBe(DEFAULT_THEME_ID);
  });

  it.each([...LEGACY_BUILTINS.map(([oldId]) => oldId), ...LEGACY_STUDIO_IDS.map(([oldId]) => oldId)])(
    "migrates persisted profile with %s into a schema-valid profile",
    (oldId) => {
      const legacy = { ...makeValidProfile(), theme: { id: oldId, accentColor: "#0F172A", hideFooterBadge: false } };
      const migrated = migrateProfileTheme(legacy) as { theme: { id: string } };
      const parsed = PortfolioSchemaV1.safeParse(migrated);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(ALL_THEME_IDS).toContain(parsed.data.theme.id);
        if (!FREE_THEME_IDS.includes(parsed.data.theme.id)) {
          const free = enforcePlanEntitlements(parsed.data, "free");
          expect(FREE_THEME_IDS).toContain(free.profile.theme.id);
          expect(deriveEffectiveThemeId(parsed.data, "free")).toBe(parsed.data.theme.id);
        }
      }
    },
  );
});
