import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { DomainRecord, PortfolioRecord, UserRecord } from "../../lib/repos/types";
import { deriveMonogramInitials } from "../../lib/presets/roles";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import {
  DEFAULT_APP_HOST,
  buildPortfolioPath,
  buildPortfolioUrl,
  buildTenantBaseUrl,
} from "../../lib/routing/host";
import {
  claimDraftWithSlug,
  reconcileOnboardingClaim,
  type WizardDraftLike,
} from "../console/onboarding-claim";
import { createOnboardingDeps, fetchJson } from "../console/onboarding-client";
import { BillingSettings, type BillingPeriodEnd } from "../console/BillingSettings";
import {
  DomainSettings,
  domainStatusLabel,
  domainSslStatusLabel,
  type DomainSettingsDomain,
} from "../console/DomainSettings";
import { QrModal } from "../console/QrModal";
import {
  cleanPortfolioDraft,
  validatePortfolioDraft,
  type DraftValidationError,
  type EditorSection,
} from "../console/portfolio-draft";
import { DashboardEditor } from "./DashboardEditor";
import { DashboardInquiries } from "./DashboardInquiries";
import { OnboardingFlow } from "./OnboardingFlow";
import { MonogramAvatar } from "../../themes/components/MonogramAvatar";
import { THEME_REGISTRY } from "../../themes/registry";

export interface DashboardAppProps {
  appHost?: string;
  authenticated?: boolean;
  isAdmin?: boolean;
  initialTab?: DashboardTab;
  initialHandle?: string | null;
  billingAvailable?: boolean;
  domainsAvailable?: boolean;
}

type DashboardStatus = "loading" | "ready" | "empty" | "conflict" | "error";
export type DashboardTab =
  | "overview"
  | "editor"
  | "inquiries"
  | "domains"
  | "subscription"
  | "account";

export const DASHBOARD_TABS: ReadonlyArray<{
  id: DashboardTab;
  label: string;
  hint: string;
}> = [
  { id: "overview", label: "Overview", hint: "Status at a glance" },
  { id: "editor", label: "Editor", hint: "Page content and preview" },
  { id: "inquiries", label: "Inquiries", hint: "Messages from your page" },
  { id: "domains", label: "Domains", hint: "Custom domain" },
  { id: "subscription", label: "Subscription", hint: "Plan and billing" },
  { id: "account", label: "Account", hint: "Sign-in and profile" },
];

export function parseDashboardTab(raw: string | null | undefined): DashboardTab {
  const match = DASHBOARD_TABS.find((item) => item.id === raw);
  return match ? match.id : "overview";
}

type ConsoleUserLike = Partial<UserRecord> & {
  subscriptionStatus?: string | null;
  currentPeriodEnd?: BillingPeriodEnd;
  hasCustomerPortal?: boolean;
  billingProvider?: string | null;
};

function signOut(): void {
  void fetch("/api/auth/sign-out", { method: "POST", credentials: "same-origin" })
    .catch(() => undefined)
    .finally(() => {
      window.location.href = "/";
    });
}

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900";
const secondaryBtn = `inline-flex min-h-[44px] items-center justify-center rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 ${focusRing}`;
const primaryBtn = `inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--mk-accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--mk-accent-strong)] disabled:opacity-40 ${focusRing}`;

