import { describe, expect, it } from "vitest";
import {
  PortfolioSchemaV1,
  enforcePlanEntitlements,
  isAllowedAssetUrl,
  isHttpsUrl,
  safeHttpsUrlSchema,
} from "../src/lib/schema/portfolio";
import { makeValidProfile, makeWorkItems } from "./fixtures";

describe("PortfolioSchemaV1 — valid payloads", () => {
  it("accepts the fixture profile", () => {
    expect(PortfolioSchemaV1.safeParse(makeValidProfile()).success).toBe(true);
  });

  it("accepts avatar image mode with an https imageUrl", () => {
    const profile = makeValidProfile();
    profile.identity.avatar = {
      mode: "image",
      initials: "JD",
      accentColor: "#14532D",
      imageUrl: "https://monogram-cv.pages.dev/media/users/u1/avatar.webp",
    };
    expect(PortfolioSchemaV1.safeParse(profile).success).toBe(true);
  });

  it("rejects avatar image mode without imageUrl", () => {
    const profile = makeValidProfile();
    profile.identity.avatar = { mode: "image", initials: "JD", accentColor: "#14532D" };
    expect(PortfolioSchemaV1.safeParse(profile).success).toBe(false);
  });

  it("rejects schemaVersion other than 1", () => {
    const profile = { ...makeValidProfile(), schemaVersion: 2 };
    expect(PortfolioSchemaV1.safeParse(profile).success).toBe(false);
  });

  it("rejects duplicate sectionOrder entries", () => {
    const profile = makeValidProfile();
    profile.sectionOrder = ["about", "about", "contact"];
    expect(PortfolioSchemaV1.safeParse(profile).success).toBe(false);
  });

  it("rejects more than 4 highlights, 6 services/credentials/links, 8 work items", () => {
    const highlights = makeValidProfile();
    highlights.highlights.items = Array.from({ length: 5 }, (_, i) => ({
      id: `h${i}`,
      label: `L${i}`,
      value: "v",
    }));
    expect(PortfolioSchemaV1.safeParse(highlights).success).toBe(false);

    const work = makeValidProfile();
    work.work.items = makeWorkItems(9);
    expect(PortfolioSchemaV1.safeParse(work).success).toBe(false);

    const services = makeValidProfile();
    services.services.items = Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, name: `S${i}` }));
    expect(PortfolioSchemaV1.safeParse(services).success).toBe(false);

    const links = makeValidProfile();
    links.contact.links = Array.from({ length: 7 }, (_, i) => ({
      id: `l${i}`,
      platform: "website" as const,
      url: "https://example.com",
    }));
    expect(PortfolioSchemaV1.safeParse(links).success).toBe(false);
  });

  it("enforces field length limits (headline, bio, initials)", () => {
    const headline = makeValidProfile();
    headline.identity.headline = "abc";
    expect(PortfolioSchemaV1.safeParse(headline).success).toBe(false);

    const bio = makeValidProfile();
    bio.about.bio = "x".repeat(1201);
    expect(PortfolioSchemaV1.safeParse(bio).success).toBe(false);

    const initials = makeValidProfile();
    initials.identity.avatar.initials = "jd"; // must be uppercase
    expect(PortfolioSchemaV1.safeParse(initials).success).toBe(false);

    const longInitials = makeValidProfile();
    longInitials.identity.avatar.initials = "JDOE";
    expect(PortfolioSchemaV1.safeParse(longInitials).success).toBe(false);
  });
});

describe("safeHttpsUrlSchema — unsafe URLs rejected everywhere", () => {
  const unsafe = [
    "javascript:alert(1)",
    "data:text/html;base64,PHNjcmlwdD4=",
    "http://example.com/page",
    "//example.com/page",
    "example.com/page",
    "/local/path",
    "ftp://example.com/file",
    "",
    "https://",
  ];

  it.each(unsafe)("rejects %s", (url) => {
    expect(safeHttpsUrlSchema.safeParse(url).success).toBe(false);
    expect(isHttpsUrl(url)).toBe(false);
  });

  it("accepts ordinary https URLs", () => {
    expect(safeHttpsUrlSchema.safeParse("https://example.com/a?b=1#frag").success).toBe(true);
    expect(isHttpsUrl("https://monogram-cv.pages.dev/media/users/u/avatar.webp")).toBe(true);
  });

  it("rejects unsafe work.url, thumbnailUrl, avatar imageUrl and contact links", () => {
    const workUrl = makeValidProfile();
    workUrl.work.items[0].url = "javascript:alert(1)";
    expect(PortfolioSchemaV1.safeParse(workUrl).success).toBe(false);

    const thumb = makeValidProfile();
    thumb.work.items[0].thumbnailUrl = "http://monogram-cv.pages.dev/media/x.webp";
    expect(PortfolioSchemaV1.safeParse(thumb).success).toBe(false);

    const avatar = makeValidProfile();
    avatar.identity.avatar = {
      mode: "image",
      initials: "JD",
      accentColor: "#0F172A",
      imageUrl: "data:image/webp;base64,AAAA",
    };
    expect(PortfolioSchemaV1.safeParse(avatar).success).toBe(false);

    const link = makeValidProfile();
    link.contact.links[0].url = "http://linkedin.com/in/janedoe";
    expect(PortfolioSchemaV1.safeParse(link).success).toBe(false);
  });
});

