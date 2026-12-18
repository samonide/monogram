import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "../db/schema";
import { isBillingConfigured, getAppHost } from "../api/runtime";
import { D1AdminRepo } from "../repos/d1-admin-repo";
import { buildAdminDashboard, type AdminDashboardData } from "./dashboard";

/** Load the owner console straight from D1. Returns null when D1 is missing. */
export async function loadAdminDashboard(
  env: Partial<Env> | undefined,
  now: Date = new Date(),
): Promise<AdminDashboardData | null> {
  if (!env?.DB) return null;
  const db = drizzle(env.DB as D1Database) as unknown as DrizzleD1Database<typeof schema>;
  const snapshot = await new D1AdminRepo(db).snapshot();
  return buildAdminDashboard(snapshot, {
    now,
    billingConfigured: isBillingConfigured(env),
    appHost: getAppHost(env),
  });
}
