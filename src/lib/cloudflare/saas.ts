import type { DomainSslStatus, DomainStatus } from "../db/schema";

/**
 * Cloudflare for SaaS Custom Hostnames client (DESIGN.md §2/§7).
 *
 * One proxied `fallback.<appHost>` hostname acts as the SaaS fallback
 * origin bound to the Worker; each Pro user's domain is registered as
 * a Custom Hostname on the zone with automatic DCV + DV TLS
 * (`ssl: { method: "http", type: "dv", settings: { min_tls_version: "1.2" } }`).
 *
 * Raw Cloudflare statuses are mapped cleanly onto the D1 enums:
 * anything not explicitly `active`/`pending` becomes `error`, and the
 * `verification_errors` / `ssl.validation_errors` lists are flattened
 * into a single readable `lastError`.
 */

export interface CloudflareCustomHostname {
  /** Cloudflare Custom Hostname UUID (null when Cloudflare omitted it). */
  id: string | null;
  hostname: string | null;
  status: DomainStatus;
  sslStatus: DomainSslStatus;
  /** Flattened verification/validation errors, or null when clean. */
  lastError: string | null;
  raw: unknown;
}

export interface CloudflareSaasClient {
  createCustomHostname(
    hostname: string | { hostname: string },
  ): Promise<CloudflareCustomHostname>;
  getCustomHostname(idOrHostname: string): Promise<CloudflareCustomHostname>;
  deleteCustomHostname(idOrHostname: string): Promise<void>;
}

export type CloudflareFetchFn = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface CloudflareSaasClientOptions {
  apiToken: string;
  zoneId: string;
  fetchFn?: CloudflareFetchFn;
  /** Override for tests; defaults to the Cloudflare v4 API root. */
  baseUrl?: string;
}

export class CloudflareApiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "CloudflareApiError";
    this.status = status;
  }
}

/** True when an error represents a Cloudflare 404 (already gone). */
export function isCloudflareNotFound(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const status = (error as { status?: unknown }).status;
  if (status === 404) return true;
  const message = error instanceof Error ? error.message : "";
  return /\b404\b/.test(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mapStatus(value: unknown): DomainStatus {
  if (value === "active") return "active";
  if (value === "pending") return "pending";
  if (value === "verifying") return "pending";
  return "error";
}

function mapSslStatus(value: unknown): DomainSslStatus {
  if (value === "active") return "active";
  if (value === "pending") return "pending";
  return "error";
}

function flattenErrors(...lists: unknown[]): string | null {
  const messages: string[] = [];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      if (typeof entry === "string" && entry.trim()) {
        messages.push(entry.trim());
      } else if (isRecord(entry)) {
        const message = entry.message ?? entry.error ?? entry.code;
        if (typeof message === "string" && message.trim()) messages.push(message.trim());
      }
    }
  }
  return messages.length > 0 ? messages.join("; ") : null;
}

/**
 * Map a raw Cloudflare Custom Hostname object (or a full v4 envelope)
 * onto `{ id, hostname, status, sslStatus, lastError }`.
 * Unknown/absent statuses degrade to `error` (SSL) or `pending`
 * (hostname, when no status was reported at all).
 */
export function mapCloudflareCustomHostname(raw: unknown): CloudflareCustomHostname {
  const result: Record<string, unknown> = isRecord(raw)
    ? isRecord(raw.result)
      ? raw.result
      : raw
    : {};

  const ssl: Record<string, unknown> = isRecord(result.ssl) ? result.ssl : {};

  const lastError = flattenErrors(
    result.verification_errors,
    ssl.validation_errors,
    result.errors,
  );

  return {
    id: typeof result.id === "string" ? result.id : null,
    hostname: typeof result.hostname === "string" ? result.hostname : null,
    status: result.status === undefined ? "pending" : mapStatus(result.status),
    sslStatus: ssl.status === undefined ? "pending" : mapSslStatus(ssl.status),
    lastError,
    raw,
  };
}

const DEFAULT_BASE_URL = "https://api.cloudflare.com/client/v4";

export function createCloudflareSaasClient(
  options: CloudflareSaasClientOptions,
): CloudflareSaasClient {
  const apiToken = options.apiToken?.trim();
  const zoneId = options.zoneId?.trim();
  if (!apiToken || !zoneId) {
    throw new Error("Cloudflare API token and zone ID are required");
  }
  const fetchFn: CloudflareFetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const zoneBase = `${baseUrl}/zones/${encodeURIComponent(zoneId)}/custom_hostnames`;

  async function request(
    url: string,
    init: RequestInit,
  ): Promise<Record<string, unknown>> {
    const response = await fetchFn(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
        ...(init.headers as Record<string, string> | undefined),
      },
    });

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    const envelope = isRecord(payload) ? payload : {};
    const success = envelope.success !== false && response.ok;
    if (!success) {
      const cfErrors = flattenErrors(envelope.errors);
      const status = response.status || undefined;
      throw new CloudflareApiError(
        cfErrors ?? `Cloudflare API request failed (HTTP ${response.status})`,
        status,
      );
    }
    return envelope;
  }

  return {
    async createCustomHostname(hostnameOrInput) {
      const hostname =
        typeof hostnameOrInput === "string"
          ? hostnameOrInput
          : hostnameOrInput.hostname;
      const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
      const envelope = await request(zoneBase, {
        method: "POST",
        body: JSON.stringify({
          hostname: normalized,
          ssl: {
            method: "http",
            type: "dv",
            settings: { min_tls_version: "1.2" },
          },
        }),
      });
      const mapped = mapCloudflareCustomHostname(envelope);
      return mapped.hostname ? mapped : { ...mapped, hostname: normalized };
    },

    async getCustomHostname(idOrHostname) {
      const envelope = await request(
        `${zoneBase}/${encodeURIComponent(idOrHostname)}`,
        { method: "GET" },
      );
      return mapCloudflareCustomHostname(envelope);
    },

    async deleteCustomHostname(idOrHostname) {
      await request(`${zoneBase}/${encodeURIComponent(idOrHostname)}`, {
        method: "DELETE",
      });
    },
  };
}
