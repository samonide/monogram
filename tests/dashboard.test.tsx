import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { render } from "preact-render-to-string";
import {
  DASHBOARD_TABS,
  DashboardApp,
  parseDashboardTab,
} from "../src/components/dashboard/DashboardApp";
import { DashboardEditor } from "../src/components/dashboard/DashboardEditor";
import { DashboardPreview } from "../src/components/dashboard/DashboardPreview";
import { DashboardInquiries, filterInquiries, type InquiryRow } from "../src/components/dashboard/DashboardInquiries";
import { ShareTab } from "../src/components/dashboard/ShareTab";
import { DomainsTab } from "../src/components/dashboard/DomainsTab";
import { BillingTab } from "../src/components/dashboard/BillingTab";
import { AccountTab } from "../src/components/dashboard/AccountTab";
import { OverviewTab } from "../src/components/dashboard/OverviewTab";
import {
  PENDING_THEME_STORAGE_KEY,
  SELECTED_THEME_STORAGE_KEY,
  buildSignUpDestination,
  parseSignUpContext,
  pendingProNotice,
  resolveThemeForPlan,
  readPendingTheme,
  readSelectedTheme,
  signUpThemeChoiceHref,
  writePendingTheme,
  writeSelectedTheme,
} from "../src/lib/dashboard/state";
import type { PortfolioRecord } from "../src/lib/db/schema";
import { makeValidProfile, makeWorkItems } from "./fixtures";

const noop = () => undefined;
const legacyStudioPath = "/" + "studio";

function read(rel: string): string {
  return readFileSync(new URL(rel, import.meta.url), "utf8");
}

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

function primaryButtonCount(html: string): number {
  return (html.match(/class="btn btn--primary"/g) ?? []).length;
}

function makePortfolio(overrides: Partial<PortfolioRecord> = {}): PortfolioRecord {
  return {
    id: "pf_1",
    userId: "user_1",
    slug: "jane-doe",
    themeId: "field-notes",
    draftJson: makeValidProfile(),
    publishedJson: makeValidProfile(),
    isPublished: true,
    publishedAt: new Date("2026-12-16T10:00:00Z"),
    createdAt: new Date("2026-12-15T10:00:00Z"),
    updatedAt: new Date(Date.now() - 120000),
    ...overrides,
  } as PortfolioRecord;
}

