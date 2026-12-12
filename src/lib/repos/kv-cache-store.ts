import { normalizeHost } from "../routing/host";
import type {
  CacheEntry,
  CacheStore,
  PublishedSitePayload,
} from "./types";

/** Workers KV doubles as the edge read-through cache (DESIGN.md §3). */
export const TOMBSTONE_TTL_SECONDS = 60;

function isCacheEntry(value: unknown): value is CacheEntry {
  if (typeof value !== "object" || value === null) return false;
  const status = (value as { status?: unknown }).status;
  return status === "published" || status === "tombstone";
}

/**
 * KV-backed CacheStore. Keys are `host:<hostname>`; values are
 * structured JSON (`PublishedSitePayload` or a tombstone), never HTML,
 * so theme deploys take effect instantly without re-publishing.
 */
export class KvCacheStore implements CacheStore {
  constructor(private readonly kv: KVNamespace) {}

  static keyFor(hostname: string): string {
    return `host:${normalizeHost(hostname)}`;
  }

  async get(hostname: string): Promise<CacheEntry | null> {
    try {
      const raw = await this.kv.get(KvCacheStore.keyFor(hostname), "json");
      if (!isCacheEntry(raw)) return null;
      if (raw.status === "published" && !raw.profile) return null;
      return raw;
    } catch {
      // A corrupt/unreadable entry is a miss — the resolver falls to D1
      // and backfills, self-healing the key.
      return null;
    }
  }

  async putPublished(
    hostname: string,
    payload: PublishedSitePayload,
  ): Promise<void> {
    await this.kv.put(
      KvCacheStore.keyFor(hostname),
      JSON.stringify({ ...payload, hostname: normalizeHost(hostname) }),
    );
  }

  async putTombstone(hostname: string, ttlSeconds = TOMBSTONE_TTL_SECONDS): Promise<void> {
    const host = normalizeHost(hostname);
    await this.kv.put(
      KvCacheStore.keyFor(host),
      JSON.stringify({ status: "tombstone", hostname: host } satisfies CacheEntry),
      // KV minimum TTL is 60s; never request less.
      { expirationTtl: Math.max(TOMBSTONE_TTL_SECONDS, Math.floor(ttlSeconds)) },
    );
  }

  async delete(hostname: string): Promise<void> {
    await this.kv.delete(KvCacheStore.keyFor(hostname));
  }
}
