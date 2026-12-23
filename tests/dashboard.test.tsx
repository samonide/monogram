import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { render } from "preact-render-to-string";
import {
  DASHBOARD_TABS,
  DashboardApp,
  parseDashboardTab,
} from "../src/components/dashboard/DashboardApp";
import { DashboardEditor } from "../src/components/dashboard/DashboardEditor";
import { DashboardInquiries } from "../src/components/dashboard/DashboardInquiries";
import { BillingSettings } from "../src/components/console/BillingSettings";
import { DomainSettings } from "../src/components/console/DomainSettings";
import { makeValidProfile } from "./fixtures";

const noop = () => undefined;
const legacyStudioPath = "/" + "studio";
const legacyDomain = "monogram" + ".cv";

function renderEditor() {
  return render(
    <DashboardEditor
      profile={makeValidProfile()}
      plan="free"
      appHost="monogram-cv.pages.dev"
      slug="jane-doe"
      liveUrl="https://monogram-cv.pages.dev/p/jane-doe"
      isPublished={false}
      dirty={false}
      saving={false}
      publishing={false}
      saved={false}
      activeSection="identity"
      fieldErrors={{}}
      onSectionChange={noop}
      onProfileChange={noop}
      onSave={noop}
      onDiscard={noop}
      onPublish={noop}
      onUnpublish={noop}
      onOpenQr={noop}
      onUpgrade={noop}
    />,
  );
}

describe("DashboardApp SSR", () => {
  it("renders the 7 SaaS dashboard tabs in order, without Subscription or the old Page tab", () => {
    const html = render(<DashboardApp appHost="monogram-cv.pages.dev" authenticated={true} />);
    for (const label of [
      "Overview",
      "Visual Editor",
      "Themes Gallery",
      "Inquiries",
      "Analytics &amp; SEO",
      "Domains",
      "Account",
    ]) {
      expect(html).toContain(label);
    }
    expect(html).not.toContain(">Subscription<");
    expect(html).not.toContain(">Page<");
    expect(html).not.toContain(legacyStudioPath);
    expect(DASHBOARD_TABS.map((item) => item.id)).toEqual([
      "overview",
      "editor",
      "themes",
      "inquiries",
      "analytics",
      "domains",
      "account",
    ]);
    expect(parseDashboardTab("editor")).toBe("editor");
    expect(parseDashboardTab("themes")).toBe("themes");
    expect(parseDashboardTab("analytics")).toBe("analytics");
    expect(parseDashboardTab("inquiries")).toBe("inquiries");
    expect(parseDashboardTab("subscription")).toBe("overview");
    expect(parseDashboardTab("bogus")).toBe("overview");
  });

  it("renders a skeleton loading state rather than bare loading text", () => {
    const html = render(<DashboardApp appHost="monogram-cv.pages.dev" authenticated={false} />);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("animate-pulse");
    expect(html).not.toContain("Loading your dashboard");
    expect(html).not.toContain(legacyStudioPath);
  });
});

