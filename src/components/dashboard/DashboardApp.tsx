import { useEffect, useState } from "preact/hooks";
import type { DomainRecord, PortfolioRecord, UserRecord } from "../../lib/repos/types";
import type { Plan } from "../../lib/schema/portfolio";
import { buildTenantBaseUrl } from "../../lib/routing/host";
import {
  claimDraftWithSlug,
  reconcileOnboardingClaim,
  type WizardDraftLike,
} from "../console/onboarding-claim";
import { createOnboardingDeps, fetchJson } from "../console/onboarding-client";
import { BillingSettings, type BillingPeriodEnd } from "../console/BillingSettings";
import { DomainSettings, type DomainSettingsDomain } from "../console/DomainSettings";
import { QrModal } from "../console/QrModal";

export interface DashboardAppProps {
  appHost?: string;
  hasClerk?: boolean;
}

type DashboardStatus = "loading" | "ready" | "empty" | "conflict" | "error";
type DashboardTab = "overview" | "page" | "domains" | "subscription" | "account";

const TABS: Array<{ id: DashboardTab; label: string; hint: string }> = [
  { id: "overview", label: "Overview", hint: "Status at a glance" },
  { id: "page", label: "Page", hint: "Address, publish, QR" },
  { id: "domains", label: "Domains", hint: "Custom domain" },
  { id: "subscription", label: "Subscription", hint: "Plan and billing" },
  { id: "account", label: "Account", hint: "Sign-in and profile" },
];

type ConsoleUserLike = Partial<UserRecord> & {
  subscriptionStatus?: string | null;
  currentPeriodEnd?: BillingPeriodEnd;
  hasCustomerPortal?: boolean;
  billingProvider?: string | null;
};

function openClerkProfile(): void {
  const clerk = (window as unknown as { Clerk?: { openUserProfile?: () => void } }).Clerk;
  clerk?.openUserProfile?.();
}

