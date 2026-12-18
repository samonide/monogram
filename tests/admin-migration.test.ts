import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migrationSql = readFileSync(
  new URL("../drizzle/migrations/0003_solid_nebula.sql", import.meta.url),
  "utf8",
);

describe("0003 admin role migration", () => {
  it("is additive and never rebuilds portfolios", () => {
    expect(migrationSql).toContain("ALTER TABLE `users` ADD `role` text DEFAULT 'user' NOT NULL;");
    expect(migrationSql).not.toMatch(/\bDROP TABLE\b/i);
    expect(migrationSql).not.toMatch(/\bCREATE TABLE\b/i);
    expect(migrationSql).not.toMatch(/\bportfolios\b/i);
    expect(migrationSql).not.toMatch(/PRAGMA\s+foreign_keys/i);
  });
});
