import { desc, sql } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "../db/schema";
import type { AdminSnapshot } from "../admin/snapshot";

type Db = DrizzleD1Database<typeof schema>;

function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

/** Read-only D1 repository for the owner console. Never returns password hashes. */
export class D1AdminRepo {
  constructor(private readonly db: Db) {}

  async snapshot(): Promise<AdminSnapshot> {
    const userRows = await this.db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        role: schema.users.role,
        plan: schema.users.plan,
        billingProvider: schema.users.billingProvider,
        externalSubscriptionId: schema.users.externalSubscriptionId,
        subscriptionStatus: schema.users.subscriptionStatus,
        currentPeriodEnd: schema.users.currentPeriodEnd,
        createdAt: schema.users.createdAt,
        updatedAt: schema.users.updatedAt,
        hasPassword: sql<number>`case when ${schema.users.passwordHash} <> '' then 1 else 0 end`,
      })
      .from(schema.users)
      .orderBy(desc(schema.users.createdAt));

    const portfolioRows = await this.db
      .select({
        id: schema.portfolios.id,
        userId: schema.portfolios.userId,
        slug: schema.portfolios.slug,
        themeId: schema.portfolios.themeId,
        isPublished: schema.portfolios.isPublished,
        publishedAt: schema.portfolios.publishedAt,
        createdAt: schema.portfolios.createdAt,
        updatedAt: schema.portfolios.updatedAt,
      })
      .from(schema.portfolios)
      .orderBy(desc(schema.portfolios.createdAt));

    const domainRows = await this.db
      .select({
        id: schema.domains.id,
        portfolioId: schema.domains.portfolioId,
        userId: schema.domains.userId,
        hostname: schema.domains.hostname,
        status: schema.domains.status,
        sslStatus: schema.domains.sslStatus,
        lastError: schema.domains.lastError,
        createdAt: schema.domains.createdAt,
        updatedAt: schema.domains.updatedAt,
      })
      .from(schema.domains)
      .orderBy(desc(schema.domains.updatedAt));

    const inquiryRows = await this.db
      .select({
        id: schema.inquiries.id,
        portfolioId: schema.inquiries.portfolioId,
        portfolioSlug: schema.inquiries.portfolioSlug,
        name: schema.inquiries.name,
        email: schema.inquiries.email,
        organisation: schema.inquiries.organisation,
        phone: schema.inquiries.phone,
        topic: schema.inquiries.topic,
        message: schema.inquiries.message,
        status: schema.inquiries.status,
        createdAt: schema.inquiries.createdAt,
        updatedAt: schema.inquiries.updatedAt,
      })
      .from(schema.inquiries)
      .orderBy(desc(schema.inquiries.createdAt));

    return {
      users: userRows.map((row) => ({
        ...row,
        currentPeriodEnd: iso(row.currentPeriodEnd),
        createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
        updatedAt: iso(row.updatedAt) ?? new Date(0).toISOString(),
        hasPassword: Boolean(Number(row.hasPassword)),
      })),
      portfolios: portfolioRows.map((row) => ({
        ...row,
        publishedAt: iso(row.publishedAt),
        createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
        updatedAt: iso(row.updatedAt) ?? new Date(0).toISOString(),
      })),
      domains: domainRows.map((row) => ({
        ...row,
        createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
        updatedAt: iso(row.updatedAt) ?? new Date(0).toISOString(),
      })),
      inquiries: inquiryRows.map((row) => ({
        ...row,
        createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
        updatedAt: iso(row.updatedAt) ?? new Date(0).toISOString(),
      })),
    };
  }
}
