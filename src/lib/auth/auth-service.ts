import {
  normalizeEmail,
  validateAccountSignup,
  validateLoginForm,
  type AccountLoginInput,
  type AccountSignupInput,
} from "./credentials";
import { hashPassword, verifyPassword } from "./password";
import { SESSION_TTL_SECONDS, createSessionToken, hashSessionToken } from "./session";
import type { UserRole } from "../db/schema";

export interface AuthUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role?: UserRole;
}

export interface AuthSessionRecord {
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface AuthRepo {
  findUserByEmail(email: string): Promise<AuthUserRecord | null>;
  findUserById(id: string): Promise<AuthUserRecord | null>;
  createUser(input: AuthUserRecord): Promise<AuthUserRecord>;
  createSession(input: AuthSessionRecord): Promise<void>;
  findSession(tokenHash: string): Promise<AuthSessionRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role?: UserRole;
}

export interface AuthServiceDeps {
  repo: AuthRepo;
  now?: () => Date;
  createId?: () => string;
  hashPassword?: (password: string) => Promise<string>;
  verifyPassword?: (password: string, stored: string) => Promise<boolean>;
}

export interface AuthFailure {
  ok: false;
  status: number;
  code: string;
  error: string;
  errors?: Partial<Record<"fullName" | "email" | "password", string>>;
}

export type AuthOutcome =
  | { ok: true; user: AuthUser; token: string; expiresAt: Date }
  | AuthFailure;

function publicUser(user: AuthUserRecord): AuthUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role ?? "user" };
}

// A real PBKDF2 hash of a random throwaway password. Unknown emails verify
// against this so they take the same time as a wrong password.
const DUMMY_PASSWORD_HASH =
  "pbkdf2-sha25600000$XYaphzH/bXz6DrJlL5xK+A==$8yFkI48Q5pKUYIzJqs22+nMZLBtGejFmEskLnMBr6J4=";

function nowOf(deps: AuthServiceDeps): Date {
  return deps.now?.() ?? new Date();
}

function invalidCredentials(): AuthFailure {
  return {
    ok: false,
    status: 401,
    code: "INVALID_CREDENTIALS",
    error: "Incorrect email or password.",
  };
}

function emailTaken(): AuthFailure {
  return {
    ok: false,
    status: 409,
    code: "EMAIL_TAKEN",
    error: "An account with that email already exists.",
    errors: { email: "An account with that email already exists." },
  };
}

async function issueSession(
  deps: AuthServiceDeps,
  userId: string,
): Promise<{ token: string; expiresAt: Date }> {
  const token = createSessionToken();
  const tokenHash = await hashSessionToken(token);
  const now = nowOf(deps);
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);
  await deps.repo.createSession({ tokenHash, userId, createdAt: now, expiresAt });
  return { token, expiresAt };
}

export async function signUpUser(
  deps: AuthServiceDeps,
  input: AccountSignupInput,
): Promise<AuthOutcome> {
  const validation = validateAccountSignup(input);
  if (!validation.valid) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_INPUT",
      error: "Check the highlighted fields.",
      errors: validation.errors,
    };
  }

  const email = normalizeEmail(input.email);
  if (await deps.repo.findUserByEmail(email)) return emailTaken();

  const passwordHash = await (deps.hashPassword ?? hashPassword)(input.password);
  let user: AuthUserRecord;
  try {
    user = await deps.repo.createUser({
      id: deps.createId?.() ?? crypto.randomUUID(),
      name: input.fullName.trim(),
      email,
      passwordHash,
    });
  } catch (error) {
    if (await deps.repo.findUserByEmail(email)) return emailTaken();
    throw error;
  }

  const session = await issueSession(deps, user.id);
  return { ok: true, user: publicUser(user), token: session.token, expiresAt: session.expiresAt };
}

export async function signInUser(
  deps: AuthServiceDeps,
  input: AccountLoginInput,
): Promise<AuthOutcome> {
  const validation = validateLoginForm(input);
  if (!validation.valid) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_INPUT",
      error: "Check the highlighted fields.",
      errors: validation.errors,
    };
  }

  const email = normalizeEmail(input.email);
  const user = await deps.repo.findUserByEmail(email);
  const verifier = deps.verifyPassword ?? verifyPassword;
  const valid = user
    ? await verifier(input.password, user.passwordHash)
    : await verifier(input.password, DUMMY_PASSWORD_HASH);
  if (!user || !valid) return invalidCredentials();

  const session = await issueSession(deps, user.id);
  return { ok: true, user: publicUser(user), token: session.token, expiresAt: session.expiresAt };
}

export async function resolveSessionUser(
  deps: Pick<AuthServiceDeps, "repo" | "now">,
  token: string | null | undefined,
): Promise<AuthUser | null> {
  if (!token) return null;
  const tokenHash = await hashSessionToken(token);
  const session = await deps.repo.findSession(tokenHash);
  if (!session) return null;
  const now = nowOf(deps);
  if (session.expiresAt.getTime() <= now.getTime()) {
    await deps.repo.deleteSession(tokenHash);
    return null;
  }
  const user = await deps.repo.findUserById(session.userId);
  return user ? publicUser(user) : null;
}

export async function signOutUser(
  deps: Pick<AuthServiceDeps, "repo">,
  token: string | null | undefined,
): Promise<void> {
  if (!token) return;
  await deps.repo.deleteSession(await hashSessionToken(token));
}
