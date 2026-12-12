import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { render } from "preact-render-to-string";
import {
  buildPublishedPayload,
  deriveEffectiveThemeId,
  deriveShowBadge,
  resolveTenantByHost,
  syncPublishedPortfolioToCache,
} from "../src/lib/cache/tenant-resolver";
import type { PortfolioRecord, UserRecord } from "../src/lib/db/schema";
import { ROLE_PRESETS } from "../src/lib/presets/roles";
import type {
  CacheEntry,
  CacheStore,
  PublishedSitePayload,
  UserRepo,
} from "../src/lib/repos/types";
import {
  FREE_THEME_IDS,
  PortfolioSchemaV1,
  type PortfolioSchemaV1 as Profile,
  type ProfessionPreset,
} from "../src/lib/schema/portfolio";
import { FooterBadge } from "../src/themes/components/FooterBadge";
import { CoverArt, ProjectModal, extractWorkTags } from "../src/themes/components/CoverArt";
import { TENANT_INTERACTIVE_SCRIPT, initPortfolioInteractive } from "../src/themes/tenant-interactive";
import { MonogramAvatar, contrastForeground, relativeLuminance } from "../src/themes/components/MonogramAvatar";
import { SafeLink, formatPrimaryActionHref, formatSafeHttpsUrl } from "../src/themes/components/SafeLink";
import { ThemeIcon } from "../src/themes/components/ThemeIcons";
import {
  THEME_LIST,
  THEME_REGISTRY,
  buildDefaultPreviewProfile,
  resolveOrderedSections,
  resolveSectionHeading,
} from "../src/themes/registry";
import { buildPersonJsonLd, buildSeoMeta, serializeJsonLd } from "../src/themes/seo";
import { makeValidProfile } from "./fixtures";

const PRESETS = Object.keys(ROLE_PRESETS) as ProfessionPreset[];

function renderTheme(profile: Profile, themeId: keyof typeof THEME_REGISTRY, showBadge = true): string {
  const Component = THEME_REGISTRY[themeId].Component;
  return render(<Component profile={profile} showBadge={showBadge} />);
}

/** SSR escapes & < > in text nodes. */
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function sparseProfile(): Profile {
  const base = buildDefaultPreviewProfile("doctor", "clean-swiss");
  const sparse: Profile = {
    ...base,
    identity: {
      ...base.identity,
      location: undefined,
      avatar: { mode: "monogram", initials: "AR", accentColor: "#14532D" },
    },
    about: { enabled: false, bio: "" },
    highlights: { enabled: false, items: [] },
    work: { enabled: false, items: [{ id: "w1", title: "Only Work", description: "No link, no thumb." }] },
    services: { enabled: false, items: [] },
    credentials: { enabled: false, items: [] },
    contact: { ...base.contact, links: [] },
  };
  return PortfolioSchemaV1.parse(sparse);
}

describe("registry & preview profiles", () => {
  it("registers all 4 themes with correct tiers", () => {
    expect(THEME_LIST.map((t) => t.id)).toEqual(
      expect.arrayContaining(["clean-swiss", "compact-showcase", "editorial-serif", "warm-minimal"]),
    );
    expect(THEME_LIST.filter((t) => t.tier === "free").map((t) => t.id).sort()).toEqual(
      [...FREE_THEME_IDS].sort(),
    );
    expect(THEME_REGISTRY["editorial-serif"].tier).toBe("pro");
    expect(THEME_REGISTRY["warm-minimal"].tier).toBe("pro");
  });

  it("buildDefaultPreviewProfile yields schema-valid profiles for all 6 presets", () => {
    for (const preset of PRESETS) {
      const profile = buildDefaultPreviewProfile(preset);
      expect(() => PortfolioSchemaV1.parse(profile)).not.toThrow();
      expect(profile.identity.preset).toBe(preset);
      expect(profile.theme.id).toBe(ROLE_PRESETS[preset].defaultTheme);
    }
  });

  it("buildDefaultPreviewProfile honours an explicit themeId", () => {
    expect(buildDefaultPreviewProfile("doctor", "warm-minimal").theme.id).toBe("warm-minimal");
  });
});

