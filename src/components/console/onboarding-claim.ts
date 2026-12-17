import type { PortfolioSchemaV1 as PortfolioProfile } from "../../lib/schema/portfolio";

/**
 * Onboarding claim reconciliation (Phase 4) — pure/injectable logic
 * behind the Dashboard. On dashboard mount it fetches
 * `GET /api/portfolio` and reads the pre-signup wizard draft:
 *
 * - D1 portfolio exists      → clear local draft, load D1 (reconciled)
 * - only a wizard draft      → POST /api/portfolio to claim it
 *   (`normalizeForPlan: true`, so a Free user who previewed a Pro
 *   theme isn't blocked right after sign-up)
 * - claim returns 409 SLUG_TAKEN → keep the draft, prompt for a new slug
 * - neither exists           → empty state (CTA to /wizard)
 */

export interface WizardDraftLike {
  slug: string;
  profile?: PortfolioProfile;
  /** Client-compressed WebP avatar held pre-signup (data: URL). */
  pendingAvatarDataUrl?: string;
}

export interface CurrentPortfolioResult {
  status: number;
  body: {
    portfolio?: unknown;
    user?: unknown;
    domain?: unknown;
    error?: string;
  };
}

export interface ClaimResult {
  status: number;
  body: {
    portfolio?: unknown;
    normalizedNotice?: string[];
    error?: string;
    code?: string;
  };
}

export interface OnboardingClaimDeps {
  fetchCurrent: () => Promise<CurrentPortfolioResult>;
  createPortfolio: (input: {
    slug: string;
    draftJson: PortfolioProfile;
    publishNow: boolean;
    normalizeForPlan: boolean;
  }) => Promise<ClaimResult>;
  loadDraft: () => WizardDraftLike | null;
  clearDraft: () => void;
  /**
   * Phase 5: upload the pre-signup WebP avatar (data: URL) to R2 and
   * resolve its public https URL. Returning null/throwing/non-https
   * falls back cleanly to the monogram badge — the claim never fails
   * because of the avatar.
   */
  uploadPendingAvatar?: (dataUrl: string) => Promise<string | null>;
}

export type OnboardingReconciliation =
  | { kind: "existing"; portfolio: unknown; user: unknown; domain?: unknown }
  | { kind: "claimed"; portfolio: unknown; normalizedNotice?: string[] }
  | { kind: "slug-conflict"; draft: WizardDraftLike; slug: string; message: string }
  | { kind: "empty"; user?: unknown; domain?: unknown }
  | { kind: "error"; message: string; draft: WizardDraftLike | null };

/** Pure decision: what should the console do given server + local state? */
export type OnboardingDecision =
  | { kind: "use-existing" }
  | { kind: "claim"; slug: string; draftJson: PortfolioProfile }
  | { kind: "empty" };

export function decideOnboardingClaim(input: {
  portfolio: unknown;
  draft: WizardDraftLike | null;
}): OnboardingDecision {
  if (input.portfolio) return { kind: "use-existing" };
  if (input.draft?.profile) {
    return { kind: "claim", slug: input.draft.slug, draftJson: input.draft.profile };
  }
  return { kind: "empty" };
}

function isSlugTaken(result: ClaimResult): boolean {
  return result.status === 409 && result.body.code === "SLUG_TAKEN";
}

/**
 * Resolve the profile to claim: upload any pending pre-signup avatar
 * to R2 first. Success (https URL) → image avatar; any failure →
 * monogram-badge fallback (claim proceeds either way). Never mutates
 * the caller's draft profile.
 */
