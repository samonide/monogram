import { describe, expect, it } from "vitest";
import {
  buildAdminDashboard,
  filterAdminClients,
  filterAdminInquiries,
} from "../src/lib/admin/dashboard";
import type { AdminPortfolioSnapshot, AdminSnapshot } from "../src/lib/admin/snapshot";
import { isAdminUser } from "../src/lib/auth/admin-guard";
import { parseAdminView } from "../src/components/admin/admin-types";
import { clientsToCsv } from "../src/components/admin/admin-format";

const NOW = new Date("2026-12-18T12:00:00.000Z");

function makeSnapshot(): AdminSnapshot {
  return {
    users: [
      {
        id: "u_maya",
        name: "Dr. Maya Chen",
        email: "maya@clinic.org",
        role: "admin",
        plan: "pro",
        billingProvider: "polar",
        externalSubscriptionId: "sub_maya_123",
        subscriptionStatus: "active",
        currentPeriodEnd: "2027-01-17T00:00:00.000Z",
        createdAt: "2026-12-17T09:00:00.000Z",
        updatedAt: "2026-12-17T10:00:00.000Z",
        hasPassword: true,
      },
      {
        id: "u_elena",
        name: "",
        email: "elena@studio.example",
        role: "user",
        plan: "free",
        billingProvider: null,
        externalSubscriptionId: null,
        subscriptionStatus: "none",
        currentPeriodEnd: null,
        createdAt: "2026-12-10T09:00:00.000Z",
        updatedAt: "2026-12-10T09:00:00.000Z",
        hasPassword: false,
      },
      {
        id: "u_arif",
        name: "Arif Rahman",
        email: "arif@example.org",
        role: "user",
        plan: "free",
        billingProvider: null,
        externalSubscriptionId: null,
        subscriptionStatus: "none",
        currentPeriodEnd: null,
        createdAt: "2026-11-25T09:00:00.000Z",
        updatedAt: "2026-12-01T09:00:00.000Z",
        hasPassword: true,
      },
      {
        id: "u_nadia",
        name: "Nadia Karim",
        email: "nadia@example.org",
        role: "user",
        plan: "pro",
        billingProvider: "polar",
        externalSubscriptionId: "sub_nadia_456",
        subscriptionStatus: "past_due",
        currentPeriodEnd: "2026-12-01T00:00:00.000Z",
        createdAt: "2026-10-25T09:00:00.000Z",
        updatedAt: "2026-12-02T09:00:00.000Z",
        hasPassword: true,
      },
      {
        id: "u_old",
        name: "Old Account",
        email: "old@example.org",
        role: "user",
        plan: "free",
        billingProvider: null,
        externalSubscriptionId: null,
        subscriptionStatus: "none",
        currentPeriodEnd: null,
        createdAt: "2026-09-01T09:00:00.000Z",
        updatedAt: "2026-09-01T09:00:00.000Z",
        hasPassword: true,
      },
    ],
    portfolios: [
      {
        id: "p_maya",
        userId: "u_maya",
        slug: "maya-chen",
        themeId: "nocturne",
        isPublished: true,
        publishedAt: "2026-12-12T09:00:00.000Z",
        createdAt: "2026-12-01T09:00:00.000Z",
        updatedAt: "2026-12-12T09:00:00.000Z",
      },
      {
        id: "p_elena",
        userId: "u_elena",
        slug: "elena-studio",
        themeId: "aurelia",
        isPublished: false,
        publishedAt: null,
        createdAt: "2026-12-11T09:00:00.000Z",
        updatedAt: "2026-12-11T09:00:00.000Z",
      },
      {
        id: "p_arif",
        userId: "u_arif",
        slug: "arif-rahman",
        themeId: "meridian",
        isPublished: true,
        publishedAt: "2026-11-20T09:00:00.000Z",
        createdAt: "2026-11-24T09:00:00.000Z",
        updatedAt: "2026-11-29T09:00:00.000Z",
      },
      {
        id: "p_nadia",
        userId: "u_nadia",
        slug: "nadia-karim",
        themeId: "folio",
        isPublished: false,
        publishedAt: null,
        createdAt: "2026-11-01T09:00:00.000Z",
        updatedAt: "2026-12-02T09:00:00.000Z",
      },
    ],
    domains: [
      {
        id: "d_maya",
        portfolioId: "p_maya",
        userId: "u_maya",
        hostname: "mayachen.md",
        status: "active",
        sslStatus: "active",
        lastError: null,
        createdAt: "2026-12-13T09:00:00.000Z",
        updatedAt: "2026-12-13T09:00:00.000Z",
      },
      {
        id: "d_nadia",
        portfolioId: "p_nadia",
        userId: "u_nadia",
        hostname: "nadiakarim.org",
        status: "pending",
        sslStatus: "pending",
        lastError: "Waiting for CNAME",
        createdAt: "2026-12-03T09:00:00.000Z",
        updatedAt: "2026-12-03T09:00:00.000Z",
      },
    ],
    inquiries: [
      {
        id: "i_1",
        portfolioId: "p_maya",
        portfolioSlug: "maya-chen",
        name: "Alex Morgan",
        email: "alex@example.com",
        organisation: "Clinic Group",
        phone: "+1 555 0100",
        topic: "Speaking",
        message: "Would you join the panel?",
        status: "unread",
        createdAt: "2026-12-16T09:00:00.000Z",
        updatedAt: "2026-12-16T09:00:00.000Z",
      },
      {
        id: "i_2",
        portfolioId: "p_maya",
        portfolioSlug: "maya-chen",
        name: "Priya Shah",
        email: "priya@example.com",
        organisation: null,
        phone: null,
        topic: null,
        message: "Can you share the paper?",
        status: "unread",
        createdAt: "2026-12-15T09:00:00.000Z",
        updatedAt: "2026-12-15T09:00:00.000Z",
      },
      {
        id: "i_3",
        portfolioId: "p_maya",
        portfolioSlug: "maya-chen",
        name: "Samir Ali",
        email: "samir@example.com",
        organisation: null,
        phone: null,
        topic: "Referral",
        message: "Could you recommend a colleague?",
        status: "read",
        createdAt: "2026-12-05T09:00:00.000Z",
        updatedAt: "2026-12-05T09:00:00.000Z",
      },
      {
        id: "i_4",
        portfolioId: "p_arif",
        portfolioSlug: "arif-rahman",
        name: "News Desk",
        email: "desk@example.com",
        organisation: "Daily",
        phone: null,
        topic: "Interview",
        message: "Can we schedule an interview?",
        status: "read",
        createdAt: "2026-12-01T09:00:00.000Z",
        updatedAt: "2026-12-01T09:00:00.000Z",
      },
    ],
  };
}

