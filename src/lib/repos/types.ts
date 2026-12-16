import type {
  BillingProvider,
  DomainRecord,
  DomainSslStatus,
  DomainStatus,
  PortfolioRecord,
  SubscriptionStatus,
  UserRecord,
} from "../db/schema";
import type {
  Plan,
  PortfolioSchemaV1,
} from "../schema/portfolio";

/**
 * Thin repository interfaces (DESIGN.md §6). All D1/KV/R2/billing
 * access sits behind these so a future VPS migration only swaps
 * adapters (D1 → better-sqlite3/Postgres, KV → Redis/LRU, R2 → S3).
 */

export type {
  DomainRecord,
  DomainSslStatus,
  DomainStatus,
  PortfolioRecord,
  UserRecord,
} from "../db/schema";
export type { Plan, PortfolioSchemaV1 } from "../schema/portfolio";

// ---------------------------------------------------------------------------
// KV cache payload (structured JSON, never pre-baked HTML — DESIGN.md §3)
// ---------------------------------------------------------------------------

export interface PublishedSitePayload {
  status: "published";
  slug: string;
  hostname: string;
  profile: PortfolioSchemaV1;
  /** ISO timestamp of the publish that produced this payload, if known. */
  publishedAt: string | null;
  /** Server-derived plan (`users.plan`), never client-supplied. */
  plan?: Plan;
  /** Server-derived footer-badge visibility (see tenant-resolver). */
  showBadge?: boolean;
  userId?: string;
  /** Portfolio row id for public inquiry form hidden field. */
  portfolioId?: string;
}

export interface CacheTombstone {
  status: "tombstone";
  hostname: string;
  slug?: string;
}

export type CacheEntry = PublishedSitePayload | CacheTombstone;

// ---------------------------------------------------------------------------
// Repositories
// ---------------------------------------------------------------------------

export interface UpsertUserInput {
  id: string;
  email: string;
  plan?: Plan;
}

export interface UserRepo {
  getUserById(id: string): Promise<UserRecord | null>;
  upsertUser(input: UpsertUserInput): Promise<UserRecord>;
  /** Applies a billing entitlement update (plan + provider sync). */
  updateEntitlements(input: {
    userId: string;
    plan: Plan;
    provider?: BillingProvider | null;
    externalCustomerId?: string | null;
    externalSubscriptionId?: string | null;
    status?: SubscriptionStatus;
    currentPeriodEnd?: Date | null;
  }): Promise<UserRecord | null>;
}

export interface CreatePortfolioInput {
  id: string;
  userId: string;
  slug: string;
  draftJson: PortfolioSchemaV1;
}

export interface PortfolioRepo {
  getById(id: string): Promise<PortfolioRecord | null>;
  getBySlug(slug: string): Promise<PortfolioRecord | null>;
  getByUserId(userId: string): Promise<PortfolioRecord | null>;
  slugExists(slug: string): Promise<boolean>;
  createPortfolio(input: CreatePortfolioInput): Promise<PortfolioRecord>;
  updateDraftByUserId(
    userId: string,
    draftJson: PortfolioSchemaV1,
    slug?: string,
  ): Promise<PortfolioRecord | null>;
  /** Freezes publishedJson + flips is_published on (publish flow). */
  publishByUserId(
    userId: string,
    publishedJson: PortfolioSchemaV1,
  ): Promise<PortfolioRecord | null>;
  /** Flips is_published off (publishedJson is retained for re-publish). */
  unpublishByUserId(userId: string): Promise<PortfolioRecord | null>;
  /**
   * Replace only `publishedJson` (billing downgrade clamping) — updates
   * `publishedJson`, `themeId`, `updatedAt`; `draftJson` untouched.
   * Optional so older fakes/adapters remain valid PortfolioRepos.
   */
  updatePublishedJsonByUserId?(
    userId: string,
    publishedJson: PortfolioSchemaV1,
  ): Promise<PortfolioRecord | null>;
}