describe("all 4 themes × all 6 presets (SSR)", () => {
  it.each(Object.values(THEME_REGISTRY).map((t) => t.id) as Array<keyof typeof THEME_REGISTRY>)(
    "%s renders every preset negotiably",
    (themeId) => {
      for (const preset of PRESETS) {
        const profile = buildDefaultPreviewProfile(preset, themeId);
        const html = renderTheme(profile, themeId);
        expect(html).toContain(esc(profile.identity.fullName));
        expect(html).toContain(esc(profile.identity.headline));
        expect(html).not.toContain("<script");
        expect(html).toContain("Built with monogram.cv");
      }
    },
  );

  it("renders sparse profiles cleanly in every theme", () => {
    const profile = sparseProfile();
    for (const theme of THEME_LIST) {
      const html = renderTheme(profile, theme.id, false);
      expect(html).toContain("Dr. Ayesha Rahman");
      expect(html).toContain("Book an Appointment"); // contact always present
      expect(html).toContain("AR"); // monogram avatar
      expect(html).not.toContain("<img"); // no avatar image, no thumbnails
      expect(html).not.toContain("Dhaka");
      expect(html).not.toContain("Built with monogram.cv");
      expect(html).not.toContain("<script");
    }
  });

  it("renders bio paragraphs split on blank lines", () => {
    const html = renderTheme(makeValidProfile(), "clean-swiss");
    expect(html).toContain("I help patients live longer");
    expect(html).toContain("Previously at a teaching hospital");
    expect((html.match(/<p/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

describe("section ordering & headings", () => {
  it("resolveOrderedSections follows sectionOrder and drops disabled/empty", () => {
    const profile = sparseProfile();
    // about disabled, highlights/services/credentials disabled+empty,
    // work disabled (even though it has an item) → only contact remains.
    expect(resolveOrderedSections(profile)).toEqual(["contact"]);
  });

  it("resolveOrderedSections appends contact when the order omits it", () => {
    const profile = makeValidProfile({
      sectionOrder: ["work", "about"],
    });
    expect(resolveOrderedSections(profile)).toEqual(["work", "about", "contact"]);
  });

  it("themes render sections in sectionOrder (index monotonic)", () => {
    const profile = buildDefaultPreviewProfile("freelancer", "clean-swiss");
    const html = renderTheme(profile, "clean-swiss");
    const headings = resolveOrderedSections(profile)
      .filter((k) => k !== "contact")
      .map((k) => resolveSectionHeading(profile, k));
    const indexes = headings.map((h) => html.indexOf(esc(h)));
    expect(indexes.every((i) => i >= 0)).toBe(true);
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
  });

  it("titleOverride wins (trimmed); blank override falls back to preset label", () => {
    const base = makeValidProfile();
    const withOverride: Profile = {
      ...base,
      work: { ...base.work, titleOverride: "  My Case Notes  " },
    };
    expect(resolveSectionHeading(withOverride, "work")).toBe("My Case Notes");
    const blank: Profile = {
      ...base,
      work: { ...base.work, titleOverride: "   " },
    };
    expect(resolveSectionHeading(blank, "work")).toBe(
      ROLE_PRESETS[base.identity.preset].sections.work.label,
    );
    expect(resolveSectionHeading(base, "about")).toBe("About");
  });
});

describe("SafeLink URL formatting", () => {
  it("accepts ordinary https URLs", () => {
    expect(formatSafeHttpsUrl("https://example.com/case-study")).toBe("https://example.com/case-study");
    expect(formatSafeHttpsUrl("https://www.linkedin.com/in/janedoe")).toContain("linkedin.com");
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "http://example.com/insecure",
    "https://user:pass@example.com/x",
    "https://user@example.com/x",
    "https://127.0.0.1/admin",
    "https://[::1]/x",
    "https://localhost/x",
    "https://intranet/x",
    "//example.com/protocol-relative",
    "",
  ])("rejects unsafe URL: %s", (url) => {
    expect(formatSafeHttpsUrl(url)).toBeNull();
  });

  it("formats primary actions safely", () => {
    expect(formatPrimaryActionHref({ type: "email", value: "jane@example.com" })).toBe("mailto:jane@example.com");
    // ?subject= smuggling in the local part is percent-encoded away.
    expect(formatPrimaryActionHref({ type: "email", value: "jane?subject=hi@example.com" })).toBe(
      "mailto:jane%3Fsubject%3Dhi@example.com",
    );
    expect(formatPrimaryActionHref({ type: "email", value: "jane@example.com?subject=hi" })).toBeNull();
    expect(formatPrimaryActionHref({ type: "whatsapp", value: "+880 1700-000000" })).toBe("https://wa.me/8801700000000");
    expect(formatPrimaryActionHref({ type: "phone", value: "+1 555-010-2030" })).toBe("tel:+15550102030");
    expect(formatPrimaryActionHref({ type: "booking", value: "https://example.com/book" })).toBe("https://example.com/book");
    expect(formatPrimaryActionHref({ type: "booking", value: "javascript:alert(1)" })).toBeNull();
    expect(formatPrimaryActionHref({ type: "url", value: "http://example.com" })).toBeNull();
  });

  it("SafeLink opens https in a new tab, mailto/tel in-tab, invalid as span", () => {
    const https = render(<SafeLink href="https://example.com">Site</SafeLink>);
    expect(https).toContain('target="_blank"');
    expect(https).toContain('rel="noopener noreferrer"');
    const mail = render(<SafeLink href="mailto:jane@example.com">Mail</SafeLink>);
    expect(mail).toContain("<a");
    expect(mail).not.toContain("target=");
    const bad = render(<SafeLink href="javascript:alert(1)">Nope</SafeLink>);
    expect(bad).toContain("<span");
    expect(bad).not.toContain("<a");
  });

  it("ThemeIcon renders aria-hidden svg for platform/action/misc names", () => {
    for (const name of ["linkedin", "scholar", "orcid", "github", "x", "youtube", "instagram", "website", "email", "whatsapp", "phone", "booking", "map-pin", "arrow-up-right"] as const) {
      const html = render(<ThemeIcon name={name} />);
      expect(html).toContain("<svg");
      expect(html).toContain('aria-hidden="true"');
    }
  });
});

describe("MonogramAvatar & contrast", () => {
  it("contrastForeground picks white on dark accents, dark on light", () => {
    expect(contrastForeground("#0F172A")).toBe("#FFFFFF");
    expect(contrastForeground("#14532D")).toBe("#FFFFFF");
    expect(contrastForeground("#FFFFFF")).toBe("#0F172A");
    expect(contrastForeground("#FEF9C3")).toBe("#0F172A");
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 5);
  });

  it("renders an eager img only for safe image avatars", () => {
    const good = render(
      <MonogramAvatar
        avatar={{ mode: "image", initials: "JD", accentColor: "#0F172A", imageUrl: "https://assets.monogram.cv/users/u1/avatar.webp" }}
        fullName="Jane Doe"
      />,
    );
    expect(good).toContain("<img");
    expect(good).toContain('width="96"');
    expect(good).toContain('height="96"');
    expect(good).toContain('loading="eager"');
    expect(good).toContain('alt="Jane Doe"');
  });

  it("falls back to typographic monogram for monogram/unsafe avatars", () => {
    for (const avatar of [
      { mode: "monogram" as const, initials: "JD", accentColor: "#0F172A" },
      { mode: "image" as const, initials: "JD", accentColor: "#0F172A", imageUrl: "data:image/webp;base64,AAAA" },
      { mode: "image" as const, initials: "JD", accentColor: "#0F172A", imageUrl: "javascript:alert(1)" },
      { mode: "image" as const, initials: "JD", accentColor: "#0F172A", imageUrl: "https://127.0.0.1/avatar.webp" },
    ]) {
      const html = render(<MonogramAvatar avatar={avatar} fullName="Jane Doe" />);
      expect(html).not.toContain("<img");
      expect(html).toContain("JD");
    }
  });
});

describe("FooterBadge & server-derived showBadge / plan enforcement", () => {
  it("FooterBadge renders link only when showBadge is true", () => {
    expect(render(<FooterBadge showBadge={true} />)).toContain("Built with monogram.cv");
    expect(render(<FooterBadge showBadge={true} />)).toContain('href="https://monogram.cv"');
    expect(render(<FooterBadge showBadge={false} />)).toBe("");
  });

  it("deriveShowBadge: Pro may hide, Free with tampered flag still shows", () => {
    const proHidden = makeValidProfile({ theme: { id: "editorial-serif", accentColor: "#172554", hideFooterBadge: true } });
    expect(deriveShowBadge(proHidden, "pro")).toBe(false);
    expect(deriveShowBadge(proHidden, "free")).toBe(true);
    const proShown = makeValidProfile();
    expect(deriveShowBadge(proShown, "pro")).toBe(true);
  });

  it("deriveEffectiveThemeId clamps Pro themes on Free (downgrade)", () => {
    const proThemed = makeValidProfile({ theme: { id: "warm-minimal", accentColor: "#9A3412", hideFooterBadge: false } });
    expect(deriveEffectiveThemeId(proThemed, "free")).toBe("clean-swiss");
    expect(deriveEffectiveThemeId(proThemed, "pro")).toBe("warm-minimal");
  });

  it("buildPublishedPayload defaults to plan free + showBadge true", () => {
    const portfolio = makePortfolio();
    const payload = buildPublishedPayload(portfolio, "jane-doe.monogram.cv");
    expect(payload.plan).toBe("free");
    expect(payload.showBadge).toBe(true);
    expect(payload.userId).toBe("user_1");
    const pro = buildPublishedPayload(portfolio, "x.monogram.cv", "pro");
    expect(pro.plan).toBe("pro");
  });
});

// --- resolver plan plumbing -------------------------------------------------

function makePortfolio(overrides: Partial<PortfolioRecord> = {}): PortfolioRecord {
  return {
    id: "p1",
    userId: "user_1",
    slug: "jane-doe",
    themeId: "clean-swiss",
    draftJson: makeValidProfile(),
    publishedJson: makeValidProfile(),
    isPublished: true,
    publishedAt: new Date("2026-01-01T00:00:00Z"),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as PortfolioRecord;
}

class FakeCache implements CacheStore {
  entries = new Map<string, CacheEntry>();
  async get(h: string) { return this.entries.get(h) ?? null; }
  async putPublished(h: string, p: PublishedSitePayload) { this.entries.set(h, p); }
  async putTombstone(h: string) { this.entries.set(h, { status: "tombstone", hostname: h }); }
  async delete(h: string) { this.entries.delete(h); }
}

function fakeUserRepo(plan: "free" | "pro"): UserRepo {
  const user = { id: "user_1", plan } as UserRecord;
  return {
    getUserById: async (id) => (id === "user_1" ? user : null),
    upsertUser: async () => user,
    updateEntitlements: async () => user,
  };
}

const stubPortfolioRepo = {
  getById: async () => null,
  getBySlug: async () => null,
  getByUserId: async () => null,
  slugExists: async () => false,
  createPortfolio: async () => { throw new Error("unused"); },
  updateDraftByUserId: async () => null,
  publishByUserId: async () => null,
  unpublishByUserId: async () => null,
};
const stubDomainRepo = {
  getByHostname: async () => null,
  getActiveByHostname: async () => null,
  getByPortfolioId: async () => null,
  createDomain: async () => { throw new Error("unused"); },
  updateStatus: async () => null,
  deleteById: async () => {},
  deleteByPortfolioId: async () => {},
};

describe("tenant resolver plan/showBadge/effectiveThemeId", () => {
  it("D1 hit: Pro + hideFooterBadge → showBadge false, Pro theme kept", async () => {
    const cache = new FakeCache();
    const profile = makeValidProfile({ theme: { id: "editorial-serif", accentColor: "#172554", hideFooterBadge: true } });
    const portfolio = makePortfolio({ publishedJson: profile });
    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram.cv",
      cache,
      portfolioRepo: { ...stubPortfolioRepo, getBySlug: async () => portfolio },
      domainRepo: stubDomainRepo,
      userRepo: fakeUserRepo("pro"),
      appHost: "monogram.cv",
    });
    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.plan).toBe("pro");
      expect(result.showBadge).toBe(false);
      expect(result.effectiveThemeId).toBe("editorial-serif");
      expect(result.payload.plan).toBe("pro");
      expect(result.payload.showBadge).toBe(false);
    }
  });

  it("D1 hit: Free + tampered hide & Pro theme → badge forced, theme clamped", async () => {
    const cache = new FakeCache();
    const profile = makeValidProfile({ theme: { id: "warm-minimal", accentColor: "#9A3412", hideFooterBadge: true } });
    const portfolio = makePortfolio({ publishedJson: profile });
    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram.cv",
      cache,
      portfolioRepo: { ...stubPortfolioRepo, getBySlug: async () => portfolio },
      domainRepo: stubDomainRepo,
      userRepo: fakeUserRepo("free"),
      appHost: "monogram.cv",
    });
    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.plan).toBe("free");
      expect(result.showBadge).toBe(true);
      expect(result.effectiveThemeId).toBe("clean-swiss");
    }
  });

  it("KV hit: recomputes badge/theme from payload plan, ignoring stored false", async () => {
    const cache = new FakeCache();
    const profile = makeValidProfile({ theme: { id: "editorial-serif", accentColor: "#172554", hideFooterBadge: true } });
    cache.entries.set("jane-doe.monogram.cv", {
      status: "published", slug: "jane-doe", hostname: "jane-doe.monogram.cv",
      profile, publishedAt: null, plan: "free", showBadge: false, userId: "user_1",
    } as PublishedSitePayload);
    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram.cv", cache,
      portfolioRepo: stubPortfolioRepo, domainRepo: stubDomainRepo,
      appHost: "monogram.cv",
    });
    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.source).toBe("kv");
      expect(result.showBadge).toBe(true);
      expect(result.effectiveThemeId).toBe("clean-swiss");
    }
  });

  it("syncPublishedPortfolioToCache stamps server plan onto payload", async () => {
    const cache = new FakeCache();
    await syncPublishedPortfolioToCache({
      cache, domainRepo: stubDomainRepo, userRepo: fakeUserRepo("pro"),
      appHost: "monogram.cv", portfolio: makePortfolio(),
    });
    const cached = await cache.get("jane-doe.monogram.cv");
    expect(cached?.status).toBe("published");
    if (cached?.status === "published") expect(cached.plan).toBe("pro");
  });

  it("omitted userRepo defaults to free/showBadge true (legacy callers)", async () => {
    const cache = new FakeCache();
    const portfolio = makePortfolio();
    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram.cv", cache,
      portfolioRepo: { ...stubPortfolioRepo, getBySlug: async () => portfolio },
      domainRepo: stubDomainRepo, appHost: "monogram.cv",
    });
    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.plan).toBe("free");
      expect(result.showBadge).toBe(true);
    }
  });
});

