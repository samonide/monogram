import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { render } from "preact-render-to-string";
import { SectionEditor } from "../src/components/console/SectionEditor";
import {
  cleanPortfolioDraft,
  validatePortfolioDraft,
} from "../src/components/console/portfolio-draft";
import { makeValidProfile } from "./fixtures";

const noop = () => undefined;

describe("portfolio draft cleanup", () => {
  it("drops empty rows and empty optional URLs before save", () => {
    const base = makeValidProfile();
    const profile = makeValidProfile({
      work: {
        enabled: true,
        items: [
          base.work.items[0],
          { id: "w-empty", title: "   ", description: "" },
        ],
      },
      contact: {
        ...base.contact,
        links: [
          base.contact.links[0],
          { id: "l-empty", platform: "website", url: "   " },
        ],
      },
    });
    const cleaned = cleanPortfolioDraft(profile);
    expect(cleaned.work.items).toHaveLength(1);
    expect(cleaned.contact.links).toHaveLength(1);
    expect(cleaned.work.items[0].url).toBe("https://example.com/case-study");
  });

  it("drops empty new rows and trims optional §7.3 fields before save", () => {
    const base = makeValidProfile();
    const profile = makeValidProfile({
      availability: { status: "available", note: "   ", updatedAt: "" },
      cvUrl: "   ",
      languages: [" English ", "   "],
      work: {
        enabled: true,
        items: [
          {
            ...base.work.items[0],
            body: "  ",
            role: " ",
            period: "",
            documentUrl: " ",
            metrics: [
              { label: " ", value: "" },
              { label: "Recovery time", value: " -33% " },
            ],
            gallery: [
              { url: "   ", alt: "", caption: "" },
              { url: "https://example.com/plate.jpg", alt: " ", caption: " Photo " },
            ],
          },
        ],
      },
      publications: [
        { title: " Paper ", venue: " ", year: "", doi: "", url: " " },
        { title: "", venue: "", year: "", doi: "", url: "" },
      ],
      testimonials: [
        { quote: " ", author: "", role: "" },
        { quote: "Great work done here", author: " Client ", role: " " },
      ],
      faq: [
        { question: " ", answer: "" },
        { question: " How? ", answer: " Like this " },
      ],
      inquiry: {
        enabled: true,
        heading: " ",
        intro: "",
        successMessage: " ",
        topics: ["", " New project ", "   "],
      },
    });
    const cleaned = cleanPortfolioDraft(profile);
    expect(cleaned.cvUrl).toBeUndefined();
    expect(cleaned.availability?.note).toBeUndefined();
    expect(cleaned.availability?.updatedAt).toBeUndefined();
    expect(cleaned.languages).toEqual(["English"]);
    expect(cleaned.work.items[0].body).toBeUndefined();
    expect(cleaned.work.items[0].role).toBeUndefined();
    expect(cleaned.work.items[0].period).toBeUndefined();
    expect(cleaned.work.items[0].documentUrl).toBeUndefined();
    expect(cleaned.work.items[0].metrics).toEqual([
      { label: "Recovery time", value: "-33%" },
    ]);
    expect(cleaned.work.items[0].gallery).toEqual([
      { url: "https://example.com/plate.jpg", alt: undefined, caption: "Photo" },
    ]);
    expect(cleaned.publications).toEqual([
      { title: "Paper", venue: undefined, year: undefined, doi: undefined, url: undefined },
    ]);
    expect(cleaned.testimonials).toEqual([
      { quote: "Great work done here", author: "Client", role: undefined },
    ]);
    expect(cleaned.faq).toEqual([{ question: "How?", answer: "Like this" }]);
    expect(cleaned.inquiry).toEqual({
      enabled: true,
      heading: undefined,
      intro: undefined,
      successMessage: undefined,
      topics: ["New project"],
    });
  });

  it("maps errors to the original row when an empty new row was dropped", () => {
    const base = makeValidProfile();
    const profile = makeValidProfile({
      work: {
        enabled: true,
        items: [
          base.work.items[0],
          { id: "w-empty", title: "  ", description: "" },
          {
            id: "w-bad-url",
            title: "Broken link",
            description: "Has a malformed link",
            url: "not-a-url",
          },
        ],
      },
    });
    const errors = validatePortfolioDraft(profile);
    const urlError = errors.find((item) => item.fieldId === "field-work-items-2-url");
    expect(urlError).toBeDefined();
    expect(urlError?.section).toBe("work");
    expect(errors.some((item) => item.fieldId === "field-work-items-1-url")).toBe(false);
  });

  it("renders inquiry controls and extended schema fields in the editor", () => {
    const profile = makeValidProfile();
    const contact = render(
      <SectionEditor
        profile={makeValidProfile({
          inquiry: { enabled: true, topics: ["New project"] },
        })}
        plan="free"
        onChange={noop}
        activeSection="contact"
      />,
    );
    for (const label of [
      "Enable inquiry form",
      "Heading (optional)",
      "Intro (optional)",
      "Success message (optional)",
      "Ask for phone number (optional)",
      "Ask for organisation (optional)",
      "Topics",
      "Add topic",
    ]) {
      expect(contact).toContain(label);
    }
    expect(contact).toContain('id="field-inquiry-enabled"');
    expect(contact).toContain('id="field-inquiry-topics-0"');
    expect(contact).toContain('id="field-inquiry-heading"');

    const work = render(
      <SectionEditor profile={profile} plan="free" onChange={noop} activeSection="work" />,
    );
    for (const label of [
      "Body (optional)",
      "Role (optional)",
      "Period (optional)",
      "Document URL (optional)",
      "Metrics",
      "Gallery",
      "Add metric",
      "Add gallery image",
    ]) {
      expect(work).toContain(label);
    }
    expect(work).not.toContain('id="field-work-items-0-gallery-0-url"');

    const about = render(
      <SectionEditor profile={profile} plan="free" onChange={noop} activeSection="about" />,
    );
    for (const label of ["Availability", "Languages", "CV link (optional)"]) {
      expect(about).toContain(label);
    }

    const highlights = render(
      <SectionEditor profile={profile} plan="free" onChange={noop} activeSection="highlights" />,
    );
    expect(highlights).toContain("Testimonials");

    const credentials = render(
      <SectionEditor profile={profile} plan="free" onChange={noop} activeSection="credentials" />,
    );
    for (const label of ["Publications", "FAQ"]) {
      expect(credentials).toContain(label);
    }
  });

  it("renders an Upload image control for a gallery row and starts rows empty", () => {
    const base = makeValidProfile();
    const html = render(
      <SectionEditor
        profile={makeValidProfile({
          work: {
            enabled: true,
            items: [
              {
                ...base.work.items[0],
                gallery: [{ url: "", alt: "", caption: "" }],
              },
            ],
          },
        })}
        plan="free"
        onChange={noop}
        activeSection="work"
      />,
    );
    expect(html).toContain("Upload image");
    expect(html).toContain('aria-label="Upload gallery image 1 for work 1"');
    expect(html).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(html).toContain('id="field-work-items-0-gallery-0-url"');
    expect(html).toMatch(/<input id="field-work-items-0-gallery-0-url"[^>]*value(?:\s|="")/);
    expect(html).toContain("Alt text (optional)");
    expect(html).toContain("Caption (optional)");
  });

  it("maps schema validation errors to the section and field id", () => {
    const base = makeValidProfile();
    const profile = makeValidProfile({
      identity: { ...base.identity, fullName: "J" },
      contact: {
        ...base.contact,
        primaryAction: { type: "email", label: "Email me", value: "not-an-email" },
      },
    });
    const errors = validatePortfolioDraft(profile);
    expect(errors.some((item) => item.fieldId === "field-identity-fullName" && item.section === "identity")).toBe(true);
    expect(errors.some((item) => item.fieldId === "field-contact-primaryAction-value" && item.section === "contact")).toBe(true);
  });

  it("SectionEditor seeds empty contact links and has no fake default values", () => {
    const source = readFileSync(
      new URL("../src/components/console/SectionEditor.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain('url: ""');
    expect(source).not.toContain('url: "https://example.com"');
    expect(source).not.toContain("PortfolioDocument");
    expect(source).not.toContain("DEMO_PERSONAS");
    expect(source).not.toContain("localStorage");
  });
});
