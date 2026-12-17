import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  FOOTER_BADGE_LOCK_NOTICE,
  moveSectionOrder,
  REORDERABLE_SECTIONS,
  sectionStatus,
  studioSections,
  themeIsLocked,
  themeLockNotice,
  workLimit,
} from "../src/lib/studio";
import { makeValidProfile } from "./fixtures";

describe("studio section rail", () => {
  it("lists Identity first, then sectionOrder, with statuses", () => {
    const profile = makeValidProfile();
    const rows = studioSections(profile, "free");
    expect(rows[0]?.id).toBe("identity");
    expect(rows.map((row) => row.id).slice(1)).toEqual(profile.sectionOrder);
    expect(rows.find((row) => row.id === "work")?.status).toBe(
      `${profile.work.items.length} of 4`,
    );
    const disabled = makeValidProfile({ about: { enabled: false, bio: "" } });
    expect(sectionStatus(disabled, "about", "free")).toBe("Off");
    expect(sectionStatus(disabled, "identity", "free")).toBe("Filled");
    const sparse = makeValidProfile({ sectionOrder: [], about: { enabled: true, bio: "" } });
    const sparseRows = studioSections(sparse, "free");
    expect(sparseRows).toHaveLength(7);
    expect(sparseRows.map((row) => row.id)).toContain("contact");
    expect(sectionStatus(sparse, "about", "free")).toBe("Empty");
  });

  it("counts work against the plan limit", () => {
    expect(workLimit("free")).toBe(4);
    expect(workLimit("pro")).toBe(8);
  });
});

describe("section reorder", () => {
  it("moves one section and refuses to leave the bounds", () => {
    const order = [...REORDERABLE_SECTIONS];
    const moved = moveSectionOrder(order, "about", 1);
    expect(moved?.slice(0, 2)).toEqual(["highlights", "about"]);
    expect(order[0]).toBe("about");
    expect(moveSectionOrder(order, "about", -1)).toBeNull();
    expect(moveSectionOrder(order, "contact", 1)).toBeNull();
    expect(moveSectionOrder(order, "identity", 1)).toBeNull();
  });
});

describe("studio source contracts", () => {
  const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

  it("moves focus into the section detail so Escape works from the keyboard", () => {
    const src = read("../src/components/dashboard/DashboardEditor.tsx");
    expect(src).toContain("pendingDetailFocusRef.current = true");
    expect(src).toContain("(backRef.current ?? detailRef.current)?.focus()");
    expect(src).toContain("pendingCloseFocusRef.current");
    expect(src).toContain("rowRefs.current[previous]?.focus()");
    expect(src).toContain("tabIndex={-1}");
  });

  it("probes both local and session storage before hiding failures", () => {
    const src = read("../src/components/dashboard/DashboardEditor.tsx");
    expect(src).toContain("[window.localStorage, window.sessionStorage]");
  });

  it("uses mono tabular chips and caps the tablet rail", () => {
    const css = read("../src/styles/dashboard.css");
    expect(css).toMatch(/\.chip\{[^}]*font-family:var\(--font-mono\)/);
    expect(css).toMatch(/\.chip\{[^}]*font-variant-numeric:tabular-nums/);
    expect(css).toContain(".studio__rail{max-width:720px");
  });
});

describe("design-mode Pro locks", () => {
  it("locks Pro themes on Free and explains the consequence", () => {
    expect(themeIsLocked("gallery-room", "free")).toBe(true);
    expect(themeIsLocked("gallery-room", "pro")).toBe(false);
    expect(themeIsLocked("field-notes", "free")).toBe(false);
    expect(themeLockNotice("gallery-room", false)).toContain("Pro upgrades are coming soon \u2014");
    expect(themeLockNotice("gallery-room", true)).toContain("Upgrade to use it");
    expect(themeLockNotice("gallery-room", false)).toContain("Free includes Precision Index and Field Notes");
    expect(FOOTER_BADGE_LOCK_NOTICE).toContain("Hiding the footer badge is a Pro feature.");
  });
});