describe("SEO / JSON-LD builder (tenant shell)", () => {
  it("builds title/description/canonical/image/sameAs", () => {
    const profile = makeValidProfile({
      identity: {
        ...makeValidProfile().identity,
        avatar: { mode: "image", initials: "JD", accentColor: "#0F172A", imageUrl: "https://assets.monogram.cv/users/u1/avatar.webp" },
      },
    });
    const seo = buildSeoMeta(profile, "https://jane-doe.monogram.cv/");
    expect(seo.title).toBe("Dr Jane Doe");
    expect(seo.description).toBe("Portfolio of Dr Jane Doe");
    expect(seo.canonical).toBe("https://jane-doe.monogram.cv/");
    expect(seo.image).toContain("assets.monogram.cv");
    expect(seo.sameAs).toContain("https://www.linkedin.com/in/janedoe");
  });

  it("omits og image for monogram avatars and unsafe image URLs", () => {
    expect(buildSeoMeta(makeValidProfile(), "https://x.monogram.cv/").image).toBeNull();
    const evil = makeValidProfile();
    evil.identity.avatar = { mode: "image", initials: "JD", accentColor: "#0F172A", imageUrl: "https://127.0.0.1/a.webp" } as Profile["identity"]["avatar"];
    expect(buildSeoMeta(evil, "https://x.monogram.cv/").image).toBeNull();
  });

  it("serializeJsonLd escapes < so </script> injection is blocked", () => {
    const profile = makeValidProfile();
    profile.identity.fullName = "</script><script>alert(1)</script>";
    const json = serializeJsonLd(buildPersonJsonLd(profile, "https://x.monogram.cv/"));
    expect(json).not.toContain("</script>");
    expect(json).toContain("\\u003c/script>");
    const parsed = JSON.parse(json) as { name: string };
    expect(parsed.name).toContain("</script>");
    expect(buildPersonJsonLd(profile, "https://x.monogram.cv/")["@type"]).toBe("Person");
  });
});

