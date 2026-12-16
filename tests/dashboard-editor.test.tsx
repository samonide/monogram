import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cleanPortfolioDraft,
  validatePortfolioDraft,
} from "../src/components/console/portfolio-draft";
import { makeValidProfile } from "./fixtures";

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
