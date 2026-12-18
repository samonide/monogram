import { normalizeEmail } from "./credentials";

export type AuthRateLimitScope = "sign-in-email" | "sign-in-ip" | "sign-up-ip";

export interface AuthRateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface AuthRateLimiter {
  hit(scope: AuthRateLimitScope, key: string): Promise<AuthRateLimitResult>;
  reset(scope: AuthRateLimitScope, key: string): Promise<void>;
}

export const AUTH_RATE_LIMITS: Readonly<Record<AuthRateLimitScope, { limit: number; windowSeconds: number }>> = {
  "sign-in-email": { limit: 10, windowSeconds: 15 * 60 },
  "sign-in-ip": { limit: 50, windowSeconds: 15 * 60 },
  "sign-up-ip": { limit: 10, windowSeconds: 60 * 60 },
};

interface KvLike {
  get(key: string): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

function storageKey(scope: AuthRateLimitScope, key: string): string {
  return `ratelimit:auth:${scope}:${key}`;
}

function windowResult(
  count: number,
  start: number,
  limit: number,
  windowMs: number,
  now: number,
): AuthRateLimitResult {
  if (count < limit) return { allowed: true, retryAfterSeconds: 0 };
  return {
    allowed: false,
    retryAfterSeconds: Math.max(1, Math.ceil((start + windowMs - now) / 1000)),
  };
}

/** KV-backed fixed-window counters. Small abuse limits tolerate eventual consistency. */
export class KvAuthRateLimiter implements AuthRateLimiter {
  constructor(
    private readonly kv: KvLike,
    private readonly now: () => number = Date.now,
  ) {}

  async hit(scope: AuthRateLimitScope, key: string): Promise<AuthRateLimitResult> {
    const { limit, windowSeconds } = AUTH_RATE_LIMITS[scope];
    const windowMs = windowSeconds * 1000;
    const now = this.now();
    let start = now;
    let count = 0;

    try {
      const raw = await this.kv.get(storageKey(scope, key));
      if (typeof raw === "string" && raw.includes(":")) {
        const [startRaw, countRaw] = raw.split(":");
        const parsedStart = Number(startRaw);
        const parsedCount = Number(countRaw);
        if (Number.isFinite(parsedStart) && Number.isFinite(parsedCount) && now - parsedStart < windowMs) {
          start = parsedStart;
          count = parsedCount;
        }
      }
    } catch (error) {
      console.error("Auth rate limiter unavailable", error);
      return { allowed: true, retryAfterSeconds: 0 };
    }

    const result = windowResult(count, start, limit, windowMs, now);
    if (!result.allowed) return result;

    try {
      await this.kv.put(storageKey(scope, key), `${start}:${count + 1}`, {
        expirationTtl: Math.max(60, windowSeconds),
      });
    } catch (error) {
      console.error("Auth rate limiter write failed", error);
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }

  async reset(scope: AuthRateLimitScope, key: string): Promise<void> {
    try {
      await this.kv.delete(storageKey(scope, key));
    } catch (error) {
      console.error("Auth rate limiter reset failed", error);
    }
  }
}

export class MemoryAuthRateLimiter implements AuthRateLimiter {
  private readonly buckets = new Map<string, { start: number; count: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  async hit(scope: AuthRateLimitScope, key: string): Promise<AuthRateLimitResult> {
    const { limit, windowSeconds } = AUTH_RATE_LIMITS[scope];
    const windowMs = windowSeconds * 1000;
    const now = this.now();
    const storage = storageKey(scope, key);
    const existing = this.buckets.get(storage);
    if (!existing || now - existing.start >= windowMs) {
      this.buckets.set(storage, { start: now, count: 1 });
      return { allowed: true, retryAfterSeconds: 0 };
    }
    if (existing.count >= limit) return windowResult(existing.count, existing.start, limit, windowMs, now);
    existing.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  async reset(scope: AuthRateLimitScope, key: string): Promise<void> {
    this.buckets.delete(storageKey(scope, key));
  }
}

export function createAuthRateLimiter(kv: KvLike | null | undefined): AuthRateLimiter {
  return kv ? new KvAuthRateLimiter(kv) : new MemoryAuthRateLimiter();
}

/** Cloudflare overwrites this header; the forwarding fallback is for local runs. */
export function authClientIp(request: Request): string {
  const direct = request.headers.get("cf-connecting-ip")?.trim();
  if (direct) return direct;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

export function signInEmailKey(ip: string, email: string): string {
  return `${ip}:${normalizeEmail(email)}`;
}

/** Reserve one sign-in attempt against both the account/IP and IP buckets. */
export async function takeSignInAttempt(
  limiter: AuthRateLimiter,
  ip: string,
  email: string,
): Promise<AuthRateLimitResult> {
  const emailResult = await limiter.hit("sign-in-email", signInEmailKey(ip, email));
  if (!emailResult.allowed) return emailResult;
  return limiter.hit("sign-in-ip", ip);
}

export async function clearSignInEmailAttempt(
  limiter: AuthRateLimiter,
  ip: string,
  email: string,
): Promise<void> {
  await limiter.reset("sign-in-email", signInEmailKey(ip, email));
}

export function rateLimitResponse(result: AuthRateLimitResult): Response {
  return Response.json(
    {
      ok: false,
      error: "Too many attempts. Please try again later.",
      code: "RATE_LIMITED",
    },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(result.retryAfterSeconds),
      },
    },
  );
}
