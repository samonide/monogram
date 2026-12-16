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
import { readInquiryFormState, type InquiryDraftStore } from "../src/lib/api/inquiry-service";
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
import { CoverArt, type CoverVariant } from "../src/themes/components/CoverArt";
import { FramedMedia } from "../src/themes/components/FramedMedia";
import {
  buildResponsiveImagePlan,
  detectImageFormat,
} from "../src/themes/components/responsive-image";
import { InquiryForm } from "../src/themes/components/InquiryForm";
import { MonogramAvatar, contrastForeground, relativeLuminance } from "../src/themes/components/MonogramAvatar";
import { SafeLink, formatPrimaryActionHref, formatSafeHttpsUrl } from "../src/themes/components/SafeLink";
import { ThemeIcon } from "../src/themes/components/ThemeIcons";
import {
  TENANT_INTERACTIVE_SCRIPT,
  bootPortfolioInteractive,
  initPortfolioInteractive,
} from "../src/themes/tenant-interactive";
import {
  PREVIEW_SAMPLE_NOTICE,
  THEME_LIST,
  THEME_REGISTRY,
  buildDefaultPreviewProfile,
  resolveOrderedSections,
  resolveSectionHeading,
} from "../src/themes/registry";
import { buildPersonJsonLd, buildSeoMeta, serializeJsonLd } from "../src/themes/seo";
import { makeValidProfile } from "./fixtures";

const PRESETS = Object.keys(ROLE_PRESETS) as ProfessionPreset[];
const THEME_IDS = THEME_LIST.map((t) => t.id);

function renderTheme(
  profile: Profile,
  themeId: keyof typeof THEME_REGISTRY,
  options: { showBadge?: boolean; state?: Parameters<typeof InquiryForm>[0]["state"] } = {},
): string {
  const Component = THEME_REGISTRY[themeId].Component;
  return render(
    <Component
      profile={profile}
      showBadge={options.showBadge ?? true}
      appHost="monogram-cv.pages.dev"
      portfolioId="p1"
      portfolioSlug="jane-doe"
      inquiryFormState={options.state}
    />,
  );
}

