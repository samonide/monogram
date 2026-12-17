import { describe, expect, it } from "vitest";
import { render } from "preact-render-to-string";
import { ShareTab, generateDashboardQrSvg } from "../src/components/dashboard/ShareTab";

describe("generateDashboardQrSvg (uqr)", () => {
  it("produces an SVG document for a portfolio URL", () => {
    const svg = generateDashboardQrSvg("https://monogram-cv.pages.dev/p/jane-doe");
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
    expect(svg.length).toBeGreaterThan(200);
  });

  it("produces different output for different URLs", () => {
    expect(generateDashboardQrSvg("https://monogram-cv.pages.dev/p/a")).not.toBe(
      generateDashboardQrSvg("https://monogram-cv.pages.dev/p/someone-else"),
    );
  });
});

describe("ShareTab SSR render", () => {
  it("renders the QR svg, URL and live actions", () => {
    const html = render(
      <ShareTab
        appHost="monogram-cv.pages.dev"
        slug="jane-doe"
        isPublished={true}
        onOpenEditor={() => undefined}
      />,
    );
    expect(html).toContain("<svg");
    expect(html).toContain("monogram-cv.pages.dev/p/jane-doe");
    expect(html).toContain("Your page address");
    expect(html).toContain("Copy link");
    expect(html).toContain("Download SVG");
    expect(html).toContain("Download PNG");
    expect(html).toContain("Open in new tab");
    expect(html).toContain("Live");
  });

  it("draft pages keep the QR preview but disable copy and downloads with a reason", () => {
    const html = render(
      <ShareTab
        appHost="monogram-cv.pages.dev"
        slug="jane-doe"
        isPublished={false}
        onOpenEditor={() => undefined}
      />,
    );
    expect(html).toContain("Draft");
    expect(html).toContain("<svg");
    expect(html).toContain("Publish your page first. A draft link does not work for visitors.");
    expect(html).toContain("Go to editor");
    expect(html).not.toContain("Open in new tab");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Copy link<\/button>/);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Download SVG<\/button>/);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Download PNG<\/button>/);
  });
});
