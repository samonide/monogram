import { describe, expect, it, vi } from "vitest";
import { render } from "preact-render-to-string";
import { QrModal, generateQrSvg } from "../src/components/console/QrModal";
import { SectionEditor } from "../src/components/console/SectionEditor";
import { LivePreview } from "../src/components/console/LivePreview";
import { makeValidProfile, makeWorkItems } from "./fixtures";

describe("generateQrSvg (uqr)", () => {
  it("produces an SVG document for a portfolio URL", () => {
    const svg = generateQrSvg("https://monogram-cv.pages.dev/p/jane-doe");
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
    expect(svg.length).toBeGreaterThan(200);
  });

  it("produces different output for different URLs", () => {
    expect(generateQrSvg("https://monogram-cv.pages.dev/p/a")).not.toBe(
      generateQrSvg("https://monogram-cv.pages.dev/p/someone-else"),
    );
  });
});

describe("QrModal SSR render", () => {
  it("renders the QR svg, URL, and SVG/PNG/Copy actions in a dialog overlay", () => {
    const html = render(
      <QrModal url="https://monogram-cv.pages.dev/p/jane-doe" slug="jane-doe" onClose={() => undefined} />,
    );
    expect(html).toContain("<svg");
    expect(html).toContain("https://monogram-cv.pages.dev/p/jane-doe");
    expect(html).toContain("Download SVG");
    expect(html).toContain("Download PNG");
    expect(html).toContain("Copy URL");
    expect(html).toContain("Your QR code");
    expect(html).toContain("fixed inset-0");
    expect(html).toContain("Close");
  });
});

describe("SectionEditor SSR render", () => {
  it("renders identity fields, accent swatches and visible labels", () => {
    const profile = makeValidProfile({
      work: { enabled: true, items: makeWorkItems(2) },
    });
    const html = render(
      <SectionEditor profile={profile} plan="free" activeSection="identity" onChange={() => undefined} />,
    );
    expect(html).toContain("Identity");
    expect(html).toContain("Jane Doe");
    expect(html).toContain("Cardiologist");
    expect(html).toContain('aria-label="Accent color #0F172A"');
    expect(html).toContain("Profile photo");
    expect(html).toContain('for="field-identity-fullName"');
    expect(html).not.toContain("Section order");
    expect(html).not.toContain("Move Up");
  });

  it("renders work with the schema free limit and add action", () => {
    const profile = makeValidProfile({
      work: { enabled: true, items: makeWorkItems(2) },
    });
    const html = render(
      <SectionEditor profile={profile} plan="free" activeSection="work" onChange={() => undefined} />,
    );
    expect(html).toContain("up to 4 on free");
    expect(html).toContain("Add work item");
    expect(html).toContain('for="field-work-items-0-title"');
  });

  it("shows the Pro work limit for pro plans", () => {
    const html = render(
      <SectionEditor profile={makeValidProfile()} plan="pro" activeSection="work" onChange={() => undefined} />,
    );
    expect(html).toContain("up to 8 on pro");
  });

  it("renders contact actions and empty-ready link rows without fake defaults", () => {
    const profile = makeValidProfile();
    const html = render(
      <SectionEditor profile={profile} plan="free" activeSection="contact" onChange={() => undefined} />,
    );
    expect(html).toContain("Primary action");
    expect(html).toContain("Social links");
    expect(html).toContain("Add link");
    expect(html).toContain('for="field-contact-primaryAction-value"');
    expect(html).not.toContain("Section order");
  });

  it("shows inline validation errors with role=alert", () => {
    const html = render(
      <SectionEditor
        profile={makeValidProfile()}
        plan="free"
        activeSection="identity"
        fieldErrors={{ "field-identity-fullName": "Too short" }}
        onChange={() => undefined}
      />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("Too short");
    expect(html).toContain('aria-invalid="true"');
  });
});

describe("LivePreview SSR render", () => {
  it("renders all 9 theme switcher buttons unlocked (zero Pro badges) and the live theme", () => {
    const html = render(
      <LivePreview profile={makeValidProfile()} plan="free" onChange={() => undefined} />,
    );
    for (const name of [
      "Aurelia",
      "Meridian",
      "Monograph",
      "Nocturne",
      "Folio",
      "Salon",
      "Dossier",
      "Kinetic",
      "Signal",
    ]) {
      expect(html).toContain(name);
    }
    expect(html).not.toContain("Pro 🔒");
    expect(html).not.toContain("Upgrade to Pro");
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
