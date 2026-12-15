import type { OnboardingClaimDeps, WizardDraftLike } from "./onboarding-claim";
import { clearWizardDraft, loadWizardDraft } from "../../lib/wizard/draft-storage";

export interface ApiResponse {
  status: number;
  body: Record<string, unknown>;
}

export async function fetchJson(url: string, init?: RequestInit): Promise<ApiResponse> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, body };
}

/**
 * Upload the pre-signup WebP avatar (data: URL) straight to storage via the
 * media upload flow. Returns the public URL, or null on any failure so the
 * claim falls back to the monogram badge.
 */
export async function uploadPendingAvatar(dataUrl: string): Promise<string | null> {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    if (!blob.size) return null;
    const { status, body } = await fetchJson("/api/media/upload-url", {
      method: "POST",
      body: JSON.stringify({
        kind: "avatar",
        contentType: "image/webp",
        sizeBytes: blob.size,
      }),
    });
    if (status !== 200) return null;
    const uploadUrl = body.uploadUrl;
    const publicUrl = body.publicUrl;
    const requiredHeaders = body.requiredHeaders;
    if (typeof uploadUrl !== "string" || typeof publicUrl !== "string" || !requiredHeaders) {
      return null;
    }
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(requiredHeaders as Record<string, unknown>)) {
      if (typeof value === "string") headers[name] = value;
    }
    const put = await fetch(uploadUrl, { method: "PUT", headers, body: blob });
    if (!put.ok) return null;
    return publicUrl;
  } catch {
    return null;
  }
}

export function createOnboardingDeps(): OnboardingClaimDeps {
  return {
    fetchCurrent: async () => {
      const { status, body } = await fetchJson("/api/portfolio");
      return {
        status,
        body: {
          portfolio: body.portfolio as never,
          user: body.user as never,
          domain: (body.domain ?? null) as never,
          ...(typeof body.error === "string" ? { error: body.error } : {}),
        },
      };
    },
    createPortfolio: async (input) => {
      const { status, body } = await fetchJson("/api/portfolio", {
        method: "POST",
        body: JSON.stringify(input),
      });
      return {
        status,
        body: {
          portfolio: body.portfolio as never,
          ...(Array.isArray(body.normalizedNotice)
            ? { normalizedNotice: body.normalizedNotice as string[] }
            : {}),
          ...(typeof body.error === "string" ? { error: body.error } : {}),
          ...(typeof body.code === "string" ? { code: body.code } : {}),
        },
      };
    },
    loadDraft: () => loadWizardDraft() as WizardDraftLike | null,
    clearDraft: () => clearWizardDraft(),
    uploadPendingAvatar,
  };
}
