import type {
  InquiryDraftStore,
  InquiryRateLimitResult,
  InquiryRateLimiter,
  InquiryDraft,
} from "./inquiry-service";
import { INQUIRY_DRAFT_TTL_SECONDS, INQUIRY_RATE_LIMIT, INQUIRY_RATE_WINDOW_SECONDS } from "./inquiry-service";

interface KvLike {
  get(key: string, type?: "text" | "json"): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

/** KV counter; non-atomic by design (read-modify-write is fine for small abuse limits). */
export class KvInquiryRateLimiter implements InquiryRateLimiter {
  constructor(
    private readonly kv: KvLike,
    private readonly limit = INQUIRY_RATE_LIMIT,
    private readonly windowSeconds = INQUIRY_RATE_WINDOW_SECONDS,
    private readonly now: () => number = Date.now,
  ) {}

  async hit(key: string): Promise<InquiryRateLimitResult> {
    const storageKey = `ratelimit:inquiry:${key}`;
    const raw = (await this.kv.get(storageKey)) as string | null;
    const ts = this.now();
    const windowMs = this.windowSeconds * 1000;
    let count = 0;
    let windowStart = ts;
    if (typeof raw === "string" && raw.includes(":")) {
      const [startRaw, countRaw] = raw.split(":");
      const start = Number(startRaw);
      const parsed = Number(countRaw);
      if (Number.isFinite(start) && Number.isFinite(parsed) && ts - start < windowMs) {
        windowStart = start;
        count = parsed;
      }
    }
    if (count >= this.limit) {
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((windowStart + windowMs - ts) / 1000)) };
    }
    try {
      await this.kv.put(storageKey, `${windowStart}:${count + 1}`, {
        expirationTtl: Math.max(60, this.windowSeconds),
      });
    } catch {
      // Fail open if KV write fails; validation/honeypot still apply.
      return { allowed: true };
    }
    return { allowed: true };
  }
}

export class KvInquiryDraftStore implements InquiryDraftStore {
  constructor(private readonly kv: KvLike) {}

  async put(token: string, draft: { values: InquiryDraft; field: string | null; message: string }): Promise<void> {
    await this.kv.put(`inquiry-draft:${token}`, JSON.stringify(draft), {
      expirationTtl: INQUIRY_DRAFT_TTL_SECONDS,
    });
  }

  async take(token: string): Promise<{ values: InquiryDraft; field: string | null; message: string } | null> {
    const raw = await this.kv.get(`inquiry-draft:${token}`);
    if (typeof raw !== "string") return null;
    try {
      return JSON.parse(raw) as { values: InquiryDraft; field: string | null; message: string };
    } catch {
      return null;
    }
  }
}

export class MemoryInquiryRateLimiter implements InquiryRateLimiter {
  private readonly counts = new Map<string, { start: number; count: number }>();
  constructor(
    private readonly limit = INQUIRY_RATE_LIMIT,
    private readonly windowSeconds = INQUIRY_RATE_WINDOW_SECONDS,
    private readonly now: () => number = Date.now,
  ) {}
  async hit(key: string): Promise<InquiryRateLimitResult> {
    const ts = this.now();
    const windowMs = this.windowSeconds * 1000;
    const existing = this.counts.get(key);
    if (!existing || ts - existing.start >= windowMs) {
      this.counts.set(key, { start: ts, count: 1 });
      return { allowed: true };
    }
    existing.count += 1;
    if (existing.count > this.limit) {
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((existing.start + windowMs - ts) / 1000)) };
    }
    return { allowed: true };
  }
}
