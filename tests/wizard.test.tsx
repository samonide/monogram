import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { render } from "preact-render-to-string";
import { PreSignupPreview } from "../src/components/wizard/PreSignupPreview";
import { StepperReveal, REVEAL_STEPS } from "../src/components/wizard/StepperReveal";
import { WizardFlow } from "../src/components/wizard/WizardFlow";
import { validateImageFile } from "../src/lib/media/client-webp";
import { CURATED_ACCENT_COLORS, ROLE_PRESETS } from "../src/lib/presets/roles";
import {
  PortfolioSchemaV1,
  type ProfessionPreset,
  type PortfolioSchemaV1 as Profile,
} from "../src/lib/schema/portfolio";
import {
  MAX_WEBP_DATA_URL_LENGTH,
  WIZARD_DRAFT_STORAGE_KEY,
  clearWizardDraft,
  isSafeWebpDataUrl,
  loadWizardDraft,
  saveWizardDraft,
  type WizardDraft,
  type WizardStorageLike,
} from "../src/lib/wizard/draft-storage";
import {
  applyPresetSelection,
  buildProfileFromWizardForm,
  createInitialWizardForm,
  validateWizardStep,
  type WizardFormState,
} from "../src/lib/wizard/wizard-state";
import { MonogramAvatar } from "../src/themes/components/MonogramAvatar";
import { THEME_REGISTRY, buildDefaultPreviewProfile } from "../src/themes/registry";

const PRESETS = Object.keys(ROLE_PRESETS) as ProfessionPreset[];
const VALID_WEBP = "data:image/webp;base64,AAAA";
const UPDATED_AT = "2026-12-11T00:00:00.000Z";

