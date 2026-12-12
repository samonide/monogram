import { describe, expect, it } from "vitest";
import {
  RESERVED_SLUGS,
  SLUG_REGEX,
  isValidSlug,
  validateSlug,
} from "../src/lib/schema/portfolio";

describe("validateSlug — format", () => {
  it("accepts valid slugs", () => {
    for (const slug of ["a", "9", "jane", "jane-doe", "dr-rahman2", "a1b", "x".repeat(32)]) {
      const result = validateSlug(slug);
      expect(result.ok, slug).toBe(true);
      expect(result.valid, slug).toBe(true);
      expect(result.slug).toBe(slug);
      expect(result.error).toBeNull();
    }
  });

  it("normalizes case and surrounding whitespace", () => {
    expect(validateSlug("  Jane-DOE ").slug).toBe("jane-doe");
    expect(validateSlug("  Jane-DOE ").ok).toBe(true);
  });

  it("rejects malformed slugs", () => {
    const invalid = [
      "",
      "   ",
      "-jane",
      "jane-",
      "ja", // 2 chars: excluded by the DESIGN.md pattern
      "jane_doe",
      "jane doe",
      "jane.doe",
      "jane/doe",
      "jane!",
      "éclair",
      "x".repeat(33),
      "--",
    ];
    for (const slug of invalid) {
      const result = validateSlug(slug);
      expect(result.ok, JSON.stringify(slug)).toBe(false);
      expect(isValidSlug(slug)).toBe(false);
    }
  });

  it("rejects non-string input", () => {
    expect(validateSlug(undefined).ok).toBe(false);
    expect(validateSlug(null).ok).toBe(false);
    expect(validateSlug(42).ok).toBe(false);
  });

  it("SLUG_REGEX matches the DESIGN.md pattern exactly", () => {
    expect(SLUG_REGEX.source).toBe("^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$");
  });
});

describe("validateSlug — reserved blocklist (DESIGN.md §6)", () => {
  const reserved = [
    "www", "app", "api", "assets", "fallback", "admin", "mail", "smtp",
    "status", "blog", "docs", "cdn", "support", "help", "billing", "auth",
    "login", "signup", "dashboard", "wizard", "preview", "monogram",
  ];

  it("rejects every reserved slug", () => {
    for (const slug of reserved) {
      const result = validateSlug(slug);
      expect(result.ok, slug).toBe(false);
      expect(result.reserved, slug).toBe(true);
      expect(result.error).toMatch(/reserved/i);
    }
  });

  it("RESERVED_SLUGS supports both .includes and .has", () => {
    expect(RESERVED_SLUGS.includes("api")).toBe(true);
    expect(RESERVED_SLUGS.has("api")).toBe(true);
    expect(RESERVED_SLUGS.includes("jane-doe")).toBe(false);
    expect(RESERVED_SLUGS.has("jane-doe")).toBe(false);
  });

  it("reserved check is case-insensitive via normalization", () => {
    expect(validateSlug("Admin").reserved).toBe(true);
    expect(validateSlug(" WWW ").ok).toBe(false);
  });
});
