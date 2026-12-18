import type {
  BillingProvider,
  DomainSslStatus,
  DomainStatus,
  SubscriptionStatus,
  UserRole,
} from "../db/schema";
import type { Plan, ThemeId } from "../schema/portfolio";

/** Plain serialisable rows read from D1 for the owner console. */
export interface AdminUserSnapshot {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  plan: Plan;
  billingProvider: BillingProvider | null;
  externalSubscriptionId: string | null;
  subscriptionStatus: SubscriptionStatus;
  currentPeriodEnd: string | null;
  createdAt: string;
  updatedAt: string;
  hasPassword: boolean;
}

export interface AdminPortfolioSnapshot {
  id: string;
  userId: string;
  slug: string;
  themeId: ThemeId;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDomainSnapshot {
  id: string;
  portfolioId: string;
  userId: string;
  hostname: string;
  status: DomainStatus;
  sslStatus: DomainSslStatus;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminInquirySnapshot {
  id: string;
  portfolioId: string;
  portfolioSlug: string;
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

export interface AdminSnapshot {
  users: AdminUserSnapshot[];
  portfolios: AdminPortfolioSnapshot[];
  domains: AdminDomainSnapshot[];
  inquiries: AdminInquirySnapshot[];
}