export interface CreateDomainInput {
  id: string;
  portfolioId: string;
  userId: string;
  hostname: string;
  cfCustomHostnameId?: string | null;
  /** DomainStatus includes "suspended" (Free-plan pause, Phase 6). */
  status?: DomainStatus;
  sslStatus?: DomainSslStatus;
  lastError?: string | null;
}

export interface DomainRepo {
  getByHostname(hostname: string): Promise<DomainRecord | null>;
  /** Only routeable rows: status = 'active' AND sslStatus = 'active'. */
  getActiveByHostname(hostname: string): Promise<DomainRecord | null>;
  getByPortfolioId(portfolioId: string): Promise<DomainRecord | null>;
  createDomain(input: CreateDomainInput): Promise<DomainRecord>;
  updateStatus(
    id: string,
    update: {
      /** DomainStatus includes "suspended" (Free-plan pause, Phase 6). */
      status?: DomainStatus;
      sslStatus?: DomainSslStatus;
      cfCustomHostnameId?: string | null;
      lastError?: string | null;
    },
  ): Promise<DomainRecord | null>;
  deleteById(id: string): Promise<void>;
  deleteByPortfolioId(portfolioId: string): Promise<void>;
}

export interface CacheStore {
  get(hostname: string): Promise<CacheEntry | null>;
  putPublished(hostname: string, payload: PublishedSitePayload): Promise<void>;
  putTombstone(hostname: string, ttlSeconds?: number): Promise<void>;
  delete(hostname: string): Promise<void>;
}

/** Headers the browser must send verbatim on the presigned R2 PUT. */
export interface PresignedUploadRequiredHeaders {
  "Content-Type": string;
  "Cache-Control": string;
}

export interface PresignedUploadUrl {
  uploadUrl: string;
  publicUrl: string;
  key: string;
  expiresInSeconds: number;
  requiredHeaders: PresignedUploadRequiredHeaders;
}

export interface CreateR2PresignedUploadUrlInput {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName?: string;
  assetsBaseUrl?: string;
  userId: string;
  kind: "avatar" | "project" | "gallery";
  /** Required when kind === "project" or "gallery". */
  itemId?: string;
  /** Required when kind === "gallery". */
  imageId?: string;
  /** Explicit deterministic key override (validated like derived keys). */
  key?: string;
  expiresInSeconds?: number;
  /** Cache-busting `?v=` value for publicUrl; defaults to `now` timestamp. */
  version?: string | number;
  now?: Date;
}

export interface MediaStore {
  /** `users/<userId>/avatar.webp` */
  avatarKey(userId: string): string;
  /** `users/<userId>/projects/<itemId>.webp` */
  projectThumbnailKey(userId: string, itemId: string): string;
  /** `users/<userId>/projects/<itemId>/<imageId>.webp` (optional adapter helper). */
  projectGalleryKey?(userId: string, itemId: string, imageId: string): string;
  /** Optional on adapters that cannot presign (local fakes); R2 implements it. */
  createPresignedUploadUrl?: (
    input: CreateR2PresignedUploadUrlInput,
  ) => Promise<PresignedUploadUrl>;
  putAvatar(
    userId: string,
    data: ArrayBuffer | ReadableStream | Blob | string,
    contentType?: string,
  ): Promise<string>;
  putProjectThumbnail(
    userId: string,
    itemId: string,
    data: ArrayBuffer | ReadableStream | Blob | string,
    contentType?: string,
  ): Promise<string>;
  delete(key: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Billing (provider-agnostic, wired last — DESIGN.md §7)
// ---------------------------------------------------------------------------

export interface BillingEntitlementUpdate {
  userId: string;
  plan: Plan;
  provider: "polar" | "lenden";
  externalCustomerId: string;
  externalSubscriptionId?: string;
  status: "active" | "past_due" | "canceled";
  currentPeriodEnd?: number;
}

export interface BillingGateway {
  createCheckoutUrl(input: {
    userId: string;
    email: string;
    returnUrl: string;
  }): Promise<string>;
  createPortalUrl(input: {
    externalCustomerId: string;
    returnUrl: string;
  }): Promise<string>;
  parseWebhook(request: Request): Promise<BillingEntitlementUpdate | null>;
}
