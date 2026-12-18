import type { AuthUser } from "./auth-service";

/** App-plane admin authorization. Fail closed when role is absent or unknown. */
export function isAdminUser(user: Pick<AuthUser, "role"> | null | undefined): boolean {
  return user?.role === "admin";
}