describe("_tenant.astro shell contract (source assertions)", () => {
  const source = readFileSync(new URL("../src/pages/_tenant.astro", import.meta.url), "utf8");

  it("imports global.css and renders registry theme with no client directives", () => {
    expect(source).toContain("../styles/global.css");
    expect(source).toContain("THEME_REGISTRY[effectiveThemeId]");
    expect(source).not.toMatch(/client\s*:\s*(load|idle|visible|media|only)/);
  });

  it("derives plan/showBadge and clamps Free themes server-side", () => {
    expect(source).toContain('tenant.plan ?? "free"');
    expect(source).toContain("tenant.showBadge ??");
    expect(source).toContain("FREE_THEME_IDS");
    expect(source).toContain('"clean-swiss"');
  });

  it("emits full SEO + escaped JSON-LD and preserves cache/robot headers incl. branded 404", () => {
    for (const token of ["og:title", "og:description", "og:type", "og:url", "og:image", "twitter:card", 'name="description"', 'rel="canonical"']) {
      expect(source).toContain(token);
    }
    expect(source).toContain("serializeJsonLd");
    expect(source).toContain("Cache-Control");
    expect(source).toContain("public, max-age=60, stale-while-revalidate=300");
    expect(source).toContain("X-Robots-Tag");
    expect(source).toContain("Astro.response.status = 404");
    expect(source).toContain("isn&rsquo;t published yet");
  });

  it("contains exactly the ld+json + allowlisted tenant-interactive scripts (no client directives)", () => {
    const scripts = source.match(/<script/g) ?? [];
    expect(scripts).toHaveLength(2);
    expect(source).toContain('<script type="application/ld+json"');
    expect(source).toContain("data-tenant-interactive");
    expect(source).toContain("TENANT_INTERACTIVE_SCRIPT");
    expect(source).not.toMatch(/client\s*:\s*(load|idle|visible|media|only)/);
  });
});