describe("Dashboard inquiries and mobile preview", () => {
  it("renders all, unread, read, and archived filters", () => {
    const html = render(<DashboardInquiries enabled={true} />);
    expect(html).toContain('aria-label="Filter inquiries"');
    for (const label of ["all", "unread", "read", "archived"]) {
      expect(html).toContain(`>${label}</button>`);
    }
  });

  it("offers unread, read, archive, and restore actions", () => {
    const source = readFileSync(
      new URL("../src/components/dashboard/DashboardInquiries.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain('type Filter = "all" | "unread" | "read" | "archived"');
    expect(source).toContain("Mark unread");
    expect(source).toContain("Mark read");
    expect(source).toContain("Archive");
    expect(source).toContain("Restore");
  });

  it("mobile preview uses a native dialog with Escape close and focus restore", () => {
    const source = readFileSync(
      new URL("../src/components/dashboard/DashboardEditor.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain("<dialog");
    expect(source).toContain("showModal");
    expect(source).toContain("onCancel");
    expect(source).toContain("previewCloseRef.current?.focus()");
    expect(source).toContain("previewTriggerRef.current?.focus()");
  });
});

describe("Dashboard editor wiring", () => {
  it("renders the real SectionEditor and LivePreview inside the Dashboard editor tab", () => {
    const html = renderEditor();
    for (const label of ["Identity", "About", "Highlights", "Work", "Services", "Credentials", "Contact"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("Jane Doe");
    expect(html).toContain("Aurelia");
    expect(html).toContain("monogram-cv.pages.dev/p/jane-doe");
    expect(html).not.toContain("jane-doe.monogram-cv.pages.dev");
    expect(html).not.toContain(legacyDomain);
    expect(html).toContain("Live preview");
    expect(html).toContain("Save draft");
    expect(html).toContain("Publish");
    expect(html).not.toContain(legacyStudioPath);
    expect(html).not.toContain("Custom domain");
    expect(html).not.toContain("Billing");
  });

  it("editor.astro renders the full-bleed VisualEditorApp with no second shell", () => {
    const source = readFileSync(
      new URL("../src/pages/dashboard/editor.astro", import.meta.url),
      "utf8",
    );
    expect(source).toContain("<VisualEditorApp");
    expect(source).not.toContain("StudioApp");
    expect(source).not.toContain("ConsoleApp");
    expect(source).not.toContain("BaseLayout");
    expect(source).not.toContain("<header");
    expect(source).not.toContain(legacyStudioPath);
  });

  it("DashboardApp routes the editor tab directly to /dashboard/editor with no StudioApp or billing checkout", () => {
    const source = readFileSync(
      new URL("../src/components/dashboard/DashboardApp.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain('window.location.href = "/dashboard/editor"');
    expect(source).not.toContain("<DashboardEditor");
    expect(source).not.toContain("openBillingCheckout");
    expect(source).toContain("signOut");
    expect(source).toContain("Sign out");
    expect(source).not.toContain("StudioApp");
    expect(source).not.toContain(legacyStudioPath);
    expect(source).not.toContain("localStorage");
  });
});

describe("Pages.dev path URLs and coming-soon states", () => {
  it("DashboardApp defaults to the Pages app host and builds /p/ URLs", () => {
    const source = readFileSync(
      new URL("../src/components/dashboard/DashboardApp.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain("DEFAULT_APP_HOST");
    expect(source).toContain("buildPortfolioUrl(slug, appHost, devPort)");
    expect(source).toContain("buildPortfolioPath(");
    expect(source).toContain("domainsAvailable = true");
    expect(source).not.toContain("Upgrade to Pro");
    expect(source).not.toContain("Manage subscription");
    expect(source).not.toContain(legacyDomain);
    expect(source).not.toContain(".${appHost}");
  });

  it("dashboard/index.astro passes domain availability and omits billing/subscription copy", () => {
    const source = readFileSync(
      new URL("../src/pages/dashboard/index.astro", import.meta.url),
      "utf8",
    );
    expect(source).toContain("getAppHost");
    expect(source).toContain("isSaasConfigured");
    expect(source).toContain("domainsAvailable={domainsAvailable}");
    expect(source).not.toContain("billingAvailable");
    expect(source).not.toContain("subscription, and account");
    expect(source).toContain('encodeURIComponent("/dashboard")');
    expect(source).toContain('redirect_url=\${encodeURIComponent("/dashboard")}');
    expect(source).not.toContain(legacyDomain);
  });

  it("BillingSettings renders a clean open-access state with no stale coming-soon warning", () => {
    const html = render(<BillingSettings plan="free" billingAvailable={false} />);
    expect(html).toContain("Free plan");
    expect(html).toContain("All 9 editorial themes and publishing features are included free.");
    expect(html).not.toContain("coming soon");
    expect(html).not.toContain("bg-amber-50");
    expect(html).not.toContain(">Upgrade to Pro<");
    expect(html).not.toContain("Manage Subscription");
    expect(html).not.toContain(legacyDomain);
  });

  it("BillingSettings renders open-access copy with zero stale Pro upgrade copy", () => {
    const html = render(<BillingSettings plan="free" billingAvailable={true} />);
    expect(html).toContain("All 9 editorial themes and publishing features are included free.");
    expect(html).not.toContain("Upgrade to Pro");
    expect(html).not.toContain("Manage Subscription");
  });

  it("DomainSettings free coming-soon state explains Pro domains and shows the /p/ page address", () => {
    const html = render(
      <DomainSettings
        plan="free"
        appHost="monogram-cv.pages.dev"
        slug="jane-doe"
        domainsAvailable={false}
      />,
    );
    expect(html).toContain("Custom domains are coming soon.");
    expect(html).toContain("monogram-cv.pages.dev/p/jane-doe");
    expect(html).not.toContain("Upgrade to Pro");
    expect(html).not.toContain("Connect domain");
    expect(html).not.toContain("Verify DNS &amp; SSL");
    expect(html).not.toContain(legacyDomain);
  });

  it("DomainSettings Pro coming-soon state hides the connect form and verify action", () => {
    const html = render(
      <DomainSettings
        plan="pro"
        appHost="monogram-cv.pages.dev"
        slug="jane-doe"
        domainsAvailable={false}
      />,
    );
    expect(html).toContain("Custom domains are coming soon.");
    expect(html).not.toContain("Connect domain");
    expect(html).not.toContain("Your domain");
    expect(html).not.toContain("Verify DNS &amp; SSL");
    expect(html).not.toContain(legacyDomain);
  });

  it("DomainSettings keeps an existing domain status and disconnect when domains are unavailable", () => {
    const html = render(
      <DomainSettings
        plan="pro"
        appHost="monogram-cv.pages.dev"
        slug="jane-doe"
        domainsAvailable={false}
        domain={{
          hostname: "janedoe.example",
          status: "active",
          sslStatus: "active",
        }}
      />,
    );
    expect(html).toContain("janedoe.example");
    expect(html).toContain("Active");
    expect(html).toContain("Disconnect");
    expect(html).not.toContain("Verify DNS &amp; SSL");
    expect(html).not.toContain(legacyDomain);
  });
});