describe("Dashboard tabs and design system", () => {
  it("renders seven tabs in the approved order, with legacy subscription alias", () => {
    expect(DASHBOARD_TABS.map((item) => item.id)).toEqual([
      "overview",
      "editor",
      "inquiries",
      "share",
      "domains",
      "billing",
      "account",
    ]);
    expect(DASHBOARD_TABS.map((item) => item.label)).toEqual([
      "Overview",
      "Editor",
      "Inquiries",
      "Share",
      "Domains",
      "Billing",
      "Account",
    ]);
    expect(parseDashboardTab("subscription")).toBe("billing");
    expect(parseDashboardTab("share")).toBe("share");
    expect(parseDashboardTab("bogus")).toBe("overview");
    expect(parseDashboardTab(null)).toBe("overview");
  });

  it("renders the shell with all seven tabs and a skeleton loading state", () => {
    const html = render(<DashboardApp appHost="monogram-cv.pages.dev" hasClerk={true} />);
    for (const label of ["Overview", "Editor", "Inquiries", "Share", "Domains", "Billing", "Account"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("skeleton");
    expect(html).not.toContain(">Subscription<");
    expect(html).not.toContain(legacyStudioPath);
  });

  it("dashboard entry redirects legacy subscription and preserves the full return path", () => {
    const source = read("../src/pages/dashboard/index.astro");
    expect(source).toContain("isLegacyDashboardTab");
    expect(source).toContain("initialTab");
    expect(source).toContain("initialSection");
    expect(source).toContain("Astro.url.pathname");
    expect(source).toContain("redirect_url");
    expect(source).toContain("parseDashboardTab");
    expect(source).toContain("parseEditorSection");
  });

  it("dashboard/editor still 302s to /dashboard?tab=editor", () => {
    expect(read("../src/pages/dashboard/editor.astro")).toContain(
      'Astro.redirect("/dashboard?tab=editor"',
    );
  });

  it("dashboard CSS uses the Editorial Ink tokens and responsive rules", () => {
    const css = read("../src/styles/dashboard.css");
    const ink = read("../src/styles/editorial-ink.css");
    for (const token of ["#F7F4EE", "#4B2142", "#3D1A36", "#F2E9F0", "#A32B2B", "#9A6218"]) {
      expect((css + ink).toLowerCase()).toContain(token.toLowerCase());
    }
    expect(css).toContain("@media (pointer:coarse)");
    expect(css).toContain("prefers-reduced-motion");
    expect(css).toContain("min-height:44px");
  });

  it("dashboard CSS keeps text at 11px or larger, defines the focus token and keeps compact buttons 40px", () => {
    const css = read("../src/styles/dashboard.css");
    const sizes = Array.from(css.matchAll(/font-size:([\d.]+)px/g)).map((match) => Number(match[1]));
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(11);
    expect(read("../src/styles/editorial-ink.css")).toMatch(/--focus:\s*#[0-9A-Fa-f]{6}/);
    const compact = css.match(/\.btn--sm\{[^}]*min-height:(\d+)px/);
    expect(compact).not.toBeNull();
    expect(Number(compact![1])).toBeGreaterThanOrEqual(40);
    expect(css).not.toContain(".actionbar__actions .menu{display:none}");
    const mobile = css.slice(css.indexOf("@media (max-width:767px)"));
    expect(mobile).not.toMatch(/\.actionbar__actions\s+\.menu\s*\{\s*display:none/);
  });

  it("loads the self-hosted Editorial Ink type trio for the dashboard layout", () => {
    const page = read("../src/pages/dashboard/index.astro");
    expect(page).toContain('import BaseLayout from "../../layouts/BaseLayout.astro"');
    expect(page).toContain("marketingFonts={false}");
    expect(page).not.toContain("fonts.googleapis.com");
    const ink = read("../src/styles/editorial-ink.css");
    for (const file of [
      "/fonts/instrument-sans-latin-var.woff2",
      "/fonts/fraunces-latin-500.woff2",
      "/fonts/ibm-plex-mono-latin-400-normal.woff2",
      "/fonts/ibm-plex-mono-latin-500-normal.woff2",
      "/fonts/ibm-plex-mono-latin-600.woff2",
    ]) {
      expect(ink).toContain(file);
    }
    expect(ink).toContain('"Instrument Sans"');
    expect(ink).toContain('"Fraunces"');
    expect(ink).toContain('"IBM Plex Mono"');
    expect(read("../src/styles/dashboard.css")).toContain("--sans:var(--font-ui)");
  });

  it("shared modal hook wires focus move, trap, Escape and restore for all plain-div dialogs", () => {
    const hook = read("../src/components/dashboard/useModalA11y.ts");
    for (const piece of [
      "firstFocusable.focus()",
      'event.key === "Escape"',
      'event.key !== "Tab"',
      "event.shiftKey",
      "previous.focus()",
      'document.addEventListener("keydown", onKeyDown)',
    ]) {
      expect(hook).toContain(piece);
    }
    const expectations: Array<[string, string[]]> = [
      ["../src/components/dashboard/DashboardApp.tsx", ['ref={dirtyDialogRef} role="dialog"', 'ref={headerSignOutDialogRef} role="dialog"']],
      ["../src/components/dashboard/DashboardEditor.tsx", ['ref={unpublishDialogRef} role="dialog"']],
      ["../src/components/dashboard/DomainsTab.tsx", ['ref={removeDialogRef} role="dialog"']],
      ["../src/components/dashboard/AccountTab.tsx", ['ref={signOutDialogRef} role="dialog"']],
    ];
    for (const [rel, needles] of expectations) {
      const source = read(rel);
      expect(source, rel).toContain("import { useModalA11y }");
      for (const needle of needles) expect(source, rel).toContain(needle);
    }
  });

  it("dashboard app preserves wizard drafts, claims carried handles, signs out safely and reports publish failures honestly", () => {
    const source = read("../src/components/dashboard/DashboardApp.tsx");
    const serverBlock = source.slice(
      source.indexOf("if (serverPortfolio) {"),
      source.indexOf("const storedDraft"),
    );
    expect(serverBlock).not.toContain("clearWizardDraft");
    expect(serverBlock).not.toContain("setLocalDraft(null)");
    expect(source).toContain("await finishClaim(localDraft, carriedHandle ?? localDraft.slug)");
    expect(source).toContain("We could not sign you out. Please try again.");
    expect(source).toContain('redirectUrl: "/sign-in"');
    expect(source).not.toContain('window.location.href = "/"');
    expect(source).toContain("We could not save your draft before publishing.");
    expect(source).toContain("We could not publish: ${detail} Your draft is saved.");
    expect(source).toContain("const detail =");
  });

  it("first-run checklist routes theme and publish steps to their controls", () => {
    const overview = read("../src/components/dashboard/OverviewTab.tsx");
    expect(overview).toContain('onGoEditor("identity", "theme")');
    expect(overview).toContain('onGoEditor("identity", "publish")');
    const editor = read("../src/components/dashboard/DashboardEditor.tsx");
    expect(editor).toContain('initialFocus === "theme" ? "[data-theme-option]" : "[data-publish-btn]"');
    expect(editor).toContain('setMode("design")');
    expect(editor).toContain("data-publish-btn");
    expect(editor).toContain("data-theme-option");
    const app = read("../src/components/dashboard/DashboardApp.tsx");
    expect(app).toContain('setEditorFocus(tab === "editor" || profileReady ? focus : null)');
    expect(app).toContain('if (tab !== "editor" && dirty) {');
    expect(app).toContain("if (editorFocus && (tab !== \"editor\" || !portfolio || !profile)) setEditorFocus(null);");
    expect(app).toContain("initialFocus={editorFocus}");
  });

  it("no banned placeholder strings or old slate utilities remain in dashboard customer source", () => {
    const files = [
      "../src/components/dashboard/DashboardApp.tsx",
      "../src/components/dashboard/DashboardEditor.tsx",
      "../src/components/dashboard/DashboardPreview.tsx",
      "../src/components/dashboard/EditorForm.tsx",
      "../src/components/dashboard/OverviewTab.tsx",
      "../src/components/dashboard/DashboardInquiries.tsx",
      "../src/components/dashboard/ShareTab.tsx",
      "../src/components/dashboard/DomainsTab.tsx",
      "../src/components/dashboard/BillingTab.tsx",
      "../src/components/dashboard/AccountTab.tsx",
      "../src/lib/dashboard/state.ts",
      "../src/styles/dashboard.css",
    ];
    for (const rel of files) {
      const source = read(rel);
      for (const banned of ["lorem", "TODO", "$9", "$79", "$249", "Team plan", "45ms", "example.com", "example.org", "slate-", "blue-600", "#2563eb"]) {
        expect(source, rel + " contains " + banned).not.toContain(banned);
      }
    }
  });
});

describe("sign-up carried state", () => {
  it("parses theme, handle, plan, cycle and allowlisted redirect_url", () => {
    const context = parseSignUpContext(
      "?theme=gallery-room&handle=dr-maya-chen&plan=pro&cycle=annual&redirect_url=%2Fdashboard%3Fonboarding%3Dclaim",
      "https://monogram-cv.pages.dev",
    );
    expect(context).toEqual({
      handle: "dr-maya-chen",
      theme: "gallery-room",
      unknownTheme: null,
      plan: "pro",
      cycle: "annual",
      redirectUrl: "/dashboard?onboarding=claim",
    });
  });

  it("rejects external redirects and maps Pro theme on Free to pending + Field Notes", () => {
    const context = parseSignUpContext(
      "?redirect_url=https%3A%2F%2Fevil.example%2Fx&handle=Dr.%20Maya",
      "https://monogram-cv.pages.dev",
    );
    expect(context.redirectUrl).toBeNull();
    expect(context.handle).toBeNull();
    expect(resolveThemeForPlan("gallery-room", "free")).toEqual({
      theme: "field-notes",
      pendingProTheme: "gallery-room",
    });
    expect(pendingProNotice("gallery-room")).toBe(
      "Gallery Room is saved for when Pro launches. Your page will start on Field Notes.",
    );
    expect(buildSignUpDestination(context, "/dashboard?tab=overview")).toBe(
      "/dashboard?tab=overview",
    );
    expect(
      buildSignUpDestination(
        {
          handle: "dr-maya-chen",
          theme: "field-notes",
          unknownTheme: null,
          plan: "free",
          cycle: null,
          redirectUrl: null,
        },
        "/dashboard?tab=overview",
      ),
    ).toBe("/dashboard?tab=overview&handle=dr-maya-chen&theme=field-notes&plan=free");
  });

  it("persists selected and pending theme keys and the sign-up page uses the contract", () => {
    const session = memoryStorage();
    const local = memoryStorage();
    writeSelectedTheme("editorial-profile", session);
    writePendingTheme("gallery-room", local);
    expect(session.getItem(SELECTED_THEME_STORAGE_KEY)).toBe("editorial-profile");
    expect(local.getItem(PENDING_THEME_STORAGE_KEY)).toBe("gallery-room");
    expect(readSelectedTheme(session)).toBe("editorial-profile");
    expect(readPendingTheme(local)).toBe("gallery-room");

    const signUpSource = read("../src/pages/sign-up/[...slug].astro");
    expect(signUpSource).toContain("parseSignUpContext");
    expect(signUpSource).toContain("buildSignUpDestination");
    expect(signUpSource).toContain("initialValues");
    expect(signUpSource).toContain("Pro theme");
  });

  it("flags unknown themes and offers explicit Free-theme choices on the sign-up page", () => {
    const context = parseSignUpContext("?theme=mystery-theme&handle=jane", "https://monogram-cv.pages.dev");
    expect(context.theme).toBeNull();
    expect(context.unknownTheme).toBe("mystery-theme");
    expect(context.handle).toBe("jane");
    expect(buildSignUpDestination(context, "/dashboard")).toBe("/dashboard?tab=overview&handle=jane");

    const fieldNotes = new URL(
      signUpThemeChoiceHref("?theme=gallery-room&handle=jane&plan=pro&cycle=annual&redirect_url=%2Fdashboard", "field-notes"),
      "https://monogram-cv.pages.dev",
    );
    expect(fieldNotes.pathname).toBe("/sign-up");
    expect(fieldNotes.searchParams.get("theme")).toBe("field-notes");
    expect(fieldNotes.searchParams.get("plan")).toBe("free");
    expect(fieldNotes.searchParams.has("cycle")).toBe(false);
    expect(fieldNotes.searchParams.get("handle")).toBe("jane");
    expect(fieldNotes.searchParams.get("redirect_url")).toBe("/dashboard");

    const keep = new URL(
      signUpThemeChoiceHref("?theme=gallery-room&handle=jane&plan=pro&cycle=annual", "keep"),
      "https://monogram-cv.pages.dev",
    );
    expect(keep.searchParams.has("theme")).toBe(false);
    expect(keep.searchParams.get("plan")).toBe("free");
    expect(keep.searchParams.has("cycle")).toBe(false);

    const signUpSource = read("../src/pages/sign-up/[...slug].astro");
    expect(signUpSource).toContain("That theme is not available. You can choose one after signing up.");
    expect(signUpSource).toContain("Continue with Field Notes");
    expect(signUpSource).toContain("Keep my choice");
    expect(signUpSource).toContain('data-theme-choice="field-notes"');
    expect(signUpSource).toContain('data-theme-choice="keep"');
    expect(signUpSource).toContain("data-pending-theme");
    expect(signUpSource).toContain("writePendingTheme(theme)");
    expect(signUpSource).toContain("clearPendingTheme()");
  });
});

describe("Overview states", () => {
  const baseProps = {
    appHost: "monogram-cv.pages.dev",
    plan: "free" as const,
    planLabel: "Free",
    portfolio: null,
    profile: null,
    domain: null,
    slug: "",
    isPublished: false,
    dirty: false,
    copied: false,
    onCopy: noop,
    onGoTab: noop,
    onGoEditor: noop,
    onGoWizard: noop,
    onReviewTheme: noop,
    onDismissPending: noop,
    onClaimDraft: noop,
    onDiscardDraft: noop,
    onRetrySlugChange: noop,
    onClaimNewAddress: noop,
  };

  it("first run shows one checklist primary and no stacked variants", () => {
    const html = render(<OverviewTab {...baseProps} />);
    expect(html).toContain("Your page is not built yet.");
    expect(html).toContain("0 of 3 done");
    expect(html).toContain("Add your details");
    expect(html).toContain("Start with your details");
    expect(html).not.toContain("We found your saved preview");
    expect(html).not.toContain("Gallery Room is saved");
    expect(primaryButtonCount(html)).toBe(1);
  });

  it("shows resume, pending Pro, handle arrival and conflict variants one at a time", () => {
    const draftHtml = render(
      <OverviewTab {...baseProps} draftSlug="jane-doe" draftDate="2026-12-15T00:00:00.000Z" />,
    );
    expect(draftHtml).toContain("We found your saved preview from 15 Dec 2026.");
    expect(draftHtml).toContain("Finish claiming your page");
    expect(draftHtml).toContain("Discard preview");
    expect(draftHtml).not.toContain("Your page is not built yet.");

    const pendingHtml = render(<OverviewTab {...baseProps} pendingThemeId="gallery-room" />);
    expect(pendingHtml).toContain(
      "Gallery Room is saved for when Pro launches. Your page will start on Field Notes.",
    );
    expect(pendingHtml).toContain("Review your theme");
    expect(pendingHtml).toContain("Dismiss");
    expect(pendingHtml).not.toContain("Your page is not built yet.");

    const handleHtml = render(<OverviewTab {...baseProps} carriedHandle="dr-maya-chen" />);
    expect(handleHtml).toContain("Claim your page address: dr-maya-chen");
    expect(handleHtml).toContain("Claim this address");

    const conflictHtml = render(
      <OverviewTab
        {...baseProps}
        conflict={{ slug: "jane-doe", retrySlug: "jane-doe-md", message: "Taken", busy: false }}
      />,
    );
    expect(conflictHtml).toContain("That address is taken.");
    expect(conflictHtml).toContain("Your preview is safe.");
    expect(conflictHtml).toContain("Claim a new address");
  });

  it("live overview has one next primary, URL, inquiry summary and honest rail", () => {
    const portfolio = makePortfolio();
    const html = render(
      <OverviewTab
        {...baseProps}
        portfolio={portfolio}
        profile={portfolio.draftJson}
        slug="jane-doe"
        isPublished={true}
      />,
    );
    expect(html).toContain("Live and looking good.");
    expect(html).toContain("monogram-cv.pages.dev/p/jane-doe");
    expect(html).toContain("Edit your page");
    expect(html).not.toContain("Publish your page");
    expect(html).toContain("No unread messages");
    expect(html).toContain("Manage plan");
    expect(primaryButtonCount(html)).toBe(1);
    expect(html).not.toContain("Your page is not built yet.");
  });

  it("existing portfolio shows the pending Pro theme notice with review and dismiss", () => {
    const portfolio = makePortfolio({ themeId: "field-notes" });
    const html = render(
      <OverviewTab
        {...baseProps}
        portfolio={portfolio}
        profile={portfolio.draftJson}
        slug="jane-doe"
        isPublished={true}
        pendingThemeId="gallery-room"
      />,
    );
    expect(html).toContain("Gallery Room is saved for when Pro launches. Your page will start on Field Notes.");
    expect(html).toContain("Review your theme");
    expect(html).toContain("Dismiss");
    expect(html).toContain("Pending Pro theme");
  });

  it("displays the custom-domain live URL instead of the internal app path when active", () => {
    const portfolio = makePortfolio();
    const html = render(
      <OverviewTab
        {...baseProps}
        portfolio={portfolio}
        profile={portfolio.draftJson}
        slug="jane-doe"
        isPublished={true}
        liveUrl="https://drjane.com/"
      />,
    );
    expect(html).toContain("https://drjane.com/");
    expect(html).not.toContain("monogram-cv.pages.dev/p/jane-doe");
  });

  it("reads pending Pro theme on mount and renders its notice in the shell outside Overview", () => {
    const app = read("../src/components/dashboard/DashboardApp.tsx");
    expect(app).toContain("setPendingTheme(readPendingTheme());");
    expect(app).toContain('{pendingTheme && tab !== "overview" && (');
    expect(app).toContain("<PendingThemeNotice");
    expect(app).toContain('onReviewTheme={() => changeTab("editor", "identity")}');
    expect(app).toContain("onDismissPending={dismissPending}");
    expect(read("../src/components/dashboard/OverviewTab.tsx")).toContain(
      "export function PendingThemeNotice(",
    );
  });

  it("keeps editorial serif sizing for empty and error headlines inside cards", () => {
    const css = read("../src/styles/dashboard.css");
    expect(css).toContain(
      ".card h2.empty__serif{font-family:var(--font-display);font-size:26px;font-weight:500}",
    );
  });
});

describe("Editor and preview", () => {
  const renderEditor = (overrides: Record<string, unknown> = {}) =>
    render(
      <DashboardEditor
        profile={makeValidProfile()}
        plan="free"
        appHost="monogram-cv.pages.dev"
        slug="jane-doe"
        liveUrl="https://monogram-cv.pages.dev/p/jane-doe"
        isPublished={true}
        dirty={true}
        saving={false}
        publishing={false}
        saved={false}
        activeSection="work"
        initialDetail={((overrides.activeSection as string | undefined) ?? "work") as never}
        fieldErrors={{}}
        onSectionChange={noop}
        onProfileChange={noop}
        onSave={noop}
        onPublish={noop}
        onUnpublish={noop}
        {...overrides}
      />,
    );

  it("renders the Studio mode tablist, one rail panel, the action bar and section reorder controls", () => {
    const profile = makeValidProfile({
      work: { enabled: true, items: makeWorkItems(4).map((item) => ({ ...item, title: item.title })) },
    });
    const html = renderEditor({ profile, initialDetail: null });
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('role="tabpanel"');
    expect((html.match(/aria-controls="studio-rail-panel"/g) ?? []).length).toBe(2);
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain("Unsaved changes");
    expect(html).toContain("Publish updates");
    expect(html).toContain("Save draft");
    expect(html).toContain("Move About up");
    expect(html).toContain("Move About down");
    expect(html).toContain("4 of 4");
    expect(html).toContain("monogram-cv.pages.dev/p/jane-doe");
    expect(html).not.toContain("Custom domain");

    const detailHtml = renderEditor({ profile, activeSection: "identity", initialDetail: "identity" });
    expect(detailHtml).toContain("← All sections");
    expect(detailHtml).toContain("Upload image");
    expect(detailHtml).toContain("Profile image");
    expect(detailHtml).toContain("Initials from your name. You can upload an image on any plan.");

    const designHtml = renderEditor({ profile, initialMode: "design", initialDetail: null });
    expect(designHtml).toContain("Precision Index");
    expect(designHtml).toContain("Gallery Room");
    expect(designHtml).toContain("Hide “Built with monogram-cv.pages.dev” badge");
    expect(designHtml).toContain("Edit section order");
  });

  it("editor exposes work media and URL fields plus gallery, metrics, testimonials, publications and FAQ editors", () => {
    const base = makeValidProfile();
    const profile = makeValidProfile({
      work: {
        enabled: true,
        items: [
          {
            ...base.work.items[0],
            thumbnailUrl: "https://example.test/thumb.webp",
            body: "Body copy",
            role: "Lead",
            period: "2024",
            documentUrl: "https://example.test/doc.pdf",
            metrics: [{ label: "Recovery time", value: "-33%" }],
            gallery: [{ url: "https://example.test/plate.jpg", alt: "Plate", caption: "Figure 1" }],
          },
        ],
      },
      testimonials: [{ quote: "Great work done here", author: "Client", role: "Director" }],
      publications: [{ title: "Paper", venue: "Journal", year: "2025", doi: "10.1000/xyz", url: "https://example.test/paper" }],
      faq: [{ question: "How do I book?", answer: "Use the form." }],
    });
    const workHtml = renderEditor({ profile, activeSection: "work" });
    for (const label of [
      "Thumbnail URL",
      "Body (optional)",
      "Role (optional)",
      "Period (optional)",
      "Document URL (optional)",
      "Metrics (up to 6)",
      "Gallery (up to 8)",
      "+ Add metric",
      "+ Add gallery image",
    ]) {
      expect(workHtml, label).toContain(label);
    }
    expect(workHtml).toContain("https://example.test/thumb.webp");
    expect(workHtml).toContain("Recovery time");
    expect(workHtml).toContain("Plate");

    const highlightsHtml = renderEditor({ profile, activeSection: "highlights" });
    expect(highlightsHtml).toContain("Testimonials (up to 4)");
    expect(highlightsHtml).toContain("Great work done here");
    expect(highlightsHtml).toContain("+ Add testimonial");

    const credentialsHtml = renderEditor({ profile, activeSection: "credentials" });
    expect(credentialsHtml).toContain("Publications (up to 12)");
    expect(credentialsHtml).toContain("Paper");
    expect(credentialsHtml).toContain("+ Add publication");
    expect(credentialsHtml).toContain("FAQ (up to 8)");
    expect(credentialsHtml).toContain("How do I book?");
    expect(credentialsHtml).toContain("+ Add FAQ");
  });

  it("associates work validation errors with title, description and URL through aria-describedby", () => {
    const html = renderEditor({
      fieldErrors: {
        "field-work-items-0-title": "Title is required.",
        "field-work-items-0-description": "Description is required.",
        "field-work-items-0-url": "Enter a full URL.",
      },
    });
    expect(html).toContain('id="field-work-items-0-title-error"');
    expect(html).toContain('aria-describedby="field-work-items-0-title-error"');
    expect(html).toContain('id="field-work-items-0-description-error"');
    expect(html).toContain('aria-describedby="field-work-items-0-description-error"');
    expect(html).toContain('id="field-work-items-0-url-error"');
    expect(html).toContain('aria-describedby="field-work-items-0-url-error"');
    expect(html).toMatch(/aria-invalid="true"[^>]*aria-describedby="field-work-items-0-title-error"/);
  });

  it("editor action bar and unpublish dialog display the custom-domain live URL", () => {
    const html = renderEditor({ liveUrl: "https://drjane.com/" });
    expect(html).toContain('<span class="actionbar__url">https://drjane.com/</span>');
    expect(html).not.toContain("monogram-cv.pages.dev/p/jane-doe");
    const source = read("../src/components/dashboard/DashboardEditor.tsx");
    expect(source).toContain("const displayUrl = liveUrl || pagePath;");
    expect(source).toContain('<span class="mono">{displayUrl}</span>');
  });

  it("preview dialog source has native dialog semantics, escape close, focus return and drawer hook", () => {
    const source = read("../src/components/dashboard/DashboardEditor.tsx");
    expect(source).toContain("<dialog");
    expect(source).toContain("showModal");
    expect(source).toContain("onCancel");
    expect(source).toContain("previewCloseRef.current?.focus()");
    expect(source).toContain("previewTriggerRef.current?.focus()");
    expect(source).toContain("document.body.style.overflow = \"hidden\"");
    expect(source).toContain("Unpublish your page?");
    expect(source).toContain("Your content stays saved, but");
  });

  it("preview shows all four themes with tiers and locks Pro selection on Free", () => {
    const html = render(
      <DashboardPreview profile={makeValidProfile()} plan="free" onChange={noop} />,
    );
    expect(html).toContain("Desktop");
    expect(html).toContain("Mobile");
    const designHtml = renderEditor({ initialMode: "design", initialDetail: null });
    for (const name of ["Precision Index", "Field Notes", "Gallery Room", "Editorial Profile"]) {
      expect(designHtml).toContain(name);
    }
    expect(designHtml).toContain("Free");
    expect(designHtml).toContain("Pro");
    expect(designHtml).toContain("Hide “Built with monogram-cv.pages.dev” badge");
    const source = read("../src/lib/studio.ts");
    expect(source).toContain("Pro upgrades are coming soon");
    expect(source).toContain("Upgrade to use it");
    expect(source).toContain("Hiding the footer badge is a Pro feature.");

    const previewHtml = render(
      <DashboardPreview profile={makeValidProfile()} plan="free" onChange={noop} />,
    );
    expect(previewHtml).not.toContain("<h1");
    expect(previewHtml).toContain("<h2");
    for (const name of ["EditorialProfile", "FieldNotes", "GalleryRoom", "PrecisionIndex"]) {
      const themeSource = read(`../src/themes/${name}.tsx`);
      expect(themeSource, name).toContain('headingAs ?? "h1"');
      expect(themeSource, name).toContain("<Heading");
    }
    const appSource = read("../src/components/dashboard/DashboardApp.tsx");
    expect(appSource).not.toContain('<h1 class="empty__serif"');
    expect(appSource).toContain('<h2 class="empty__serif"');
  });
});

describe("Inquiries, Share, Domains, Billing, Account", () => {
  const rows: InquiryRow[] = [
    { id: "i1", name: "Rowan Patel", email: "rowan@example.test", organisation: null, phone: null, topic: "Review", message: "Long message", status: "unread", createdAt: "2026-12-16T09:42:00Z" },
    { id: "i2", name: "Ines Duarte", email: "ines@example.test", organisation: null, phone: null, topic: null, message: "Another message", status: "read", createdAt: "2026-12-15T09:42:00Z" },
  ];

  it("inquiries filters/counts include all rows and states are honest", () => {
    expect(filterInquiries(rows, "all")).toHaveLength(2);
    expect(filterInquiries(rows, "unread")).toHaveLength(1);
    expect(filterInquiries(rows, "read")).toHaveLength(1);
    expect(filterInquiries(rows, "archived")).toHaveLength(0);

    const listHtml = render(
      <DashboardInquiries inquiries={rows} status="ready" enabled={true} onReload={noop} onUpdateStatus={async () => undefined} />,
    );
    expect(listHtml).toContain("All 2");
    expect(listHtml).toContain("Unread 1");
    expect(listHtml).toContain("Read 1");
    expect(listHtml).toContain("Archived 0");
    expect(listHtml).toContain("Rowan Patel");
    expect(listHtml).not.toContain(">Reply<");
    expect(listHtml).not.toContain(">Send<");

    const emptyHtml = render(
      <DashboardInquiries inquiries={[]} status="ready" enabled={false} onReload={noop} onUpdateStatus={async () => undefined} />,
    );
    expect(emptyHtml).toContain("The inquiry form is turned off.");
    expect(emptyHtml).toContain("Turn it on in Editor, Contact.");

    const errorHtml = render(
      <DashboardInquiries inquiries={[]} status="error" error="Offline" enabled={true} onReload={noop} onUpdateStatus={async () => undefined} />,
    );
    expect(errorHtml).toContain("We could not load your inquiries.");
    expect(errorHtml).not.toContain("<h1");
    expect(errorHtml).toContain("<h2>We could not load your inquiries.</h2>");
    expect(errorHtml).toContain("Try again");
  });

  it("share draft state disables copy and downloads and never links an unpublished page", () => {
    const draft = render(
      <ShareTab appHost="monogram-cv.pages.dev" slug="jane-doe" isPublished={false} onOpenEditor={noop} />,
    );
    expect(draft).toContain("Draft");
    expect(draft).toContain("Publish your page first. A draft link does not work for visitors.");
    expect(draft).toContain("Go to editor");
    expect(draft).not.toContain("Open in new tab");
    expect(draft).toMatch(/<button[^>]*disabled[^>]*>Copy link<\/button>/);
    expect(draft).toMatch(/<button[^>]*disabled[^>]*>Download SVG<\/button>/);
    expect(draft).not.toContain('href="https://monogram-cv.pages.dev/p/jane-doe"');

    const live = render(
      <ShareTab
        appHost="monogram-cv.pages.dev"
        slug="jane-doe"
        isPublished={true}
        liveUrl="https://monogram-cv.pages.dev/p/jane-doe"
        onOpenEditor={noop}
      />,
    );
    expect(live).toContain("Live");
    expect(live).toContain("Open in new tab");
    expect(live).toContain('href="https://monogram-cv.pages.dev/p/jane-doe"');
    expect(live).toContain("Download SVG");
  });

  it("share uses one resolved custom-domain URL for display, copy, QR and open link", () => {
    const html = render(
      <ShareTab
        appHost="monogram-cv.pages.dev"
        slug="jane-doe"
        isPublished={true}
        liveUrl="https://drjane.com/"
        onOpenEditor={noop}
      />,
    );
    expect(html).toContain("<code>https://drjane.com/</code>");
    expect(html).toContain('aria-label="QR code for https://drjane.com/"');
    expect(html).toContain('href="https://drjane.com/"');
    expect(html).not.toContain("monogram-cv.pages.dev/p/jane-doe");

    const source = read("../src/components/dashboard/ShareTab.tsx");
    expect(source).toContain("const displayUrl = pageUrl;");
    expect(source).toContain("writeText(pageUrl)");
    expect(source).toContain("generateDashboardQrSvg(pageUrl)");
  });

  it("domains coming-soon, Pro lock and existing-domain states are separate and honest", () => {
    const freeUnavailable = render(
      <DomainsTab plan="free" slug="jane-doe" domainsAvailable={false} />,
    );
    expect(freeUnavailable).toContain("Custom domains are coming soon on Pro.");
    expect(freeUnavailable).toContain("monogram-cv.pages.dev/p/jane-doe");
    expect(freeUnavailable).toContain("Not available yet.");
    expect(freeUnavailable).not.toContain("Verify DNS");
    expect(freeUnavailable).not.toContain("fallback.monogram");

    const proLocked = render(<DomainsTab plan="free" slug="jane-doe" domainsAvailable={true} />);
    expect(proLocked).toContain("Custom domains are a Pro feature.");
    expect(proLocked).not.toContain("Connect domain");

    const existing = render(
      <DomainsTab
        plan="pro"
        slug="jane-doe"
        domainsAvailable={false}
        domain={{ hostname: "jane.test", status: "pending", sslStatus: "pending" }}
      />,
    );
    expect(existing).toContain("jane.test");
    expect(existing).toContain("Pending");
    expect(existing).toContain("Remove domain");
    expect(existing).not.toContain("fallback.monogram");
  });

  it("billing coming-soon shows real entitlements, no price and disabled upgrade reason", () => {
    const html = render(
      <BillingTab plan="free" appHost="monogram-cv.pages.dev" slug="jane-doe" billingAvailable={false} />,
    );
    expect(html).toContain("Paid plans are coming soon.");
    expect(html).toContain("Your Free plan works today, with no credit card.");
    expect(html).toContain("Precision Index and Field Notes themes");
    expect(html).toContain("Gallery Room");
    expect(html).toContain("Editorial Profile");
    expect(html).toContain("Pro is not available yet.");
    expect(html).not.toContain("$9");
    expect(html).not.toContain("$79");
    expect(html).not.toContain("$249");
    expect(html).not.toContain("Team plan");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Upgrade to Pro<\/button>/);
    expect(html).not.toContain(">Manage subscription<");
  });

  it("account shows an honest Clerk-unavailable state with no dead manage/sign-out controls", () => {
    const unavailable = render(
      <AccountTab
        email="jane@example.test"
        plan="free"
        hasClerk={false}
        onViewBilling={noop}
        onSignOut={async () => undefined}
      />,
    );
    expect(unavailable).toContain("Account management is unavailable right now.");
    expect(unavailable).toContain("jane@example.test");
    expect(unavailable).toContain("Try again");
    expect(unavailable).not.toContain("Manage account");
    expect(unavailable).not.toContain(">Sign out<");

    const available = render(
      <AccountTab
        email="jane@example.test"
        plan="free"
        hasClerk={true}
        onViewBilling={noop}
        onSignOut={async () => undefined}
      />,
    );
    expect(available).toContain("Manage account");
    expect(available).toContain("Sign out");
    expect(available).toContain("View billing");
  });

  it("dirty guard copy and offline banner live in the app shell", () => {
    const source = read("../src/components/dashboard/DashboardApp.tsx");
    for (const copy of [
      "Discard unsaved changes?",
      "Your latest edits will be lost.",
      "Keep editing",
      "Discard",
      "You are offline. Changes will not save until you reconnect.",
      "unreadCount",
      "signOut",
    ]) {
      expect(source).toContain(copy);
    }
  });
});
