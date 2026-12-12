import { describe, expect, it } from "vitest";
import { DEMO_PERSONAS, EDITORIAL_MEDIA_LIBRARY, getPersonaById } from "../src/data/personas";
import {
  createStudioHistory,
  deriveInitials,
  normalizeSlug,
  pushStudioChange,
  redoStudioChange,
  renderMonogramSvgString,
  reorderSectionList,
  STUDIO_THEME_LIST,
  toggleSectionVisibility,
  undoStudioChange,
} from "../src/schema/portfolio";

describe("Wave 1 Studio schema, personas & pure logic", () => {
  it("ships 4 complete luxury demo personas with realistic data", () => {
    expect(DEMO_PERSONAS).toHaveLength(4);
    expect(DEMO_PERSONAS.map((p) => p.identity.name)).toEqual([
      "Dr. Arif Rahman",
      "Elena Vance",
      "Prof. Nadia Karim",
      "Marcus Thorne",
    ]);
    for (const p of DEMO_PERSONAS) {
      expect(p.work.length).toBeGreaterThanOrEqual(2);
      expect(p.highlights.length).toBeGreaterThanOrEqual(3);
      expect(p.credentials.length).toBeGreaterThanOrEqual(2);
      expect(p.contact.email).toContain("@");
    }
    expect(EDITORIAL_MEDIA_LIBRARY.length).toBe(6);
  });

  it("normalizes slugs and derives monogram initials cleanly", () => {
    expect(normalizeSlug("  Dr. Arif Rahman!!  ")).toBe("dr-arif-rahman");
    expect(normalizeSlug("Elena---Vance")).toBe("elena-vance");
    expect(deriveInitials("Dr. Arif Rahman")).toBe("AR");
    expect(deriveInitials("Prof. Nadia Karim")).toBe("NK");
    expect(deriveInitials("Elena Vance")).toBe("EV");
  });

  it("supports section reordering and eye visibility toggles while keeping identity visible", () => {
    const base = getPersonaById("elena-vance");
    const moved = reorderSectionList(base.sectionOrder, 1, 2);
    expect(moved[1]).toBe("work");
    expect(moved[2]).toBe("highlights");

    const hiddenWork = toggleSectionVisibility(base.sectionVisibility, "work");
    expect(hiddenWork.work).toBe(false);

    const identityAttempt = toggleSectionVisibility(base.sectionVisibility, "identity");
    expect(identityAttempt.identity).toBe(true);
  });

  it("supports undo and redo history cleanly", () => {
    const initial = getPersonaById("arif-rahman");
    let history = createStudioHistory(initial);
    expect(history.past.length).toBe(0);

    history = pushStudioChange(history, {
      ...history.present,
      slug: "updated-slug",
    });
    expect(history.present.slug).toBe("updated-slug");
    expect(history.past.length).toBe(1);

    history = undoStudioChange(history);
    expect(history.present.slug).toBe("dr-arif-rahman");
    expect(history.future.length).toBe(1);

    history = redoStudioChange(history);
    expect(history.present.slug).toBe("updated-slug");
  });

  it("renders deterministic SVG monograms for all 4 frame geometries, 5 distinct material finishes, and ships 6 distinct themes", () => {
    expect(STUDIO_THEME_LIST.map((t) => t.id)).toEqual([
      "monograph",
      "obsidian",
      "atelier",
      "broadsheet",
      "galleria",
      "archival",
    ]);
    expect(STUDIO_THEME_LIST.filter((t) => t.tier === "pro")).toHaveLength(4);
    expect(STUDIO_THEME_LIST.filter((t) => t.tier === "free")).toHaveLength(2);
    for (const frame of ["circle", "square", "arch", "seal"] as const) {
      const svg = renderMonogramSvgString(
        { initials: "EV", frame, weight: "regular", finish: "brass" },
        "#7A583B",
        80,
      );
      expect(svg).toContain("<svg");
      expect(svg).toContain("EV");
      expect(svg).toContain("</svg>");
    }

    const finishes = ["theme", "ink", "brass", "obsidian", "travertine"] as const;
    const svgs = finishes.map((finish) =>
      renderMonogramSvgString(
        { initials: "AR", frame: "seal", weight: "regular", finish },
        "#6B242B",
        80,
      ),
    );
    // Every material finish must visibly differ from all others (not silently overridden by accent)
    expect(new Set(svgs).size).toBe(finishes.length);
  });

  it("computes marketing pricing cycles, Studio deep-links, and structured content cleanly", async () => {
    const {
      ANTI_SLOP_COMPARISON,
      buildStudioCustomizeHref,
      getProPricingDisplay,
      MARKETING_FAQS,
      ROLE_PRESET_PREVIEWS,
      WORKFLOW_STEPS,
    } = await import("../src/components/marketing/marketing-data");

    expect(getProPricingDisplay("monthly").proPrice).toBe("$9");
    expect(getProPricingDisplay("annual").proPrice).toBe("$79");
    expect(buildStudioCustomizeHref("atelier", "elena-vance")).toBe(
      "/studio?theme=atelier&persona=elena-vance",
    );
    expect(ROLE_PRESET_PREVIEWS.map((r) => r.id)).toEqual([
      "doctor",
      "architect",
      "researcher",
    ]);
    expect(ANTI_SLOP_COMPARISON).toHaveLength(4);
    expect(WORKFLOW_STEPS).toHaveLength(3);
    expect(MARKETING_FAQS).toHaveLength(5);
  });
});
