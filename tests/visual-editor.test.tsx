import { describe, expect, it } from "vitest";
import { render } from "preact-render-to-string";
import {
  isSectionVisible,
  parsePortfolio,
  safeParsePortfolio,
  setSectionVisibility,
  type PortfolioSchemaV1,
} from "../src/lib/schema/portfolio";
import {
  createPortfolioForUser,
  getPortfolioForUser,
  publishPortfolioForUser,
  updatePortfolioForUser,
  type PortfolioServiceDeps,
} from "../src/lib/api/portfolio-service";
import { validatePortfolioDraft } from "../src/components/console/portfolio-draft";
import {
  canRedo,
  canUndo,
  collectPortfolioAssets,
  computeProfileDiff,
  createHistoryState,
  HISTORY_LIMIT,
  pushHistory,
  redoHistory,
  undoHistory,
} from "../src/components/editor/editor-history";
import { EditorTopBar } from "../src/components/editor/EditorTopBar";
import { EditorLeftRail } from "../src/components/editor/EditorLeftRail";
import { EditorInspector } from "../src/components/editor/EditorInspector";
import { PublishReviewModal } from "../src/components/editor/PublishReviewModal";
import { styleTokensToCssVars, ThemeFrame } from "../src/themes/components/ThemeFrame";
import { THEME_LIST } from "../src/themes/registry";
import { buildSeoMeta } from "../src/themes/seo";
import { makeValidProfile, makeWorkItems } from "./fixtures";
import type { PortfolioRecord, UserRecord } from "../src/lib/db/schema";

const noop = () => undefined;

