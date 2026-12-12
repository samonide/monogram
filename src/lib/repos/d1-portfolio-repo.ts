import { eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { portfolios, users } from "../db/schema";
import type * as schema from "../db/schema";
import type {
  CreatePortfolioInput,
  PortfolioRepo,
  UpsertUserInput,
  UserRepo,
} from "./types";

type Db = DrizzleD1Database<typeof schema>;

function now(): Date {
  return new Date();
}

/**
 * D1 + Drizzle implementation of UserRepo and PortfolioRepo.
 * This single class satisfies both interfaces, so tenant resolution
 * can share one instance / DB handle as `userRepo` + `portfolioRepo`.
 */
export class D1PortfolioRepo implements UserRepo, PortfolioRepo {
  constructor(private readonly db: Db) {}

  // --- UserRepo -----------------------------------------------------------

  async getUserById(id: string) {
    const rows = await this.db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async upsertUser(input: UpsertUserInput) {
    const ts = now();
    await this.db
      .insert(users)
      .values({
        id: input.id,
        email: input.email,
        plan: input.plan ?? "free",
        createdAt: ts,
        updatedAt: ts,
      })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: input.email,
          ...(input.plan ? { plan: input.plan } : {}),
          updatedAt: ts,
        },
      });
    const user = await this.getUserById(input.id);
    if (!user) throw new Error(`Failed to upsert user ${input.id}`);
    return user;
  }

  async updateEntitlements(input: {
    userId: string;
    plan: "free" | "pro";
    provider?: "polar" | "lenden" | null;
    externalCustomerId?: string | null;
    externalSubscriptionId?: string | null;
    status?: "none" | "active" | "past_due" | "canceled";
    currentPeriodEnd?: Date | null;
  }) {
    const rows = await this.db
      .update(users)
      .set({
        plan: input.plan,
        billingProvider: input.provider ?? null,
        externalCustomerId: input.externalCustomerId ?? null,
        externalSubscriptionId: input.externalSubscriptionId ?? null,
        subscriptionStatus: input.status ?? "none",
        currentPeriodEnd: input.currentPeriodEnd ?? null,
        updatedAt: now(),
      })
      .where(eq(users.id, input.userId))
      .returning();
    return rows[0] ?? null;
  }

  // --- PortfolioRepo ------------------------------------------------------

  async getById(id: string) {
    const rows = await this.db
      .select()
      .from(portfolios)
      .where(eq(portfolios.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async getBySlug(slug: string) {
    const rows = await this.db
      .select()
      .from(portfolios)
      .where(eq(portfolios.slug, slug))
      .limit(1);
    return rows[0] ?? null;
  }

  async getByUserId(userId: string) {
    const rows = await this.db
      .select()
      .from(portfolios)
      .where(eq(portfolios.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  }

  async slugExists(slug: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: portfolios.id })
      .from(portfolios)
      .where(eq(portfolios.slug, slug))
      .limit(1);
    return rows.length > 0;
  }

  async createPortfolio(input: CreatePortfolioInput) {
    const ts = now();
    await this.db.insert(portfolios).values({
      id: input.id,
      userId: input.userId,
      slug: input.slug,
      themeId: input.draftJson.theme.id,
      draftJson: input.draftJson,
      isPublished: false,
      createdAt: ts,
      updatedAt: ts,
    });
    const row = await this.getById(input.id);
    if (!row) throw new Error(`Failed to create portfolio ${input.id}`);
    return row;
  }

  async updateDraftByUserId(
    userId: string,
    draftJson: CreatePortfolioInput["draftJson"],
    slug?: string,
  ) {
    const rows = await this.db
      .update(portfolios)
      .set({
        draftJson,
        themeId: draftJson.theme.id,
        ...(slug ? { slug } : {}),
        updatedAt: now(),
      })
      .where(eq(portfolios.userId, userId))
      .returning();
    return rows[0] ?? null;
  }

  async publishByUserId(
    userId: string,
    publishedJson: CreatePortfolioInput["draftJson"],
  ) {
    const ts = now();
    const rows = await this.db
      .update(portfolios)
      .set({
        publishedJson,
        themeId: publishedJson.theme.id,
        isPublished: true,
        publishedAt: ts,
        updatedAt: ts,
      })
      .where(eq(portfolios.userId, userId))
      .returning();
    return rows[0] ?? null;
  }

  async updatePublishedJsonByUserId(
    userId: string,
    publishedJson: CreatePortfolioInput["draftJson"],
  ) {
    const rows = await this.db
      .update(portfolios)
      .set({
        publishedJson,
        themeId: publishedJson.theme.id,
        updatedAt: now(),
      })
      .where(eq(portfolios.userId, userId))
      .returning();
    return rows[0] ?? null;
  }

  async unpublishByUserId(userId: string) {
    const rows = await this.db
      .update(portfolios)
      .set({
        isPublished: false,
        publishedAt: null,
        updatedAt: now(),
      })
      .where(eq(portfolios.userId, userId))
      .returning();
    return rows[0] ?? null;
  }
}

/** Alias: this adapter is the D1 UserRepo (and PortfolioRepo) implementation. */
export { D1PortfolioRepo as D1UserRepo };