export function DashboardApp({ appHost = "monogram.cv", hasClerk = false }: DashboardAppProps) {
  const [status, setStatus] = useState<DashboardStatus>("loading");
  const [tab, setTab] = useState<DashboardTab>("overview");
  const [plan, setPlan] = useState<Plan>("free");
  const [email, setEmail] = useState<string | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioRecord | null>(null);
  const [slug, setSlug] = useState("");
  const [slugInput, setSlugInput] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [domain, setDomain] = useState<DomainRecord | null>(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState<string | null>(null);
  const [currentPeriodEnd, setCurrentPeriodEnd] = useState<BillingPeriodEnd>(null);
  const [hasCustomerPortal, setHasCustomerPortal] = useState(false);
  const [billingProvider, setBillingProvider] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showBillingSuccess, setShowBillingSuccess] = useState(false);
  const [conflict, setConflict] = useState<{
    draft: WizardDraftLike;
    slug: string;
    message: string;
  } | null>(null);
  const [retrySlug, setRetrySlug] = useState("");

  const applyPortfolio = (
    nextPortfolio: PortfolioRecord,
    user?: ConsoleUserLike | null,
    domainArg?: DomainRecord | null,
  ) => {
    setPortfolio(nextPortfolio);
    setSlug(nextPortfolio.slug);
    setSlugInput(nextPortfolio.slug);
    setIsPublished(Boolean(nextPortfolio.isPublished));
    if (user?.plan) setPlan(user.plan);
    if (user && "email" in user && typeof user.email === "string") setEmail(user.email);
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
    if (domainArg !== undefined) setDomain(domainArg ?? null);
    setStatus("ready");
  };

  const load = async () => {
    setStatus("loading");
    setError(null);
    const result = await reconcileOnboardingClaim(createOnboardingDeps());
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
        // Fall through to the claimed portfolio.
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
        // Non-browser environment: skip billing-return handling.
      }
    }
    void (async () => {
      await load();
      if (billingSuccess) {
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
          // Keep the loaded state and success banner.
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
      throw new Error(typeof body.error === "string" ? body.error : "Could not open billing portal.");
    }
    window.location.href = body.url;
  };

  const claimWithRetrySlug = () =>
    runAction(async () => {
      if (!conflict) return;
      const result = await claimDraftWithSlug(createOnboardingDeps(), conflict.draft, retrySlug);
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

  const activeDomain =
    domain && domain.status === "active" && domain.sslStatus === "active"
      ? domain.hostname
      : null;
  const devPort = typeof window !== "undefined" ? window.location.port : "";
  const liveUrl = slug
    ? activeDomain
      ? buildTenantBaseUrl(activeDomain, devPort)
      : buildTenantBaseUrl(`${slug}.${appHost}`, devPort)
    : "";
  const pageTitle = portfolio?.draftJson?.identity?.fullName ?? "Your page";

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const shell = (content: preact.ComponentChildren) => (
    <div class="flex min-h-screen flex-col bg-slate-50">
      <header class="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div class="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <a href="/" class="text-lg font-extrabold tracking-tight">
            monogram<span class="text-slate-400">.cv</span>
          </a>
          <div class="flex flex-wrap items-center gap-2 text-sm font-medium">
            <a href="/dashboard" class="hidden text-slate-600 hover:text-slate-900 sm:inline">
              Dashboard
            </a>
            <a href="/dashboard/editor" class="mk-btn mk-btn--secondary mk-btn--sm">
              Edit page
            </a>
            {isPublished && liveUrl && (
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                class="mk-btn mk-btn--primary mk-btn--sm"
              >
                View site
              </a>
            )}
            {hasClerk && <button type="button" onClick={openClerkProfile} class="text-slate-600 hover:text-slate-900">Account</button>}
          </div>
        </div>
      </header>

      <div class="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        <nav aria-label="Dashboard sections" class="w-full shrink-0 lg:w-56">
          <div class="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm lg:flex-col">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={tab === item.id ? "page" : undefined}
                onClick={() => setTab(item.id)}
                class={`w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                  tab === item.id
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span class="block">{item.label}</span>
                <span class={`block text-[11px] font-normal ${tab === item.id ? "text-slate-300" : "text-slate-500"}`}>
                  {item.hint}
                </span>
              </button>
            ))}
          </div>
        </nav>

        <main class="min-w-0 flex-1">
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
          {content}
        </main>
      </div>
    </div>
  );

  if (status === "loading") {
    return shell(
      <div class="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500 shadow-sm">
        Loading your dashboard…
      </div>,
    );
  }

  if (status === "empty") {
    return shell(
      <div class="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10">
        <h1 class="text-3xl font-extrabold tracking-tight">No page yet</h1>
        <p class="mt-3 leading-relaxed text-slate-600">
          Answer five guided questions and we&rsquo;ll build a live preview of your portfolio —
          then it lands right here.
        </p>
        <a
          href="/wizard"
          class="mt-6 inline-flex items-center justify-center rounded-full bg-slate-900 px-6 py-3 font-semibold text-white hover:opacity-90"
        >
          Build your page →
        </a>
      </div>,
    );
  }

  if (status === "conflict" && conflict) {
    return shell(
      <div class="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10" role="alertdialog" aria-label="Handle already taken">
        <h1 class="text-2xl font-extrabold tracking-tight">That handle is taken</h1>
        <p class="mt-3 leading-relaxed text-slate-600">
          {conflict.slug}.{appHost} was just claimed by someone else. Pick a different handle and
          we&rsquo;ll publish your preview under it straight away — your answers are saved.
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
        <button
          type="button"
          disabled={busy || !retrySlug.trim()}
          onClick={claimWithRetrySlug}
          class="mt-6 w-full rounded-full bg-slate-900 px-6 py-3 font-semibold text-white hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "Claiming…" : "Claim this handle →"}
        </button>
      </div>,
    );
  }

  if (status === "error" || !portfolio) {
    return shell(
      <div class="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <h1 class="text-2xl font-extrabold tracking-tight">We couldn&rsquo;t load your dashboard</h1>
        <p class="mt-3 text-slate-600">{error ?? "Please try again."}</p>
        <button
          type="button"
          onClick={() => void load()}
          class="mt-6 rounded-full bg-slate-900 px-6 py-3 font-semibold text-white hover:opacity-90"
        >
          Try again
        </button>
      </div>,
    );
  }

  const planLabel = plan === "pro" ? "Pro" : "Free";
  const statusLabel = isPublished ? "Live" : "Draft";

  const overview = (
    <div class="space-y-6">
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p class="text-xs font-semibold tracking-wide text-slate-400 uppercase">Your page</p>
            <h1 class="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">{pageTitle}</h1>
            <p class="mt-1 flex flex-wrap items-center gap-2 font-mono text-sm font-semibold text-slate-700">
              {slug}.{appHost}
              <span class={`rounded-full px-2 py-0.5 text-[11px] font-bold ${isPublished ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                {statusLabel}
              </span>
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <a href="/dashboard/editor" class="rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
              Edit page
            </a>
            {isPublished && liveUrl && (
              <a href={liveUrl} target="_blank" rel="noreferrer" class="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50">
                View live
              </a>
            )}
          </div>
        </div>
        <div class="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => void copyUrl()} class="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            {copied ? "Copied ✓" : "Copy URL"}
          </button>
          <button type="button" onClick={() => setShowQr((v) => !v)} class="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            QR code
          </button>
          <button type="button" onClick={() => setTab("page")} class="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            Change address
          </button>
        </div>
        {showQr && liveUrl && (
          <div class="mt-5">
            <QrModal url={liveUrl} slug={slug} />
          </div>
        )}
      </section>

      <div class="grid gap-6 md:grid-cols-2">
        <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p class="text-xs font-semibold tracking-wide text-slate-400 uppercase">Subscription</p>
          <p class="mt-2 text-lg font-bold text-slate-900">{planLabel} plan</p>
          <p class="mt-1 text-sm text-slate-600">
            {subscriptionStatus ? `Status: ${subscriptionStatus}` : "No subscription record yet."}
          </p>
          <button type="button" onClick={() => setTab("subscription")} class="mt-4 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            Manage subscription
          </button>
        </section>

        <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p class="text-xs font-semibold tracking-wide text-slate-400 uppercase">Custom domain</p>
          <p class="mt-2 text-lg font-bold text-slate-900">
            {domain ? domain.hostname : `${slug}.${appHost}`}
          </p>
          <p class="mt-1 text-sm text-slate-600">
            {domain
              ? `Status: ${domain.status === "suspended" ? "Suspended (Free plan)" : domain.status} · SSL: ${domain.sslStatus}`
              : "Using your monogram.cv subdomain."}
          </p>
          <button type="button" onClick={() => setTab("domains")} class="mt-4 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            Manage domains
          </button>
        </section>
      </div>
    </div>
  );

  const pageTab = (
    <div class="space-y-6">
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 class="text-lg font-bold text-slate-900">Your page address</h2>
        <p class="mt-1 text-sm text-slate-600">
          Your page lives at <span class="font-mono">{slug}.{appHost}</span>. Change the handle any time; the old address stops working once changed.
        </p>
        <label class="mt-4 flex flex-wrap items-center gap-2">
          <span class="text-sm font-semibold text-slate-600">Handle</span>
          <input
            class="w-48 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            value={slugInput}
            aria-label="Subdomain handle"
            onInput={(e) => setSlugInput((e.target as HTMLInputElement).value)}
          />
          <span class="font-mono text-sm text-slate-400">.{appHost}</span>
          <button
            type="button"
            disabled={busy || slugInput.trim().toLowerCase() === slug}
            onClick={renameSlug}
            class="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40"
          >
            Update handle
          </button>
        </label>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold text-slate-900">Publishing</h2>
            <p class="mt-1 text-sm text-slate-600">
              {isPublished ? "Your page is live. Publish updates after editing to freeze the current draft." : "Your page is a draft. Publish when you are ready for it to go live."}
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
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
            <a href="/dashboard/editor" class="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50">
              Edit page content
            </a>
          </div>
        </div>
        <div class="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => setShowQr((v) => !v)} class="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            QR code
          </button>
        </div>
        {showQr && liveUrl && (
          <div class="mt-5">
            <QrModal url={liveUrl} slug={slug} />
          </div>
        )}
      </section>
    </div>
  );

  const domainsTab = (
    <div>
      <DomainSettings
        plan={plan}
        appHost={appHost}
        domain={domain as DomainSettingsDomain | null}
        isPublished={isPublished}
        onDomainChange={(next) => setDomain(next as DomainRecord | null)}
        onNotice={setNotice}
        onUpgrade={openBillingCheckout}
      />
    </div>
  );

  const subscriptionTab = (
    <div>
      <BillingSettings
        plan={plan}
        subscriptionStatus={subscriptionStatus}
        currentPeriodEnd={currentPeriodEnd}
        hasCustomerPortal={hasCustomerPortal}
        billingProvider={billingProvider}
        onUpgrade={openBillingCheckout}
        onManageSubscription={openBillingPortal}
      />
    </div>
  );

  const accountTab = (
    <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 class="text-lg font-bold text-slate-900">Account</h2>
      <dl class="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt class="text-xs font-semibold tracking-wide text-slate-400 uppercase">Email</dt>
          <dd class="mt-1 font-semibold text-slate-900">{email ?? "Signed in"}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold tracking-wide text-slate-400 uppercase">Plan</dt>
          <dd class="mt-1 font-semibold text-slate-900">{planLabel}</dd>
        </div>
      </dl>
      {hasClerk ? (
        <button
          type="button"
          onClick={openClerkProfile}
          class="mt-5 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
        >
          Manage account
        </button>
      ) : (
        <p class="mt-5 text-sm text-slate-600">
          Account management is unavailable in this environment.
        </p>
      )}
    </section>
  );

  return shell(
    <>
      {tab === "overview" && overview}
      {tab === "page" && pageTab}
      {tab === "domains" && domainsTab}
      {tab === "subscription" && subscriptionTab}
      {tab === "account" && accountTab}
    </>,
  );
}

export default DashboardApp;
