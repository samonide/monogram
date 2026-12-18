import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { AdminClientDrawer } from "../src/components/admin/AdminClientDrawer";
import { AdminConsoleApp } from "../src/components/admin/AdminConsoleApp";
import type { AdminView } from "../src/components/admin/admin-types";
import { buildAdminDashboard } from "../src/lib/admin/dashboard";
import type { AdminSnapshot } from "../src/lib/admin/snapshot";

const NOW = new Date("2026-12-18T12:00:00.000Z");

function makeData() {
  const snapshot: AdminSnapshot = {
    users: [
      {
        id: "u_1",
        name: "Maya Chen",
        email: "maya@monogram.test",
        role: "admin",
        plan: "free",
        billingProvider: null,
        externalSubscriptionId: null,
        subscriptionStatus: "none",
        currentPeriodEnd: null,
        createdAt: "2026-12-16T10:00:00.000Z",
        updatedAt: "2026-12-16T10:00:00.000Z",
        hasPassword: false,
      },
    ],
    portfolios: [],
    domains: [],
    inquiries: [],
  };
  return buildAdminDashboard(snapshot, { now: NOW, billingConfigured: false });
}

describe("admin console rendering", () => {
  it("renders every console view without demo data", () => {
    const dashboard = makeData();
    const views: Array<[AdminView, string]> = [
      ["overview", "Platform overview"],
      ["clients", "Every account"],
      ["orders", "Orders &amp; payments"],
      ["analytics", "How the platform is moving."],
      ["operations", "What is live"],
      ["inquiries", "Inquiries"],
    ];
    for (const [view, heading] of views) {
      const html = renderToString(
        <AdminConsoleApp
          dashboard={dashboard}
          currentUser={{ name: "Maya Chen", email: "maya@monogram.test" }}
          initialView={view}
        />,
      );
      expect(html, view).toContain(heading);
      expect(html, view).not.toContain("Demo data");
      expect(html, view).toContain("Admin access");
      expect(html, view).toContain('aria-label="Open admin navigation"');
      expect(html, view).toContain('aria-controls="admin-mobile-panel"');
    }
  });

  it("renders the client drawer with its no-password warning", () => {
    const dashboard = makeData();
    const html = renderToString(
      <AdminClientDrawer client={dashboard.clients[0]} appHost={dashboard.appHost} onClose={() => undefined} />,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain("No password set");
    expect(html).toContain("Sign-in reset needed");
    expect(html).toContain("Close client record");
  });
});
