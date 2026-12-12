import { describe, expect, it, vi } from "vitest";
import { render } from "preact-render-to-string";
import { QrModal, generateQrSvg } from "../src/components/console/QrModal";
import { SectionEditor } from "../src/components/console/SectionEditor";
import { LivePreview } from "../src/components/console/LivePreview";
import { makeValidProfile, makeWorkItems } from "./fixtures";

describe("generateQrSvg (uqr)", () => {
  it("produces an SVG document for a portfolio URL", () => {
    const svg = generateQrSvg("https://jane-doe.monogram.cv");
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
    expect(svg.length).toBeGreaterThan(200);
  });

  it("produces different output for different URLs", () => {
    expect(generateQrSvg("https://a.monogram.cv")).not.toBe(
      generateQrSvg("https://someone-else.monogram.cv"),
    );
  });
});

describe("QrModal SSR render", () => {
  it("renders the QR svg, URL, and SVG/PNG/Copy actions", () => {
    const html = render(
      <QrModal url="https://jane-doe.monogram.cv" slug="jane-doe" />,
    );
    expect(html).toContain("<svg");
    expect(html).toContain("https://jane-doe.monogram.cv");
    expect(html).toContain("Download SVG");
    expect(html).toContain("Download PNG");
    expect(html).toContain("Copy URL");
    expect(html).toContain("Your QR code");
  });
});

describe("SectionEditor SSR render", () => {
  it("renders identity fields, accent swatches, order controls and section editors", () => {
    const profile = makeValidProfile({
      work: { enabled: true, items: makeWorkItems(2) },
    });
    const html = render(
      <SectionEditor profile={profile} plan="free" onChange={() => undefined} />,
    );
    expect(html).toContain("Identity");
    expect(html).toContain("Jane Doe");
    expect(html).toContain("Cardiologist");
    expect(html).toContain('aria-label="Accent color #0F172A"');
    expect(html).toContain("Section order");
    expect(html).toContain("Move Up");
    expect(html).toContain("Move Down");
    expect(html).toContain("Highlights");
    expect(html).toContain("Years in Practice");
    // Free work limit surfaced in the editor.
    expect(html).toContain("up to 4 on free");
    expect(html).toContain("Add work item");
    expect(html).toContain("Primary action");
    expect(html).toContain("Social links");
  });

  it("shows the Pro work limit for pro plans", () => {
    const html = render(
      <SectionEditor profile={makeValidProfile()} plan="pro" onChange={() => undefined} />,
    );
    expect(html).toContain("up to 8 on pro");
  });
});

describe("LivePreview SSR render", () => {
  it("renders all 4 theme switcher buttons (Pro badged) and the live theme", () => {
    const html = render(
      <LivePreview profile={makeValidProfile()} plan="free" onChange={() => undefined} />,
    );
    expect(html).toContain("Clean Swiss");
    expect(html).toContain("Compact Showcase");
    expect(html).toContain("Editorial Serif");
    expect(html).toContain("Warm Minimal");
    expect(html).toContain("Pro");
    expect(html).toContain("Jane Doe");
    expect(html).toContain("Desktop");
    expect(html).toContain("Mobile");
    expect(html).toContain("Hide footer badge");
  });

  it("does not mutate onChange during SSR", () => {
    const onChange = vi.fn();
    render(<LivePreview profile={makeValidProfile()} plan="pro" onChange={onChange} />);
    expect(onChange).not.toHaveBeenCalled();
  });
});