describe("admin dashboard view model", () => {
  it("computes platform KPIs and billing summary", () => {
    const data = buildAdminDashboard(makeSnapshot(), {
      now: NOW,
      billingConfigured: true,
      appHost: "monogram-cv.pages.dev",
    });

    expect(data.kpis).toMatchObject({
      totalClients: 5,
      newClients30d: 3,
      newClientsPrev30d: 1,
      proClients: 2,
      liveSites: 2,
      totalSites: 4,
      unreadInquiries: 2,
      totalInquiries: 4,
      verifiedDomains: 1,
      totalDomains: 2,
      legacyAccounts: 1,
      pastDue: 1,
      canceled: 0,
    });
    expect(data.billing).toEqual({
      configured: true,
      activePro: 2,
      pastDue: 1,
      canceled: 0,
      withSubscription: 2,
    });
    expect(data.planMix).toEqual([
      { plan: "free", label: "Free", count: 3, sharePct: 60 },
      { plan: "pro", label: "Pro", count: 2, sharePct: 40 },
    ]);
    expect(data.publishFunnel).toEqual({ totalClients: 5, withPortfolio: 4, published: 2 });
    expect(data.accountReadiness).toEqual({ withPassword: 4, withoutPassword: 1 });
  });

  it("builds a 30-day series with signups, publishes, and inquiries", () => {
    const data = buildAdminDashboard(makeSnapshot(), { now: NOW });
    expect(data.series).toHaveLength(30);
    expect(data.series[0].date).toBe("2026-11-19");
    expect(data.series[29].date).toBe("2026-12-18");
    expect(data.series.reduce((sum, p) => sum + p.signups, 0)).toBe(3);
    expect(data.series.reduce((sum, p) => sum + p.publications, 0)).toBe(2);
    expect(data.series.reduce((sum, p) => sum + p.inquiries, 0)).toBe(4);
    expect(data.series.find((p) => p.date === "2026-12-12")?.publications).toBe(1);
    expect(data.series.find((p) => p.date === "2026-12-16")?.inquiries).toBe(1);
  });

  it("maps clients to their site, domain, subscription, and inquiry counts", () => {
    const data = buildAdminDashboard(makeSnapshot(), { now: NOW });
    const maya = data.clients.find((client) => client.id === "u_maya");
    expect(maya).toBeDefined();
    expect(maya).toMatchObject({
      displayName: "Dr. Maya Chen",
      role: "admin",
      plan: "pro",
      siteState: "live",
      hasPassword: true,
      inquiryCount: 3,
      unreadInquiryCount: 2,
    });
    expect(maya?.portfolio?.themeName).toBe("Nocturne");
    expect(maya?.domain?.hostname).toBe("mayachen.md");
    expect(maya?.domain?.status).toBe("active");

    const elena = data.clients.find((client) => client.id === "u_elena");
    expect(elena).toMatchObject({
      displayName: "elena",
      siteState: "draft",
      hasPassword: false,
      inquiryCount: 0,
    });
    expect(elena?.initials).toBe("E");

    const arif = data.clients.find((client) => client.id === "u_arif");
    expect(arif?.initials).toBe("AR");
    expect(data.payments).toHaveLength(2);
    expect(data.payments.map((payment) => payment.clientId).sort()).toEqual(["u_maya", "u_nadia"]);
    expect(data.payments.find((payment) => payment.clientId === "u_maya")?.status).toBe("active");
  });

  it("builds theme adoption, domain health, and activity", () => {
    const data = buildAdminDashboard(makeSnapshot(), { now: NOW });
    expect(data.themes.find((theme) => theme.themeId === "nocturne")).toMatchObject({ count: 1, sharePct: 25 });
    expect(data.themes.find((theme) => theme.themeId === "aurelia")).toMatchObject({ count: 1, sharePct: 25 });
    expect(data.themes.find((theme) => theme.themeId === "signal")).toMatchObject({ count: 0, sharePct: 0 });
    expect(data.domainStatus).toEqual([
      { status: "active", count: 1 },
      { status: "verifying", count: 0 },
      { status: "pending", count: 1 },
      { status: "suspended", count: 0 },
      { status: "error", count: 0 },
    ]);
    expect(data.activity[0].at).toBe("2026-12-17T09:00:00.000Z");
    expect(data.activity.at(-1)?.id).toBe("client:u_arif");
  });

  it("normalises legacy portfolio theme ids before aggregating", () => {
    const snapshot = makeSnapshot();
    snapshot.portfolios[0].themeId = "clean-swiss" as unknown as AdminPortfolioSnapshot["themeId"];
    const data = buildAdminDashboard(snapshot, { now: NOW });
    expect(data.clients.find((client) => client.id === "u_maya")?.portfolio?.themeId).toBe("meridian");
    expect(data.themes.find((theme) => theme.themeId === "meridian")).toMatchObject({ count: 2, sharePct: 50 });
  });
});

