import { syncPublishedPortfolioToCache } from "../cache/tenant-resolver";
import { DEFAULT_APP_HOST } from "../routing/host";
import type { PortfolioRecord, UserRecord } from "../db/schema";
import { WebhookVerificationError } from "../repos/polar-billing-gateway";

export { WebhookVerificationError };
import { StubBillingGateway } from "../repos/stub-billing-gateway";
import type {
  BillingEntitlementUpdate,
  BillingGateway,
  CacheStore,
  DomainRepo,
  PortfolioRepo,
  UserRepo,
} from "../repos/types";
import { enforcePlanEntitlements } from "../schema/portfolio";
import {
  ensureAuthenticatedUser,
  type AuthenticatedUserInput,
  type ServiceOutcome,
} from "./portfolio-service";

/**
 * Billing service (Phase 6): checkout/portal initiation, webhook
 * handling, and entitlement sync into D1 + KV.
 *
 * Downgrade is the security-critical path: the custom domain is
 * suspended and its KV entry deleted synchronously, and the published
 * profile is clamped to Free entitlements (persisted + re-synced to KV)
 * while `draftJson` is left untouched so a later Pro re-upgrade can
 * restore the user's full draft on re-publish.
 */

export interface BillingServiceDeps {
  userRepo: UserRepo;
  portfolioRepo: PortfolioRepo;
  domainRepo: DomainRepo;
  cache: CacheStore;
  gateway?: BillingGateway;
  /** Alias accepted for callers that name the field `billingGateway`. */
  billingGateway?: BillingGateway;
  appHost?: string;
}

function appHostOf(deps: BillingServiceDeps): string {
  return deps.appHost?.trim().toLowerCase().replace(/\.$/, "") || DEFAULT_APP_HOST;
}

function gatewayOf(deps: BillingServiceDeps): BillingGateway {
  return deps.gateway ?? deps.billingGateway ?? new StubBillingGateway();
}

function isWebhookVerificationError(error: unknown): boolean {
  return (
    error instanceof WebhookVerificationError ||
    (typeof error === "object" &&
      error !== null &&
      ((error as { status?: unknown }).status === 401 ||
        (error as { statusCode?: unknown }).statusCode === 401) &&
      (error as { name?: unknown }).name === "WebhookVerificationError")
  );
}

/**
 * Apply a provider entitlement update to D1 and KV.
 * Returns the updated user, or null when the user does not exist
 * (webhook handler maps that to an ignored 200 so the provider does
 * not retry forever for deleted users).
 */
export async function syncUserEntitlements(
  deps: BillingServiceDeps,
  update: BillingEntitlementUpdate,
): Promise<UserRecord | null> {
  const updatedUser = await deps.userRepo.updateEntitlements({
    userId: update.userId,
    plan: update.plan,
    provider: update.provider,
    externalCustomerId: update.externalCustomerId,
    externalSubscriptionId: update.externalSubscriptionId,
    status: update.status,
    currentPeriodEnd:
      typeof update.currentPeriodEnd === "number"
        ? new Date(update.currentPeriodEnd * 1000)
        : null,
  });
  if (!updatedUser) return null;

  const portfolio = await deps.portfolioRepo.getByUserId(update.userId);
  const domain = portfolio
    ? await deps.domainRepo.getByPortfolioId(portfolio.id)
    : null;
  const appHost = appHostOf(deps);

  if (update.plan === "pro") {
    if (portfolio?.isPublished && portfolio.publishedJson) {
      // KV gets plan:"pro" (and therefore the profile's hideFooterBadge
      // preference) for the subdomain and any active custom domain.
      // A suspended custom domain stays suspended until re-verified.
      await syncPublishedPortfolioToCache({
        cache: deps.cache,
        domainRepo: deps.domainRepo,
        userRepo: deps.userRepo,
        appHost,
        portfolio,
      });
    }
    return updatedUser;
  }

  // Free (downgrade / cancellation enforcement).
  if (domain) {
    await deps.cache.delete(domain.hostname);
    if (domain.status === "active" || domain.status === "verifying") {
      await deps.domainRepo.updateStatus(domain.id, {
        status: "suspended",
        lastError: "Paused on Free plan. Upgrade to Pro to reactivate.",
      });
    }
  }

  if (portfolio?.isPublished && portfolio.publishedJson) {
    const clamped = enforcePlanEntitlements(portfolio.publishedJson, "free").normalized;
    let portfolioForSync: PortfolioRecord = {
      ...portfolio,
      publishedJson: clamped,
      themeId: clamped.theme.id,
    };
    if (deps.portfolioRepo.updatePublishedJsonByUserId) {
      const persisted = await deps.portfolioRepo.updatePublishedJsonByUserId(
        update.userId,
        clamped,
      );
      if (persisted) portfolioForSync = persisted;
    } else if (deps.portfolioRepo.publishByUserId) {
      // Adapter fallback (older fakes without updatePublishedJsonByUserId):
      // publishByUserId persists publishedJson; draftJson stays untouched
      // in every adapter.
      const persisted = await deps.portfolioRepo.publishByUserId(update.userId, clamped);
      if (persisted) portfolioForSync = persisted;
    }
    await syncPublishedPortfolioToCache({
      cache: deps.cache,
      domainRepo: deps.domainRepo,
      userRepo: deps.userRepo,
      appHost,
      portfolio: portfolioForSync,
    });
  }

  return updatedUser;
}

export interface StartBillingCheckoutInput {
  returnUrl: string;
}

export async function startBillingCheckoutForUser(
  deps: BillingServiceDeps,
  auth: AuthenticatedUserInput,
  input: StartBillingCheckoutInput,
): Promise<ServiceOutcome> {
  const user = await ensureAuthenticatedUser(deps.userRepo, auth);
  const url = await gatewayOf(deps).createCheckoutUrl({
    userId: user.id,
    email: user.email,
    returnUrl: input.returnUrl,
  });
  return { status: 200, body: { url } };
}

export interface OpenBillingPortalInput {
  returnUrl: string;
}

export async function openBillingPortalForUser(
  deps: BillingServiceDeps,
  auth: AuthenticatedUserInput,
  input: OpenBillingPortalInput,
): Promise<ServiceOutcome> {
  const user = await ensureAuthenticatedUser(deps.userRepo, auth);
  if (!user.externalCustomerId) {
    return {
      status: 400,
      body: {
        error: "No billing account found. Upgrade to Pro first.",
        code: "NO_BILLING_ACCOUNT",
      },
    };
  }
  const url = await gatewayOf(deps).createPortalUrl({
    externalCustomerId: user.externalCustomerId,
    returnUrl: input.returnUrl,
  });
  return { status: 200, body: { url } };
}

export async function handleBillingWebhook(
  deps: BillingServiceDeps,
  request: Request,
): Promise<ServiceOutcome> {
  let update: BillingEntitlementUpdate | null;
  try {
    update = await gatewayOf(deps).parseWebhook(request);
  } catch (error) {
    if (isWebhookVerificationError(error)) {
      return {
        status: 401,
        body: {
          error: error instanceof Error ? error.message : "Webhook verification failed",
          code: "WEBHOOK_VERIFICATION_FAILED",
        },
      };
    }
    throw error;
  }

  if (!update) {
    return { status: 200, body: { received: true, ignored: true } };
  }

  const user = await syncUserEntitlements(deps, update);
  if (!user) {
    return {
      status: 200,
      body: { received: true, ignored: true, reason: "user_not_found" },
    };
  }

  return {
    status: 200,
    body: { received: true, synced: true, plan: update.plan, status: update.status },
  };
}
