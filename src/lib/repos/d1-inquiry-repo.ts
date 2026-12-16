import { and, desc, eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { inquiries, type InquiryRecord, type InquiryStatus } from "../db/schema";
import type * as schema from "../db/schema";

type Db = DrizzleD1Database<typeof schema>;

function now(): Date {
  return new Date();
}

export class D1InquiryRepo {
  constructor(private readonly db: Db) {}

  async createInquiry(input: {
    id: string;
    portfolioId: string;
    portfolioSlug: string;
    name: string;
    email: string;
    organisation?: string;
    phone?: string;
    topic?: string;
    message: string;
  }): Promise<InquiryRecord> {
    const ts = now();
    await this.db.insert(inquiries).values({
      ...input,
      status: "unread",
      createdAt: ts,
      updatedAt: ts,
    });
    const rows = await this.db
      .select()
      .from(inquiries)
      .where(eq(inquiries.id, input.id))
      .limit(1);
    const row = rows[0];
    if (!row) throw new Error(`Failed to create inquiry ${input.id}`);
    return row;
  }

  async listByPortfolioId(portfolioId: string): Promise<InquiryRecord[]> {
    return this.db
      .select()
      .from(inquiries)
      .where(eq(inquiries.portfolioId, portfolioId))
      .orderBy(desc(inquiries.createdAt));
  }

  async updateStatusForPortfolio(
    portfolioId: string,
    id: string,
    status: InquiryStatus,
  ): Promise<InquiryRecord | null> {
    const rows = await this.db
      .update(inquiries)
      .set({ status, updatedAt: now() })
      .where(and(eq(inquiries.id, id), eq(inquiries.portfolioId, portfolioId)))
      .returning();
    return rows[0] ?? null;
  }

  async deleteForPortfolio(portfolioId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .delete(inquiries)
      .where(and(eq(inquiries.id, id), eq(inquiries.portfolioId, portfolioId)))
      .returning({ id: inquiries.id });
    return rows.length > 0;
  }
}
