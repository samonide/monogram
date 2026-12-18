import { eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type {
  AuthRepo,
  AuthSessionRecord,
  AuthUserRecord,
} from "../auth/auth-service";
import * as schema from "../db/schema";

type Db = DrizzleD1Database<typeof schema>;

function toAuthUser(row: schema.UserRecord): AuthUserRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.passwordHash,
    role: row.role,
  };
}

/** D1 implementation of the auth repository (users + sessions). */
export class D1AuthRepo implements AuthRepo {
  constructor(private readonly db: Db) {}

  async findUserByEmail(email: string): Promise<AuthUserRecord | null> {
    const [row] = await this.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);
    return row ? toAuthUser(row) : null;
  }

  async findUserById(id: string): Promise<AuthUserRecord | null> {
    const [row] = await this.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, id))
      .limit(1);
    return row ? toAuthUser(row) : null;
  }

  async createUser(input: AuthUserRecord): Promise<AuthUserRecord> {
    const now = new Date();
    const [row] = await this.db
      .insert(schema.users)
      .values({
        id: input.id,
        name: input.name,
        email: input.email,
        passwordHash: input.passwordHash,
        role: input.role ?? "user",
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!row) throw new Error("Failed to create user");
    return toAuthUser(row);
  }

  async createSession(input: AuthSessionRecord): Promise<void> {
    await this.db.insert(schema.sessions).values({
      tokenHash: input.tokenHash,
      userId: input.userId,
      expiresAt: input.expiresAt,
      createdAt: input.createdAt,
    });
  }

  async findSession(tokenHash: string): Promise<AuthSessionRecord | null> {
    const [row] = await this.db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.tokenHash, tokenHash))
      .limit(1);
    if (!row) return null;
    return {
      tokenHash: row.tokenHash,
      userId: row.userId,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
    };
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, tokenHash));
  }
}
