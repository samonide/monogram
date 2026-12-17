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

  it("dashboard CSS uses the approved Evergreen tokens and responsive rules", () => {
    const css = read("../src/styles/dashboard.css");
    for (const token of ["#F7F6F2", "#1F4D3A", "#173D2E", "#EAF2ED", "#A32B2B"]) {
      expect(css.toLowerCase()).toContain(token.toLowerCase());
    }
    expect(css).toContain("@media (pointer:coarse)");
    expect(css).toContain("prefers-reduced-motion");
    expect(css).toContain("min-height:44px");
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
      for (const banned of ["lorem", "TODO", "Studio", "$9", "$79", "$249", "Team plan", "45ms", "example.com", "example.org", "slate-", "blue-600", "#2563eb"]) {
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
        { handle: "dr-maya-chen", theme: "field-notes", plan: "free", cycle: null, redirectUrl: null },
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
        fieldErrors={{}}
        onSectionChange={noop}
        onProfileChange={noop}
        onSave={noop}
        onPublish={noop}
        onUnpublish={noop}
        {...overrides}
      />,
    );

  it("renders ARIA tablist tabs and panel, one primary publish, and reorder controls", () => {
    const profile = makeValidProfile({
      work: { enabled: true, items: makeWorkItems(4).map((item) => ({ ...item, title: item.title })) },
    });
    const html = renderEditor({ profile });
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('id="editor-tab-work"');
    expect(html).toContain('aria-controls="editor-panel-work"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain("Unsaved changes");
    expect(html).toContain("Publish updates");
    expect(html).toContain("Save draft");
    expect(html).toContain("Move up");
    expect(html).toContain("Move down");
    expect(html).toContain("4 of 4 work items used on Free");
    expect(html).toContain("Free includes 4 work items. Remove one or upgrade to Pro for 8.");
    expect(html).toContain("Show Monogram badge");
    expect(html).toContain("Hiding the footer badge is a Pro feature.");
    expect(html).toContain("monogram-cv.pages.dev/p/jane-doe");
    expect(html).not.toContain("Custom domain");

    const identityHtml = renderEditor({ activeSection: "identity" });
    expect(identityHtml).toContain("Upload image");
    expect(identityHtml).toContain("Profile image");
    expect(identityHtml).toContain("Initials from your name. You can upload an image on any plan.");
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
    for (const name of ["Precision Index", "Field Notes", "Gallery Room", "Editorial Profile"]) {
      expect(html).toContain(name);
    }
    expect(html).toContain("Free");
    expect(html).toContain("Pro");
    expect(html).toContain("Show badge");
    const source = read("../src/components/dashboard/DashboardPreview.tsx");
    expect(source).toContain("is a Pro theme. Upgrade to Pro to use it.");
    expect(source).toContain("See Pro themes");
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
