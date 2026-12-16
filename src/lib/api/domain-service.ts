import { nanoid } from "nanoid";
import { syncPublishedPortfolioToCache } from "../cache/tenant-resolver";
import {
  isCloudflareNotFound,
  type CloudflareSaasClient,
} from "../cloudflare/saas";
import type { DomainRecord } from "../db/schema";
import type {
  CacheStore,
  DomainRepo,
  PortfolioRepo,
  UserRepo,
} from "../repos/types";
import { DEFAULT_APP_HOST, isValidExternalDomain } from "../routing/host";
import {
  ensureAuthenticatedUser,
  type AuthenticatedUserInput,
  type ServiceOutcome,
} from "./portfolio-service";

/**
 * Custom-domain service (Phase 5, Cloudflare for SaaS):
 *
 * - `POST /api/domains`        — Pro-only connect: validate FQDN,
 *   register a Cloudflare Custom Hostname, persist a pending D1 row.
 * - `POST /api/domains/verify` — poll Cloudflare, persist mapped
 *   status/sslStatus; only an active+SSL-active domain on a published
 *   portfolio is synced into KV (anything else purges the KV key so a
 *   half-activated domain can never resolve early).
 * - `DELETE /api/domains`      — disconnect (allowed on Free too, so a
 *   downgraded user can detach): purge KV, delete the Cloudflare
 *   Custom Hostname (404-tolerant), delete the D1 row.
 */

export interface DomainServiceDeps {
  userRepo: UserRepo;
  portfolioRepo: PortfolioRepo;
  domainRepo: DomainRepo;
  cache: CacheStore;
  /** Null when Cloudflare credentials (CF_API_TOKEN/CF_ZONE_ID) are unset. */
  saas: CloudflareSaasClient | null;
  appHost?: string;
  createId?: () => string;
}

function appHostOf(deps: DomainServiceDeps): string {
  return deps.appHost?.trim().toLowerCase().replace(/\.$/, "") || DEFAULT_APP_HOST;
}

function errorOutcome(status: number, error: string, extra: Record<string, unknown> = {}): ServiceOutcome {
  return { status, body: { error, ...extra } };
}

function proRequiredOutcome(): ServiceOutcome {
  return errorOutcome(403, "Custom domains require the Pro plan", { code: "PRO_REQUIRED" });
}

function saasUnavailableOutcome(): ServiceOutcome {
  return errorOutcome(503, "Custom domains are not configured", { code: "DOMAIN_NOT_CONFIGURED" });
}

function cloudflareErrorOutcome(error: unknown): ServiceOutcome {
  return errorOutcome(
    502,
    error instanceof Error ? error.message : "Cloudflare request failed",
    { code: "CLOUDFLARE_ERROR" },
  );
}

// ---------------------------------------------------------------------------
// POST /api/domains
// ---------------------------------------------------------------------------

export interface ConnectDomainInput {
  hostname: string;
}

export async function createDomainForUser(
  deps: DomainServiceDeps,
  auth: AuthenticatedUserInput,
  input: ConnectDomainInput,
): Promise<ServiceOutcome> {
  const user = await ensureAuthenticatedUser(deps.userRepo, auth);
  if (user.plan !== "pro") return proRequiredOutcome();

  const portfolio = await deps.portfolioRepo.getByUserId(auth.userId);
  if (!portfolio) return errorOutcome(404, "Portfolio not found", { code: "NOT_FOUND" });

  const appHost = appHostOf(deps);
  const validation = isValidExternalDomain(input.hostname, appHost);
  if (!validation.ok) {
    return errorOutcome(400, validation.error ?? "Invalid domain", { code: "INVALID_DOMAIN" });
  }
  const hostname = validation.hostname;

  const claimed = await deps.domainRepo.getByHostname(hostname);
  if (claimed && claimed.userId !== auth.userId) {
    return errorOutcome(409, "That domain is already connected to another portfolio", {
      code: "DOMAIN_TAKEN",
    });
  }

  const existingForPortfolio = await deps.domainRepo.getByPortfolioId(portfolio.id);
  if (existingForPortfolio) {
    return errorOutcome(409, "This portfolio already has a custom domain connected", {
      code: "DOMAIN_ALREADY_CONNECTED",
    });
  }

  if (!deps.saas) return saasUnavailableOutcome();

  let cfHostname;
  try {
    cfHostname = await deps.saas.createCustomHostname(hostname);
  } catch (error) {
    return cloudflareErrorOutcome(error);
  }

  const domain = await deps.domainRepo.createDomain({
    id: (deps.createId ?? nanoid)(),
    portfolioId: portfolio.id,
    userId: auth.userId,
    hostname,
    cfCustomHostnameId: cfHostname.id ?? null,
    status: cfHostname.status ?? "pending",
    sslStatus: cfHostname.sslStatus ?? "pending",
    lastError: cfHostname.lastError ?? null,
  });

  return {
    status: 201,
    body: { domain, cnameTarget: `fallback.${appHost}` },
  };
}