/** SSR escapes & < > in text nodes. */
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function sparseProfile(): Profile {
  const base = buildDefaultPreviewProfile("doctor", "precision-index");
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

function fullProfile(): Profile {
  const base = makeValidProfile();
  return PortfolioSchemaV1.parse({
    ...base,
    work: {
      enabled: true,
      items: [
        {
          ...base.work.items[0],
          role: "Clinical lead",
          period: "2023 – 2025",
          body: "Long case study body with context, decision and result.\n\nA second paragraph of the case study.",
          metrics: [
            { label: "Outcome", value: "31%" },
            { label: "Sites", value: "2" },
          ],
          gallery: [
            {
              url: "https://monogram-cv.pages.dev/media/users/u1/work.webp",
              alt: "Project gallery photo",
              caption: "Gallery caption",
            },
          ],
          documentUrl: "https://monogram-cv.pages.dev/media/users/u1/dossier.pdf",
          url: "https://monogram-cv.pages.dev/work",
        },
      ],
    },
    availability: { status: "available", note: "Taking new projects", updatedAt: "2026-01" },
    languages: ["English", "French"],
    publications: [
      { title: "Field Study", venue: "Journal", year: "2024", doi: "10.1000/xyz", url: "https://monogram-cv.pages.dev/pub" },
    ],
    testimonials: [
      { quote: "A clear and careful collaborator.", author: "Alex Morgan", role: "Founder" },
    ],
    faq: [{ question: "How do projects start?", answer: "With a short call." }],
    cvUrl: "https://monogram-cv.pages.dev/media/users/u1/cv.pdf",
    inquiry: {
      enabled: true,
      heading: "Work together",
      intro: "Tell me about the project.",
      topics: ["Speaking", "Consulting"],
      allowPhone: true,
      allowOrganisation: true,
      successMessage: "Thanks — I will read this in my dashboard.",
    },
  });
}

describe("registry & preview profiles", () => {
  it("registers exactly the 4 real themes with correct names, tiers and accents", () => {
    expect(THEME_LIST.map((t) => t.id)).toEqual([
      "precision-index",
      "field-notes",
      "gallery-room",
      "editorial-profile",
    ]);
    expect(THEME_REGISTRY["precision-index"].name).toBe("Precision Index");
    expect(THEME_REGISTRY["field-notes"].name).toBe("Field Notes");
    expect(THEME_REGISTRY["gallery-room"].name).toBe("Gallery Room");
    expect(THEME_REGISTRY["editorial-profile"].name).toBe("Editorial Profile");
    expect(THEME_LIST.filter((t) => t.tier === "free").map((t) => t.id).sort()).toEqual(
      [...FREE_THEME_IDS].sort(),
    );
    expect(THEME_REGISTRY["gallery-room"].tier).toBe("pro");
    expect(THEME_REGISTRY["editorial-profile"].tier).toBe("pro");
    expect(new Set(THEME_LIST.map((t) => t.defaultAccent)).size).toBe(4);
  });

  it("buildDefaultPreviewProfile yields schema-valid sample profiles for all 6 presets and 4 themes", () => {
    for (const preset of PRESETS) {
      for (const themeId of THEME_IDS) {
        const profile = buildDefaultPreviewProfile(preset, themeId);
        expect(() => PortfolioSchemaV1.parse(profile)).not.toThrow();
        expect(profile.identity.preset).toBe(preset);
        expect(profile.theme.id).toBe(themeId);
        expect(profile.seo?.description).toContain(PREVIEW_SAMPLE_NOTICE);
        const serialized = JSON.stringify(profile);
        expect(serialized).not.toContain("example.com");
        expect(serialized).not.toContain("monogram-cv.pages.dev/media/users/preview");
        expect(serialized).not.toContain("Example University");
      }
    }
  });

  it("buildDefaultPreviewProfile defaults to the role preset theme", () => {
    for (const preset of PRESETS) {
      const profile = buildDefaultPreviewProfile(preset);
      expect(profile.theme.id).toBe(ROLE_PRESETS[preset].defaultTheme);
    }
  });
});

describe("all 4 themes × all 6 presets (SSR)", () => {
  it.each(THEME_IDS)("%s renders every preset cleanly", (themeId) => {
    for (const preset of PRESETS) {
      const profile = buildDefaultPreviewProfile(preset, themeId as Profile["theme"]["id"]);
      const html = renderTheme(profile, themeId);
      expect(html).toContain(esc(profile.identity.fullName));
      expect(html).toContain(esc(profile.identity.headline));
      expect(html).not.toContain("<script");
      expect(html).toContain("Built with Monogram");
      expect(html).toContain(`theme-${themeId}`);
    }
  });

  it("renders sparse profiles cleanly and hides disabled/absent sections", () => {
    const profile = sparseProfile();
    for (const theme of THEME_LIST) {
      const html = renderTheme(profile, theme.id, { showBadge: false });
      expect(html).toContain("Dr. Ayesha Rahman");
      expect(html).toContain(profile.contact.primaryAction.label);
      expect(html).toContain("AR");
      expect(html).not.toContain("<img");
      expect(html).not.toContain("Dhaka");
      expect(html).not.toContain("Built with Monogram");
      expect(html).not.toContain("<script");
      expect(html).not.toContain("Only Work");
      expect(html).not.toContain("In their words");
      expect(html).not.toContain("Common questions");
    }
  });

  it("renders bio paragraphs split on blank lines", () => {
    const html = renderTheme(makeValidProfile(), "precision-index");
    expect(html).toContain("I help patients live longer");
    expect(html).toContain("Previously at a teaching hospital");
    expect((html.match(/<p/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

describe("full-portfolio content in each theme", () => {
  const profile = fullProfile();

  it("renders body, metrics, gallery, documents, availability, publications, FAQ, CV, languages and inquiry", () => {
    for (const theme of THEME_LIST) {
      const html = renderTheme(profile, theme.id);
      for (const token of [
        "Long case study body with context",
        "31%",
        "Project gallery photo",
        "dossier.pdf",
        "cv.pdf",
        "Field Study",
        "How do projects start?",
        "Available — Taking new projects",
        "English · French",
      ]) {
        expect(html, `${theme.id} missing ${token}`).toContain(esc(token));
      }
      expect(html).toContain('action="https://monogram-cv.pages.dev/api/inquiries"');
      expect(html).toContain('name="portfolioId" value="p1"');
      expect(html).toContain('name="portfolioSlug" value="jane-doe"');
      expect(html).toContain('name="website"');
      expect(html).toContain('name="consent"');
      expect(html).toContain("Work together");
      expect(html).toContain("Tell me about the project.");
      expect(html).toContain("Speaking");
      expect(html).toContain('name="organisation"');
      expect(html).toContain('name="phone"');
    }
  });

  it("gives each theme its own narrative spine, layout markers and motion hooks", () => {
    const precision = renderTheme(profile, "precision-index");
    expect(precision).toContain("precision-rail");
    expect(precision).toContain("precision-evidence-grid");
    expect(precision).toContain('data-reveal="evidence-cell"');
    expect(precision).toContain("Case study");

    const field = renderTheme(profile, "field-notes");
    expect(field).toContain("field-now");
    expect(field).toContain("field-timeline");
    expect(field).toContain("data-progress-marker");
    expect(field).toContain("Ways to work together");

    const gallery = renderTheme(profile, "gallery-room");
    expect(gallery).toContain("gallery-cover");
    expect(gallery).toContain("gallery-tile");
    expect(gallery).toContain("data-wipe");
    expect(gallery).toContain("Project chapters");
    expect(gallery).toContain("data-gallery-cover");

    const editorial = renderTheme(profile, "editorial-profile");
    expect(editorial).toContain("editorial-spread");
    expect(editorial).toContain("editorial-essay");
    expect(editorial).toContain("data-editorial-progress");
    expect(editorial).toContain("In their words");
    expect(editorial).toContain("A clear and careful collaborator.");
    expect(editorial).toContain("md:grid-cols-[minmax(0,3fr)_minmax(220px,1fr)]");
    expect(editorial).not.toContain("md:grid-cols-[minmax(0,1fr)_minmax(220px,3fr)]");
    // Real testimonials only: absent from themes / profiles without them.
    expect(renderTheme(profile, "precision-index")).not.toContain("A clear and careful collaborator.");
  });
});

describe("shared media slot & deterministic cover", () => {
  it("renders a framed aspect-correct empty slot with monogram and neutral caption", () => {
    const html = render(
      <FramedMedia ratio="3 / 2" slotLabel="Project image" monogram="AR" accentColor="#14532D" />,
    );
    expect(html).toContain("data-framed-media");
    expect(html).toContain("Project image · 3:2");
    expect(html).toContain("AR");
    expect(html).toContain("data-media-fallback");
    expect(html).not.toContain("<img");
  });

  it("renders responsive img attributes for safe URLs and drops unsafe URLs", () => {
    const good = render(
      <FramedMedia
        ratio="4 / 3"
        slotLabel="Project image"
        src="https://monogram-cv.pages.dev/media/users/u1/work.webp"
        alt="Work image"
        eager
      />,
    );
    expect(good).toContain("<img");
    expect(good).toContain('width="1200"');
    expect(good).toContain('height="900"');
    expect(good).toContain('loading="eager"');
    expect(good).toContain('decoding="async"');
    expect(good).toContain('alt="Work image"');
    expect(good).toContain("hidden");

    const lazy = render(
      <FramedMedia ratio="1 / 1" src="https://monogram-cv.pages.dev/media/users/u1/a.webp" alt="Tile" />,
    );
    expect(lazy).toContain('loading="lazy"');

    const bad = render(<FramedMedia ratio="16 / 9" src="javascript:alert(1)" slotLabel="Cover" />);
    expect(bad).not.toContain("<img");
  });

  it("renders a picture with honest format sources, single-candidate srcset, sizes, and explicit dimensions", () => {
    const webp = render(
      <FramedMedia
        ratio="4 / 3"
        slotLabel="Project image"
        src="https://monogram-cv.pages.dev/media/users/u1/work.webp?v=1"
        alt="Work image"
        eager
      />,
    );
    expect(webp).toContain("<picture");
    expect(webp).toContain('<source type="image/webp"');
    expect(webp).toContain(
      'srcset="https://monogram-cv.pages.dev/media/users/u1/work.webp?v=1 1200w"',
    );
    expect(webp).toContain('sizes="(min-width: 1024px) 50vw, 100vw"');
    expect(webp).toContain('width="1200"');
    expect(webp).toContain('height="900"');
    expect(webp).toContain('loading="eager"');
    expect(webp).toContain('decoding="async"');
    expect(webp).toContain('alt="Work image"');
    expect(webp).not.toContain("w=640");
    expect(webp).not.toContain("1x");

    const avif = render(
      <FramedMedia
        ratio="16 / 9"
        src="https://monogram-cv.pages.dev/media/users/u1/photo.avif"
        alt="AVIF image"
      />,
    );
    expect(avif).toContain('<source type="image/avif"');
    expect(avif).not.toContain('<source type="image/webp"');
    expect(avif).toContain('loading="lazy"');
    expect(avif).toContain('width="1200"');
    expect(avif).toContain('height="675"');

    const jpeg = render(
      <FramedMedia
        ratio="1 / 1"
        src="https://monogram-cv.pages.dev/photo.jpg"
        alt="JPEG image"
      />,
    );
    expect(jpeg).toContain("<picture");
    expect(jpeg).not.toContain("<source");
    expect(jpeg).toContain('srcset="https://monogram-cv.pages.dev/photo.jpg 1200w"');
    expect(jpeg).toContain('sizes="');
  });

  it("detects our KV /media route as WebP and keeps inline webp data URLs simple", () => {
    expect(detectImageFormat("https://monogram-cv.pages.dev/media/users/u1/avatar.webp?v=2")).toBe("webp");
    expect(detectImageFormat("https://monogram-cv.pages.dev/media/users/u1/work.avif")).toBe("avif");
    expect(detectImageFormat("https://monogram-cv.pages.dev/media/users/u1/work.jpg")).toBe("webp");
    expect(detectImageFormat("https://monogram-cv.pages.dev/photo.jpg")).toBe("other");

    const kv = render(
      <FramedMedia
        ratio="1 / 1"
        src="https://monogram-cv.pages.dev/media/users/u1/avatar.webp?v=2"
        alt="Avatar"
      />,
    );
    expect(kv).toContain('<source type="image/webp"');
    expect(kv).toContain('srcset="https://monogram-cv.pages.dev/media/users/u1/avatar.webp?v=2 1200w"');

    const data = render(
      <FramedMedia ratio="1 / 1" src="data:image/webp;base64,AAAA" alt="Preview" />,
    );
    expect(data).toContain("<img");
    expect(data).toContain('src="data:image/webp;base64,AAAA"');
    expect(data).not.toContain("<source");
    expect(data).not.toContain("srcset=");
    expect(data).toContain('width="1200"');
    expect(data).toContain('height="1200"');
  });

  it("keeps the framed fallback markup and runtime hook intact for failed picture loads", () => {
    const html = render(
      <FramedMedia
        ratio="4 / 3"
        slotLabel="Project image"
        src="https://monogram-cv.pages.dev/media/users/u1/work.webp"
        alt="Work"
        monogram="AR"
      />,
    );
    expect(html).toContain("<picture");
    expect(html).toContain("data-media-img");
    expect(html).toContain("data-media-fallback");
    expect(html).toContain("m-media__fallback");
    expect(html).toContain("hidden");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("Project image · 4:3");

    const plan = buildResponsiveImagePlan(
      "https://monogram-cv.pages.dev/media/users/u1/work.webp",
      1200,
    );
    expect(plan.sources).toHaveLength(1);
    expect(plan.sources[0]).toMatchObject({
      type: "image/webp",
      srcset: "https://monogram-cv.pages.dev/media/users/u1/work.webp 1200w",
    });
    expect(buildResponsiveImagePlan("data:image/webp;base64,AAAA", 1200).srcset).toBeUndefined();
  });

  it("CoverArt renders deterministic aria-hidden SVG for all 4 new variants", () => {
    const variants: CoverVariant[] = [
      "precision-index",
      "field-notes",
      "gallery-room",
      "editorial-profile",
    ];
    for (const variant of variants) {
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
    expect(render(<CoverArt variant="precision-index" accentColor="red" />)).not.toContain('fill="red"');
  });
});

describe("shared inquiry form states", () => {
  const profile = makeValidProfile({
    inquiry: {
      enabled: true,
      heading: "Work together",
      intro: "Tell me about the project.",
      topics: ["Speaking", "Consulting"],
      allowPhone: true,
      allowOrganisation: true,
      successMessage: "Thanks — I will read this in my dashboard.",
    },
  });

  it("idle renders plain HTML form baseline with labels, required marks, honeypot and endpoint", () => {
    const html = render(
      <InquiryForm profile={profile} appHost="monogram-cv.pages.dev" portfolioId="p1" portfolioSlug="jane-doe" />,
    );
    expect(html).toContain("<form");
    expect(html).toContain('method="post"');
    expect(html).toContain('action="https://monogram-cv.pages.dev/api/inquiries"');
    expect(html).toContain("Name");
    expect(html).toContain("Email");
    expect(html).toContain("Message");
    expect(html).toContain("required");
    expect(html).toContain("consent");
    expect(html).toContain("website");
    expect(html).toContain("Speaking");
    expect(html).not.toContain("<script");
  });

  it("uses http inquiry actions for localhost/127 origins and https otherwise", () => {
    const localhost = render(
      <InquiryForm profile={profile} appHost="localhost:4321" portfolioId="p1" portfolioSlug="jane-doe" />,
    );
    expect(localhost).toContain('action="http://localhost:4321/api/inquiries"');
    const localIp = render(
      <InquiryForm profile={profile} appHost="127.0.0.1" portfolioId="p1" portfolioSlug="jane-doe" />,
    );
    expect(localIp).toContain('action="http://127.0.0.1/api/inquiries"');
    const production = render(
      <InquiryForm profile={profile} appHost="custom.example.com" portfolioId="p1" portfolioSlug="jane-doe" />,
    );
    expect(production).toContain('action="https://custom.example.com/api/inquiries"');
    const preview = render(
      <InquiryForm
        profile={profile}
        appHost="feature-pages-dev-migration.monogram-cv.pages.dev"
        portfolioId="p1"
        portfolioSlug="jane-doe"
      />,
    );
    expect(preview).toContain(
      'action="https://feature-pages-dev-migration.monogram-cv.pages.dev/api/inquiries"',
    );
  });

  it("success renders Message sent + reference code + what happens next", () => {
    const html = render(
      <InquiryForm
        profile={profile}
        state={{ status: "success", reference: "ABC12345" }}
      />,
    );
    expect(html).toContain("Message sent");
    expect(html).toContain("ABC12345");
    expect(html).toContain("What happens next");
    expect(html).toContain("Thanks — I will read this in my dashboard.");
    expect(html).not.toContain("<form");
  });

  it("error preserves values and wires aria-invalid/aria-describedby", () => {
    const html = render(
      <InquiryForm
        profile={profile}
        state={{
          status: "error",
          field: "email",
          message: "Enter a valid email address.",
          values: {
            name: "Jane",
            email: "bad-email",
            organisation: "Studio",
            phone: "+447700900000",
            topic: "Speaking",
            message: "A long enough message body.",
          },
        }}
      />,
    );
    expect(html).toContain('value="bad-email"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="inquiry-email-error"');
    expect(html).toContain("Enter a valid email address.");
    expect(html).toContain('value="Jane"');
    expect(html).toContain("A long enough message body.");
  });

  it("rate limited shows retry time and error announcements", () => {
    const html = render(
      <InquiryForm
        profile={profile}
        state={{ status: "rate_limited", retryAfterSeconds: 300 }}
      />,
    );
    expect(html).toContain("Too many messages. Try again later.");
    expect(html).toContain("Try again in 5 minutes.");
    expect(html).toContain('role="alert"');
  });

  it("renders sent, error, and rate states resolved from tenant query params", async () => {
    const drafts = new Map<string, Parameters<InquiryDraftStore["put"]>[1]>();
    const draftStore: InquiryDraftStore = {
      put: async (token, draft) => { drafts.set(token, draft); },
      take: async (token) => drafts.get(token) ?? null,
    };

    const sentState = await readInquiryFormState(
      new URLSearchParams("inquiry=sent&ref=ABC12345"),
    );
    const sentHtml = renderTheme(profile, "precision-index", { state: sentState });
    expect(sentState.status).toBe("success");
    expect(sentHtml).toContain("Message sent");
    expect(sentHtml).toContain("ABC12345");

    await draftStore.put("tok123", {
      values: {
        name: "Jane",
        email: "bad-email",
        organisation: "",
        phone: "",
        topic: "Speaking",
        message: "A long enough message body.",
      },
      field: "email",
      message: "Enter a valid email address.",
    });
    const errorState = await readInquiryFormState(
      new URLSearchParams("inquiry=error&field=email&token=tok123"),
      draftStore,
    );
    const errorHtml = renderTheme(profile, "precision-index", { state: errorState });
    expect(errorState.field).toBe("email");
    expect(errorHtml).toContain("Enter a valid email address.");
    expect(errorHtml).toContain('aria-invalid="true"');
    expect(errorHtml).toContain('value="bad-email"');
    expect(errorHtml).toContain('value="Jane"');

    const rateState = await readInquiryFormState(
      new URLSearchParams("inquiry=rate&retry=300"),
    );
    const rateHtml = renderTheme(profile, "precision-index", { state: rateState });
    expect(rateHtml).toContain("Too many messages. Try again later.");
    expect(rateHtml).toContain("Try again in 5 minutes.");
  });

  it("owner-disabled hides form and shows direct contact message in all 4 themes", () => {
    const disabled = PortfolioSchemaV1.parse({
      ...fullProfile(),
      inquiry: { enabled: false },
    });
    for (const theme of THEME_LIST) {
      const html = renderTheme(disabled, theme.id);
      expect(html).not.toContain("<form");
      expect(html).toContain(disabled.contact.primaryAction.label);
      expect(html.toLowerCase()).toContain("closed");
    }
  });
});

describe("section ordering & headings", () => {
  it("resolveOrderedSections follows sectionOrder and drops disabled/empty", () => {
    const profile = sparseProfile();
    expect(resolveOrderedSections(profile)).toEqual(["contact"]);
  });

  it("resolveOrderedSections appends contact when the order omits it", () => {
    const profile = makeValidProfile({ sectionOrder: ["work", "about"] });
    expect(resolveOrderedSections(profile)).toEqual(["work", "about", "contact"]);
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
    expect(formatSafeHttpsUrl("https://monogram-cv.pages.dev/case-study")).toBe("https://monogram-cv.pages.dev/case-study");
    expect(formatSafeHttpsUrl("https://www.linkedin.com/in/janedoe")).toContain("linkedin.com");
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "http://monogram-cv.pages.dev/insecure",
    "https://user:pass@monogram-cv.pages.dev/x",
    "https://user@monogram-cv.pages.dev/x",
    "https://127.0.0.1/admin",
    "https://[::1]/x",
    "https://localhost/x",
    "https://intranet/x",
    "//monogram-cv.pages.dev/protocol-relative",
    "",
  ])("rejects unsafe URL: %s", (url) => {
    expect(formatSafeHttpsUrl(url)).toBeNull();
  });

  it("formats primary actions safely", () => {
    expect(formatPrimaryActionHref({ type: "email", value: "jane@monogram-cv.pages.dev" })).toBe("mailto:jane@monogram-cv.pages.dev");
    expect(formatPrimaryActionHref({ type: "email", value: "jane?subject=hi@monogram-cv.pages.dev" })).toBe(
      "mailto:jane%3Fsubject%3Dhi@monogram-cv.pages.dev",
    );
    expect(formatPrimaryActionHref({ type: "email", value: "jane@monogram-cv.pages.dev?subject=hi" })).toBeNull();
    expect(formatPrimaryActionHref({ type: "whatsapp", value: "+880 1700-000000" })).toBe("https://wa.me/8801700000000");
    expect(formatPrimaryActionHref({ type: "phone", value: "+1 555-010-2030" })).toBe("tel:+15550102030");
    expect(formatPrimaryActionHref({ type: "booking", value: "https://monogram-cv.pages.dev/book" })).toBe("https://monogram-cv.pages.dev/book");
    expect(formatPrimaryActionHref({ type: "booking", value: "javascript:alert(1)" })).toBeNull();
    expect(formatPrimaryActionHref({ type: "url", value: "http://monogram-cv.pages.dev" })).toBeNull();
  });

  it("SafeLink opens https in a new tab, mailto/tel in-tab, invalid as span", () => {
    const https = render(<SafeLink href="https://monogram-cv.pages.dev">Site</SafeLink>);
    expect(https).toContain('target="_blank"');
    expect(https).toContain('rel="noopener noreferrer"');
    const mail = render(<SafeLink href="mailto:jane@monogram-cv.pages.dev">Mail</SafeLink>);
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
        avatar={{ mode: "image", initials: "JD", accentColor: "#0F172A", imageUrl: "https://monogram-cv.pages.dev/media/users/u1/avatar.webp" }}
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

describe("FooterBadge & plan enforcement", () => {
  it("FooterBadge renders link only when showBadge is true", () => {
    expect(render(<FooterBadge showBadge={true} />)).toContain("Built with Monogram");
    expect(render(<FooterBadge showBadge={true} />)).toContain('href="https://monogram-cv.pages.dev"');
    expect(render(<FooterBadge showBadge={false} />)).toBe("");
  });

  it("deriveShowBadge: Pro may hide, Free with tampered flag still shows", () => {
    const proHidden = makeValidProfile({ theme: { id: "editorial-profile", accentColor: "#172554", hideFooterBadge: true } });
    expect(deriveShowBadge(proHidden, "pro")).toBe(false);
    expect(deriveShowBadge(proHidden, "free")).toBe(true);
    const proShown = makeValidProfile();
    expect(deriveShowBadge(proShown, "pro")).toBe(true);
  });

  it("deriveEffectiveThemeId clamps Pro themes on Free (downgrade)", () => {
    const proThemed = makeValidProfile({ theme: { id: "gallery-room", accentColor: "#B45309", hideFooterBadge: false } });
    expect(deriveEffectiveThemeId(proThemed, "free")).toBe("precision-index");
    expect(deriveEffectiveThemeId(proThemed, "pro")).toBe("gallery-room");
  });

  it("buildPublishedPayload defaults to plan free + showBadge true", () => {
    const portfolio = makePortfolio();
    const payload = buildPublishedPayload(portfolio, "jane-doe.monogram-cv.pages.dev");
    expect(payload.plan).toBe("free");
    expect(payload.showBadge).toBe(true);
    expect(payload.userId).toBe("user_1");
    expect(payload.portfolioId).toBe("p1");
    const pro = buildPublishedPayload(portfolio, "x.monogram-cv.pages.dev", "pro");
    expect(pro.plan).toBe("pro");
  });
});

// --- resolver plan plumbing -------------------------------------------------

function makePortfolio(overrides: Partial<PortfolioRecord> = {}): PortfolioRecord {
  return {
    id: "p1",
    userId: "user_1",
    slug: "jane-doe",
    themeId: "precision-index",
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
    const profile = makeValidProfile({ theme: { id: "editorial-profile", accentColor: "#172554", hideFooterBadge: true } });
    const portfolio = makePortfolio({ publishedJson: profile });
    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram-cv.pages.dev",
      cache,
      portfolioRepo: { ...stubPortfolioRepo, getBySlug: async () => portfolio },
      domainRepo: stubDomainRepo,
      userRepo: fakeUserRepo("pro"),
      appHost: "monogram-cv.pages.dev",
    });
    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.plan).toBe("pro");
      expect(result.showBadge).toBe(false);
      expect(result.effectiveThemeId).toBe("editorial-profile");
      expect(result.portfolioId).toBe("p1");
      expect(result.payload.plan).toBe("pro");
      expect(result.payload.showBadge).toBe(false);
    }
  });

  it("D1 hit: Free + tampered hide & Pro theme → badge forced, theme clamped", async () => {
    const cache = new FakeCache();
    const profile = makeValidProfile({ theme: { id: "gallery-room", accentColor: "#B45309", hideFooterBadge: true } });
    const portfolio = makePortfolio({ publishedJson: profile });
    const result = await resolveTenantByHost({
      hostname: "jane-doe.monogram-cv.pages.dev",
      cache,
      portfolioRepo: { ...stubPortfolioRepo, getBySlug: async () => portfolio },
      domainRepo: stubDomainRepo,
      userRepo: fakeUserRepo("free"),
      appHost: "monogram-cv.pages.dev",
    });
    expect(result.status).toBe("found");
    if (result.status === "found") {
      expect(result.plan).toBe("free");
      expect(result.showBadge).toBe(true);
      expect(result.effectiveThemeId).toBe("precision-index");
    }
  });

  it("syncPublishedPortfolioToCache stamps server plan onto payload", async () => {
    const cache = new FakeCache();
    await syncPublishedPortfolioToCache({
      cache, domainRepo: stubDomainRepo, userRepo: fakeUserRepo("pro"),
      appHost: "monogram-cv.pages.dev", portfolio: makePortfolio(),
    });
    const cached = await cache.get("jane-doe.monogram-cv.pages.dev");
    expect(cached?.status).toBe("published");
    if (cached?.status === "published") expect(cached.plan).toBe("pro");
  });
});

describe("SEO / JSON-LD builder (tenant shell)", () => {
  it("builds title/description/canonical/image/sameAs", () => {
    const profile = makeValidProfile({
      identity: {
        ...makeValidProfile().identity,
        avatar: { mode: "image", initials: "JD", accentColor: "#0F172A", imageUrl: "https://monogram-cv.pages.dev/media/users/u1/avatar.webp" },
      },
    });
    const seo = buildSeoMeta(profile, "https://jane-doe.monogram-cv.pages.dev/");
    expect(seo.title).toBe("Dr Jane Doe");
    expect(seo.description).toBe("Portfolio of Dr Jane Doe");
    expect(seo.canonical).toBe("https://jane-doe.monogram-cv.pages.dev/");
    expect(seo.image).toContain("monogram-cv.pages.dev/media");
    expect(seo.sameAs).toContain("https://www.linkedin.com/in/janedoe");
  });

  it("omits og image for monogram avatars and unsafe image URLs", () => {
    expect(buildSeoMeta(makeValidProfile(), "https://x.monogram-cv.pages.dev/").image).toBeNull();
    const evil = makeValidProfile();
    evil.identity.avatar = { mode: "image", initials: "JD", accentColor: "#0F172A", imageUrl: "https://127.0.0.1/a.webp" } as Profile["identity"]["avatar"];
    expect(buildSeoMeta(evil, "https://x.monogram-cv.pages.dev/").image).toBeNull();
  });

  it("serializeJsonLd escapes < so </script> injection is blocked", () => {
    const profile = makeValidProfile();
    profile.identity.fullName = "</script><script>alert(1)</script>";
    const json = serializeJsonLd(buildPersonJsonLd(profile, "https://x.monogram-cv.pages.dev/"));
    expect(json).not.toContain("</script>");
    expect(json).toContain("\\u003c/script>");
    const parsed = JSON.parse(json) as { name: string };
    expect(parsed.name).toContain("</script>");
    expect(buildPersonJsonLd(profile, "https://x.monogram-cv.pages.dev/")["@type"]).toBe("Person");
  });
});

describe("_tenant.astro shell contract (source assertions)", () => {
  const source = readFileSync(new URL("../src/pages/_tenant.astro", import.meta.url), "utf8");

  it("imports global.css and renders registry theme with no client directives", () => {
    expect(source).toContain("../styles/global.css");
    expect(source).toContain("THEME_REGISTRY[effectiveThemeId]");
    expect(source).not.toMatch(/client\s*:\s*(load|idle|visible|media|only)/);
  });

  it("derives plan/showBadge, clamps Free themes and passes inquiry form state", () => {
    expect(source).toContain('tenant.plan ?? "free"');
    expect(source).toContain("tenant.showBadge ??");
    expect(source).toContain("FREE_THEME_IDS");
    expect(source).toContain("DEFAULT_THEME_ID");
    expect(source).toContain("readInquiryFormState");
    expect(source).toContain("KvInquiryDraftStore");
    expect(source).toContain("inquiryActionHost");
    expect(source).toContain("appHost={appHost}");
    expect(source).toContain("portfolioId={tenant?.status === \"found\" ? tenant.portfolioId : undefined}");
    expect(source).toContain("portfolioSlug={tenant?.status === \"found\" ? tenant.slug : undefined}");
    expect(source).toContain("inquiryFormState={inquiryFormState}");
    expect(source).toContain('Cache-Control", "no-store"');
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

describe("motion runtime & CSS contract", () => {
  it("inline tenant script is generated from the same boot function as preview runtime", () => {
    expect(typeof initPortfolioInteractive).toBe("function");
    expect(TENANT_INTERACTIVE_SCRIPT).toBe(`(${bootPortfolioInteractive.toString()})(document);`);
    expect(TENANT_INTERACTIVE_SCRIPT).not.toContain("import ");
    for (const token of [
      "data-reveal",
      "IntersectionObserver",
      "prefers-reduced-motion",
      "data-media-img",
      "data-media-fallback",
      "data-inquiry-form",
      "data-inquiry-error-for",
      "data-progress-marker",
      "data-editorial-progress",
      "data-gallery-cover",
      "data-count-value",
      "data-copy-text",
      "data-project-modal",
      "https://",
    ]) {
      expect(TENANT_INTERACTIVE_SCRIPT).toContain(token);
    }
  });

  it("CSS reveal contract is JS-off visible and has per-theme motion + reduced-motion overrides", () => {
    const css = readFileSync(new URL("../src/styles/global.css", import.meta.url), "utf8");
    expect(css).toContain("[data-reveal] {");
    expect(css).toContain("opacity: 1;");
    expect(css).toContain('[data-motion="ready"] [data-reveal]:not(.is-visible)');
    expect(css).toContain("prefers-reduced-motion: reduce");
    for (const token of [
      "evidence-cell",
      "timeline-entry",
      "gallery-tile",
      "opening-line",
      "clip-path: inset",
      "data-progress-marker",
      "data-editorial-progress",
      "opacity: 1 !important",
      "clip-path: none !important",
    ]) {
      expect(css).toContain(token);
    }
  });
});
