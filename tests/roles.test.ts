import { describe, expect, it } from "vitest";
import {
  CURATED_ACCENT_COLORS,
  ROLE_PRESET_LIST,
  ROLE_PRESETS,
  deriveMonogramInitials,
} from "../src/lib/presets/roles";
import type { ProfessionPreset } from "../src/lib/schema/portfolio";

describe("ROLE_PRESETS — all 6 V1 presets (DESIGN.md §5)", () => {
  const expected: Record<
    ProfessionPreset,
    { theme: string; order: string[]; work: string; workPh: string; services: string; servicesPh: string; credentials: string }
  > = {
    doctor: {
      theme: "field-notes",
      order: ["about", "highlights", "services", "credentials", "work", "contact"],
      work: "Clinical Focus & Case Notes",
      workPh: "Minimally Invasive Knee Protocol",
      services: "Consultation & Procedures",
      servicesPh: "Outpatient Cardiology Review",
      credentials: "Medical Board & Affiliations",
    },
    researcher: {
      theme: "editorial-profile",
      order: ["about", "highlights", "work", "credentials", "services", "contact"],
      work: "Selected Publications & Grants",
      workPh: "Soil Microbiome Resilience (Nature, 2025)",
      services: "Research Collaborations & Speaking",
      servicesPh: "Keynote Lectures / Peer Review",
      credentials: "Academic Appointments & Degrees",
    },
    consultant: {
      theme: "precision-index",
      order: ["about", "highlights", "services", "work", "credentials", "contact"],
      work: "Featured Case Studies",
      workPh: "Supply Chain Turnaround for Retail Group",
      services: "Advisory & Engagements",
      servicesPh: "90-Day GTM Strategy Sprint",
      credentials: "Certifications & Past Roles",
    },
    freelancer: {
      theme: "precision-index",
      order: ["about", "work", "services", "highlights", "credentials", "contact"],
      work: "Selected Projects",
      workPh: "Fintech Onboarding Redesign",
      services: "Services & Packages",
      servicesPh: "Design System Audit",
      credentials: "Tools & Recognition",
    },
    educator: {
      theme: "field-notes",
      order: ["about", "highlights", "services", "work", "credentials", "contact"],
      work: "Courses, Talks & Books",
      workPh: "Applied Biostatistics Workshop",
      services: "Teaching & Mentoring",
      servicesPh: "1-on-1 Thesis Coaching",
      credentials: "Academic Background",
    },
    general: {
      theme: "precision-index",
      order: ["about", "work", "services", "highlights", "credentials", "contact"],
      work: "Featured Work",
      workPh: "Annual Sustainability Report",
      services: "What I Do",
      servicesPh: "Strategic Planning & Workshops",
      credentials: "Experience & Education",
    },
  };

  it("defines exactly the 6 presets", () => {
    expect(Object.keys(ROLE_PRESETS).sort()).toEqual(
      ["consultant", "doctor", "educator", "freelancer", "general", "researcher"],
    );
    expect(ROLE_PRESET_LIST).toHaveLength(6);
  });

  it.each(Object.entries(expected))("%s matches DESIGN.md §5", (id, exp) => {
    const preset = ROLE_PRESETS[id as ProfessionPreset];
    expect(preset.defaultTheme).toBe(exp.theme);
    expect(preset.defaultSectionOrder).toEqual(exp.order);
    expect(preset.workLabel).toBe(exp.work);
    expect(preset.workPlaceholder).toBe(exp.workPh);
    expect(preset.servicesLabel).toBe(exp.services);
    expect(preset.servicesPlaceholder).toBe(exp.servicesPh);
    expect(preset.credentialsLabel).toBe(exp.credentials);
    // Nested section copy mirrors the flat aliases.
    expect(preset.sections.work.label).toBe(exp.work);
    expect(preset.sections.work.placeholder).toBe(exp.workPh);
    expect(preset.sections.services.label).toBe(exp.services);
    expect(preset.sections.credentials.label).toBe(exp.credentials);
  });
});

describe("CURATED_ACCENT_COLORS", () => {
  it("contains the DESIGN.md example tokens as 6-digit hex", () => {
    for (const hex of ["#0F172A", "#14532D", "#7C2D12"]) {
      expect(CURATED_ACCENT_COLORS).toContain(hex);
    }
    for (const color of CURATED_ACCENT_COLORS) {
      expect(color).toMatch(/^#[0-9A-F]{6}$/);
    }
  });
});

describe("deriveMonogramInitials", () => {
  const cases: Array<[string, string]> = [
    ["Jane Doe", "JD"],
    ["Dr. Jane Doe", "JD"],
    ["dr jane doe", "JD"],
    ["Prof. John Ronald Tolkien", "JRT"],
    ["Mr. John Smith", "JS"],
    ["Mrs. Jane Doe", "JD"],
    ["Ms. Jane Doe", "JD"],
    ["Mx. Alex Doe", "AD"],
    ["Rev. Samuel Osei", "SO"],
    ["Dr Jane Doe", "JD"], // title without dot
    ["Prof. Dr. Jane Doe", "JD"], // repeated titles
    ["Madonna", "M"],
    ["Jane", "J"],
    ["Mary-Jane Watson", "MJW"], // hyphenated given name
    ["Anna-Maria Schmidt", "AMS"],
    ["Jean-Luc Picard", "JLP"],
    ["Mary Jane Watson Parker", "MJP"], // first + second + last (extra middles dropped)
    ["  Dr.  Jane   Doe  ", "JD"], // extra whitespace
    ["Jane Doe, MD", "JD"], // trailing credential stripped
    ["O'Brien Smith", "OS"], // apostrophe punctuation
    ["Jane Doe-Smith", "JDS"],
    ["", "M"],
    ["   ", "M"],
    ["Dr.", "M"], // title only
    ["!!!", "M"],
    ["123", "M"],
  ];

  it.each(cases)("deriveMonogramInitials(%j) → %s", (input, expected) => {
    expect(deriveMonogramInitials(input)).toBe(expected);
  });

  it("handles null/undefined input", () => {
    expect(deriveMonogramInitials(null)).toBe("M");
    expect(deriveMonogramInitials(undefined)).toBe("M");
  });

  it("always returns 1–3 uppercase letters", () => {
    for (const name of ["a b c d e f", "x", "john ronald reuel tolkien", "- - -", "éclair test"]) {
      const initials = deriveMonogramInitials(name);
      expect(initials).toMatch(/^[A-Z]{1,3}$/);
    }
  });
});
