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
import { makeValidProfile } from "./fixtures";

const noop = () => undefined;
const legacyStudioPath = "/" + "studio";

function renderEditor() {
  return render(
    <DashboardEditor
      profile={makeValidProfile()}
      plan="free"
      appHost="monogram-cv.pages.dev"
      slug="jane-doe"
      liveUrl="https://jane-doe.monogram-cv.pages.dev"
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
  it("renders the dashboard tabs in order, without the old Page tab", () => {
    const html = render(<DashboardApp appHost="monogram-cv.pages.dev" hasClerk={true} />);
    for (const label of ["Overview", "Editor", "Inquiries", "Domains", "Subscription", "Account"]) {
      expect(html).toContain(label);
    }
    expect(html).not.toContain(">Page<");
    expect(html).not.toContain(legacyStudioPath);
    expect(DASHBOARD_TABS.map((item) => item.id)).toEqual([
      "overview",
      "editor",
      "inquiries",
      "domains",
      "subscription",
      "account",
    ]);
    expect(parseDashboardTab("editor")).toBe("editor");
    expect(parseDashboardTab("inquiries")).toBe("inquiries");
    expect(parseDashboardTab("bogus")).toBe("overview");
  });

  it("renders a skeleton loading state rather than bare loading text", () => {
    const html = render(<DashboardApp appHost="monogram-cv.pages.dev" hasClerk={false} />);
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
    expect(html).toContain("Precision Index");
    expect(html).toContain("Live preview");
    expect(html).toContain("Save draft");
    expect(html).toContain("Publish");
    expect(html).not.toContain(legacyStudioPath);
    expect(html).not.toContain("Custom domain");
    expect(html).not.toContain("Billing");
  });

  it("editor.astro is a server redirect to /dashboard?tab=editor with no second shell", () => {
    const source = readFileSync(
      new URL("../src/pages/dashboard/editor.astro", import.meta.url),
      "utf8",
    );
    expect(source).toContain('Astro.redirect("/dashboard?tab=editor"');
    expect(source).not.toContain("StudioApp");
    expect(source).not.toContain("ConsoleApp");
    expect(source).not.toContain("BaseLayout");
    expect(source).not.toContain("<header");
    expect(source).not.toContain(legacyStudioPath);
  });

  it("DashboardApp owns the editor tab and never mounts StudioApp", () => {
    const source = readFileSync(
      new URL("../src/components/dashboard/DashboardApp.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain("<DashboardEditor");
    expect(source).toContain('tab === "editor"');
    expect(source).not.toContain("StudioApp");
    expect(source).not.toContain(legacyStudioPath);
    expect(source).not.toContain("localStorage");
  });
});
