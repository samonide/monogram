import {
  ALL_THEME_IDS,
  DEFAULT_THEME_ID,
  PortfolioSchemaV1,
  type PortfolioSchemaV1 as Profile,
} from "../schema/portfolio";
import { isSafeWebpDataUrl, MAX_WEBP_DATA_URL_LENGTH } from "../media/webp-data-url";
import type { WizardFormState } from "./wizard-state";

/**
 * Pre-signup wizard persistence in localStorage (`monogram_wizard_draft_v1`).
 *
 * `form` holds partial editable inputs so a visitor can reload
 * mid-wizard; `profile` holds the validated `PortfolioSchemaV1` once
 * Step 5 completes. `pendingAvatarDataUrl` is a client-compressed
 * WebP held separately from the profile so the profile itself always
 * satisfies the strictly https:-only schema.
 */
export { isSafeWebpDataUrl, MAX_WEBP_DATA_URL_LENGTH };

export const WIZARD_DRAFT_STORAGE_KEY = "monogram_wizard_draft_v1";

export interface WizardDraft {
  version: 1;
  slug: string;
  currentStep: number;
  form: WizardFormState;
  profile?: Profile;
  pendingAvatarDataUrl?: string;
  updatedAt: string;
}

export interface WizardStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveWizardDraftResult {
  ok: boolean;
  strippedAvatar: boolean;
  error?: string;
}

function defaultStorage(): WizardStorageLike | null {
  try {
    if (typeof localStorage !== "undefined" && localStorage) return localStorage;
  } catch {
    return null;
  }
  return null;
}

function resolveStorage(storage?: WizardStorageLike | null): WizardStorageLike | null {
  if (storage !== undefined) return storage;
  return defaultStorage();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Load and validate the stored draft. Returns `null` cleanly on
 * missing storage, missing/corrupt JSON, wrong version/shape, an
 * invalid `profile`, or an unsafe `pendingAvatarDataUrl`.
 */
export interface LoadWizardDraftOptions {
  /** Keep the rest of the draft when only `profile` fails schema validation
   *  (e.g. an unknown theme id is repaired by the caller with a notice). */
  keepInvalidProfile?: boolean;
}

export function loadWizardDraft(
  storage?: WizardStorageLike,
  options?: LoadWizardDraftOptions,
): WizardDraft | null {
  const store = resolveStorage(storage);
  if (!store) return null;

  let raw: string | null;
  try {
    raw = store.getItem(WIZARD_DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  if (parsed.version !== 1) return null;
  if (typeof parsed.slug !== "string") return null;
  if (typeof parsed.currentStep !== "number" || !Number.isFinite(parsed.currentStep)) return null;
  if (!isRecord(parsed.form)) return null;

  let profile: Profile | undefined;
  if (parsed.profile !== undefined && parsed.profile !== null) {
    let result = PortfolioSchemaV1.safeParse(parsed.profile);
    if (!result.success && options?.keepInvalidProfile && isRecord(parsed.profile)) {
      // Repair an unknown stored theme id once; the caller surfaces the notice.
      const rawTheme = isRecord(parsed.profile.theme) ? parsed.profile.theme.id : undefined;
      if (typeof rawTheme === "string" && !(ALL_THEME_IDS as readonly string[]).includes(rawTheme)) {
        const repaired = {
          ...parsed.profile,
          theme: { ...(parsed.profile.theme as Record<string, unknown>), id: DEFAULT_THEME_ID },
        };
        result = PortfolioSchemaV1.safeParse(repaired);
      }
    }
    if (!result.success) {
      if (!options?.keepInvalidProfile) return null;
    } else {
      profile = result.data;
    }
  }

  let pendingAvatarDataUrl: string | undefined;
  if (parsed.pendingAvatarDataUrl !== undefined && parsed.pendingAvatarDataUrl !== null) {
    if (typeof parsed.pendingAvatarDataUrl !== "string") return null;
    if (!isSafeWebpDataUrl(parsed.pendingAvatarDataUrl)) return null;
    pendingAvatarDataUrl = parsed.pendingAvatarDataUrl;
  }

  return {
    version: 1,
    slug: parsed.slug,
    currentStep: parsed.currentStep,
    form: parsed.form as unknown as WizardFormState,
    ...(profile ? { profile } : {}),
    ...(pendingAvatarDataUrl ? { pendingAvatarDataUrl } : {}),
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date(0).toISOString(),
  };
}

function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { name?: unknown; code?: unknown; message?: unknown };
  if (err.name === "QuotaExceededError") return true;
  if (err.code === 22 || err.code === 1014) return true;
  if (typeof err.message === "string" && /quota/i.test(err.message)) return true;
  return false;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Storage unavailable";
}

/**
 * Persist the draft. On `QuotaExceededError` retries once with
 * `pendingAvatarDataUrl` stripped so the text draft still survives.
 */
export function saveWizardDraft(
  draft: WizardDraft,
  storage?: WizardStorageLike,
): SaveWizardDraftResult {
  const store = resolveStorage(storage);
  if (!store) {
    return { ok: false, strippedAvatar: false, error: "Storage unavailable" };
  }

  const toStore: WizardDraft = {
    ...draft,
    updatedAt: draft.updatedAt || new Date().toISOString(),
  };

  try {
    store.setItem(WIZARD_DRAFT_STORAGE_KEY, JSON.stringify(toStore));
    return { ok: true, strippedAvatar: false };
  } catch (error) {
    if (!isQuotaError(error)) {
      return { ok: false, strippedAvatar: false, error: errorMessage(error) };
    }
    if (!toStore.pendingAvatarDataUrl) {
      return { ok: false, strippedAvatar: false, error: errorMessage(error) };
    }
    const { pendingAvatarDataUrl: _stripped, ...rest } = toStore;
    try {
      store.setItem(WIZARD_DRAFT_STORAGE_KEY, JSON.stringify(rest));
      return { ok: true, strippedAvatar: true };
    } catch (retryError) {
      return { ok: false, strippedAvatar: true, error: errorMessage(retryError) };
    }
  }
}

/** Remove the draft key (the claim handoff clears it after claiming). */
export function clearWizardDraft(storage?: WizardStorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.removeItem(WIZARD_DRAFT_STORAGE_KEY);
  } catch {
    // Removal is best-effort; a stuck key is overwritten on next save.
  }
}