export function DashboardApp({
  appHost = DEFAULT_APP_HOST,
  authenticated = false,
  isAdmin = false,
  initialTab = "overview",
  initialHandle = null,
  billingAvailable = true,
  domainsAvailable = true,
}: DashboardAppProps) {
  const [status, setStatus] = useState<DashboardStatus>("loading");
  const [tab, setTab] = useState<DashboardTab>(initialTab);
  const [plan, setPlan] = useState<Plan>("free");
  const [email, setEmail] = useState<string | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioRecord | null>(null);
  const [profile, setProfile] = useState<PortfolioProfile | null>(null);
  const [savedProfile, setSavedProfile] = useState<PortfolioProfile | null>(null);
  const [dirty, setDirty] = useState(false);
  const [activeSection, setActiveSection] = useState<EditorSection>("identity");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [focusFieldId, setFocusFieldId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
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
  const [showAddressEditor, setShowAddressEditor] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showBillingSuccess, setShowBillingSuccess] = useState(false);
  const [conflict, setConflict] = useState<{
    draft: WizardDraftLike;
    slug: string;
    message: string;
  } | null>(null);
  const [retrySlug, setRetrySlug] = useState("");
  const [accountUser, setAccountUser] = useState<ConsoleUserLike | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);

  const applyPortfolio = (
    nextPortfolio: PortfolioRecord,
    user?: ConsoleUserLike | null,
    domainArg?: DomainRecord | null,
    options?: { syncDraft?: boolean },
  ) => {
    setPortfolio(nextPortfolio);
    setSlug(nextPortfolio.slug);
    setSlugInput(nextPortfolio.slug);
    setIsPublished(Boolean(nextPortfolio.isPublished));
    if (user?.plan) setPlan(user.plan);
    if (user) setAccountUser((current) => ({ ...current, ...user }));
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
    // Undefined = keep current domain (save/publish responses don't carry it).
    if (domainArg !== undefined) setDomain(domainArg ?? null);
    if (options?.syncDraft !== false) {
      const nextProfile = structuredClone(nextPortfolio.draftJson) as PortfolioProfile;
      setProfile(nextProfile);
      setSavedProfile(structuredClone(nextProfile));
      setDirty(false);
      setFieldErrors({});
      setSavedFlash(false);
    }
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
    if (result.user) {
      const emptyUser = result.user as ConsoleUserLike;
      setAccountUser(emptyUser);
      if (emptyUser.plan) setPlan(emptyUser.plan);
      if (typeof emptyUser.email === "string") setEmail(emptyUser.email);
      if ("subscriptionStatus" in emptyUser) {
        setSubscriptionStatus(emptyUser.subscriptionStatus ?? null);
      }
      if ("billingProvider" in emptyUser) {
        setBillingProvider(emptyUser.billingProvider ?? null);
      }
    }
    if (result.domain) setDomain(result.domain as DomainRecord);
    setStatus("empty");
  };

  useEffect(() => {
    if (status === "empty" && !onboardingDismissed) setOnboardingOpen(true);
  }, [status, onboardingDismissed]);

  const handleOnboardingCreated = (payload: {
    portfolio: unknown;
    normalizedNotice?: string[];
  }) => {
    const nextPortfolio = payload.portfolio as PortfolioRecord | null;
    if (!nextPortfolio) return;
    if (payload.normalizedNotice?.length) {
      setNotice(
        `Your first version used a Pro feature, so we adjusted it for the Free plan: ${payload.normalizedNotice.join(" ")}`,
      );
    }
    setOnboardingOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("onboarding");
      url.searchParams.delete("handle");
      window.history.replaceState(
        {},
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
    applyPortfolio(nextPortfolio, accountUser, domain);
  };

  const dismissOnboarding = () => {
    setOnboardingOpen(false);
    setOnboardingDismissed(true);
  };

  useEffect(() => {
    let billingSuccess = false;
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        const rawTab = params.get("tab");
        if (rawTab && DASHBOARD_TABS.some((item) => item.id === rawTab)) {
          setTab(rawTab as DashboardTab);
        }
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
        // Non-browser environment: skip URL state handling.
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

  useEffect(() => {
    if (!savedFlash || typeof window === "undefined") return;
    const timer = window.setTimeout(() => setSavedFlash(false), 3000);
    return () => window.clearTimeout(timer);
  }, [savedFlash]);

  useEffect(() => {
    if (!dirty || typeof window === "undefined") return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      (event as unknown as { returnValue: string }).returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  useEffect(() => {
    if (!focusFieldId || typeof document === "undefined") return;
    const target =
      document.getElementById(focusFieldId) ??
      document.getElementById(`editor-tab-${activeSection}`);
    target?.focus();
    setFocusFieldId(null);
  }, [focusFieldId, activeSection]);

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

  const discardDraft = () => {
    if (savedProfile) setProfile(structuredClone(savedProfile));
    setDirty(false);
    setFieldErrors({});
    setSavedFlash(false);
  };

  const syncTabUrl = (nextTab: DashboardTab) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextTab === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", nextTab);
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const changeTab = (nextTab: DashboardTab) => {
    if (nextTab === tab) return;
    if (dirty) {
      if (
        typeof window !== "undefined" &&
        !window.confirm("Discard unsaved changes?")
      ) {
        return;
      }
      discardDraft();
    }
    setTab(nextTab);
    syncTabUrl(nextTab);
  };

  const persistDraft = async (draft: PortfolioProfile): Promise<PortfolioRecord> => {
    const { status: code, body } = await fetchJson("/api/portfolio", {
      method: "PATCH",
      body: JSON.stringify({ draftJson: draft }),
    });
    if (code !== 200) {
      throw new Error(String(body.error ?? "Could not save your draft."));
    }
    return body.portfolio as PortfolioRecord;
  };

  const presentValidationErrors = (errors: DraftValidationError[], message: string) => {
    const map: Record<string, string> = {};
    for (const item of errors) {
      if (!map[item.fieldId]) map[item.fieldId] = item.message;
    }
    setFieldErrors(map);
    setError(message);
    const first = errors[0];
    if (first) {
      setActiveSection(first.section);
      setFocusFieldId(first.fieldId);
    }
  };

  const handleProfileChange = (next: PortfolioProfile) => {
    setProfile(next);
    setDirty(true);
    setFieldErrors({});
    setSavedFlash(false);
    setError(null);
  };

  const saveDraft = async (): Promise<boolean> => {
    if (!profile || saving || publishing) return false;
    const validationErrors = validatePortfolioDraft(profile);
    if (validationErrors.length) {
      presentValidationErrors(validationErrors, "Fix the highlighted fields before saving.");
      return false;
    }
    const cleaned = cleanPortfolioDraft(profile);
    setSaving(true);
    setError(null);
    try {
      const updated = await persistDraft(cleaned);
      applyPortfolio(updated, { plan } as UserRecord, undefined, { syncDraft: true });
      setSavedFlash(true);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your draft.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const publish = async (): Promise<void> => {
    if (!profile || saving || publishing) return;
    const validationErrors = validatePortfolioDraft(profile);
    if (validationErrors.length) {
      presentValidationErrors(validationErrors, "Fix the highlighted fields before publishing.");
      return;
    }
    const cleaned = cleanPortfolioDraft(profile);
    setPublishing(true);
    setError(null);
    try {
      await persistDraft(cleaned);
      const { status: code, body } = await fetchJson("/api/portfolio/publish", {
        method: "POST",
      });
      if (code !== 200) {
        throw new Error(String(body.error ?? "Could not publish."));
      }
      const published = body.portfolio as PortfolioRecord;
      applyPortfolio(published, { plan } as UserRecord, undefined, { syncDraft: true });
      setNotice(
        `Published at ${String(body.liveUrl ?? buildPortfolioUrl(published.slug, appHost))}`,
      );
    } catch (err) {
      // Keep the draft and dirty flag so the user can retry.
      setError(
        err instanceof Error
          ? err.message
          : "Could not publish. Your draft is kept — please try again.",
      );
    } finally {
      setPublishing(false);
    }
  };

  const unpublish = () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Unpublish your site? Your draft is kept.")
    ) {
      return;
    }
    return runAction(async () => {
      const { status: code, body } = await fetchJson("/api/portfolio/unpublish", {
        method: "POST",
      });
      if (code !== 200) throw new Error(String(body.error ?? "Could not unpublish."));
      const updated = body.portfolio as PortfolioRecord;
      applyPortfolio(updated, { plan } as UserRecord, undefined, { syncDraft: false });
      setNotice("Unpublished — your draft is kept, the public site is down.");
    });
  };

  const renameSlug = () =>
    runAction(async () => {
      const nextSlug = slugInput.trim().toLowerCase();
      if (!nextSlug || nextSlug === slug) return;
      const { status: code, body } = await fetchJson("/api/portfolio", {
        method: "PATCH",
        body: JSON.stringify({ slug: nextSlug }),
      });
      if (code !== 200) throw new Error(String(body.error ?? "Could not change your page address."));
      const updated = body.portfolio as PortfolioRecord;
      applyPortfolio(updated, { plan } as UserRecord, undefined, { syncDraft: false });
      setShowAddressEditor(false);
      setNotice(
        updated.isPublished
          ? `Your site moved to ${appHost}${buildPortfolioPath(nextSlug)} — the old address now returns 404.`
          : "Page address updated.",
      );
    });

  const openBillingCheckout = async (): Promise<void> => {
    if (!billingAvailable) {
      setNotice("Paid plans are coming soon. Your Free page works now.");
      return;
    }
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
    if (!billingAvailable) {
      setNotice("Paid plan management is coming soon.");
      return;
    }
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
      : buildPortfolioUrl(slug, appHost, devPort)
    : "";
  const pageTitle = profile?.identity.fullName ?? "Your page";
  const accountName =
    accountUser?.name?.trim() || profile?.identity.fullName || email || "Your account";
  const accountAvatar = profile?.identity.avatar ?? {
    mode: "monogram" as const,
    initials: deriveMonogramInitials(accountName),
    accentColor: "#9F1D2C",
  };

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const shell = (content: ComponentChildren) => (
    <div class="flex min-h-screen flex-col bg-[var(--mk-paper)] text-slate-900">
      <header class="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div class="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div class="flex min-w-0 items-center gap-3">
            <a href="/" class={`mk-display flex items-center gap-2 text-[17px] font-extrabold tracking-[-0.02em] ${focusRing}`}>
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--mk-accent)] text-[13px] font-extrabold text-white">
                M
              </span>
              <span>Monogram</span>
            </a>
            <span class="hidden h-4 w-px bg-slate-200 sm:block" aria-hidden="true" />
            <span class="hidden text-[13px] font-semibold text-slate-500 sm:block">Dashboard</span>
          </div>
          <div class="flex items-center gap-2 text-sm font-medium">
            {isAdmin && (
              <a href="/admin" class={`${secondaryBtn} hidden sm:inline-flex`}>
                Admin
              </a>
            )}
            {isPublished && liveUrl && (
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                class={secondaryBtn}
              >
                View site
              </a>
            )}
            {authenticated && (
              <>
                <button
                  type="button"
                  onClick={() => changeTab("account")}
                  aria-label="Open account"
                  class={`flex min-h-[44px] items-center gap-2 rounded-full py-1 pl-1 pr-1 sm:pr-3 ${focusRing}`}
                >
                  <MonogramAvatar
                    avatar={accountAvatar}
                    fullName={accountName}
                    size={36}
                    class="h-9 w-9 rounded-full object-cover ring-2 ring-white"
                  />
                  <span class="hidden max-w-[150px] truncate text-[12.5px] font-semibold text-slate-700 sm:block">
                    {accountName}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  class={secondaryBtn}
                >
                  Sign out
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <div class="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        <nav aria-label="Dashboard sections" class="w-full min-w-0 shrink-0 lg:w-56">
          <div class="flex gap-1 overflow-x-auto rounded-[22px] border border-slate-200 bg-white p-2 shadow-[0_1px_2px_rgb(26_23_20/0.04)] lg:flex-col lg:overflow-visible">
            {DASHBOARD_TABS.map((item) => (
              <button
                key={item.id}
                id={`dashboard-tab-${item.id}`}
                type="button"
                aria-current={tab === item.id ? "page" : undefined}
                onClick={() => changeTab(item.id)}
                class={`min-h-[44px] shrink-0 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition lg:w-full ${
                  tab === item.id
                    ? "bg-[var(--mk-accent-soft)] text-[var(--mk-accent-strong)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--mk-accent)_18%,transparent)]"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                } ${focusRing}`}
              >
                <span class="flex items-center gap-2">
                  <span class="block">{item.label}</span>
                  {item.id === "editor" && dirty && (
                    <span class="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                  )}
                </span>
                <span
                  class={`block text-[11px] font-normal ${
                    tab === item.id ? "text-[var(--mk-accent-strong)] opacity-75" : "text-slate-500"
                  }`}
                >
                  {item.hint}
                </span>
              </button>
            ))}
          </div>
        </nav>

        <main class="min-w-0 flex-1">
          {showBillingSuccess && (
            <div
              role="status"
              class="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
            >
              Payment successful — welcome to Pro! Your subscription is active and your plan has been
              updated.
            </div>
          )}
          {notice && (
            <div
              role="status"
              class="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
            >
              {notice}
            </div>
          )}
          {error && (
            <div
              role="alert"
              class="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}
          {content}
        </main>
      </div>

      {showQr && liveUrl && (
        <QrModal url={liveUrl} slug={slug} onClose={() => setShowQr(false)} />
      )}

      {onboardingOpen && (
        <OnboardingFlow
          open={onboardingOpen}
          plan={plan}
          user={
            accountUser
              ? {
                  name: accountUser.name ?? null,
                  email: accountUser.email ?? null,
                }
              : null
          }
          initialHandle={initialHandle}
          onClose={dismissOnboarding}
          onCreated={handleOnboardingCreated}
        />
      )}
    </div>
  );

  if (status === "loading") {
    return shell(
      <div aria-busy="true" aria-label="Loading dashboard" class="space-y-6">
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div class="h-4 w-24 animate-pulse rounded bg-slate-200" />
          <div class="mt-3 h-8 w-48 animate-pulse rounded bg-slate-200" />
          <div class="mt-4 h-4 w-64 max-w-full animate-pulse rounded bg-slate-100" />
          <div class="mt-5 flex gap-2">
            <div class="h-10 w-28 animate-pulse rounded-full bg-slate-100" />
            <div class="h-10 w-24 animate-pulse rounded-full bg-slate-100" />
          </div>
        </div>
        <div class="grid gap-6 md:grid-cols-2">
          {[0, 1].map((card) => (
            <div key={card} class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div class="h-4 w-24 animate-pulse rounded bg-slate-200" />
              <div class="mt-3 h-6 w-36 animate-pulse rounded bg-slate-200" />
              <div class="mt-3 h-4 w-full animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>,
    );
  }

  if (status === "empty") {
    return shell(
      <div class="rounded-[28px] border border-slate-200 bg-white px-6 py-12 text-center shadow-[0_24px_48px_-32px_rgb(26_23_20/0.25)] sm:px-12 sm:py-16">
        <p class="mk-eyebrow justify-center">Let&rsquo;s get your page live</p>
        <h1 class="mk-display mt-4 text-[36px] font-extrabold leading-[1.05] tracking-[-0.025em] sm:text-[46px]">
          Your portfolio starts here.
        </h1>
        <p class="mx-auto mt-4 max-w-[48ch] text-[15.5px] leading-[1.65] text-slate-600">
          Pick your profession, choose a theme, and confirm the basics. We&rsquo;ll set up the page with sample content you can edit at any time.
        </p>
        <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setOnboardingDismissed(false);
              setOnboardingOpen(true);
            }}
            class={`${primaryBtn} px-6 py-3`}
          >
            Open setup →
          </button>
          <a href="/wizard" class={secondaryBtn}>
            Build a preview first
          </a>
        </div>
      </div>,
    );
  }

  if (status === "conflict" && conflict) {
    return shell(
      <div
        class="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10"
        role="alertdialog"
        aria-label="Handle already taken"
      >
        <h1 class="text-2xl font-extrabold tracking-tight">That handle is taken</h1>
        <p class="mt-3 leading-relaxed text-slate-600">
          {appHost}{buildPortfolioPath(conflict.slug)} was just claimed by someone else. Pick a different handle and
          we&rsquo;ll publish your preview under it straight away — your answers are saved.
        </p>
        <label class="mt-6 block text-left">
          <span class="block text-xs font-semibold tracking-wide text-slate-500 uppercase">
            New handle
          </span>
          <span class="mt-1 flex items-center gap-2">
            <span class="shrink-0 font-mono text-sm text-slate-400">{appHost}/p/</span>
            <input
              class="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              value={retrySlug}
              placeholder="your-name"
              aria-label="New handle"
              onInput={(e) => setRetrySlug((e.target as HTMLInputElement).value)}
            />
          </span>
        </label>
        <button
          type="button"
          disabled={busy || !retrySlug.trim()}
          onClick={claimWithRetrySlug}
          class={`mt-6 w-full ${primaryBtn} py-3`}
        >
          {busy ? "Claiming…" : "Claim this handle →"}
        </button>
      </div>,
    );
  }

  if (status === "error" || !portfolio || !profile) {
    return shell(
      <div
        role="alert"
        class="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm"
      >
        <h1 class="text-2xl font-extrabold tracking-tight">We couldn&rsquo;t load your dashboard</h1>
        <p class="mt-3 text-slate-600">{error ?? "Please try again."}</p>
        <button
          type="button"
          onClick={() => void load()}
          class={`mt-6 ${primaryBtn} px-6 py-3`}
        >
          Try again
        </button>
      </div>,
    );
  }

  const planLabel = plan === "pro" ? "Pro" : "Free";
  const statusLabel = isPublished ? "Live" : "Draft";
  const planFact =
    plan === "pro"
      ? "All 9 themes, up to 8 work items, custom domains, and badge hiding."
      : "Aurelia, Meridian, and Monograph themes, up to 4 work items. Pro adds six more themes, custom domains, and badge hiding.";
  const domainSummary = domain
    ? `${domainStatusLabel(domain.status)} · ${domainSslStatusLabel(domain.sslStatus)}`
    : `Using your ${appHost} page address.`;

  const overview = (
    <div class="space-y-6">
      <section class="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgb(26_23_20/0.04)] sm:p-8">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0">
            <p class="mk-eyebrow">Your page</p>
            <h1 class="mk-display mt-2 text-[34px] font-extrabold leading-[1.08] tracking-[-0.025em] text-slate-900 sm:text-[42px]">
              {pageTitle}
            </h1>
            <p class="mt-1 flex flex-wrap items-center gap-2 font-mono text-sm font-semibold text-slate-700">
              <span class="break-all">{appHost}{buildPortfolioPath(slug)}</span>
              <span
                class={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  isPublished ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-[var(--mk-body)]"
                }`}
              >
                {statusLabel}
              </span>
            </p>
            <div class="mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--mk-accent-soft)] px-3 py-1.5 text-[12px] font-semibold text-[var(--mk-accent-strong)]">
              <span class="h-2 w-2 rounded-full bg-[var(--mk-accent)]" aria-hidden="true" />
              {profile ? THEME_REGISTRY[profile.theme.id]?.name ?? profile.theme.id : "Theme"}
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => changeTab("editor")}
              class={primaryBtn}
            >
              Edit page
            </button>
            {isPublished && liveUrl && (
              <a href={liveUrl} target="_blank" rel="noreferrer" class={secondaryBtn}>
                View live
              </a>
            )}
          </div>
        </div>

        <div class="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => void copyUrl()} class={secondaryBtn}>
            {copied ? "Copied ✓" : "Copy URL"}
          </button>
          <button type="button" onClick={() => setShowQr(true)} class={secondaryBtn}>
            QR code
          </button>
          <button
            type="button"
            aria-expanded={showAddressEditor}
            onClick={() => setShowAddressEditor((open) => !open)}
            class={secondaryBtn}
          >
            Change address
          </button>
        </div>

        {showAddressEditor && (
          <div class="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <label class="block text-sm font-semibold text-slate-700" for="overview-page-address">
              Page address
            </label>
            <div class="mt-2 flex flex-wrap items-center gap-2">
              <span class="font-mono text-sm text-slate-500">{appHost}/p/</span>
              <input
                id="overview-page-address"
                class="min-h-[44px] w-52 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                value={slugInput}
                aria-label="Page address handle"
                onInput={(e) => setSlugInput((e.target as HTMLInputElement).value)}
              />
              <button
                type="button"
                disabled={busy || slugInput.trim().toLowerCase() === slug}
                onClick={renameSlug}
                class={secondaryBtn}
              >
                Update handle
              </button>
            </div>
            <p class="mt-2 text-sm text-slate-600">
              Your page lives at <span class="font-mono">{appHost}{buildPortfolioPath(slug)}</span>. The old address stops working once changed.
            </p>
          </div>
        )}
      </section>

      <div class="grid gap-6 md:grid-cols-2">
        <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p class="text-xs font-semibold tracking-wide text-slate-500 uppercase">Subscription</p>
          <p class="mt-2 text-lg font-bold text-slate-900">{planLabel} plan</p>
          <p class="mt-1 text-sm text-slate-600">{planFact}</p>
          {plan === "free" ? (
            billingAvailable ? (
              <button
                type="button"
                onClick={() => void runAction(openBillingCheckout)}
                class={`mt-4 ${primaryBtn}`}
              >
                Upgrade to Pro
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled
                  class={`mt-4 ${primaryBtn} cursor-not-allowed`}
                >
                  Upgrade to Pro — coming soon
                </button>
                <p class="mt-2 text-sm text-slate-600">
                  Paid plans are coming soon. Your Free page works now.
                </p>
              </>
            )
          ) : (
            <button
              type="button"
              onClick={() => changeTab("subscription")}
              class={`mt-4 ${secondaryBtn}`}
            >
              Manage subscription
            </button>
          )}
        </section>

        <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p class="text-xs font-semibold tracking-wide text-slate-500 uppercase">Custom domain</p>
          <p class="mt-2 break-all text-lg font-bold text-slate-900">
            {domain ? domain.hostname : `${appHost}${buildPortfolioPath(slug)}`}
          </p>
          <p class="mt-1 text-sm text-slate-600">{domainSummary}</p>
          <button
            type="button"
            onClick={() => changeTab("domains")}
            class={`mt-4 ${secondaryBtn}`}
          >
            Manage domains
          </button>
        </section>
      </div>
    </div>
  );

  const editorTab = (
    <DashboardEditor
      profile={profile}
      plan={plan}
      appHost={appHost}
      slug={slug}
      liveUrl={liveUrl}
      billingAvailable={billingAvailable}
      isPublished={isPublished}
      dirty={dirty}
      saving={saving}
      publishing={publishing}
      saved={savedFlash}
      activeSection={activeSection}
      fieldErrors={fieldErrors}
      onSectionChange={setActiveSection}
      onProfileChange={handleProfileChange}
      onSave={() => void saveDraft()}
      onDiscard={discardDraft}
      onPublish={() => void publish()}
      onUnpublish={unpublish}
      onOpenQr={() => setShowQr(true)}
      onUpgrade={() => runAction(openBillingCheckout)}
    />
  );

  const inquiriesTab = <DashboardInquiries enabled={Boolean(profile?.inquiry?.enabled)} />;

  const domainsTab = (
    <div>
      <DomainSettings
        plan={plan}
        appHost={appHost}
        slug={slug}
        domainsAvailable={domainsAvailable}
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
        billingAvailable={billingAvailable}
        onUpgrade={openBillingCheckout}
        onManageSubscription={openBillingPortal}
      />
    </div>
  );

  const accountTab = (
    <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section class="rounded-[22px] border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgb(26_23_20/0.04)] sm:p-8">
        <div class="flex flex-wrap items-center gap-4">
          <MonogramAvatar
            avatar={accountAvatar}
            fullName={accountName}
            size={72}
            class="h-[72px] w-[72px] rounded-2xl object-cover"
          />
          <div class="min-w-0">
            <p class="mk-eyebrow">Your account</p>
            <h2 class="mk-display mt-1.5 text-[28px] font-bold leading-tight tracking-[-0.02em]">
              {accountName}
            </h2>
            {email && <p class="mt-1 break-all text-sm text-slate-600">{email}</p>}
          </div>
        </div>

        <dl class="mt-7 grid gap-4 border-t border-slate-100 pt-6 text-sm sm:grid-cols-2">
          <div>
            <dt class="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">Email</dt>
            <dd class="mt-1 break-all font-semibold text-slate-900">{email ?? "Not available"}</dd>
          </div>
          <div>
            <dt class="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">Plan</dt>
            <dd class="mt-1 font-semibold text-slate-900">{planLabel}</dd>
          </div>
          <div>
            <dt class="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">Page address</dt>
            <dd class="mt-1 break-all font-mono text-[12.5px] font-semibold text-slate-900">
              {appHost}{buildPortfolioPath(slug)}
            </dd>
          </div>
          <div>
            <dt class="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">Status</dt>
            <dd class="mt-1 inline-flex items-center gap-2 font-semibold text-slate-900">
              <span class={`h-2 w-2 rounded-full ${isPublished ? "bg-emerald-500" : "bg-amber-500"}`} aria-hidden="true" />
              {statusLabel}
            </dd>
          </div>
        </dl>

        <div class="mt-7 flex flex-wrap gap-2 border-t border-slate-100 pt-6">
          <button
            type="button"
            onClick={() => {
              setActiveSection("identity");
              changeTab("editor");
            }}
            class={primaryBtn}
          >
            Edit profile content
          </button>
          <button type="button" onClick={signOut} class={secondaryBtn}>
            Sign out
          </button>
          {isAdmin && (
            <a href="/admin" class={secondaryBtn}>
              Admin console
            </a>
          )}
        </div>
      </section>

      <aside class="rounded-[22px] border border-slate-200 bg-[var(--mk-accent-soft)] p-6 sm:p-8">
        <p class="mk-eyebrow">Profile image</p>
        <div class="mt-5 flex justify-center">
          <MonogramAvatar
            avatar={accountAvatar}
            fullName={accountName}
            size={128}
            class="h-32 w-32 rounded-[28px] object-cover shadow-[0_18px_36px_-24px_rgb(26_23_20/0.4)]"
          />
        </div>
        <p class="mt-5 text-center text-[13px] leading-[1.55] text-slate-600">
          This image appears in your dashboard, account page, and chosen theme. Add a photo or update your monogram in the editor.
        </p>
        <button
          type="button"
          onClick={() => {
            setActiveSection("identity");
            changeTab("editor");
          }}
          class={`mt-5 w-full ${secondaryBtn}`}
        >
          Change profile image
        </button>
      </aside>
    </div>
  );

  return shell(
    <>
      {tab === "overview" && overview}
      {tab === "editor" && editorTab}
      {tab === "inquiries" && inquiriesTab}
      {tab === "domains" && domainsTab}
      {tab === "subscription" && subscriptionTab}
      {tab === "account" && accountTab}
    </>,
  );
}

export default DashboardApp;