class MemoryStorage implements WizardStorageLike {
  map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

function quotaError(): Error {
  const err = new Error("Quota exceeded");
  err.name = "QuotaExceededError";
  return err;
}

function filledForm(preset: ProfessionPreset = "doctor"): WizardFormState {
  const form = createInitialWizardForm(preset);
  return {
    ...form,
    fullName: "Dr. Jane Doe",
    headline: "Cardiologist & Clinical Educator",
    location: "Dhaka, Bangladesh",
    slug: "dr-jane-doe",
    bio: "I help patients live longer, healthier lives.\n\nPreviously at a teaching hospital.",
    highlights: [{ id: "h1", label: "Years in Practice", value: "12+" }],
    workItems: [
      {
        id: "w1",
        title: "Minimally Invasive Knee Protocol",
        subtitle: "Case Study · 2025",
        description: "Cut recovery time by a third.",
        url: "https://janedoe.dev/case-study",
        tag: "Case Study",
      },
    ],
    services: [{ id: "s1", name: "Outpatient Review", description: "", meta: "Telehealth" }],
    primaryActionType: "email",
    primaryActionLabel: "Email me",
    primaryActionValue: "jane@janedoe.dev",
    links: [
      { id: "l1", platform: "linkedin", label: "", url: "https://www.linkedin.com/in/janedoe" },
    ],
  };
}

function makeDraft(overrides: Partial<WizardDraft> = {}): WizardDraft {
  const form = filledForm();
  return {
    version: 1,
    slug: "dr-jane-doe",
    currentStep: 5,
    form,
    profile: buildProfileFromWizardForm(form),
    pendingAvatarDataUrl: VALID_WEBP,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// isSafeWebpDataUrl
// ---------------------------------------------------------------------------

describe("isSafeWebpDataUrl", () => {
  it("accepts well-formed webp data URLs within the cap", () => {
    expect(isSafeWebpDataUrl(VALID_WEBP)).toBe(true);
    expect(isSafeWebpDataUrl(`data:image/webp;base64,${"AbC09+/=".repeat(100)}`)).toBe(true);
    const atCap = `data:image/webp;base64,${"A".repeat(MAX_WEBP_DATA_URL_LENGTH - "data:image/webp;base64,".length)}`;
    expect(atCap.length).toBe(MAX_WEBP_DATA_URL_LENGTH);
    expect(isSafeWebpDataUrl(atCap)).toBe(true);
  });

  it.each([
    ["png data url", "data:image/png;base64,AAAA"],
    ["svg data url", "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="],
    ["html data url", "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=="],
    ["javascript url", "javascript:alert(1)"],
    ["https url", "https://monogram-cv.pages.dev/media/users/u1/avatar.webp"],
    ["empty payload", "data:image/webp;base64,"],
    ["missing comma", "data:image/webp;base64AAAA"],
    ["uppercase mime", "data:image/WEBP;base64,AAAA"],
    ["xss quote breakout", 'data:image/webp;base64,AAAA" onerror="alert(1)'],
    ["xss script tag", "data:image/webp;base64,AAAA<script>alert(1)</script>"],
    ["whitespace newline", "data:image/webp;base64,AAAA\nBBBB"],
    ["plain string", "not a data url"],
    ["empty string", ""],
  ])("rejects %s", (_label, value) => {
    expect(isSafeWebpDataUrl(value)).toBe(false);
  });

  it("rejects oversized payloads", () => {
    const oversized = `data:image/webp;base64,${"A".repeat(MAX_WEBP_DATA_URL_LENGTH)}`;
    expect(oversized.length).toBeGreaterThan(MAX_WEBP_DATA_URL_LENGTH);
    expect(isSafeWebpDataUrl(oversized)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// draft-storage
// ---------------------------------------------------------------------------

describe("draft-storage", () => {
  it("round-trips save/load", () => {
    const storage = new MemoryStorage();
    const draft = makeDraft();
    const result = saveWizardDraft(draft, storage);
    expect(result).toEqual({ ok: true, strippedAvatar: false });
    expect(storage.map.has(WIZARD_DRAFT_STORAGE_KEY)).toBe(true);
    expect(WIZARD_DRAFT_STORAGE_KEY).toBe("monogram_wizard_draft_v1");
    const loaded = loadWizardDraft(storage);
    expect(loaded).toEqual(draft);
    expect(loaded?.profile?.identity.fullName).toBe("Dr. Jane Doe");
  });

  it("round-trips a partial draft without profile/avatar", () => {
    const storage = new MemoryStorage();
    const draft = makeDraft({ profile: undefined, pendingAvatarDataUrl: undefined, currentStep: 2 });
    expect(saveWizardDraft(draft, storage).ok).toBe(true);
    const loaded = loadWizardDraft(storage);
    expect(loaded?.currentStep).toBe(2);
    expect(loaded?.profile).toBeUndefined();
    expect(loaded?.pendingAvatarDataUrl).toBeUndefined();
    expect(loaded?.form.fullName).toBe("Dr. Jane Doe");
  });

  it("returns null on corrupt JSON", () => {
    const storage = new MemoryStorage();
    storage.setItem(WIZARD_DRAFT_STORAGE_KEY, "{not json!");
    expect(loadWizardDraft(storage)).toBeNull();
  });

  it("returns null on missing data", () => {
    expect(loadWizardDraft(new MemoryStorage())).toBeNull();
  });

  it("returns null when the stored profile fails the schema", () => {
    const storage = new MemoryStorage();
    storage.setItem(
      WIZARD_DRAFT_STORAGE_KEY,
      JSON.stringify({ ...makeDraft(), profile: { schemaVersion: 99, bogus: true } }),
    );
    expect(loadWizardDraft(storage)).toBeNull();
  });

  it("keeps an unknown-theme draft when asked and repairs it to Precision Index", () => {
    const storage = new MemoryStorage();
    const draft = makeDraft();
    storage.setItem(
      WIZARD_DRAFT_STORAGE_KEY,
      JSON.stringify({
        ...draft,
        profile: { ...draft.profile!, theme: { ...draft.profile!.theme, id: "bogus-theme" } },
      }),
    );
    expect(loadWizardDraft(storage)).toBeNull();
    const kept = loadWizardDraft(storage, { keepInvalidProfile: true });
    expect(kept?.slug).toBe("dr-jane-doe");
    // The draft is preserved; only the invalid profile theme is repaired.
    expect(kept?.form.themeId).toBe(draft.form.themeId);
    expect(kept?.profile?.theme.id).toBe("precision-index");
  });

  it("returns null when pendingAvatarDataUrl is not a safe webp data URL", () => {
    for (const bad of [
      "data:image/png;base64,AAAA",
      "javascript:alert(1)",
      "https://evil.example/avatar.webp",
      `data:image/webp;base64,${"A".repeat(MAX_WEBP_DATA_URL_LENGTH + 1)}`,
    ]) {
      const storage = new MemoryStorage();
      storage.setItem(
        WIZARD_DRAFT_STORAGE_KEY,
        JSON.stringify({ ...makeDraft(), pendingAvatarDataUrl: bad }),
      );
      expect(loadWizardDraft(storage)).toBeNull();
    }
  });

  it("returns null on wrong version or non-object payloads", () => {
    for (const raw of [
      JSON.stringify({ ...makeDraft(), version: 2 }),
      JSON.stringify(["array"]),
      JSON.stringify("string"),
      JSON.stringify(null),
    ]) {
      const storage = new MemoryStorage();
      storage.setItem(WIZARD_DRAFT_STORAGE_KEY, raw);
      expect(loadWizardDraft(storage)).toBeNull();
    }
  });

  it("recovers from QuotaExceededError by stripping the pending avatar", () => {
    const backing = new MemoryStorage();
    let attempts = 0;
    const quotaStorage: WizardStorageLike = {
      getItem: (k) => backing.getItem(k),
      setItem: (k, v) => {
        attempts++;
        if ((v as string).includes("pendingAvatarDataUrl") && attempts === 1) throw quotaError();
        backing.setItem(k, v);
      },
      removeItem: (k) => backing.removeItem(k),
    };
    const result = saveWizardDraft(makeDraft(), quotaStorage);
    expect(result.ok).toBe(true);
    expect(result.strippedAvatar).toBe(true);
    expect(attempts).toBe(2);
    const loaded = loadWizardDraft(quotaStorage);
    expect(loaded).not.toBeNull();
    expect(loaded?.pendingAvatarDataUrl).toBeUndefined();
    expect(loaded?.profile?.identity.fullName).toBe("Dr. Jane Doe");
  });

  it("reports failure when even the stripped retry exceeds quota", () => {
    const alwaysQuota: WizardStorageLike = {
      getItem: () => null,
      setItem: () => {
        throw quotaError();
      },
      removeItem: () => {},
    };
    const result = saveWizardDraft(makeDraft(), alwaysQuota);
    expect(result.ok).toBe(false);
    expect(result.strippedAvatar).toBe(true);
    expect(result.error).toContain("Quota");
  });

  it("reports failure without stripping for non-quota errors", () => {
    const broken: WizardStorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error("disk on fire");
      },
      removeItem: () => {},
    };
    const result = saveWizardDraft(makeDraft(), broken);
    expect(result).toEqual({ ok: false, strippedAvatar: false, error: "disk on fire" });
  });

  it("clearWizardDraft removes the key", () => {
    const storage = new MemoryStorage();
    saveWizardDraft(makeDraft(), storage);
    expect(loadWizardDraft(storage)).not.toBeNull();
    clearWizardDraft(storage);
    expect(storage.map.has(WIZARD_DRAFT_STORAGE_KEY)).toBe(false);
    expect(loadWizardDraft(storage)).toBeNull();
  });

  it("never throws when storage access itself throws", () => {
    const hostile: WizardStorageLike = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(loadWizardDraft(hostile)).toBeNull();
    expect(() => clearWizardDraft(hostile)).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// client-webp validation (browser compression itself needs Canvas)
// ---------------------------------------------------------------------------

describe("validateImageFile", () => {
  it("accepts jpeg/png/webp under 5 MB", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) {
      expect(validateImageFile({ type, size: 1024 }).valid).toBe(true);
    }
  });

  it("rejects other types, oversize, and empty files", () => {
    expect(validateImageFile({ type: "image/gif", size: 1024 }).valid).toBe(false);
    expect(validateImageFile({ type: "text/html", size: 1024 }).valid).toBe(false);
    expect(validateImageFile({ type: "image/png", size: 5 * 1024 * 1024 + 1 }).valid).toBe(false);
    expect(validateImageFile({ type: "image/png", size: 0 }).valid).toBe(false);
    expect(validateImageFile({ type: "image/png", size: 5 * 1024 * 1024 }).valid).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// wizard-state: presets
// ---------------------------------------------------------------------------

describe("createInitialWizardForm / applyPresetSelection", () => {
  it("hydrates defaults from ROLE_PRESETS for all 6 presets", () => {
    for (const preset of PRESETS) {
      const form = createInitialWizardForm(preset);
      const meta = ROLE_PRESETS[preset];
      expect(form.preset).toBe(preset);
      expect(form.themeId).toBe(meta.defaultTheme);
      expect(form.sectionOrder).toEqual(meta.defaultSectionOrder);
      expect(CURATED_ACCENT_COLORS).toContain(form.accentColor);
      expect(["email", "whatsapp", "phone", "booking", "url"]).toContain(form.primaryActionType);
      expect(form.fullName).toBe("");
      expect(form.initialsCustomized).toBe(false);
      expect(form.initials).toBe("M");
    }
  });

  it("defaults to the general preset", () => {
    expect(createInitialWizardForm().preset).toBe("general");
    expect(createInitialWizardForm().themeId).toBe("precision-index");
  });

  it("applyPresetSelection switches preset/theme/order for all 6 while preserving entered details", () => {
    const entered = filledForm("doctor");
    for (const preset of PRESETS) {
      const next = applyPresetSelection(entered, preset);
      expect(next.preset).toBe(preset);
      expect(next.themeId).toBe(ROLE_PRESETS[preset].defaultTheme);
      expect(next.sectionOrder).toEqual(ROLE_PRESETS[preset].defaultSectionOrder);
      // Personal details survive the switch.
      expect(next.fullName).toBe(entered.fullName);
      expect(next.headline).toBe(entered.headline);
      expect(next.bio).toBe(entered.bio);
      expect(next.slug).toBe(entered.slug);
      expect(next.location).toBe(entered.location);
      expect(next.highlights).toEqual(entered.highlights);
      expect(next.workItems).toEqual(entered.workItems);
      expect(next.services).toEqual(entered.services);
      expect(next.links).toEqual(entered.links);
      expect(next.primaryActionValue).toBe(entered.primaryActionValue);
      // Original untouched (pure).
      expect(entered.preset).toBe("doctor");
    }
  });

  it("applyPresetSelection fills an empty/invalid accent from the preset default, keeps a valid one", () => {
    const blankAccent = { ...filledForm(), accentColor: "" };
    const next = applyPresetSelection(blankAccent, "researcher");
    expect(CURATED_ACCENT_COLORS).toContain(next.accentColor);
    expect(next.accentColor).not.toBe("");

    const custom = filledForm();
    custom.accentColor = "#581C87";
    expect(applyPresetSelection(custom, "educator").accentColor).toBe("#581C87");
  });

  it("applyPresetSelection re-derives initials unless customized", () => {
    const auto = filledForm();
    auto.initialsCustomized = false;
    auto.initials = "ZZ";
    expect(applyPresetSelection(auto, "consultant").initials).toBe("JD");

    const manual = filledForm();
    manual.initialsCustomized = true;
    manual.initials = "JX";
    expect(applyPresetSelection(manual, "consultant").initials).toBe("JX");
  });
});

// ---------------------------------------------------------------------------
// wizard-state: validation
// ---------------------------------------------------------------------------

describe("validateWizardStep", () => {
  it("step 1: valid preset passes, bogus preset fails", () => {
    expect(validateWizardStep(1, filledForm()).valid).toBe(true);
    const bogus = { ...filledForm(), preset: "astronaut" as ProfessionPreset };
    const result = validateWizardStep(1, bogus);
    expect(result.valid).toBe(false);
    expect(result.errors.preset).toBeTruthy();
  });

  it("step 2: accepts a complete identity", () => {
    expect(validateWizardStep(2, filledForm())).toMatchObject({ valid: true, errors: {} });
  });

  it("step 2: rejects short name/headline, long location, bad accent, bad custom initials", () => {
    const base = filledForm();
    expect(validateWizardStep(2, { ...base, fullName: "J" }).errors.fullName).toBeTruthy();
    expect(validateWizardStep(2, { ...base, headline: "Hi" }).errors.headline).toBeTruthy();
    expect(
      validateWizardStep(2, { ...base, location: "x".repeat(81) }).errors.location,
    ).toBeTruthy();
    expect(validateWizardStep(2, { ...base, accentColor: "red" }).errors.accentColor).toBeTruthy();
    expect(
      validateWizardStep(2, { ...base, initialsCustomized: true, initials: "TOOLONG" }).errors
        .initials,
    ).toBeTruthy();
    expect(() => validateWizardStep(2, base)).not.toThrow();
  });

  it("step 3: bio counter limit and highlight pair rules", () => {
    const base = filledForm();
    expect(validateWizardStep(3, { ...base, bio: "x".repeat(1200) }).valid).toBe(true);
    expect(validateWizardStep(3, { ...base, bio: "x".repeat(1201) }).errors.bio).toBeTruthy();
    // Blank rows are skippable.
    expect(
      validateWizardStep(3, { ...base, highlights: [{ id: "h1", label: "", value: "" }] }).valid,
    ).toBe(true);
    // Half-filled rows are errors.
    expect(
      validateWizardStep(3, { ...base, highlights: [{ id: "h1", label: "Years", value: "" }] })
        .valid,
    ).toBe(false);
    expect(
      validateWizardStep(3, { ...base, highlights: [{ id: "h1", label: "", value: "12+" }] })
        .valid,
    ).toBe(false);
    const five = Array.from({ length: 5 }, (_, i) => ({ id: `h${i}`, label: "L", value: "V" }));
    expect(validateWizardStep(3, { ...base, highlights: five }).valid).toBe(false);
  });

  it("step 4: dynamic rows — partial rows fail, blanks and complete rows pass", () => {
    const base = filledForm();
    expect(validateWizardStep(4, base).valid).toBe(true);
    const blankWork = { id: "w1", title: "", subtitle: "", description: "", url: "", tag: "" };
    expect(validateWizardStep(4, { ...base, workItems: [blankWork] }).valid).toBe(true);
    expect(
      validateWizardStep(4, { ...base, workItems: [{ ...blankWork, description: "no title" }] })
        .valid,
    ).toBe(false);
    expect(
      validateWizardStep(4, { ...base, workItems: [{ ...blankWork, title: "T", url: "http://x.example" }] })
        .valid,
    ).toBe(false);
    const blankService = { id: "s1", name: "", description: "", meta: "" };
    expect(
      validateWizardStep(4, { ...base, services: [{ ...blankService, meta: "Remote" }] }).valid,
    ).toBe(false);
    expect(validateWizardStep(4, { ...base, services: [blankService] }).valid).toBe(true);
    const fourWork = Array.from({ length: 4 }, (_, i) => ({ ...blankWork, id: `w${i}`, title: `T${i}` }));
    expect(validateWizardStep(4, { ...base, workItems: fourWork }).valid).toBe(false);
  });

  it("step 5: slug rules (format + reserved)", () => {
    const base = filledForm();
    expect(validateWizardStep(5, base).valid).toBe(true);
    for (const slug of ["", "wizard", "preview", "app", "-bad-slug", "bad_slug!", "ab", "a".repeat(33)]) {
      const result = validateWizardStep(5, { ...base, slug });
      expect(result.valid, slug).toBe(false);
      expect(result.errors.slug, slug).toBeTruthy();
    }
    expect(validateWizardStep(5, { ...base, slug: "a" }).errors.slug).toBeUndefined();
    expect(validateWizardStep(5, { ...base, slug: "dr-jane-doe" }).valid).toBe(true);
  });

  it("step 5: primary action format per type and blank contact blocks with an inline error", () => {
    const base = filledForm();
    const bad = (patch: Partial<WizardFormState>) => validateWizardStep(5, { ...base, ...patch });
    expect(bad({ primaryActionType: "email", primaryActionValue: "not-an-email" }).valid).toBe(false);
    expect(bad({ primaryActionType: "email", primaryActionValue: "jane@janedoe.dev" }).valid).toBe(true);
    expect(bad({ primaryActionType: "whatsapp", primaryActionValue: "01700000000" }).valid).toBe(false);
    expect(bad({ primaryActionType: "whatsapp", primaryActionValue: "+31201234567" }).valid).toBe(true);
    expect(bad({ primaryActionType: "phone", primaryActionValue: "+31201234567" }).valid).toBe(true);
    expect(bad({ primaryActionType: "booking", primaryActionValue: "http://yourdomain.com/book" }).valid).toBe(false);
    expect(bad({ primaryActionType: "booking", primaryActionValue: "https://yourdomain.com/book" }).valid).toBe(true);
    expect(bad({ primaryActionType: "url", primaryActionValue: "https://yourdomain.com" }).valid).toBe(true);
    expect(bad({ primaryActionLabel: "" }).valid).toBe(false);

    const blank = bad({ primaryActionType: "email", primaryActionValue: "   " });
    expect(blank.valid).toBe(false);
    expect(blank.errors.primaryActionValue).toMatch(/valid email address/i);
    const badPhone = bad({ primaryActionType: "phone", primaryActionValue: "nope" });
    expect(badPhone.errors.primaryActionValue).toMatch(/valid phone number/i);
    expect(badPhone.errors.primaryActionValue).not.toContain("5".repeat(3));
    const badUrl = bad({ primaryActionType: "url", primaryActionValue: "not a url" });
    expect(badUrl.errors.primaryActionValue).toMatch(/valid https:\/\/ URL/i);
  });

  it("step 5: links must be https when present; blank rows ignored", () => {
    const base = filledForm();
    expect(
      validateWizardStep(5, {
        ...base,
        links: [{ id: "l1", platform: "linkedin", label: "", url: "" }],
      }).valid,
    ).toBe(true);
    expect(
      validateWizardStep(5, {
        ...base,
        links: [{ id: "l1", platform: "linkedin", label: "", url: "http://linkedin.com/in/jane" }],
      }).valid,
    ).toBe(false);
    expect(
      validateWizardStep(5, {
        ...base,
        links: [{ id: "l1", platform: "linkedin", label: "", url: "javascript:alert(1)" }],
      }).valid,
    ).toBe(false);
  });

  it("rejects out-of-range steps", () => {
    expect(validateWizardStep(0, filledForm()).valid).toBe(false);
    expect(validateWizardStep(6, filledForm()).valid).toBe(false);
  });

  it("a fully filled form passes every step", () => {
    const form = filledForm();
    for (let step = 1; step <= 5; step++) {
      expect(validateWizardStep(step, form).valid, `step ${step}`).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// wizard-state: buildProfileFromWizardForm
// ---------------------------------------------------------------------------

describe("buildProfileFromWizardForm", () => {
  it("produces a valid PortfolioSchemaV1 from a complete form", () => {
    const profile = buildProfileFromWizardForm(filledForm());
    expect(() => PortfolioSchemaV1.parse(profile)).not.toThrow();
    expect(profile.identity.fullName).toBe("Dr. Jane Doe");
    expect(profile.identity.avatar).toEqual({
      mode: "monogram",
      initials: "JD",
      accentColor: profile.identity.avatar.accentColor,
    });
    expect(profile.identity.avatar.imageUrl).toBeUndefined();
    expect(profile.highlights.items).toEqual([
      { id: "h1", label: "Years in Practice", value: "12+" },
    ]);
    expect(profile.work.titleOverride).toBe(ROLE_PRESETS.doctor.workLabel);
    expect(profile.services.titleOverride).toBe(ROLE_PRESETS.doctor.servicesLabel);
    expect(profile.sectionOrder).toEqual(ROLE_PRESETS.doctor.defaultSectionOrder);
    expect(profile.theme.id).toBe("field-notes");
    expect(profile.theme.hideFooterBadge).toBe(false);
  });

  it("rejects a blank contact action instead of filling a fake fallback", () => {
    for (const preset of PRESETS) {
      expect(() => buildProfileFromWizardForm(createInitialWizardForm(preset))).toThrow(
        /Enter a valid/i,
      );
    }
  });

  it("produces a valid profile from name+headline plus a real contact action", () => {
    const form = createInitialWizardForm("general");
    form.fullName = "Madonna";
    form.headline = "Singer";
    form.primaryActionValue = "madonna@madonna.dev";
    const profile = buildProfileFromWizardForm(form);
    expect(() => PortfolioSchemaV1.parse(profile)).not.toThrow();
    expect(profile.identity.avatar.initials).toBe("M");
    expect(profile.work.enabled).toBe(false);
    expect(profile.highlights.enabled).toBe(false);
    expect(profile.services.enabled).toBe(false);
  });

  it("filters blank optional rows and drops invalid links instead of throwing", () => {
    const form = filledForm();
    form.highlights.push({ id: "h2", label: "", value: "" });
    form.workItems.push({ id: "w2", title: "", subtitle: "", description: "", url: "", tag: "" });
    form.services.push({ id: "s2", name: "", description: "", meta: "" });
    form.links.push({ id: "l2", platform: "x", label: "", url: "not-a-url" });
    form.links.push({ id: "l3", platform: "website", label: "", url: "" });
    const profile = buildProfileFromWizardForm(form);
    expect(profile.highlights.items).toHaveLength(1);
    expect(profile.work.items).toHaveLength(1);
    expect(profile.services.items).toHaveLength(1);
    expect(profile.contact.links).toHaveLength(1);
    expect(profile.contact.links[0].platform).toBe("linkedin");
  });

  it("derives initials unless customized; customized wins (uppercased)", () => {
    const auto = filledForm();
    expect(buildProfileFromWizardForm(auto).identity.avatar.initials).toBe("JD");

    const manual = { ...filledForm(), initialsCustomized: true, initials: "jdx" };
    expect(buildProfileFromWizardForm(manual).identity.avatar.initials).toBe("JDX");

    const badManual = { ...filledForm(), initialsCustomized: true, initials: "TOOLONG" };
    expect(buildProfileFromWizardForm(badManual).identity.avatar.initials).toBe("JD");
  });

  it("keeps avatar strictly monogram/https-only (never embeds a data URL)", () => {
    const profile = buildProfileFromWizardForm(filledForm());
    expect(profile.identity.avatar.mode).toBe("monogram");
    expect(JSON.stringify(profile)).not.toContain("data:image");
  });

  it("omits empty location and rejects an invalid primary action instead of saving a fallback", () => {
    const form = { ...filledForm(), location: "   ", primaryActionValue: "bogus" };
    expect(() => buildProfileFromWizardForm(form)).toThrow(/Enter a valid/i);

    const valid = { ...filledForm(), location: "   " };
    const profile = buildProfileFromWizardForm(valid);
    expect(profile.identity.location).toBeUndefined();
    expect(profile.contact.primaryAction.value).toBe("jane@janedoe.dev");
    expect(() => PortfolioSchemaV1.parse(profile)).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// SSR: PreSignupPreview / ThemeShowcase / WizardFlow / StepperReveal
// ---------------------------------------------------------------------------

describe("PreSignupPreview (SSR)", () => {
  it("shows a clean fallback directing to /wizard when there is no complete draft", () => {
    const html = render(<PreSignupPreview draft={null} />);
    expect(html).toContain("/wizard");
    expect(html).toContain("Build yours");
    expect(html).not.toContain("Publish &amp; Claim");
    expect(html).not.toContain("Publish & Claim");
  });

  it("renders a valid draft with target URL, all 4 themes, viewport toggle, edit + claim CTAs", () => {
    const html = render(<PreSignupPreview draft={makeDraft()} />);
    expect(html).toContain("monogram-cv.pages.dev/p/dr-jane-doe");
    expect(html).toContain("Publish &amp; Claim monogram-cv.pages.dev/p/dr-jane-doe");
    expect(html).not.toContain("dr-jane-doe.monogram-cv.pages.dev");
    expect(html).toContain('href="/sign-up?theme=field-notes&amp;handle=dr-jane-doe&amp;redirect_url=%2Fdashboard%3Fonboarding%3Dclaim"');
    expect(html).toContain('href="/wizard?step=2"');
    expect(html).toContain("Edit Answers");
    for (const theme of Object.values(THEME_REGISTRY)) {
      expect(html).toContain(theme.name);
    }
    expect(html).toContain("Pro");
    expect(html).toContain("Desktop");
    expect(html).toContain("Mobile");
    // Real theme component rendered live (doctor default = field-notes).
    expect(html).toContain("Dr. Jane Doe");
    expect(html).toContain("Built with Monogram"); // showBadge=true in preview
  });

  it("asks for confirmation before Start over deletes the draft", () => {
    const html = render(<PreSignupPreview draft={null} />);
    expect(html).toContain("Start over");
    expect(html).not.toContain("Delete preview");
    expect(
      readFileSync(new URL("../src/components/wizard/PreSignupPreview.tsx", import.meta.url), "utf8"),
    ).toContain("This deletes your saved preview.");
  });

  it("renders the safe webp preview avatar inside the theme", () => {
    const html = render(<PreSignupPreview draft={makeDraft()} />);
    expect(html).toContain(VALID_WEBP);
    expect(html).toContain("<img");
  });
});

describe("preview avatar isolation (MonogramAvatar + themes + tenant)", () => {
  const monogramAvatar = { mode: "monogram" as const, initials: "JD", accentColor: "#0F172A" };

  it("renders a safe webp previewAvatarDataUrl as an img", () => {
    const html = render(
      <MonogramAvatar avatar={monogramAvatar} fullName="Jane Doe" previewAvatarDataUrl={VALID_WEBP} />,
    );
    expect(html).toContain("<img");
    expect(html).toContain(VALID_WEBP);
    expect(html).toContain('alt="Jane Doe"');
  });

  it.each([
    "data:image/png;base64,AAAA",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "javascript:alert(1)",
    'data:image/webp;base64,AAAA" onerror="alert(1)',
    `data:image/webp;base64,${"A".repeat(MAX_WEBP_DATA_URL_LENGTH + 1)}`,
  ])("rejects unsafe previewAvatarDataUrl: %s", (bad) => {
    const html = render(
      <MonogramAvatar avatar={monogramAvatar} fullName="Jane Doe" previewAvatarDataUrl={bad} />,
    );
    expect(html).not.toContain("<img");
    expect(html).toContain("JD");
  });

  it("published https avatar wins over preview data URL; themes pass the prop through", () => {
    const profile: Profile = {
      ...buildDefaultPreviewProfile("doctor"),
      identity: {
        ...buildDefaultPreviewProfile("doctor").identity,
        avatar: {
          mode: "image",
          initials: "AR",
          accentColor: "#14532D",
          imageUrl: "https://monogram-cv.pages.dev/media/users/u1/avatar.webp",
        },
      },
    };
    const Component = THEME_REGISTRY["precision-index"].Component;
    const withPreview = render(
      <Component profile={profile} showBadge={true} previewAvatarDataUrl={VALID_WEBP} />,
    );
    expect(withPreview).toContain("https://monogram-cv.pages.dev/media/users/u1/avatar.webp");
    expect(withPreview).not.toContain(VALID_WEBP);

    const monogramProfile = buildDefaultPreviewProfile("doctor", "precision-index");
    const previewed = render(
      <Component profile={monogramProfile} showBadge={true} previewAvatarDataUrl={VALID_WEBP} />,
    );
    expect(previewed).toContain(VALID_WEBP);
    // Default (tenant-style) render stays https-only / monogram-only:
    // no data URL anywhere (doctor sample work thumbnails are https).
    const plain = render(<Component profile={monogramProfile} showBadge={true} />);
    expect(plain).not.toContain(VALID_WEBP);
    expect(plain).not.toContain("data:image");
    expect(plain).toContain("AR");
  });

  it("PortfolioSchemaV1 still rejects data: avatar imageUrls", () => {
    const profile = buildDefaultPreviewProfile("doctor");
    const tampered = {
      ...profile,
      identity: {
        ...profile.identity,
        avatar: { mode: "image", initials: "AR", accentColor: "#14532D", imageUrl: VALID_WEBP },
      },
    };
    expect(PortfolioSchemaV1.safeParse(tampered).success).toBe(false);
  });

  it("_tenant.astro never passes previewAvatarDataUrl", () => {
    const source = readFileSync(new URL("../src/pages/_tenant.astro", import.meta.url), "utf8");
    expect(source).not.toContain("previewAvatarDataUrl");
    expect(source).not.toContain("data:image");
  });
});

describe("themes pages (source)", () => {
  const themesSource = readFileSync(new URL("../src/pages/themes.astro", import.meta.url), "utf8");
  const sampleSource = readFileSync(new URL("../src/pages/themes/[id].astro", import.meta.url), "utf8");
  it("lists all four themes with tier badges and links every sample to a theme page", () => {
    expect(themesSource).toContain('"/themes/" + card.id');
    expect(themesSource).toContain('id: "precision-index"');
    expect(themesSource).toContain('id: "field-notes"');
    expect(themesSource).toContain('id: "gallery-room"');
    expect(themesSource).toContain('id: "editorial-profile"');
    expect(themesSource).toContain("Precision Index");
    expect(themesSource).toContain("Editorial Profile");
    expect(themesSource).not.toContain("ThemeShowcase");
    for (const theme of Object.values(THEME_REGISTRY)) expect(sampleSource).toContain(theme.id);
  });
});

describe("WizardFlow & StepperReveal (SSR)", () => {
  it("renders step 1 profession cards by default", () => {
    const html = render(<WizardFlow />);
    for (const preset of PRESETS) {
      expect(html).toContain(ROLE_PRESETS[preset].label);
    }
    expect(html).toContain("Profession");
  });

  it("renders step 2 identity fields when starting at step 2 via preset", () => {
    const html = render(<WizardFlow initialPreset="doctor" initialStep={2} />);
    expect(html).toContain("Full name");
    expect(html).toContain("Headline");
    expect(html).toContain("Monogram initials");
    expect(html).toContain("Accent color");
  });

  it("StepperReveal lists the deterministic 4 steps", () => {
    const html = render(<StepperReveal />);
    for (const step of REVEAL_STEPS) {
      expect(html).toContain(step);
    }
    expect(REVEAL_STEPS).toHaveLength(4);
  });
});

// ---------------------------------------------------------------------------
// Page contracts (source assertions)
// ---------------------------------------------------------------------------

describe("page contracts", () => {
  const indexSource = readFileSync(new URL("../src/pages/index.astro", import.meta.url), "utf8");
  const wizardSource = readFileSync(new URL("../src/pages/wizard.astro", import.meta.url), "utf8");
  const previewSource = readFileSync(new URL("../src/pages/preview.astro", import.meta.url), "utf8");
  const layoutSource = readFileSync(new URL("../src/layouts/BaseLayout.astro", import.meta.url), "utf8");

  it("BaseLayout imports global.css, sets title/description/favicon", () => {
    expect(layoutSource).toContain("../styles/global.css");
    expect(layoutSource).toContain("<title>");
    expect(layoutSource).toContain('name="description"');
    expect(layoutSource).toContain("/favicon.svg");
  });

  it("index renders the redesigned marketing page with trust-led copy and themes link", () => {
    expect(indexSource).toContain("BaseLayout");
    expect(indexSource).toContain('href="/themes"');
    for (const token of [
      "Build a portfolio that wins",
      "Claim your page address",
      "Check availability",
      "Zero-AI",
      "Precision Index",
      "Field Notes",
      "Gallery Room",
      "Editorial Profile",
      "Pricing to be announced",
      "Pro is coming soon",
      "#how-it-works",
      "#pricing",
      "SVG &amp; PNG",
      "/wizard",
    ]) {
      expect(indexSource).toContain(token);
    }
    expect(indexSource).not.toContain("ThemeShowcase");
    expect(indexSource).not.toContain("LuxuryShowcase");
    expect(indexSource).not.toContain("STUDIO_THEME_LIST");
    expect(indexSource).not.toContain("Upgrade to Pro");
  });

  it("wizard.astro parses preset/step and hydrates WizardFlow", () => {
    expect(wizardSource).toContain("<WizardFlow client:load");
    expect(wizardSource).toContain("initialPreset");
    expect(wizardSource).toContain("initialStep");
  });

  it("preview.astro hydrates PreSignupPreview", () => {
    expect(previewSource).toContain("<PreSignupPreview client:load />");
  });

  it("WizardFlow debounces + aborts the slug check and uses the reveal", () => {
    const flowSource = readFileSync(
      new URL("../src/components/wizard/WizardFlow.tsx", import.meta.url),
      "utf8",
    );
    expect(flowSource).toContain("/api/slugs/check?slug=");
    expect(flowSource).toContain("AbortController");
    expect(flowSource).toContain("300");
    expect(flowSource).toContain("StepperReveal");
    expect(flowSource).toContain('"/preview"');
    expect(flowSource).toContain("compressAvatarToWebp");
    expect(flowSource).toContain("CURATED_ACCENT_COLORS");
  });
});
