import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type {
  Plan,
  PortfolioSchemaV1,
  ThemeId,
} from "../schema/portfolio";

/**
 * Drizzle D1 (SQLite) schema — DESIGN.md §6.
 * JSON columns use mode "json" so rows come back as parsed
 * PortfolioSchemaV1 objects; timestamps are unix-seconds integers
 * surfaced as JS Dates via mode "timestamp".
 */

export type SubscriptionStatus = "none" | "active" | "past_due" | "canceled";
export type BillingProvider = "polar" | "lenden";
export type UserRole = "user" | "admin";
export type DomainStatus = "pending" | "verifying" | "active" | "suspended" | "error";
export type DomainSslStatus = "pending" | "active" | "error";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull().default(""),
  email: text("email").notNull().unique(),
  /** PBKDF2-SHA256 hash produced by src/lib/auth/password.ts. */
  passwordHash: text("password_hash").notNull().default(""),
  /** App-plane authorization. Admin routes fail closed unless this is admin. */
  role: text("role").$type<UserRole>().notNull().default("user"),
  plan: text("plan").$type<Plan>().notNull().default("free"), // 'free' | 'pro'
  billingProvider: text("billing_provider").$type<BillingProvider>(),
  externalCustomerId: text("external_customer_id"),
  externalSubscriptionId: text("external_subscription_id"),
  subscriptionStatus: text("subscription_status")
    .$type<SubscriptionStatus>()
    .notNull()
    .default("none"), // 'none' | 'active' | 'past_due' | 'canceled'
  currentPeriodEnd: integer("current_period_end", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

/** Opaque server-side sessions. The row id is the SHA-256 of the cookie token. */
export const sessions = sqliteTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("idx_sessions_user_id").on(table.userId)],
);

export const portfolios = sqliteTable(
  "portfolios",
  {
    id: text("id").primaryKey(), // nanoid
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(), // ^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$
    // The DB-level default stays aligned with the applied migration chain.
    // Every insert path passes an explicit ThemeId, and readers normalise
    // legacy ids, so the raw column default can be the historical id.
    themeId: text("theme_id").$type<ThemeId>().notNull().default(sql`'clean-swiss'`),
    draftJson: text("draft_json", { mode: "json" }).$type<PortfolioSchemaV1>().notNull(),
    publishedJson: text("published_json", { mode: "json" }).$type<PortfolioSchemaV1>(),
    isPublished: integer("is_published", { mode: "boolean" }).notNull().default(false),
    publishedAt: integer("published_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("idx_portfolios_slug").on(table.slug)],
);

export const domains = sqliteTable(
  "domains",
  {
    id: text("id").primaryKey(), // nanoid
    portfolioId: text("portfolio_id")
      .notNull()
      .unique()
      .references(() => portfolios.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    hostname: text("hostname").notNull().unique(), // lowercase FQDN e.g. "yourdomain.com"
    cfCustomHostnameId: text("cf_custom_hostname_id"),
    status: text("status").$type<DomainStatus>().notNull().default("pending"),
    sslStatus: text("ssl_status").$type<DomainSslStatus>().notNull().default("pending"),
    lastError: text("last_error"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("idx_domains_hostname").on(table.hostname)],
);

export const inquiries = sqliteTable(
  "inquiries",
  {
    id: text("id").primaryKey(), // nanoid
    portfolioId: text("portfolio_id")
      .notNull()
      .references(() => portfolios.id, { onDelete: "cascade" }),
    portfolioSlug: text("portfolio_slug").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    organisation: text("organisation"),
    phone: text("phone"),
    topic: text("topic"),
    message: text("message").notNull(),
    status: text("status").$type<"unread" | "read" | "archived">().notNull().default("unread"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("idx_inquiries_portfolio_created").on(table.portfolioId, table.createdAt),
  ],
);

export const portfolioDailyViews = sqliteTable(
  "portfolio_daily_views",
  {
    portfolioId: text("portfolio_id")
      .notNull()
      .references(() => portfolios.id, { onDelete: "cascade" }),
    day: text("day").notNull(), // YYYY-MM-DD (UTC)
    views: integer("views").notNull().default(0),
    topReferrer: text("top_referrer"),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.portfolioId, table.day] }),
    index("idx_daily_views_portfolio_day").on(table.portfolioId, table.day),
  ],
);

export type PortfolioDailyViewRecord = typeof portfolioDailyViews.$inferSelect;
export type InquiryRecord = typeof inquiries.$inferSelect;
export type InquiryStatus = InquiryRecord["status"];
export type UserRecord = typeof users.$inferSelect;
export type SessionRecord = typeof sessions.$inferSelect;
export type PortfolioRecord = typeof portfolios.$inferSelect;
export type DomainRecord = typeof domains.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type NewPortfolio = typeof portfolios.$inferInsert;
export type NewDomain = typeof domains.$inferInsert;
