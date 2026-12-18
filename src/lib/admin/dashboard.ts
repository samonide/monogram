import { deriveMonogramInitials } from "../presets/roles";
import type { BillingProvider, DomainSslStatus, DomainStatus, SubscriptionStatus, UserRole } from "../db/schema";
import type { Plan, ThemeId } from "../schema/portfolio";
import { migrateThemeId } from "../schema/portfolio";
import { DEFAULT_APP_HOST } from "../routing/host";
import { THEME_LIST } from "../../themes/registry";
import { percentage } from "./percentage";
import type { AdminSnapshot } from "./snapshot";

export type AdminSiteState = "live" | "draft" | "none";
export type AdminSignInState = "ready" | "reset";

export interface AdminSiteSummary {
  id: string;
  slug: string;
  themeId: ThemeId;
  themeName: string;
  isPublished: boolean;
  publishedAt: string | null;
  updatedAt: string;
}

export interface AdminDomainSummary {
  hostname: string;
  status: DomainStatus;
  sslStatus: DomainSslStatus;
  lastError: string | null;
}

export interface AdminClientRecord {
  id: string;
  name: string;
  displayName: string;
  email: string;
  initials: string;
  role: UserRole;
  plan: Plan;
  subscriptionStatus: SubscriptionStatus;
  billingProvider: BillingProvider | null;
  externalSubscriptionId: string | null;
  currentPeriodEnd: string | null;
  createdAt: string;
  updatedAt: string;
  hasPassword: boolean;
  siteState: AdminSiteState;
  portfolio: AdminSiteSummary | null;
  domain: AdminDomainSummary | null;
  inquiryCount: number;
  unreadInquiryCount: number;
}

export interface AdminPaymentRecord {
  id: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  plan: Plan;
  status: SubscriptionStatus;
  provider: BillingProvider | null;
  subscriptionId: string | null;
  currentPeriodEnd: string | null;
  updatedAt: string;
}