function makeInMemoryDeps(openAccess?: boolean): PortfolioServiceDeps {
  const users = new Map<string, UserRecord>();
  const portfolios = new Map<string, PortfolioRecord>();
  return {
    openAccess,
    userRepo: {
      async getUserById(id) {
        return users.get(id) ?? null;
      },
      async upsertUser(input) {
        const now = new Date();
        const existing = users.get(input.id);
        const row: UserRecord = existing
          ? { ...existing, ...input, updatedAt: now }
          : {
              id: input.id,
              name: "",
              email: input.email,
              passwordHash: "",
              role: "user",
              plan: input.plan ?? "free",
              billingProvider: null,
              externalCustomerId: null,
              externalSubscriptionId: null,
              subscriptionStatus: "none",
              currentPeriodEnd: null,
              createdAt: now,
              updatedAt: now,
            };
        users.set(input.id, row);
        return row;
      },
      async updateEntitlements() {
        return null;
      },
    },
    portfolioRepo: {
      async getById(id) {
        return [...portfolios.values()].find((p) => p.id === id) ?? null;
      },
      async getBySlug(slug) {
        return [...portfolios.values()].find((p) => p.slug === slug) ?? null;
      },
      async getByUserId(userId) {
        return portfolios.get(userId) ?? null;
      },
      async slugExists(slug) {
        return [...portfolios.values()].some((p) => p.slug === slug);
      },
      async createPortfolio(input) {
        const now = new Date();
        const rec: PortfolioRecord = {
          id: input.id,
          userId: input.userId,
          slug: input.slug,
          themeId: input.draftJson.theme.id,
          draftJson: input.draftJson,
          publishedJson: null,
          isPublished: false,
          publishedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        portfolios.set(input.userId, rec);
        return rec;
      },
      async updateDraftByUserId(userId, draftJson, slug) {
        const existing = portfolios.get(userId);
        if (!existing) return null;
        const next: PortfolioRecord = {
          ...existing,
          slug: slug ?? existing.slug,
          themeId: draftJson.theme.id,
          draftJson,
          updatedAt: new Date(),
        };
        portfolios.set(userId, next);
        return next;
      },
      async publishByUserId(userId, publishedJson) {
        const existing = portfolios.get(userId);
        if (!existing) return null;
        const next: PortfolioRecord = {
          ...existing,
          themeId: publishedJson.theme.id,
          draftJson: publishedJson,
          publishedJson,
          isPublished: true,
          publishedAt: new Date(),
          updatedAt: new Date(),
        };
        portfolios.set(userId, next);
        return next;
      },
      async unpublishByUserId(userId) {
        const existing = portfolios.get(userId);
        if (!existing) return null;
        const next: PortfolioRecord = { ...existing, isPublished: false, updatedAt: new Date() };
        portfolios.set(userId, next);
        return next;
      },
    },
    domainRepo: {
      async getByPortfolioId() {
        return null;
      },
      async getByHostname() {
        return null;
      },
      async getActiveByHostname() {
        return null;
      },
      async createDomain() {
        throw new Error("not used");
      },
      async updateStatus() {
        return null;
      },
      async deleteById() {
        return undefined;
      },
      async deleteByPortfolioId() {
        return undefined;
      },
    },
    cache: {
      async get() {
        return null;
      },
      async putPublished() {
        return undefined;
      },
      async putTombstone() {
        return undefined;
      },
      async delete() {
        return undefined;
      },
    },
  };
}

describe("Slice 1 schema additions & visibility helpers", () => {
  it("parses hiddenSections, styleTokens, seo.ogImageUrl, and seo.noIndex cleanly", () => {
    const profile = makeValidProfile({
      hiddenSections: ["highlights", "services"],
      styleTokens: { fontPairing: "swiss", density: "airy", radius: "rounded" },
      seo: {
        title: "Dr. Jane Doe",
        description: "Cardiologist in London",
        ogImageUrl: "https://monogram-cv.pages.dev/media/users/u1/og.webp",
        noIndex: true,
      },
    });
    const parsed = parsePortfolio(profile);
    expect(parsed.hiddenSections).toEqual(["highlights", "services"]);
    expect(parsed.styleTokens).toEqual({
      fontPairing: "swiss",
      density: "airy",
      radius: "rounded",
    });
    expect(parsed.seo?.ogImageUrl).toBe("https://monogram-cv.pages.dev/media/users/u1/og.webp");
    expect(parsed.seo?.noIndex).toBe(true);
  });

  it("rejects duplicate hiddenSections and non-https ogImageUrl", () => {
    const badHidden = safeParsePortfolio(
      makeValidProfile({ hiddenSections: ["work", "work"] as PortfolioSchemaV1["hiddenSections"] }),
    );
    expect(badHidden.success).toBe(false);

    const badOg = safeParsePortfolio(
      makeValidProfile({ seo: { ogImageUrl: "javascript:alert(1)" } }),
    );
    expect(badOg.success).toBe(false);
  });

  it("isSectionVisible and setSectionVisibility stay atomically in sync", () => {
    const legacy = makeValidProfile();
    legacy.highlights.enabled = false;
    expect(isSectionVisible(legacy, "highlights")).toBe(false);
    expect(isSectionVisible(legacy, "work")).toBe(true);

    const hiddenWork = setSectionVisibility(legacy, "work", false);
    expect(isSectionVisible(hiddenWork, "work")).toBe(false);
    expect(hiddenWork.work.enabled).toBe(false);
    expect(hiddenWork.hiddenSections).toContain("work");
    expect(hiddenWork.hiddenSections).toContain("highlights");
    // Original is not mutated
    expect(legacy.work.enabled).toBe(true);

    const shownWork = setSectionVisibility(hiddenWork, "work", true);
    expect(isSectionVisible(shownWork, "work")).toBe(true);
    expect(shownWork.work.enabled).toBe(true);
    expect(shownWork.hiddenSections).not.toContain("work");
  });

  it("buildSeoMeta prefers seo.ogImageUrl and propagates noIndex", () => {
    const profile = makeValidProfile({
      seo: {
        ogImageUrl: "https://cdn.example.com/custom-og.webp",
        noIndex: true,
      },
    });
    const meta = buildSeoMeta(profile, "https://monogram-cv.pages.dev/p/jane-doe");
    expect(meta.image).toBe("https://cdn.example.com/custom-og.webp");
    expect(meta.noIndex).toBe(true);
  });

  it("styleTokensToCssVars maps all token groups to exact CSS custom properties", () => {
    const vars = styleTokensToCssVars({
      fontPairing: "mono",
      density: "compact",
      radius: "sharp",
    }) as Record<string, string>;
    expect(vars["--mg-font-display"]).toContain("IBM Plex Mono");
    expect(vars["--mg-space-scale"]).toBe("0.85");
    expect(vars["--mg-radius-card"]).toBe("0px");
    expect(vars["--mg-radius-btn"]).toBe("2px");

    const html = render(
      <ThemeFrame profile={makeValidProfile({ styleTokens: { density: "airy" } })}>
        <span>content</span>
      </ThemeFrame>,
    );
    expect(html).toContain('data-density="airy"');
  });
});

describe("Slice 1 openAccess default behavior", () => {
  it("allows Free users to create, load, update, and publish Pro themes, 8 work items, and hideFooterBadge by default", async () => {
    const deps = makeInMemoryDeps(); // openAccess defaults to true
    const auth = { userId: "u_open", email: "open@example.com" };
    const profile = makeValidProfile({
      theme: { id: "nocturne", accentColor: "#C8754B", hideFooterBadge: true },
      work: { enabled: true, items: makeWorkItems(8) },
    });

    const created = await createPortfolioForUser(deps, auth, {
      slug: "open-user",
      draftJson: profile,
    });
    expect(created.status).toBe(201);

    const loaded = await getPortfolioForUser(deps, auth);
    expect(loaded.status).toBe(200);
    expect(loaded.body.portfolio?.draftJson.theme.id).toBe("nocturne");
    expect(loaded.body.portfolio?.draftJson.work.items).toHaveLength(8);
    expect(loaded.body.portfolio?.draftJson.theme.hideFooterBadge).toBe(true);

    const updated = await updatePortfolioForUser(deps, auth, {
      draftJson: { ...profile, theme: { ...profile.theme, id: "kinetic" } },
    });
    expect(updated.status).toBe(200);

    const published = await publishPortfolioForUser(deps, auth);
    expect(published.status).toBe(200);

    expect(validatePortfolioDraft(profile, { openAccess: true })).toEqual([]);
  });
});

describe("Slice 1 undo/redo history & publish diff", () => {
  it("supports 50-step ring buffer, undo/redo, and typing coalescing", () => {
    const base = makeValidProfile();
    let state = createHistoryState(base);
    expect(canUndo(state)).toBe(false);
    expect(canRedo(state)).toBe(false);

    for (let i = 1; i <= HISTORY_LIMIT + 5; i++) {
      state = pushHistory(state, makeValidProfile({
        identity: { ...base.identity, fullName: `User ${i}` },
      }));
    }
    expect(state.past).toHaveLength(HISTORY_LIMIT);
    expect(state.present.identity.fullName).toBe(`User ${HISTORY_LIMIT + 5}`);

    const undone = undoHistory(state);
    expect(undone.present.identity.fullName).toBe(`User ${HISTORY_LIMIT + 4}`);
    expect(canRedo(undone)).toBe(true);

    const redone = redoHistory(undone);
    expect(redone.present.identity.fullName).toBe(`User ${HISTORY_LIMIT + 5}`);

    const coalesced = pushHistory(
      redone,
      makeValidProfile({ identity: { ...base.identity, fullName: "Coalesced" } }),
      { coalesce: true },
    );
    expect(coalesced.past).toHaveLength(redone.past.length);
    expect(coalesced.present.identity.fullName).toBe("Coalesced");
  });

  it("computes human-readable publish diffs and collects portfolio assets", () => {
    const published = makeValidProfile();
    const draft = setSectionVisibility(
      makeValidProfile({
        theme: { id: "nocturne", accentColor: "#C8754B", hideFooterBadge: true },
        seo: { title: "Custom SEO", ogImageUrl: "https://cdn.example.com/og.webp" },
      }),
      "highlights",
      false,
    );
    const diff = computeProfileDiff(published, draft);
    expect(diff.some((d) => d.group === "Theme" && d.summary.includes("Nocturne"))).toBe(true);
    expect(diff.some((d) => d.group === "Visibility" && d.summary.includes("Hid Highlights"))).toBe(true);
    expect(diff.some((d) => d.group === "SEO")).toBe(true);

    const assets = collectPortfolioAssets(draft);
    expect(assets).toHaveLength(1);
    expect(assets[0].source).toBe("seo");
  });
});

describe("Slice 1 Framer-style editor components SSR", () => {
  it("renders TopBar, LeftRail (all 9 themes unlocked), Inspector (OG preview), and PublishReviewModal with zero paywall UI", () => {
    const profile = makeValidProfile();
    const topHtml = render(
      <EditorTopBar
        slug="jane-doe"
        siteTitle="Jane Doe"
        dirty={true}
        saving={false}
        savedFlash={false}
        canUndo={true}
        canRedo={false}
        breakpoint="desktop"
        zoomMode="fit"
        effectiveZoom={0.74}
        previewMode={false}
        onUndo={noop}
        onRedo={noop}
        onBreakpointChange={noop}
        onZoomModeChange={noop}
        onSave={noop}
        onTogglePreview={noop}
        onOpenPublishModal={noop}
        onBackToDashboard={noop}
      />,
    );
    expect(topHtml).toContain("/p/jane-doe");
    expect(topHtml).toContain("Fit (74%)");
    expect(topHtml).toContain("Publish");
    expect(topHtml).not.toContain("Upgrade");

    const stylesHtml = render(
      <EditorLeftRail
        profile={profile}
        activeTab="styles"
        selectedNode="page"
        onTabChange={noop}
        onSelectNode={noop}
        onToggleVisibility={noop}
        onReorderSection={noop}
        onAddWorkItem={noop}
        onDuplicateWorkItem={noop}
        onDeleteWorkItem={noop}
        onChangeTheme={noop}
        onChangeAccent={noop}
        onChangeStyleToken={noop}
        onToggleFooterBadge={noop}
        onResetThemeDefaults={noop}
        onApplyAsset={noop}
      />,
    );
    for (const theme of ["Aurelia", "Meridian", "Monograph", "Nocturne", "Folio", "Salon", "Dossier", "Kinetic", "Signal"]) {
      expect(stylesHtml).toContain(theme);
    }
    expect(stylesHtml).not.toContain("Upgrade");
    expect(stylesHtml).not.toContain("Pro only");

    const inspectorHtml = render(
      <EditorInspector
        profile={profile}
        slug="jane-doe"
        appHost="monogram-cv.pages.dev"
        selectedNode="page"
        fieldErrors={{}}
        onUpdateProfile={noop}
        onToggleVisibility={noop}
        onMoveSection={noop}
        onOpenStylesTab={noop}
        onSelectNode={noop}
        onRenameSlug={async () => undefined}
      />,
    );
    expect(inspectorHtml).toContain("Live 1.91:1 Link Preview");
    expect(inspectorHtml).toContain("SEO Title");

    const modalHtml = render(
      <PublishReviewModal
        open={true}
        draft={profile}
        published={null}
        isPublished={false}
        liveUrl="https://monogram-cv.pages.dev/p/jane-doe"
        publishing={false}
        onClose={noop}
        onConfirmPublish={async () => undefined}
        onConfirmUnpublish={async () => undefined}
        onSelectError={noop}
      />,
    );
    expect(modalHtml).toContain("Review Changes");
    expect(modalHtml).toContain("Publish live now");
  });
});

describe("Slice 1 Trust Pyramid — all 9 themes section hooks, visibility, and sectionOrder", () => {
  const fullProfile = () =>
    makeValidProfile({
      about: { enabled: true, bio: "Principal clinician and researcher." },
      highlights: {
        enabled: true,
        items: [{ id: "h1", label: "Years", value: "12+" }],
      },
      work: {
        enabled: true,
        items: [{ id: "w1", title: "Clinical Study", description: "Multicenter trial." }],
      },
      services: {
        enabled: true,
        items: [{ id: "s1", name: "Advisory", description: "Board consulting." }],
      },
      credentials: {
        enabled: true,
        items: [{ id: "c1", title: "MD", organization: "Oxford", period: "2015" }],
      },
    });

  it("renders all 7 data-editor-section hooks, honors hiddenSections, and reorders DOM by sectionOrder across all 9 themes", () => {
    const allSeven = [
      "identity",
      "about",
      "highlights",
      "work",
      "services",
      "credentials",
      "contact",
    ] as const;

    for (const theme of THEME_LIST) {
      const ThemeComponent = theme.Component;
      const base = fullProfile();
      base.theme.id = theme.id;

      // 1. All 7 hooks present
      const html = render(<ThemeComponent profile={base} showBadge={true} />);
      for (const hook of allSeven) {
        expect(html, `${theme.id} missing data-editor-section="${hook}"`).toContain(
          `data-editor-section="${hook}"`,
        );
      }

      // 2. hiddenSections hides sections cleanly
      const hidden = setSectionVisibility(setSectionVisibility(base, "work", false), "highlights", false);
      const hiddenHtml = render(<ThemeComponent profile={hidden} showBadge={true} />);
      expect(hiddenHtml, `${theme.id} should hide work`).not.toContain('data-editor-section="work"');
      expect(hiddenHtml, `${theme.id} should hide highlights`).not.toContain('data-editor-section="highlights"');

      // 3. Full 6-section custom permutation visibly reorders ALL 6 sections in exact DOM order
      const permutation = [
        "contact",
        "credentials",
        "services",
        "work",
        "highlights",
        "about",
      ] as const;
      const reordered = fullProfile();
      reordered.theme.id = theme.id;
      reordered.sectionOrder = [...permutation];
      const reorderedHtml = render(<ThemeComponent profile={reordered} showBadge={true} />);
      const positions = permutation.map((key) => {
        const idx = reorderedHtml.indexOf(`data-editor-section="${key}"`);
        expect(idx, `${theme.id} missing data-editor-section="${key}" after reorder`).toBeGreaterThan(-1);
        return idx;
      });
      for (let i = 1; i < positions.length; i++) {
        expect(
          positions[i - 1],
          `${theme.id} expected ${permutation[i - 1]} before ${permutation[i]}`,
        ).toBeLessThan(positions[i]);
      }
    }
  });

  it("renders Inquiry Form enable toggle and config fields in the Contact inspector", () => {
    const disabledProfile = makeValidProfile({ inquiry: { enabled: false } });
    const disabledHtml = render(
      <EditorInspector
        profile={disabledProfile}
        slug="jane-doe"
        appHost="monogram-cv.pages.dev"
        selectedNode="contact"
        fieldErrors={{}}
        onUpdateProfile={noop}
        onToggleVisibility={noop}
        onMoveSection={noop}
        onOpenStylesTab={noop}
        onSelectNode={noop}
        onRenameSlug={async () => {}}
      />,
    );
    expect(disabledHtml).toContain("field-inquiry-enabled");
    expect(disabledHtml).toContain("Enable inquiry form on live page");
    expect(disabledHtml).not.toContain("field-inquiry-heading");

    const enabledProfile = makeValidProfile({
      inquiry: {
        enabled: true,
        heading: "Say hello",
        intro: "Send a note",
        topics: ["Consulting", "Speaking"],
        allowPhone: true,
        allowOrganisation: true,
        successMessage: "Got it!",
      },
    });
    const enabledHtml = render(
      <EditorInspector
        profile={enabledProfile}
        slug="jane-doe"
        appHost="monogram-cv.pages.dev"
        selectedNode="contact"
        fieldErrors={{}}
        onUpdateProfile={noop}
        onToggleVisibility={noop}
        onMoveSection={noop}
        onOpenStylesTab={noop}
        onSelectNode={noop}
        onRenameSlug={async () => {}}
      />,
    );
    for (const id of [
      "field-inquiry-enabled",
      "field-inquiry-heading",
      "field-inquiry-intro",
      "field-inquiry-topics",
      "field-inquiry-allowPhone",
      "field-inquiry-allowOrganisation",
      "field-inquiry-successMessage",
    ]) {
      expect(enabledHtml).toContain(id);
    }
    expect(enabledHtml).toContain("Say hello");
    expect(enabledHtml).toContain("Consulting");
  });
});
