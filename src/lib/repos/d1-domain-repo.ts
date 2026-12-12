import { and, eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { domains } from "../db/schema";
import type * as schema from "../db/schema";
import type { DomainStatus } from "../db/schema";
import type { CreateDomainInput, DomainRepo } from "./types";

type Db = DrizzleD1Database<typeof schema>;

/** D1 + Drizzle implementation of DomainRepo (DESIGN.md §6/§7). */
export class D1DomainRepo implements DomainRepo {
  constructor(private readonly db: Db) {}

  async getByHostname(hostname: string) {
    const rows = await this.db
      .select()
      .from(domains)
      .where(eq(domains.hostname, hostname.toLowerCase()))
      .limit(1);
    return rows[0] ?? null;
  }

  async getActiveByHostname(hostname: string) {
    const rows = await this.db
      .select()
      .from(domains)
      .where(
        and(
          eq(domains.hostname, hostname.toLowerCase()),
          eq(domains.status, "active"),
          eq(domains.sslStatus, "active"),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async getByPortfolioId(portfolioId: string) {
    const rows = await this.db
      .select()
      .from(domains)
      .where(eq(domains.portfolioId, portfolioId))
      .limit(1);
    return rows[0] ?? null;
  }

  async createDomain(input: CreateDomainInput) {
    const ts = new Date();
    await this.db.insert(domains).values({
      id: input.id,
      portfolioId: input.portfolioId,
      userId: input.userId,
      hostname: input.hostname.toLowerCase(),
      cfCustomHostnameId: input.cfCustomHostnameId ?? null,
      status: input.status ?? "pending",
      sslStatus: input.sslStatus ?? "pending",
      lastError: input.lastError ?? null,
      createdAt: ts,
      updatedAt: ts,
    });
    const row = await this.getByHostname(input.hostname);
    if (!row) throw new Error(`Failed to create domain ${input.id}`);
    return row;
  }

  async updateStatus(
    id: string,
    update: {
      status?: DomainStatus;
      sslStatus?: "pending" | "active" | "error";
      cfCustomHostnameId?: string | null;
      lastError?: string | null;
    },
  ) {
    const rows = await this.db
      .update(domains)
      .set({ ...update, updatedAt: new Date() })
      .where(eq(domains.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async deleteById(id: string): Promise<void> {
    await this.db.delete(domains).where(eq(domains.id, id));
  }

  async deleteByPortfolioId(portfolioId: string): Promise<void> {
    await this.db.delete(domains).where(eq(domains.portfolioId, portfolioId));
  }
}
