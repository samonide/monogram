import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "../db/schema";
import { D1AuthRepo } from "../repos/d1-auth-repo";
import { resolveSessionUser, type AuthUser } from "./auth-service";
import { readSessionToken } from "./session";

/**
 * Resolve the signed-in user from the request cookie against D1.
 * Returns null when the DB binding or cookie is missing, or on any DB error,
 * so callers can fail closed without crashing public routes.
 */
export async function resolveSessionUserFromEnv(
  request: Request,
  env: Partial<Env> | undefined,
): Promise<AuthUser | null> {
  if (!env?.DB) return null;
  const token = readSessionToken(request);
  if (!token) return null;
  try {
    const db = drizzle(env.DB as D1Database) as unknown as DrizzleD1Database<typeof schema>;
    return await resolveSessionUser({ repo: new D1AuthRepo(db) }, token);
  } catch {
    return null;
  }
}