describe("contact.primaryAction — strict per-type validation", () => {
  function withAction(type: string, value: string) {
    const profile = makeValidProfile();
    profile.contact.primaryAction = {
      type: type as never,
      label: "Reach me",
      value,
    };
    return PortfolioSchemaV1.safeParse(profile).success;
  }

  it("email requires a valid email address", () => {
    expect(withAction("email", "jane@example.com")).toBe(true);
    expect(withAction("email", "jane.doe+clinic@hospital.example.com")).toBe(true);
    expect(withAction("email", "https://example.com")).toBe(false);
    expect(withAction("email", "not-an-email")).toBe(false);
    expect(withAction("email", "+8801700000000")).toBe(false);
  });

  it("whatsapp/phone require E.164 numbers", () => {
    expect(withAction("whatsapp", "+8801700000000")).toBe(true);
    expect(withAction("phone", "+14155552671")).toBe(true);
    expect(withAction("whatsapp", "8801700000000")).toBe(false); // missing +
    expect(withAction("whatsapp", "+0123456789")).toBe(false); // leading 0
    expect(withAction("phone", "555-2671")).toBe(false);
    expect(withAction("phone", "jane@example.com")).toBe(false);
  });

  it("booking/url require https URLs", () => {
    expect(withAction("booking", "https://cal.com/janedoe")).toBe(true);
    expect(withAction("url", "https://example.com/book")).toBe(true);
    expect(withAction("booking", "http://cal.com/janedoe")).toBe(false);
    expect(withAction("url", "javascript:alert(1)")).toBe(false);
    expect(withAction("booking", "jane@example.com")).toBe(false);
  });
});

describe("enforcePlanEntitlements — Free vs Pro", () => {
  it("Free allows starter themes, ≤4 work items, visible badge", () => {
    const profile = makeValidProfile();
    profile.work.items = makeWorkItems(4);
    const result = enforcePlanEntitlements(profile, "free");
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.profile).toEqual(profile);
  });

  it("Free rejects Pro themes and normalizes to precision-index", () => {
    for (const themeId of ["editorial-profile", "gallery-room"] as const) {
      const profile = makeValidProfile();
      profile.theme.id = themeId;
      const result = enforcePlanEntitlements(profile, "free");
      expect(result.ok).toBe(false);
      expect(result.errors[0]).toMatch(/requires Pro/);
      expect(result.profile.theme.id).toBe("precision-index");
      // Input untouched.
      expect(profile.theme.id).toBe(themeId);
    }
  });

  it("Free forces hideFooterBadge to false", () => {
    const profile = makeValidProfile();
    profile.theme.hideFooterBadge = true;
    const result = enforcePlanEntitlements(profile, "free");
    expect(result.ok).toBe(false);
    expect(result.profile.theme.hideFooterBadge).toBe(false);
    expect(profile.theme.hideFooterBadge).toBe(true);
  });

  it("Free clamps work items to 4 (schema-valid 5–8)", () => {
    const profile = makeValidProfile();
    profile.work.items = makeWorkItems(6);
    const result = enforcePlanEntitlements(profile, "free");
    expect(result.ok).toBe(false);
    expect(result.profile.work.items).toHaveLength(4);
    expect(profile.work.items).toHaveLength(6);
  });

  it("Pro allows all themes, 8 work items and hidden badge", () => {
    const profile = makeValidProfile();
    profile.theme = { id: "editorial-profile", accentColor: "#0F172A", hideFooterBadge: true };
    profile.work.items = makeWorkItems(8);
    const result = enforcePlanEntitlements(profile, "pro");
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.profile.theme.hideFooterBadge).toBe(true);
    expect(result.profile.work.items).toHaveLength(8);
  });

  it("normalized Free profile still passes PortfolioSchemaV1", () => {
    const profile = makeValidProfile();
    profile.theme = { id: "gallery-room", accentColor: "#9A3412", hideFooterBadge: true };
    profile.work.items = makeWorkItems(8);
    const { profile: normalized } = enforcePlanEntitlements(profile, "free");
    expect(PortfolioSchemaV1.safeParse(normalized).success).toBe(true);
  });
});