async function profileWithPendingAvatar(
  deps: OnboardingClaimDeps,
  draft: WizardDraftLike,
): Promise<PortfolioProfile> {
  const base = structuredClone(draft.profile!) as PortfolioProfile;
  const pendingDataUrl = draft.pendingAvatarDataUrl;
  const existingImageUrl = base.identity.avatar.imageUrl;
  const needsUpload =
    Boolean(pendingDataUrl) ||
    (base.identity.avatar.mode === "image" &&
      typeof existingImageUrl === "string" &&
      existingImageUrl.startsWith("data:"));

  if (!needsUpload) return base;

  const withMonogramFallback = (profile: PortfolioProfile): PortfolioProfile => {
    const { imageUrl: _omitted, ...avatarRest } = profile.identity.avatar;
    return {
      ...profile,
      identity: {
        ...profile.identity,
        avatar: { ...avatarRest, mode: "monogram" as const },
      },
    };
  };

  if (!pendingDataUrl || !deps.uploadPendingAvatar) {
    return withMonogramFallback(base);
  }

  try {
    const uploadedUrl = await deps.uploadPendingAvatar(pendingDataUrl);
    if (
      typeof uploadedUrl === "string" &&
      (uploadedUrl.startsWith("https://") ||
        uploadedUrl.startsWith("http://localhost:") ||
        uploadedUrl.startsWith("http://127.0.0.1:") ||
        uploadedUrl.startsWith("/media/"))
    ) {
      return {
        ...base,
        identity: {
          ...base.identity,
          avatar: { ...base.identity.avatar, mode: "image", imageUrl: uploadedUrl },
        },
      };
    }
    return withMonogramFallback(base);
  } catch {
    return withMonogramFallback(base);
  }
}

async function claimWithSlug(
  deps: OnboardingClaimDeps,
  draft: WizardDraftLike,
  slug: string,
): Promise<OnboardingReconciliation> {
  if (!draft.profile) return { kind: "empty" };
  try {
    const draftJson = await profileWithPendingAvatar(deps, draft);
    const result = await deps.createPortfolio({
      slug,
      draftJson,
      publishNow: false,
      normalizeForPlan: true,
    });
    if (result.status === 200 || result.status === 201) {
      deps.clearDraft();
      return {
        kind: "claimed",
        portfolio: result.body.portfolio ?? null,
        ...(result.body.normalizedNotice
          ? { normalizedNotice: result.body.normalizedNotice }
          : {}),
      };
    }
    if (isSlugTaken(result)) {
      return {
        kind: "slug-conflict",
        draft,
        slug,
        message: result.body.error ?? "That handle is already taken. Pick another.",
      };
    }
    return {
      kind: "error",
      message: result.body.error ?? `Could not claim your handle (HTTP ${result.status}).`,
      draft,
    };
  } catch (error) {
    return {
      kind: "error",
      message: error instanceof Error ? error.message : "Could not claim your handle.",
      draft,
    };
  }
}

/** Full mount-time reconciliation: fetch server state, then decide. */
export async function reconcileOnboardingClaim(
  deps: OnboardingClaimDeps,
): Promise<OnboardingReconciliation> {
  let current: CurrentPortfolioResult;
  try {
    current = await deps.fetchCurrent();
  } catch (error) {
    let draft: WizardDraftLike | null = null;
    try {
      draft = deps.loadDraft();
    } catch {
      draft = null;
    }
    return {
      kind: "error",
      message: error instanceof Error ? error.message : "Could not load your portfolio.",
      draft: draft?.profile ? draft : null,
    };
  }

  const serverPortfolio = current.body.portfolio ?? null;
  const draft = deps.loadDraft();
  const decision = decideOnboardingClaim({ portfolio: serverPortfolio, draft });

  if (decision.kind === "use-existing") {
    deps.clearDraft();
    return {
      kind: "existing",
      portfolio: serverPortfolio,
      user: current.body.user ?? null,
      domain: current.body.domain ?? null,
    };
  }
  if (decision.kind === "claim" && draft?.profile) {
    return claimWithSlug(deps, draft, decision.slug);
  }
  return {
    kind: "empty",
    ...(current.body.user ? { user: current.body.user } : {}),
    ...(current.body.domain ? { domain: current.body.domain } : {}),
  };
}

/** Retry a claim after a SLUG_TAKEN conflict with a user-picked handle. */
export async function claimDraftWithSlug(
  deps: OnboardingClaimDeps,
  draft: WizardDraftLike,
  slug: string,
): Promise<OnboardingReconciliation> {
  return claimWithSlug(deps, draft, slug.trim().toLowerCase());
}