export const connectDomainForUser = createDomainForUser;

// ---------------------------------------------------------------------------
// POST /api/domains/verify
// ---------------------------------------------------------------------------

export async function verifyDomainForUser(
  deps: DomainServiceDeps,
  auth: AuthenticatedUserInput,
): Promise<ServiceOutcome> {
  const user = await ensureAuthenticatedUser(deps.userRepo, auth);
  if (user.plan !== "pro") return proRequiredOutcome();

  const portfolio = await deps.portfolioRepo.getByUserId(auth.userId);
  if (!portfolio) return errorOutcome(404, "Portfolio not found", { code: "NOT_FOUND" });

  const domain = await deps.domainRepo.getByPortfolioId(portfolio.id);
  if (!domain) return errorOutcome(404, "No custom domain connected", { code: "NOT_FOUND" });

  // A "suspended" domain (Free downgrade) is intentionally NOT rejected
  // here: a Pro user who re-upgrades re-verifies it, and the poll below
  // reactivates it (status/sslStatus overwritten from Cloudflare) when
  // Cloudflare still reports active/active.
  if (!deps.saas) return saasUnavailableOutcome();

  let cfHostname;
  try {
    cfHostname = await deps.saas.getCustomHostname(domain.cfCustomHostnameId ?? domain.hostname);
  } catch (error) {
    return cloudflareErrorOutcome(error);
  }

  const updated: DomainRecord = (await deps.domainRepo.updateStatus(domain.id, {
    status: cfHostname.status,
    sslStatus: cfHostname.sslStatus,
    ...(cfHostname.id ? { cfCustomHostnameId: cfHostname.id } : {}),
    lastError: cfHostname.lastError ?? null,
  })) ?? { ...domain, status: cfHostname.status, sslStatus: cfHostname.sslStatus };

  const active = updated.status === "active" && updated.sslStatus === "active";
  const portfolioPublished = Boolean(portfolio.isPublished);

  if (active && portfolioPublished && portfolio.publishedJson) {
    await syncPublishedPortfolioToCache({
      cache: deps.cache,
      domainRepo: deps.domainRepo,
      userRepo: deps.userRepo,
      appHost: appHostOf(deps),
      portfolio,
    });
  } else if (!active) {
    // Never resolve a half-activated domain: drop any stale KV entry.
    await deps.cache.delete(updated.hostname);
  }

  return {
    status: 200,
    body: { domain: updated, active, portfolioPublished },
  };
}

// ---------------------------------------------------------------------------
// DELETE /api/domains
// ---------------------------------------------------------------------------

export async function deleteDomainForUser(
  deps: DomainServiceDeps,
  auth: AuthenticatedUserInput,
): Promise<ServiceOutcome> {
  if (!auth?.userId) {
    return errorOutcome(401, "Unauthorized", { code: "UNAUTHORIZED" });
  }

  const portfolio = await deps.portfolioRepo.getByUserId(auth.userId);
  if (!portfolio) return errorOutcome(404, "Portfolio not found", { code: "NOT_FOUND" });

  const domain = await deps.domainRepo.getByPortfolioId(portfolio.id);
  if (!domain) return errorOutcome(404, "No custom domain connected", { code: "NOT_FOUND" });

  // KV purge first so the hostname stops resolving immediately.
  await deps.cache.delete(domain.hostname);

  if (deps.saas) {
    try {
      await deps.saas.deleteCustomHostname(domain.cfCustomHostnameId ?? domain.hostname);
    } catch (error) {
      // Tolerate Cloudflare 404 (already deleted there) — and never
      // block a disconnect on a Cloudflare outage: the D1 row + KV
      // purge are what stop traffic, so always proceed to delete.
      if (!isCloudflareNotFound(error)) {
        // Best-effort: swallow so the user can still detach the domain.
      }
    }
  }

  await deps.domainRepo.deleteById(domain.id);

  return { status: 200, body: { domain, deleted: true } };
}

export const disconnectDomainForUser = deleteDomainForUser;