describe("interactive portfolio contracts (motion + runtime + cover art)", () => {
  it("CoverArt renders deterministic aria-hidden SVG (never img) across variants/indexes", () => {
    for (const variant of ["swiss", "obsidian", "editorial", "warm"] as const) {
      for (let index = 0; index < 4; index++) {
        const html = render(<CoverArt variant={variant} index={index} accentColor="#14532D" />);
        expect(html).toContain("<svg");
        expect(html).toContain('aria-hidden="true"');
        expect(html).toContain(`data-cover-art="${variant}"`);
        expect(html).toContain(`data-cover-index="${index}"`);
        expect(html).not.toContain("<img");
        expect(html).toContain("#14532D");
      }
    }
    // Invalid accents fall back safely.
    expect(render(<CoverArt variant="swiss" accentColor="red" />)).not.toContain('fill="red"');
  });

  it("extractWorkTags returns unique trimmed tags in order", () => {
    const profile = makeValidProfile({
      work: {
        enabled: true,
        items: [
          { id: "a", title: "A", description: "d", tag: "  Case Study " },
          { id: "b", title: "B", description: "d", tag: "Case Study" },
          { id: "c", title: "C", description: "d", tag: "Teaching" },
          { id: "d", title: "D", description: "d" },
        ],
      },
    });
    expect(extractWorkTags(profile)).toEqual(["Case Study", "Teaching"]);
  });

  it("TENANT_INTERACTIVE_SCRIPT is a compact dependency-free IIFE covering all interactions", () => {
    expect(typeof initPortfolioInteractive).toBe("function");
    expect(TENANT_INTERACTIVE_SCRIPT.length).toBeLessThan(5000);
    expect(TENANT_INTERACTIVE_SCRIPT.length).toBeGreaterThan(500);
    expect(TENANT_INTERACTIVE_SCRIPT).not.toContain("</script>");
    expect(TENANT_INTERACTIVE_SCRIPT).not.toContain("import ");
    for (const token of [
      "data-reveal",
      "IntersectionObserver",
      "data-filter-btn",
      "data-work-card",
      "data-project-open",
      "data-project-modal",
      "data-count-value",
      "data-copy-text",
      "data-glow-surface",
      "data-nav-toggle",
      "data-tab-btn",
      "https://",
    ]) {
      expect(TENANT_INTERACTIVE_SCRIPT).toContain(token);
    }
  });

  it("ProjectModal renders pure markup with no script/img and hidden-by-default link", () => {
    const html = render(<ProjectModal accentColor="#14532D" />);
    expect(html).toContain("data-project-modal");
    expect(html).toContain("hidden");
    expect(html).toContain("data-modal-title");
    expect(html).toContain("data-modal-link");
    expect(html).toContain("data-project-close");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
  });

  it.each(Object.values(THEME_REGISTRY).map((t) => t.id) as Array<keyof typeof THEME_REGISTRY>)(
    "%s exposes reveal/nav/filter/modal/count/copy DOM contracts",
    (themeId) => {
      const profile = buildDefaultPreviewProfile("doctor", themeId);
      const html = renderTheme(profile, themeId);
      for (const token of [
        "data-reveal",
        "data-section",
        "data-site-nav",
        "data-nav-link",
        "data-nav-toggle",
        "data-nav-drawer",
        "data-work-card",
        "data-filter-btn",
        'data-filter="all"',
        "data-project-open",
        "data-project-modal",
        "data-count-value",
        "data-copy-text",
      ]) {
        expect(html, `${themeId} missing ${token}`).toContain(token);
      }
      expect(html).toContain("Explore case study");
      expect(html).not.toContain("<script");
      expect(html).toContain(`theme-${themeId}`);
    },
  );

  it("sparse profiles omit disabled work/filter content and never img/script in every theme", () => {
    const profile = sparseProfile();
    for (const theme of THEME_LIST) {
      const html = renderTheme(profile, theme.id, false);
      expect(html).not.toContain("data-work-card");
      expect(html).not.toContain("data-filter-btn");
      expect(html).not.toContain("Only Work");
      expect(html).not.toContain("<img");
      expect(html).not.toContain("<script");
    }
  });
});