describe("isAllowedAssetUrl — R2 asset origin pinning", () => {
  it("allows valid R2 user asset URLs", () => {
    expect(
      isAllowedAssetUrl(
        "https://monogram-cv.pages.dev/media/users/user_123/avatar.webp",
        "https://monogram-cv.pages.dev/media",
        "user_123",
      ),
    ).toBe(true);
    expect(
      isAllowedAssetUrl(
        "https://monogram-cv.pages.dev/media/users/user_123/projects/w1.webp",
        "https://monogram-cv.pages.dev/media/",
      ),
    ).toBe(true);
  });

  it("rejects external domains, mismatched userIds, userinfo, and non-https", () => {
    expect(
      isAllowedAssetUrl("https://evil.com/users/user_123/avatar.webp", "https://monogram-cv.pages.dev/media"),
    ).toBe(false);
    expect(
      isAllowedAssetUrl(
        "https://monogram-cv.pages.dev/media/users/other_user/avatar.webp",
        "https://monogram-cv.pages.dev/media",
        "user_123",
      ),
    ).toBe(false);
    expect(
      isAllowedAssetUrl(
        "https://u:p@monogram-cv.pages.dev/media/users/user_123/avatar.webp",
        "https://monogram-cv.pages.dev/media",
      ),
    ).toBe(false);
    expect(
      isAllowedAssetUrl("http://monogram-cv.pages.dev/media/users/user_123/avatar.webp", "https://monogram-cv.pages.dev/media"),
    ).toBe(false);
  });

  it("allows KV /media/users/<userId>/... URLs on the https app host", () => {
    const assets = "https://cdn.example.com/media";
    const appHost = "monogram-cv.pages.dev";
    expect(
      isAllowedAssetUrl(
        "https://monogram-cv.pages.dev/media/users/user_123/avatar.webp?v=1",
        assets,
        "user_123",
        appHost,
      ),
    ).toBe(true);
    expect(
      isAllowedAssetUrl(
        "https://monogram-cv.pages.dev/media/users/user_123/projects/w1/g1.webp",
        assets,
        "user_123",
        appHost,
      ),
    ).toBe(true);
    expect(
      isAllowedAssetUrl(
        "https://monogram-cv.pages.dev/media/users/other_user/avatar.webp",
        assets,
        "user_123",
        appHost,
      ),
    ).toBe(false);
    expect(
      isAllowedAssetUrl(
        "https://evil.example/media/users/user_123/avatar.webp",
        assets,
        "user_123",
        appHost,
      ),
    ).toBe(false);
    expect(
      isAllowedAssetUrl(
        "https://monogram-cv.pages.dev/media/users/user_123/../other_user/avatar.webp",
        assets,
        "user_123",
        appHost,
      ),
    ).toBe(false);
    expect(
      isAllowedAssetUrl(
        "https://monogram-cv.pages.dev/media/users/user_123/%2e%2e/other_user/avatar.webp",
        assets,
        "user_123",
        appHost,
      ),
    ).toBe(false);
    expect(
      isAllowedAssetUrl(
        "http://monogram-cv.pages.dev/media/users/user_123/avatar.webp",
        assets,
        "user_123",
        appHost,
      ),
    ).toBe(false);
    expect(
      isAllowedAssetUrl(
        "https://monogram-cv.pages.dev/media/users/user_123/avatar.webp",
        assets,
        "user_123",
        "other-app.pages.dev",
      ),
    ).toBe(false);
    // R2 URLs keep working when the app host is supplied too.
    expect(
      isAllowedAssetUrl(
        "https://monogram-cv.pages.dev/media/users/user_123/avatar.webp",
        assets,
        "user_123",
        appHost,
      ),
    ).toBe(true);
  });

  it("allows KV media URLs on same-project *.monogram-cv.pages.dev preview hosts", () => {
    const assets = "https://monogram-cv.pages.dev/media";
    const appHost = "monogram-cv.pages.dev";
    const preview = "https://feature-pages-dev-migration.monogram-cv.pages.dev";
    expect(
      isAllowedAssetUrl(
        `${preview}/media/users/user_123/avatar.webp?v=1`,
        assets,
        "user_123",
        appHost,
      ),
    ).toBe(true);
    expect(
      isAllowedAssetUrl(
        `${preview}/media/users/user_123/projects/w1/g1.webp`,
        assets,
        "user_123",
        appHost,
      ),
    ).toBe(true);
    expect(
      isAllowedAssetUrl(
        `${preview}/media/users/other_user/avatar.webp`,
        assets,
        "user_123",
        appHost,
      ),
    ).toBe(false);
    for (const bad of [
      "https://monogram-cv.pages.dev.evil.example/media/users/user_123/avatar.webp",
      "https://other-project.pages.dev/media/users/user_123/avatar.webp",
      "https://evilmonogram-cv.pages.dev/media/users/user_123/avatar.webp",
      "https://u:p@feature-pages-dev-migration.monogram-cv.pages.dev/media/users/user_123/avatar.webp",
      "http://feature-pages-dev-migration.monogram-cv.pages.dev/media/users/user_123/avatar.webp",
    ]) {
      expect(isAllowedAssetUrl(bad, assets, "user_123", appHost), bad).toBe(false);
    }
  });
});
