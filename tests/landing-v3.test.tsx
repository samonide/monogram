import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { render } from "preact-render-to-string";
import {
  HeroMiniEditor,
  computeHeroMiniScale,
} from "../src/components/marketing/HeroMiniEditor";
import { computeThumbnailScale } from "../src/components/dashboard/LiveThumbnail";
import { LandingThemeGallery } from "../src/components/marketing/LandingThemeGallery";
import {
  FreeLaunchFeaturesSection,
  FaqSection,
} from "../src/components/marketing/PricingAndFaq";
import { WizardFlow } from "../src/components/wizard/WizardFlow";
import { ALL_THEME_IDS } from "../src/lib/schema/portfolio";
import { THEME_LIST } from "../src/themes/registry";

describe("Slice 3 Landing Page components & zero pricing/paywall", () => {
  it("renders HeroMiniEditor with all 9 themes, role presets, viewport toggle, and Framer selection pill", () => {
    const html = render(<HeroMiniEditor />);
    expect(html).toContain("data-hero-mini-editor");
    for (const role of ["Doctor", "Designer", "Consultant", "Researcher"]) {
      expect(html).toContain(role);
    }
    for (const theme of THEME_LIST) {
      expect(html).toContain(theme.name);
    }
    expect(html).toContain("Desktop");
    expect(html).toContain("Mobile");
    expect(html).toContain("/wizard?theme=aurelia&amp;preset=doctor");
    expect(html).toContain("#0099FF");
  });

  it("computes HeroMiniEditor and LiveThumbnail scale cleanly without clipping on 390px mobile", () => {
    const mobile = computeHeroMiniScale(342, "mobile");
    expect(mobile.contentWidth).toBe(390);
    expect(mobile.frameWidth).toBeLessThanOrEqual(342);
    expect(mobile.scale).toBeCloseTo(mobile.frameWidth / 390, 4);
    expect(mobile.scale).toBeGreaterThan(0);
    expect(mobile.scale).toBeLessThanOrEqual(1);

    const desktop = computeHeroMiniScale(640, "desktop");
    expect(desktop.contentWidth).toBe(1120);
    expect(desktop.frameWidth).toBe(640);
    expect(desktop.scale).toBeCloseTo(640 / 1120, 4);

    // LiveThumbnail fills container width edge-to-edge at 1280px stage
    expect(computeThumbnailScale(640)).toBe(0.5);
    expect(computeThumbnailScale(320)).toBe(0.25);
  });

  it("renders LandingThemeGallery with All pill, LiveThumbnail frames, all 9 themes, and /wizard deep links", () => {
    const html = render(<LandingThemeGallery />);
    expect(html).toContain(">All<");
    expect(html).toContain("data-live-thumb");
    expect(html).not.toContain("scale(0.31)");
    for (const id of ALL_THEME_IDS) {
      expect(html).toContain(`/wizard?theme=${id}&amp;preset=doctor`);
    }
    for (const theme of THEME_LIST) {
      expect(html).toContain(`Start with ${theme.name}`);
    }
    expect(html).not.toContain("Pro only");
    expect(html).not.toContain("Upgrade to Pro");
  });

  it("removes stale 3 Free · 6 Pro copy from AuthPage and hides all theme skip links in thumbnails", () => {
    const authSource = readFileSync(
      new URL("../src/components/auth/AuthPage.astro", import.meta.url),
      "utf8",
    );
    expect(authSource).not.toContain("3 Free · 6 Pro");
    expect(authSource).toContain("All included free");

    const globalCss = readFileSync(
      new URL("../src/styles/global.css", import.meta.url),
      "utf8",
    );
    expect(globalCss).toContain(".noct-skip");
    expect(globalCss).toContain(".salon-skip");
    expect(globalCss).toContain(".folio-skip");
    expect(globalCss).toContain('[class$="-skip"]');
  });

  it("renders FreeLaunchFeaturesSection and FaqSection with zero pricing/Pro paywall copy", () => {
    const featuresHtml = render(<FreeLaunchFeaturesSection />);
    expect(featuresHtml).toContain("Full studio access, free to publish.");
    expect(featuresHtml).toContain("All 9 editorial themes included at launch");
    expect(featuresHtml).not.toContain("Pro — coming soon");
    expect(featuresHtml).not.toContain("Upgrade to Pro");

    const faqHtml = render(<FaqSection />);
    expect(faqHtml).toContain("Is Monogram free to publish?");
    expect(faqHtml).not.toContain("What happens if I cancel Pro?");
    expect(faqHtml).not.toContain("Custom domains on Pro");
  });

  it("includes favicon link in _tenant.astro to prevent 404 console errors", () => {
    const tenantSource = readFileSync(
      new URL("../src/pages/_tenant.astro", import.meta.url),
      "utf8",
    );
    expect(tenantSource).toContain('<link rel="icon" type="image/svg+xml" href="/favicon.svg" />');
  });
});

describe("Slice 3 Split-Screen WizardFlow query param hydration", () => {
  it("hydrates initialTheme, initialPreset, and initialHandle into the live studio preview", () => {
    const html = render(
      <WizardFlow
        initialPreset="consultant"
        initialTheme="nocturne"
        initialHandle="alex-reed"
        initialStep={1}
      />,
    );
    expect(html).toContain("Live studio preview");
    expect(html).toContain("Theme: Nocturne");
    expect(html).toContain("monogram-cv.pages.dev/p/alex-reed");
    expect(html).toContain("All 9 unlocked free");
    for (const theme of THEME_LIST) {
      expect(html).toContain(theme.name);
    }
    expect(html).not.toContain("Upgrade to Pro");
    expect(html).not.toContain("Pro — coming soon");
  });

  it("safely falls back when invalid theme/preset/handle params are passed", () => {
    const html = render(
      <WizardFlow
        initialPreset="invalid-role"
        initialTheme="nonexistent-theme"
        initialHandle="!!"
      />,
    );
    expect(html).toContain("Live studio preview");
    expect(html).toContain("monogram-cv.pages.dev/p/your-name");
  });
});
