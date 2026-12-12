import { useEffect, useState } from "preact/hooks";
import type { DomainRecord, PortfolioRecord, UserRecord } from "../../lib/repos/types";
import {
  clearWizardDraft,
  loadWizardDraft,
} from "../../lib/wizard/draft-storage";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import { buildTenantBaseUrl } from "../../lib/routing/host";
import {
  claimDraftWithSlug,
  reconcileOnboardingClaim,
  type OnboardingClaimDeps,
  type WizardDraftLike,
} from "./onboarding-claim";
import { SectionEditor } from "./SectionEditor";
import { BillingSettings, type BillingPeriodEnd } from "./BillingSettings";
import { DomainSettings, type DomainSettingsDomain } from "./DomainSettings";
import { LivePreview } from "./LivePreview";
import { QrModal } from "./QrModal";

export interface ConsoleAppProps {
  appHost?: string;
}

interface ApiResponse {
  status: number;
  body: Record<string, unknown>;
}

/**
 * Upload the pre-signup WebP avatar (data: URL) straight to R2 via the
 * Phase 5 presigned flow. Returns the public URL, or null on any
 * failure so the claim falls back to the monogram badge.
 */
async function uploadPendingAvatar(dataUrl: string): Promise<string | null> {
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

async function fetchJson(url: string, init?: RequestInit): Promise<ApiResponse> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, body };
}