describe("admin exports", () => {
  it("neutralises spreadsheet formula cells in the client CSV", () => {
    const { clients } = buildAdminDashboard(makeSnapshot(), { now: NOW });
    const dangerous = {
      ...clients[0],
      displayName: '=HYPERLINK("http://evil")',
      email: "@evil",
    };
    const csv = clientsToCsv([dangerous]);
    const row = csv.split("\r\n")[1];
    expect(row.startsWith(`"'=HYPERLINK(""http://evil"")",'@evil,`)).toBe(true);
  });
});

describe("admin client and inquiry filters", () => {
  it("filters clients by query, plan, site state, and sign-in readiness", () => {
    const { clients } = buildAdminDashboard(makeSnapshot(), { now: NOW });
    expect(filterAdminClients(clients, { query: "maya", plan: "all", site: "all", signIn: "all" })).toHaveLength(1);
    expect(filterAdminClients(clients, { query: "mayachen", plan: "pro", site: "live", signIn: "ready" })[0]?.id).toBe("u_maya");
    expect(filterAdminClients(clients, { query: "", plan: "free", site: "all", signIn: "all" })).toHaveLength(3);
    expect(filterAdminClients(clients, { query: "", plan: "all", site: "all", signIn: "reset" })[0]?.id).toBe("u_elena");
    expect(filterAdminClients(clients, { query: "nadia", plan: "free", site: "draft", signIn: "ready" })).toHaveLength(0);
  });

  it("filters inquiries by status and query", () => {
    const { inquiries } = buildAdminDashboard(makeSnapshot(), { now: NOW });
    expect(filterAdminInquiries(inquiries, { query: "", status: "unread" })).toHaveLength(2);
    expect(filterAdminInquiries(inquiries, { query: "panel", status: "all" })[0]?.id).toBe("i_1");
    expect(filterAdminInquiries(inquiries, { query: "interview", status: "read" })[0]?.id).toBe("i_4");
  });
});

describe("admin path helpers", () => {
  it("only grants admin access to the admin role", () => {
    expect(isAdminUser({ role: "admin" })).toBe(true);
    expect(isAdminUser({ role: "user" })).toBe(false);
    expect(isAdminUser({})).toBe(false);
    expect(isAdminUser(null)).toBe(false);
  });

  it("parses the admin view from the query string", () => {
    expect(parseAdminView("orders")).toBe("orders");
    expect(parseAdminView(null)).toBe("overview");
    expect(parseAdminView("anything-else")).toBe("overview");
  });
});
