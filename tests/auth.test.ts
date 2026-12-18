import { describe, expect, it } from "vitest";
import {
  signInUser,
  signOutUser,
  signUpUser,
  resolveSessionUser,
  type AuthRepo,
  type AuthSessionRecord,
  type AuthUserRecord,
} from "../src/lib/auth/auth-service";
import { hashPassword, verifyPassword } from "../src/lib/auth/password";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  buildClearSessionCookie,
  buildSessionCookie,
  createSessionToken,
  hashSessionToken,
  readSessionToken,
} from "../src/lib/auth/session";

class MemoryAuthRepo implements AuthRepo {
  users = new Map<string, AuthUserRecord>();
  sessions = new Map<string, AuthSessionRecord>();

  async findUserByEmail(email: string): Promise<AuthUserRecord | null> {
    for (const user of this.users.values()) {
      if (user.email === email) return user;
    }
    return null;
  }

  async findUserById(id: string): Promise<AuthUserRecord | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: AuthUserRecord): Promise<AuthUserRecord> {
    this.users.set(input.id, input);
    return input;
  }

  async createSession(input: AuthSessionRecord): Promise<void> {
    this.sessions.set(input.tokenHash, input);
  }

  async findSession(tokenHash: string): Promise<AuthSessionRecord | null> {
    return this.sessions.get(tokenHash) ?? null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }
}

function makeDeps(repo = new MemoryAuthRepo()) {
  const now = new Date("2026-01-01T00:00:00.000Z");
  return {
    repo,
    now,
    deps: {
      repo,
      now: () => now,
      createId: () => "user_1",
    },
  };
}

describe("password hashing", () => {
  it("verifies the correct password and rejects a wrong one", async () => {
    const hash = await hashPassword("securepassword123");
    expect(hash).toMatch(/^pbkdf2-sha256\$/);
    expect(hash).not.toContain("securepassword123");
    expect(await verifyPassword("securepassword123", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
    expect(await verifyPassword("securepassword123", "not-a-hash")).toBe(false);
  });

  it("salts each hash so the same password produces different output", async () => {
    const first = await hashPassword("securepassword123");
    const second = await hashPassword("securepassword123");
    expect(first).not.toBe(second);
  });
});

describe("session tokens and cookies", () => {
  it("creates random tokens and hashes them deterministically", async () => {
    const first = createSessionToken();
    const second = createSessionToken();
    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThan(30);
    expect(await hashSessionToken(first)).toBe(await hashSessionToken(first));
    expect(await hashSessionToken(first)).not.toBe(first);
  });

  it("reads the session cookie from a request and emits secure HttpOnly attributes", () => {
    const token = createSessionToken();
    const request = new Request("https://monogram-cv.pages.dev/dashboard", {
      headers: { cookie: `theme=dark; ${SESSION_COOKIE_NAME}=${token}` },
    });
    expect(readSessionToken(request)).toBe(token);

    const cookie = buildSessionCookie(token, { secure: true });
    expect(cookie).toContain(`${SESSION_COOKIE_NAME}=${token}`);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain(`Max-Age=${SESSION_TTL_SECONDS}`);

    const clear = buildClearSessionCookie({ secure: true });
    expect(clear).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(clear).toContain("Max-Age=0");
  });
});

describe("auth service", () => {
  it("signs up with a normalized email, hashed password, and usable session", async () => {
    const { repo, now, deps } = makeDeps();
    const outcome = await signUpUser(deps, {
      fullName: "  Dr. Maya Chen  ",
      email: "  Maya.Chen@Clinic.org  ",
      password: "securepassword123",
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    const user = await repo.findUserByEmail("maya.chen@clinic.org");
    expect(user?.name).toBe("Dr. Maya Chen");
    expect(user?.passwordHash).not.toContain("securepassword123");
    expect(outcome.user.role).toBe("user");

    const resolved = await resolveSessionUser(
      { repo, now: () => new Date(now.getTime() + 60_000) },
      outcome.token,
    );
    expect(resolved?.email).toBe("maya.chen@clinic.org");
  });

  it("carries the persisted admin role into resolved sessions", async () => {
    const { repo, now, deps } = makeDeps();
    const outcome = await signUpUser(deps, {
      fullName: "Maya Chen",
      email: "maya@example.com",
      password: "securepassword123",
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const user = await repo.findUserByEmail("maya@example.com");
    expect(user).toBeDefined();
    if (user) user.role = "admin";

    const resolved = await resolveSessionUser(
      { repo, now: () => new Date(now.getTime() + 60_000) },
      outcome.token,
    );
    expect(resolved?.role).toBe("admin");
  });

  it("rejects a duplicate email on sign-up", async () => {
    const { deps } = makeDeps();
    const first = await signUpUser(deps, {
      fullName: "Maya Chen",
      email: "maya@example.com",
      password: "securepassword123",
    });
    expect(first.ok).toBe(true);

    const duplicate = await signUpUser(deps, {
      fullName: "Someone Else",
      email: "MAYA@example.com",
      password: "anotherpassword",
    });
    expect(duplicate).toMatchObject({
      ok: false,
      status: 409,
      code: "EMAIL_TAKEN",
      errors: { email: "An account with that email already exists." },
    });
  });

  it("returns field errors for invalid sign-up input", async () => {
    const { deps } = makeDeps();
    const outcome = await signUpUser(deps, {
      fullName: "",
      email: "bad-email",
      password: "123",
    });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.status).toBe(400);
    expect(outcome.errors?.fullName).toBeDefined();
    expect(outcome.errors?.email).toBeDefined();
    expect(outcome.errors?.password).toBeDefined();
  });

  it("signs in with correct credentials and rejects bad ones with the same generic error", async () => {
    const { repo, now, deps } = makeDeps();
    await signUpUser(deps, {
      fullName: "Maya Chen",
      email: "maya@example.com",
      password: "securepassword123",
    });

    const ok = await signInUser(deps, {
      email: "MAYA@example.com",
      password: "securepassword123",
    });
    expect(ok.ok).toBe(true);

    const wrong = await signInUser(deps, {
      email: "maya@example.com",
      password: "wrong-password",
    });
    const unknown = await signInUser(deps, {
      email: "nobody@example.com",
      password: "securepassword123",
    });
    for (const outcome of [wrong, unknown]) {
      expect(outcome).toMatchObject({
        ok: false,
        status: 401,
        code: "INVALID_CREDENTIALS",
        error: "Incorrect email or password.",
      });
    }
    expect(now).toBeInstanceOf(Date);
    expect(repo).toBeInstanceOf(MemoryAuthRepo);
  });

  it("rejects an expired session and deletes it on sign-out", async () => {
    const { repo, now, deps } = makeDeps();
    const created = await signUpUser(deps, {
      fullName: "Maya Chen",
      email: "maya@example.com",
      password: "securepassword123",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const live = await resolveSessionUser({ repo, now: () => now }, created.token);
    expect(live?.id).toBe("user_1");

    const expired = await resolveSessionUser(
      { repo, now: () => new Date(now.getTime() + SESSION_TTL_SECONDS * 1000 + 1) },
      created.token,
    );
    expect(expired).toBeNull();

    const signedIn = await signInUser(deps, {
      email: "maya@example.com",
      password: "securepassword123",
    });
    expect(signedIn.ok).toBe(true);
    if (!signedIn.ok) return;
    await signOutUser({ repo }, signedIn.token);
    expect(await resolveSessionUser({ repo, now: () => now }, signedIn.token)).toBeNull();
  });
});