function onboardingDeps(): OnboardingClaimDeps {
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

type ConsoleStatus = "loading" | "ready" | "empty" | "conflict" | "error";

export function ConsoleApp({ appHost = "monogram.cv" }: ConsoleAppProps) {
  const [status, setStatus] = useState<ConsoleStatus>("loading");
  const [plan, setPlan] = useState<Plan>("free");
  const [profile, setProfile] = useState<PortfolioProfile | null>(null);
  const [slug, setSlug] = useState("");
  const [slugInput, setSlugInput] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [domain, setDomain] = useState<DomainRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState<string | null>(null);
  const [currentPeriodEnd, setCurrentPeriodEnd] = useState<BillingPeriodEnd>(null);
  const [hasCustomerPortal, setHasCustomerPortal] = useState(false);
  const [billingProvider, setBillingProvider] = useState<string | null>(null);
  const [showBillingSuccess, setShowBillingSuccess] = useState(false);
  const [conflict, setConflict] = useState<{
    draft: WizardDraftLike;
    slug: string;
    message: string;
  } | null>(null);
  const [retrySlug, setRetrySlug] = useState("");

  type ConsoleUserLike = Partial<UserRecord> & {
    subscriptionStatus?: string | null;
    currentPeriodEnd?: BillingPeriodEnd;
    hasCustomerPortal?: boolean;
    billingProvider?: string | null;
  };

  const applyPortfolio = (
    portfolio: PortfolioRecord,
    user?: ConsoleUserLike | null,
    domainArg?: DomainRecord | null,
  ) => {
    setProfile(structuredClone(portfolio.draftJson) as PortfolioProfile);
    setSlug(portfolio.slug);
    setSlugInput(portfolio.slug);
    setIsPublished(Boolean(portfolio.isPublished));
    if (user?.plan) setPlan(user.plan);
    if (user && "subscriptionStatus" in user) {
      setSubscriptionStatus(user.subscriptionStatus ?? null);
    }
    if (user && "currentPeriodEnd" in user) {
      setCurrentPeriodEnd(user.currentPeriodEnd ?? null);
    }
    if (user && "hasCustomerPortal" in user) {
      setHasCustomerPortal(Boolean(user.hasCustomerPortal));
    }
    if (user && "billingProvider" in user) {
      setBillingProvider(user.billingProvider ?? null);
    }
    // Undefined = keep current domain (save/publish responses don't carry it).
    if (domainArg !== undefined) setDomain(domainArg ?? null);
    setStatus("ready");
  };

  const load = async () => {
    setStatus("loading");
    setError(null);
    const result = await reconcileOnboardingClaim(onboardingDeps());
    if (result.kind === "existing") {
      applyPortfolio(
        result.portfolio as PortfolioRecord,
        result.user as UserRecord | null,
        (result.domain ?? null) as DomainRecord | null,
      );
      return;
    }
    if (result.kind === "claimed") {
      if (result.normalizedNotice?.length) {
        setNotice(
          `Your preview used a Pro feature, so we adjusted it for the Free plan: ${result.normalizedNotice.join(" ")}`,
        );
      }
      // Refetch to pick up user/plan + canonical portfolio row.
      try {
        const current = await fetchJson("/api/portfolio");
        if (current.body.portfolio) {
          applyPortfolio(
            current.body.portfolio as unknown as PortfolioRecord,
            current.body.user as UserRecord | undefined,
            (current.body.domain ?? null) as DomainRecord | null,
          );
          return;
        }
      } catch {
        // fall through to the claimed portfolio below
      }
      applyPortfolio(result.portfolio as PortfolioRecord);
      return;
    }
    if (result.kind === "slug-conflict") {
      setConflict({ draft: result.draft, slug: result.slug, message: result.message });
      setRetrySlug("");
      setStatus("conflict");
      return;
    }
    if (result.kind === "error") {
      setError(result.message);
      setStatus("error");
      return;
    }
    setStatus("empty");
  };

  const openBillingCheckout = async (): Promise<void> => {
    const returnUrl = `${window.location.origin}/dashboard?billing=success`;
    const { status: code, body } = await fetchJson("/api/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ returnUrl }),
    });
    if (code !== 200 || typeof body.url !== "string") {
      throw new Error(typeof body.error === "string" ? body.error : "Could not start checkout.");
    }
    window.location.href = body.url;
  };

  const openBillingPortal = async (): Promise<void> => {
    const returnUrl = `${window.location.origin}/dashboard`;
    const { status: code, body } = await fetchJson("/api/billing/portal", {
      method: "POST",
      body: JSON.stringify({ returnUrl }),
    });
    if (code !== 200 || typeof body.url !== "string") {
      throw new Error(typeof body.error === "string" ? body.error : "Could not open the billing portal.");
    }
    window.location.href = body.url;
  };

  useEffect(() => {
    let billingSuccess = false;
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("billing") === "success") {
          billingSuccess = true;
          setShowBillingSuccess(true);
          params.delete("billing");
          const query = params.toString();
          window.history.replaceState(
            {},
            "",
            `${window.location.pathname}${query ? `?${query}` : ""}`,
          );
        }
      } catch {
        // Non-browser/test environment: skip billing-return handling.
      }
    }
    void (async () => {
      await load();
      if (billingSuccess) {
        // Refetch so plan/billing summary reflects the webhook sync.
        try {
          const current = await fetchJson("/api/portfolio");
          if (current.body.portfolio) {
            applyPortfolio(
              current.body.portfolio as unknown as PortfolioRecord,
              current.body.user as UserRecord | undefined,
              (current.body.domain ?? null) as DomainRecord | null,
            );
          }
        } catch {
          // Keep the already-loaded state + success banner.
        }
      }
    })();
    // Load once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runAction = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = () =>
    runAction(async () => {
      if (!profile) return;
      const { status: code, body } = await fetchJson("/api/portfolio", {
        method: "PATCH",
        body: JSON.stringify({ draftJson: profile }),
      });
      if (code !== 200) throw new Error(String(body.error ?? "Could not save your draft."));
      const updated = body.portfolio as PortfolioRecord;
      applyPortfolio(updated, { plan } as UserRecord);
      setNotice("Draft saved.");
    });

  const renameSlug = () =>
    runAction(async () => {
      const nextSlug = slugInput.trim().toLowerCase();
      if (!nextSlug || nextSlug === slug) return;
      const { status: code, body } = await fetchJson("/api/portfolio", {
        method: "PATCH",
        body: JSON.stringify({ slug: nextSlug }),
      });
      if (code !== 200) throw new Error(String(body.error ?? "Could not change your handle."));
      const updated = body.portfolio as PortfolioRecord;
      applyPortfolio(updated, { plan } as UserRecord);
      setNotice(
        updated.isPublished
          ? `Your site moved to ${nextSlug}.${appHost} — the old address now returns 404.`
          : "Handle updated.",
      );
    });

  const publish = () =>
    runAction(async () => {
      // Persist the current draft first so Publish freezes what is on screen.
      if (profile) {
        const saved = await fetchJson("/api/portfolio", {
          method: "PATCH",
          body: JSON.stringify({ draftJson: profile }),
        });
        if (saved.status !== 200) throw new Error(String(saved.body.error ?? "Could not save before publishing."));
      }
      const { status: code, body } = await fetchJson("/api/portfolio/publish", { method: "POST" });
      if (code !== 200) throw new Error(String(body.error ?? "Could not publish."));
      const published = body.portfolio as PortfolioRecord;
      applyPortfolio(published, { plan } as UserRecord);
      setNotice(`Published at ${String(body.liveUrl ?? `${published.slug}.${appHost}`)}`);
    });

  const unpublish = () =>
    runAction(async () => {
      const { status: code, body } = await fetchJson("/api/portfolio/unpublish", { method: "POST" });
      if (code !== 200) throw new Error(String(body.error ?? "Could not unpublish."));
      const updated = body.portfolio as PortfolioRecord;
      applyPortfolio(updated, { plan } as UserRecord);
      setNotice("Unpublished — your draft is kept, the public site is down.");
    });

  const claimWithRetrySlug = () =>
    runAction(async () => {
      if (!conflict) return;
      const result = await claimDraftWithSlug(onboardingDeps(), conflict.draft, retrySlug);
      if (result.kind === "claimed") {
        setConflict(null);
        if (result.normalizedNotice?.length) {
          setNotice(
            `Your preview used a Pro feature, so we adjusted it for the Free plan: ${result.normalizedNotice.join(" ")}`,
          );
        }
        await load();
        return;
      }
      if (result.kind === "slug-conflict") {
        setConflict({ draft: result.draft, slug: result.slug, message: result.message });
        return;
      }
      throw new Error(result.kind === "error" ? result.message : "Could not claim that handle.");
    });

  if (status === "loading") {
    return (
      <div class="mx-auto w-full max-w-6xl px-6 py-20 text-center text-slate-500">
        Loading your console…
      </div>
    );
  }

  if (status === "empty") {
    return (
      <div class="mx-auto w-full max-w-xl px-6 py-20">
        <div class="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10">
          <h1 class="text-3xl font-extrabold tracking-tight">No portfolio yet</h1>
          <p class="mt-3 leading-relaxed text-slate-600">
            Answer five guided questions and we&rsquo;ll build a live preview of your portfolio —
            then it lands right here.
          </p>
          <a
            href="/wizard"
            class="mt-6 inline-flex items-center justify-center rounded-full bg-slate-900 px-6 py-3 font-semibold text-white hover:opacity-90"
          >
            Build yours →
          </a>
        </div>
      </div>
    );
  }

  if (status === "conflict" && conflict) {
    return (
      <div class="mx-auto w-full max-w-xl px-6 py-20">
        <div class="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10" role="alertdialog" aria-label="Handle already taken">
          <h1 class="text-2xl font-extrabold tracking-tight">That handle is taken</h1>
          <p class="mt-3 leading-relaxed text-slate-600">
            {conflict.slug}.{appHost} was just claimed by someone else. Pick a different handle
            and we&rsquo;ll publish your preview under it straight away — your answers are saved.
          </p>
          <label class="mt-6 block text-left">
            <span class="block text-xs font-semibold tracking-wide text-slate-500 uppercase">
              New handle
            </span>
            <span class="mt-1 flex items-center gap-2">
              <input
                class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                value={retrySlug}
                placeholder="your-name"
                aria-label="New handle"
                onInput={(e) => setRetrySlug((e.target as HTMLInputElement).value)}
              />
              <span class="font-mono text-sm text-slate-400">.{appHost}</span>
            </span>
          </label>
          {error && <p class="mt-3 text-sm text-red-600">{error}</p>}
          <button
            type="button"
            disabled={busy || !retrySlug.trim()}
            onClick={claimWithRetrySlug}
            class="mt-6 w-full rounded-full bg-slate-900 px-6 py-3 font-semibold text-white hover:opacity-90 disabled:opacity-40"
          >
            {busy ? "Claiming…" : "Claim this handle →"}
          </button>
        </div>
      </div>
    );
  }

  if (status === "error" || !profile) {
    return (
      <div class="mx-auto w-full max-w-xl px-6 py-20 text-center">
        <h1 class="text-2xl font-extrabold tracking-tight">We couldn&rsquo;t load your console</h1>
        <p class="mt-3 text-slate-600">{error ?? "Please try again."}</p>
        <button
          type="button"
          onClick={() => void load()}
          class="mt-6 rounded-full bg-slate-900 px-6 py-3 font-semibold text-white hover:opacity-90"
        >
          Try again
        </button>
      </div>
    );
  }

  const activeDomain =
    domain && domain.status === "active" && domain.sslStatus === "active"
      ? domain.hostname
      : null;
  const devPort = typeof window !== "undefined" ? window.location.port : "";
  const liveUrl = activeDomain
    ? buildTenantBaseUrl(activeDomain, devPort)
    : buildTenantBaseUrl(`${slug}.${appHost}`, devPort);

  return (
    <div class="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      {showBillingSuccess && (
        <div role="status" class="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Payment successful — welcome to Pro! Your subscription is active and your plan has been
          updated.
        </div>
      )}
      {notice && (
        <div role="status" class="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" class="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <div class="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p class="text-xs font-semibold tracking-wide text-slate-400 uppercase">Your address</p>
          <p class="mt-0.5 font-mono text-base font-bold text-slate-900">
            {slug}.{appHost}
            <span class={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold ${isPublished ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
              {isPublished ? "Live" : "Draft"}
            </span>
          </p>
          {isPublished && (
            <a href={liveUrl} target="_blank" rel="noreferrer" class="text-sm font-semibold text-slate-700 underline">
              View live site →
            </a>
          )}
        </div>

        <label class="flex items-center gap-2 text-sm">
          <span class="font-semibold text-slate-600">Handle</span>
          <input
            class="w-44 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            value={slugInput}
            aria-label="Subdomain handle"
            onInput={(e) => setSlugInput((e.target as HTMLInputElement).value)}
          />
          <button
            type="button"
            disabled={busy || slugInput.trim().toLowerCase() === slug}
            onClick={renameSlug}
            class="rounded-full border border-slate-300 px-4 py-2 font-semibold hover:bg-slate-50 disabled:opacity-40"
          >
            Update handle
          </button>
        </label>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => setShowQr((v) => !v)}
            class="rounded-full border border-slate-300 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
          >
            QR code
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={saveDraft}
            class="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40"
          >
            Save draft
          </button>
          {isPublished ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={publish}
                class="rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
              >
                {busy ? "Working…" : "Publish updates"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={unpublish}
                class="rounded-full border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40"
              >
                Unpublish
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={publish}
              class="rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
            >
              {busy ? "Working…" : "Publish"}
            </button>
          )}
        </div>
      </div>

      <BillingSettings
        plan={plan}
        subscriptionStatus={subscriptionStatus}
        currentPeriodEnd={currentPeriodEnd}
        hasCustomerPortal={hasCustomerPortal}
        billingProvider={billingProvider}
        onUpgrade={openBillingCheckout}
        onManageSubscription={openBillingPortal}
      />

      <DomainSettings
        plan={plan}
        appHost={appHost}
        domain={domain as DomainSettingsDomain | null}
        isPublished={isPublished}
        onDomainChange={(next) => setDomain(next as DomainRecord | null)}
        onNotice={setNotice}
        onUpgrade={openBillingCheckout}
      />

      {showQr && (
        <div class="mt-6">
          <QrModal url={liveUrl} slug={slug} />
        </div>
      )}

      <div class="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <SectionEditor profile={profile} plan={plan} onChange={setProfile} />
        <div class="lg:sticky lg:top-24">
          <LivePreview profile={profile} plan={plan} onChange={setProfile} onUpgrade={openBillingCheckout} />
        </div>
      </div>
    </div>
  );
}

export default ConsoleApp;