export interface AdminDomainRecord {
  id: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  portfolioSlug: string | null;
  hostname: string;
  status: DomainStatus;
  sslStatus: DomainSslStatus;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminInquiryRecord {
  id: string;
  portfolioId: string;
  portfolioSlug: string;
  clientId: string | null;
  clientName: string | null;
  name: string;
  email: string;
  organisation: string | null;
  phone: string | null;
  topic: string | null;
  message: string;
  status: "unread" | "read" | "archived";
  createdAt: string;
  updatedAt: string;
}

export interface AdminActivityEvent {
  id: string;
  kind: "client" | "publish" | "inquiry";
  title: string;
  detail: string;
  at: string;
}

export interface AdminChartPoint {
  date: string;
  signups: number;
  publications: number;
  inquiries: number;
}

export interface AdminThemeAdoption {
  themeId: ThemeId;
  name: string;
  tier: Plan;
  count: number;
  sharePct: number;
}

export interface AdminDashboardData {
  generatedAt: string;
  appHost: string;
  billing: {
    configured: boolean;
    activePro: number;
    pastDue: number;
    canceled: number;
    withSubscription: number;
  };
  kpis: {
    totalClients: number;
    newClients30d: number;
    newClientsPrev30d: number;
    proClients: number;
    liveSites: number;
    totalSites: number;
    unreadInquiries: number;
    totalInquiries: number;
    verifiedDomains: number;
    totalDomains: number;
    legacyAccounts: number;
    pastDue: number;
    canceled: number;
  };
  series: AdminChartPoint[];
  planMix: { plan: Plan; label: string; count: number; sharePct: number }[];
  themes: AdminThemeAdoption[];
  publishFunnel: { totalClients: number; withPortfolio: number; published: number };
  domainStatus: { status: DomainStatus; count: number }[];
  accountReadiness: { withPassword: number; withoutPassword: number };
  clients: AdminClientRecord[];
  payments: AdminPaymentRecord[];
  domains: AdminDomainRecord[];
  inquiries: AdminInquiryRecord[];
  activity: AdminActivityEvent[];
}

export interface BuildAdminDashboardOptions {
  now?: Date;
  billingConfigured?: boolean;
  appHost?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS = 30;
const DOMAIN_STATUSES: DomainStatus[] = ["active", "verifying", "pending", "suspended", "error"];

function iso(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function clientDisplayName(name: string, email: string): string {
  const trimmed = name.trim();
  return trimmed || email.split("@")[0] || "Client";
}

function createdInWindow(value: string, fromMs: number, toMs: number): boolean {
  const ms = Date.parse(value);
  return Number.isFinite(ms) && ms >= fromMs && ms < toMs;
}

function buildClients(snapshot: AdminSnapshot): AdminClientRecord[] {
  const portfoliosByUser = new Map(snapshot.portfolios.map((portfolio) => [portfolio.userId, portfolio]));
  const domainByPortfolio = new Map(snapshot.domains.map((domain) => [domain.portfolioId, domain]));
  const inquiryCounts = new Map<string, { total: number; unread: number }>();
  for (const inquiry of snapshot.inquiries) {
    const current = inquiryCounts.get(inquiry.portfolioId) ?? { total: 0, unread: 0 };
    current.total += 1;
    if (inquiry.status === "unread") current.unread += 1;
    inquiryCounts.set(inquiry.portfolioId, current);
  }

  return snapshot.users
    .map((user) => {
      const portfolio = portfoliosByUser.get(user.id) ?? null;
      const domain = portfolio ? domainByPortfolio.get(portfolio.id) ?? null : null;
      const counts = portfolio ? inquiryCounts.get(portfolio.id) ?? { total: 0, unread: 0 } : { total: 0, unread: 0 };
      const displayName = clientDisplayName(user.name, user.email);
      const themeId = portfolio ? migrateThemeId(portfolio.themeId) : null;
      const siteState: AdminSiteState = portfolio ? (portfolio.isPublished ? "live" : "draft") : "none";
      return {
        id: user.id,
        name: user.name,
        displayName,
        email: user.email,
        initials: deriveMonogramInitials(displayName),
        role: user.role,
        plan: user.plan,
        subscriptionStatus: user.subscriptionStatus,
        billingProvider: user.billingProvider,
        externalSubscriptionId: user.externalSubscriptionId,
        currentPeriodEnd: iso(user.currentPeriodEnd),
        createdAt: iso(user.createdAt) ?? new Date(0).toISOString(),
        updatedAt: iso(user.updatedAt) ?? new Date(0).toISOString(),
        hasPassword: user.hasPassword,
        siteState,
        portfolio: portfolio && themeId
          ? {
              id: portfolio.id,
              slug: portfolio.slug,
              themeId,
              themeName: THEME_LIST.find((theme) => theme.id === themeId)?.name ?? themeId,
              isPublished: portfolio.isPublished,
              publishedAt: iso(portfolio.publishedAt),
              updatedAt: iso(portfolio.updatedAt) ?? new Date(0).toISOString(),
            }
          : null,
        domain: domain
          ? {
              hostname: domain.hostname,
              status: domain.status,
              sslStatus: domain.sslStatus,
              lastError: domain.lastError,
            }
          : null,
        inquiryCount: counts.total,
        unreadInquiryCount: counts.unread,
      };
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

function buildPayments(clients: AdminClientRecord[]): AdminPaymentRecord[] {
  return clients
    .filter((client) => client.plan === "pro" || client.subscriptionStatus !== "none")
    .map((client) => ({
      id: client.id,
      clientId: client.id,
      clientName: client.displayName,
      clientEmail: client.email,
      plan: client.plan,
      status: client.subscriptionStatus,
      provider: client.billingProvider,
      subscriptionId: client.externalSubscriptionId,
      currentPeriodEnd: client.currentPeriodEnd,
      updatedAt: client.updatedAt,
    }))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

function buildDomains(snapshot: AdminSnapshot, clients: AdminClientRecord[]): AdminDomainRecord[] {
  const portfolioById = new Map(snapshot.portfolios.map((portfolio) => [portfolio.id, portfolio]));
  const clientById = new Map(clients.map((client) => [client.id, client]));
  return snapshot.domains
    .map((domain) => {
      const portfolio = portfolioById.get(domain.portfolioId);
      const client = clientById.get(domain.userId);
      return {
        id: domain.id,
        clientId: domain.userId,
        clientName: client?.displayName ?? "Unknown client",
        clientEmail: client?.email ?? "—",
        portfolioSlug: portfolio?.slug ?? null,
        hostname: domain.hostname,
        status: domain.status,
        sslStatus: domain.sslStatus,
        lastError: domain.lastError,
        createdAt: iso(domain.createdAt) ?? new Date(0).toISOString(),
        updatedAt: iso(domain.updatedAt) ?? new Date(0).toISOString(),
      };
    })
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

function buildInquiries(snapshot: AdminSnapshot, clients: AdminClientRecord[]): AdminInquiryRecord[] {
  const portfolioOwner = new Map(snapshot.portfolios.map((portfolio) => [portfolio.id, portfolio.userId]));
  const clientById = new Map(clients.map((client) => [client.id, client]));
  return snapshot.inquiries
    .map((inquiry) => {
      const ownerId = portfolioOwner.get(inquiry.portfolioId) ?? null;
      const owner = ownerId ? clientById.get(ownerId) ?? null : null;
      return {
        id: inquiry.id,
        portfolioId: inquiry.portfolioId,
        portfolioSlug: inquiry.portfolioSlug,
        clientId: ownerId,
        clientName: owner?.displayName ?? null,
        name: inquiry.name,
        email: inquiry.email,
        organisation: inquiry.organisation,
        phone: inquiry.phone,
        topic: inquiry.topic,
        message: inquiry.message,
        status: inquiry.status,
        createdAt: iso(inquiry.createdAt) ?? new Date(0).toISOString(),
        updatedAt: iso(inquiry.updatedAt) ?? new Date(0).toISOString(),
      };
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

function buildSeries(
  now: Date,
  clients: AdminClientRecord[],
  portfolios: AdminSnapshot["portfolios"],
  inquiries: AdminInquiryRecord[],
): AdminChartPoint[] {
  const start = startOfUtcDay(new Date(now.getTime() - (DAYS - 1) * DAY_MS));
  const series: AdminChartPoint[] = [];
  const byDay = new Map<string, AdminChartPoint>();
  for (let offset = 0; offset < DAYS; offset += 1) {
    const point = { date: dayKey(new Date(start.getTime() + offset * DAY_MS)), signups: 0, publications: 0, inquiries: 0 };
    byDay.set(point.date, point);
    series.push(point);
  }
  const add = (timestamp: string | null, field: "signups" | "publications" | "inquiries") => {
    if (!timestamp) return;
    const point = byDay.get(timestamp.slice(0, 10));
    if (point) point[field] += 1;
  };
  for (const client of clients) add(client.createdAt, "signups");
  for (const portfolio of portfolios) add(iso(portfolio.publishedAt), "publications");
  for (const inquiry of inquiries) add(inquiry.createdAt, "inquiries");
  return series;
}

function buildThemes(portfolios: AdminSnapshot["portfolios"]): AdminThemeAdoption[] {
  const counts = new Map<ThemeId, number>();
  for (const portfolio of portfolios) {
    const themeId = migrateThemeId(portfolio.themeId);
    counts.set(themeId, (counts.get(themeId) ?? 0) + 1);
  }
  return THEME_LIST.map((theme) => {
    const count = counts.get(theme.id) ?? 0;
    return {
      themeId: theme.id,
      name: theme.name,
      tier: theme.tier,
      count,
      sharePct: percentage(count, portfolios.length),
    };
  });
}

function buildActivity(clients: AdminClientRecord[], inquiries: AdminInquiryRecord[]): AdminActivityEvent[] {
  const activity: AdminActivityEvent[] = [];
  for (const client of clients) {
    activity.push({
      id: `client:${client.id}`,
      kind: "client",
      title: "New client",
      detail: `${client.displayName} · ${client.email}`,
      at: client.createdAt,
    });
    if (client.portfolio?.publishedAt) {
      activity.push({
        id: `publish:${client.portfolio.id}`,
        kind: "publish",
        title: "Site published",
        detail: `${client.displayName} · ${client.portfolio.slug}`,
        at: client.portfolio.publishedAt,
      });
    }
  }
  for (const inquiry of inquiries) {
    activity.push({
      id: `inquiry:${inquiry.id}`,
      kind: "inquiry",
      title: "New inquiry",
      detail: `${inquiry.name} → ${inquiry.portfolioSlug}`,
      at: inquiry.createdAt,
    });
  }
  return activity.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 8);
}

function buildKpis(
  now: Date,
  clients: AdminClientRecord[],
  portfolios: AdminSnapshot["portfolios"],
  inquiries: AdminInquiryRecord[],
  domains: AdminSnapshot["domains"],
): AdminDashboardData["kpis"] {
  const windowStart = now.getTime() - DAYS * DAY_MS;
  const previousWindowStart = windowStart - DAYS * DAY_MS;
  return {
    totalClients: clients.length,
    newClients30d: clients.filter((client) => createdInWindow(client.createdAt, windowStart, now.getTime())).length,
    newClientsPrev30d: clients.filter((client) => createdInWindow(client.createdAt, previousWindowStart, windowStart)).length,
    proClients: clients.filter((client) => client.plan === "pro").length,
    liveSites: portfolios.filter((portfolio) => portfolio.isPublished).length,
    totalSites: portfolios.length,
    unreadInquiries: inquiries.filter((inquiry) => inquiry.status === "unread").length,
    totalInquiries: inquiries.length,
    verifiedDomains: domains.filter((domain) => domain.status === "active" && domain.sslStatus === "active").length,
    totalDomains: domains.length,
    legacyAccounts: clients.filter((client) => !client.hasPassword).length,
    pastDue: clients.filter((client) => client.subscriptionStatus === "past_due").length,
    canceled: clients.filter((client) => client.subscriptionStatus === "canceled").length,
  };
}

function buildPlanMix(clients: AdminClientRecord[]): AdminDashboardData["planMix"] {
  const plans: Plan[] = ["free", "pro"];
  return plans.map((plan) => {
    const count = clients.filter((client) => client.plan === plan).length;
    return { plan, label: plan === "pro" ? "Pro" : "Free", count, sharePct: percentage(count, clients.length) };
  });
}

/** Pure builder: turn D1 snapshot rows into the admin console's view model. */
export function buildAdminDashboard(
  snapshot: AdminSnapshot,
  options: BuildAdminDashboardOptions = {},
): AdminDashboardData {
  const now = options.now ?? new Date();
  const clients = buildClients(snapshot);
  const inquiries = buildInquiries(snapshot, clients);
  const domains = buildDomains(snapshot, clients);
  const kpis = buildKpis(now, clients, snapshot.portfolios, inquiries, snapshot.domains);

  return {
    generatedAt: now.toISOString(),
    appHost: options.appHost?.trim() || DEFAULT_APP_HOST,
    billing: {
      configured: options.billingConfigured ?? false,
      activePro: kpis.proClients,
      pastDue: kpis.pastDue,
      canceled: kpis.canceled,
      withSubscription: clients.filter((client) => Boolean(client.externalSubscriptionId)).length,
    },
    kpis,
    series: buildSeries(now, clients, snapshot.portfolios, inquiries),
    planMix: buildPlanMix(clients),
    themes: buildThemes(snapshot.portfolios),
    publishFunnel: {
      totalClients: clients.length,
      withPortfolio: snapshot.portfolios.length,
      published: kpis.liveSites,
    },
    domainStatus: DOMAIN_STATUSES.map((status) => ({
      status,
      count: snapshot.domains.filter((domain) => domain.status === status).length,
    })),
    accountReadiness: {
      withPassword: clients.length - kpis.legacyAccounts,
      withoutPassword: kpis.legacyAccounts,
    },
    clients,
    payments: buildPayments(clients),
    domains,
    inquiries,
    activity: buildActivity(clients, inquiries),
  };
}

export interface ClientFilterCriteria {
  query: string;
  plan: "all" | Plan;
  site: "all" | AdminSiteState;
  signIn: "all" | AdminSignInState;
}

/** Client-list filter; shared by the Preact table and its tests. */
export function filterAdminClients(
  clients: AdminClientRecord[],
  criteria: ClientFilterCriteria,
): AdminClientRecord[] {
  const query = criteria.query.trim().toLowerCase();
  return clients.filter((client) => {
    if (criteria.plan !== "all" && client.plan !== criteria.plan) return false;
    if (criteria.site !== "all" && client.siteState !== criteria.site) return false;
    if (criteria.signIn === "ready" && !client.hasPassword) return false;
    if (criteria.signIn === "reset" && client.hasPassword) return false;
    if (!query) return true;
    return [
      client.displayName,
      client.name,
      client.email,
      client.portfolio?.slug ?? "",
      client.portfolio?.themeName ?? "",
      client.domain?.hostname ?? "",
      client.plan,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
}

export interface InquiryFilterCriteria {
  query: string;
  status: "all" | AdminInquiryRecord["status"];
}

export function filterAdminInquiries(
  inquiries: AdminInquiryRecord[],
  criteria: InquiryFilterCriteria,
): AdminInquiryRecord[] {
  const query = criteria.query.trim().toLowerCase();
  return inquiries.filter((inquiry) => {
    if (criteria.status !== "all" && inquiry.status !== criteria.status) return false;
    if (!query) return true;
    return [
      inquiry.name,
      inquiry.email,
      inquiry.organisation ?? "",
      inquiry.topic ?? "",
      inquiry.message,
      inquiry.portfolioSlug,
      inquiry.clientName ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
}
