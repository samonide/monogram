import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import type { DomainRecord, PortfolioRecord, UserRecord } from "../../lib/repos/types";
import { deriveMonogramInitials } from "../../lib/presets/roles";
import {
  validateSlug,
  type Plan,
  type PortfolioSchemaV1 as PortfolioProfile,
  type ThemeId,
} from "../../lib/schema/portfolio";
import {
  DEFAULT_APP_HOST,
  buildPortfolioPath,
  buildPortfolioUrl,
  buildTenantBaseUrl,
} from "../../lib/routing/host";
import { safeRedirectPath } from "../../lib/auth-flow";
import {
  claimDraftWithSlug,
  reconcileOnboardingClaim,
  type WizardDraftLike,
} from "../console/onboarding-claim";
import { createOnboardingDeps, fetchJson } from "../console/onboarding-client";
import {
  DomainSettings,
  type DomainSettingsDomain,
} from "../console/DomainSettings";
import { QrModal } from "../console/QrModal";
import { cleanPortfolioDraft } from "../console/portfolio-draft";
import { DashboardInquiries } from "./DashboardInquiries";
import { DashboardOverview } from "./DashboardOverview";
import { ThemeGallery } from "./ThemeGallery";
import { AnalyticsSeoPanel } from "./AnalyticsSeoPanel";
import { OnboardingFlow } from "./OnboardingFlow";
import { MonogramAvatar } from "../../themes/components/MonogramAvatar";
import { THEME_REGISTRY } from "../../themes/registry";

export interface DashboardAppProps {
  appHost?: string;
  authenticated?: boolean;
  isAdmin?: boolean;
  initialTab?: DashboardTab;
  initialHandle?: string | null;
  domainsAvailable?: boolean;
}

type DashboardStatus = "loading" | "ready" | "empty" | "conflict" | "error";
export type DashboardTab =
  | "overview"
  | "editor"
  | "themes"
  | "inquiries"
  | "analytics"
  | "domains"
  | "account";

export const DASHBOARD_TABS: ReadonlyArray<{
  id: DashboardTab;
  label: string;
  hint: string;
}> = [
  { id: "overview", label: "Overview", hint: "Status & checklist" },
  { id: "editor", label: "Visual Editor", hint: "Open Studio" },
  { id: "themes", label: "Themes Gallery", hint: "All 9 themes" },
  { id: "inquiries", label: "Inquiries", hint: "Messages from your page" },
  { id: "analytics", label: "Analytics & SEO", hint: "Views & social card" },
  { id: "domains", label: "Domains", hint: "Handle, QR & domain" },
  { id: "account", label: "Account", hint: "Sign-in and profile" },
];

export function parseDashboardTab(raw: string | null | undefined): DashboardTab {
  const match = DASHBOARD_TABS.find((item) => item.id === raw);
  return match ? match.id : "overview";
}

type ConsoleUserLike = Partial<UserRecord>;

function signOut(): void {
  void fetch("/api/auth/sign-out", { method: "POST", credentials: "same-origin" })
    .catch(() => undefined)
    .finally(() => {
      window.location.href = "/";
    });
}

const secondaryBtn = "db-btn-secondary";
const primaryBtn = "db-btn-primary";

function NavIcon({ id }: { id: DashboardTab }) {
  const cls = "h-[15px] w-[15px] shrink-0";
  switch (id) {
    case "overview":
      return (
        <svg viewBox="0 0 16 16" fill="none" class={cls} aria-hidden="true">
          <rect x="2" y="2" width="5" height="5" rx="1.2" stroke="currentColor" stroke-width="1.4" />
          <rect x="9" y="2" width="5" height="5" rx="1.2" stroke="currentColor" stroke-width="1.4" />
          <rect x="2" y="9" width="5" height="5" rx="1.2" stroke="currentColor" stroke-width="1.4" />
          <rect x="9" y="9" width="5" height="5" rx="1.2" stroke="currentColor" stroke-width="1.4" />
        </svg>
      );
    case "editor":
      return (
        <svg viewBox="0 0 16 16" fill="none" class={cls} aria-hidden="true">
          <path d="M11.3 2.7a1.5 1.5 0 0 1 2.1 2.1L5.8 12.4 2.5 13.5l1.1-3.3 7.7-7.5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
        </svg>
      );
    case "themes":
      return (
        <svg viewBox="0 0 16 16" fill="none" class={cls} aria-hidden="true">
          <rect x="2" y="2.5" width="12" height="11" rx="1.5" stroke="currentColor" stroke-width="1.4" />
          <path d="M2 6h12M6.5 6v7.5" stroke="currentColor" stroke-width="1.4" />
        </svg>
      );
    case "inquiries":
      return (
        <svg viewBox="0 0 16 16" fill="none" class={cls} aria-hidden="true">
          <rect x="2" y="3" width="12" height="10" rx="1.5" stroke="currentColor" stroke-width="1.4" />
          <path d="m2.5 4.5 5.5 4 5.5-4" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
        </svg>
      );
    case "analytics":
      return (
        <svg viewBox="0 0 16 16" fill="none" class={cls} aria-hidden="true">
          <path d="M3 13V8.5M8 13V4M13 13V6.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        </svg>
      );
    case "domains":
      return (
        <svg viewBox="0 0 16 16" fill="none" class={cls} aria-hidden="true">
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.4" />
          <path d="M2.5 8h11M8 2.5c1.7 1.7 2.2 3.6 2.2 5.5S9.7 11.8 8 13.5C6.3 11.8 5.8 9.9 5.8 8S6.3 4.2 8 2.5Z" stroke="currentColor" stroke-width="1.3" />
        </svg>
      );
    case "account":
      return (
        <svg viewBox="0 0 16 16" fill="none" class={cls} aria-hidden="true">
          <circle cx="8" cy="5.5" r="2.5" stroke="currentColor" stroke-width="1.4" />
          <path d="M3 13.5c.7-2.4 2.6-3.5 5-3.5s4.3 1.1 5 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
        </svg>
      );
  }
}

export const UNREAD_INQUIRIES_POLL_MS = 30_000;

interface UnreadRefreshOptions {
  fetchImpl?: typeof fetch;
  win?: Pick<Window, "addEventListener" | "removeEventListener" | "setInterval" | "clearInterval">;
  doc?: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
  intervalMs?: number;
  getEpoch?: () => number;
  onCount: (count: number) => void;
}

/**
 * Keeps the sidebar Inquiries unread badge live while /dashboard stays open:
 * fetches immediately, refetches on window focus / visible visibilitychange,
 * polls every 30s only while visible, aborts overlapping requests, and skips
 * stale responses when a newer local unread count arrived via onUnreadChange.
 */
export function subscribeUnreadInquiriesRefresh({
  fetchImpl = fetch,
  win = typeof window !== "undefined" ? window : undefined,
  doc = typeof document !== "undefined" ? document : undefined,
  intervalMs = UNREAD_INQUIRIES_POLL_MS,
  getEpoch = () => 0,
  onCount,
}: UnreadRefreshOptions): () => void {
  let disposed = false;
  let activeController: AbortController | null = null;
  let timer: number | null = null;
  let lastTriggerAt = 0;

  const isVisible = () => !doc || doc.visibilityState !== "hidden";

  const stopPolling = () => {
    if (timer !== null && win) {
      win.clearInterval(timer);
    }
    timer = null;
  };

  const abortInFlight = () => {
    if (activeController) {
      activeController.abort();
      activeController = null;
    }
  };

  const refresh = (dedupe = false) => {
    if (disposed || !isVisible()) return;
    const now = Date.now();
    if (dedupe && lastTriggerAt > 0 && now - lastTriggerAt < 500) return;
    lastTriggerAt = now;
    abortInFlight();
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    activeController = controller;
    const startEpoch = getEpoch();

    void Promise.resolve(
      fetchImpl("/api/inquiries", {
        credentials: "same-origin",
        headers: { Accept: "application/json" },
        signal: controller?.signal,
      }),
    )
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ inquiries?: Array<{ status?: string }> }>)
          : null,
      )
      .then((data) => {
        if (
          disposed ||
          controller?.signal.aborted ||
          getEpoch() !== startEpoch ||
          !Array.isArray(data?.inquiries)
        ) {
          return;
        }
        onCount(data.inquiries.filter((row) => row.status === "unread").length);
      })
      .catch(() => undefined)
      .finally(() => {
        if (activeController === controller) activeController = null;
      });
  };

  const syncPolling = () => {
    if (!win) return;
    if (!isVisible()) {
      stopPolling();
      return;
    }
    if (timer === null) {
      timer = win.setInterval(refresh, intervalMs);
    }
  };

  const onFocus = () => {
    if (!isVisible()) return;
    syncPolling();
    refresh(true);
  };

  const onVisibilityChange = () => {
    if (isVisible()) {
      syncPolling();
      refresh(true);
    } else {
      stopPolling();
      abortInFlight();
    }
  };

  refresh();
  syncPolling();
  win?.addEventListener("focus", onFocus);
  doc?.addEventListener("visibilitychange", onVisibilityChange);

  return () => {
    disposed = true;
    stopPolling();
    abortInFlight();
    win?.removeEventListener("focus", onFocus);
    doc?.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

export function DashboardApp({
  appHost = DEFAULT_APP_HOST,
  authenticated = false,
  isAdmin = false,
  initialTab = "overview",
  initialHandle = null,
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
  const [slug, setSlug] = useState("");
  const [slugInput, setSlugInput] = useState("");
  const [slugCheck, setSlugCheck] = useState<
    | { status: "idle" }
    | { status: "checking" }
    | { status: "available"; slug: string }
    | { status: "unavailable"; message: string }
  >({ status: "idle" });
  const [isPublished, setIsPublished] = useState(false);
  const [domain, setDomain] = useState<DomainRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [conflict, setConflict] = useState<{
    draft: WizardDraftLike;
    slug: string;
    message: string;
  } | null>(null);
  const [retrySlug, setRetrySlug] = useState("");
  const [accountUser, setAccountUser] = useState<ConsoleUserLike | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [unreadInquiries, setUnreadInquiries] = useState(0);
  const [inquiriesRefreshTick, setInquiriesRefreshTick] = useState(0);
  const [pendingTab, setPendingTab] = useState<DashboardTab | null>(null);
  const discardDialogRef = useRef<HTMLDivElement>(null);
  const keepEditingBtnRef = useRef<HTMLButtonElement>(null);
  const discardTriggerRef = useRef<HTMLElement | null>(null);
  const prevPendingTabRef = useRef<DashboardTab | null>(null);
  const discardedRef = useRef(false);
  const unreadEpochRef = useRef(0);
  const unreadCountRef = useRef(0);
  const tabRef = useRef<DashboardTab>(initialTab);
  tabRef.current = tab;

  const handleUnreadChange = useCallback((count: number) => {
    unreadEpochRef.current += 1;
    unreadCountRef.current = count;
    setUnreadInquiries(count);
  }, []);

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
    // Undefined = keep current domain (save/publish responses don't carry it).
    if (domainArg !== undefined) setDomain(domainArg ?? null);
    if (options?.syncDraft !== false) {
      const nextProfile = structuredClone(nextPortfolio.draftJson) as PortfolioProfile;
      setProfile(nextProfile);
      setSavedProfile(structuredClone(nextProfile));
      setDirty(false);
    }
    setStatus("ready");
  };

  const getNextEditorTarget = (): string | null => {
    if (typeof window === "undefined") return null;
    const raw = new URLSearchParams(window.location.search).get("next");
    if (!raw) return null;
    return safeRedirectPath(raw, "") === "/dashboard/editor" ? "/dashboard/editor" : null;
  };

  const load = async () => {
    setStatus("loading");
    setError(null);
    const nextEditor = getNextEditorTarget();
    const result = await reconcileOnboardingClaim(createOnboardingDeps());
    if (result.kind === "existing") {
      if (nextEditor && typeof window !== "undefined") {
        window.location.replace(nextEditor);
        return;
      }
      applyPortfolio(
        result.portfolio as PortfolioRecord,
        result.user as UserRecord | null,
        (result.domain ?? null) as DomainRecord | null,
      );
      return;
    }
    if (result.kind === "claimed") {
      if (nextEditor && typeof window !== "undefined") {
        window.location.replace(nextEditor);
        return;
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
    }
    if (result.domain) setDomain(result.domain as DomainRecord);
    setStatus("empty");
  };

  useEffect(() => {
    if (status === "empty" && !onboardingDismissed) setOnboardingOpen(true);
  }, [status, onboardingDismissed]);

  useEffect(() => {
    if (!authenticated || status !== "ready" || typeof fetch !== "function") return;
    return subscribeUnreadInquiriesRefresh({
      getEpoch: () => unreadEpochRef.current,
      onCount: (nextCount) => {
        const prev = unreadCountRef.current;
        unreadCountRef.current = nextCount;
        setUnreadInquiries(nextCount);
        if (nextCount > prev && tabRef.current === "inquiries") {
          setInquiriesRefreshTick((t) => t + 1);
        }
      },
    });
  }, [authenticated, status, tab]);

  const handleOnboardingCreated = (payload: {
    portfolio: unknown;
    normalizedNotice?: string[];
  }) => {
    const nextPortfolio = payload.portfolio as PortfolioRecord | null;
    if (!nextPortfolio) return;
    setOnboardingOpen(false);
    if (getNextEditorTarget() && typeof window !== "undefined") {
      window.location.replace("/dashboard/editor");
      return;
    }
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
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        const rawTab = params.get("tab");
        if (rawTab && DASHBOARD_TABS.some((item) => item.id === rawTab)) {
          setTab(rawTab as DashboardTab);
        }
      } catch {
        // Non-browser environment: skip URL state handling.
      }
    }
    void load();
    // Load once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!dirty || typeof window === "undefined") return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      (event as unknown as { returnValue: string }).returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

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
  };

  const syncTabUrl = (nextTab: DashboardTab) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextTab === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", nextTab);
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const changeTab = (nextTab: DashboardTab) => {
    if (nextTab === "editor") {
      if (typeof window !== "undefined") {
        window.location.href = "/dashboard/editor";
      }
      return;
    }
    if (nextTab === tab) return;
    if (dirty) {
      discardTriggerRef.current =
        typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null;
      discardedRef.current = false;
      setPendingTab(nextTab);
      return;
    }
    setTab(nextTab);
    syncTabUrl(nextTab);
  };

  useEffect(() => {
    const prev = prevPendingTabRef.current;
    prevPendingTabRef.current = pendingTab;
    if (!pendingTab) {
      if (prev && !discardedRef.current) {
        discardTriggerRef.current?.focus?.();
      }
      discardedRef.current = false;
      return;
    }
    keepEditingBtnRef.current?.focus();
    if (typeof window === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setPendingTab(null);
        return;
      }
      if (event.key === "Tab" && discardDialogRef.current) {
        const items = Array.prototype.slice.call(
          discardDialogRef.current.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ) as HTMLElement[];
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !discardDialogRef.current.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !discardDialogRef.current.contains(active))) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingTab]);

  const confirmDiscardTabChange = () => {
    if (!pendingTab) return;
    const target = pendingTab;
    discardedRef.current = true;
    setPendingTab(null);
    discardDraft();
    setTab(target);
    syncTabUrl(target);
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

  const applyThemeFromGallery = async (themeId: ThemeId): Promise<void> => {
    if (!profile) return;
    const prev = structuredClone(profile);
    const next: PortfolioProfile = {
      ...structuredClone(profile),
      theme: {
        ...profile.theme,
        id: themeId,
        accentColor: THEME_REGISTRY[themeId].defaultAccent,
      },
    };
    setProfile(next);
    setError(null);
    try {
      const updated = await persistDraft(cleanPortfolioDraft(next));
      applyPortfolio(updated, { plan } as UserRecord, undefined, { syncDraft: true });
    } catch (err) {
      setProfile(prev);
      throw err;
    }
  };

  const saveSeoFromPanel = async (seo: PortfolioProfile["seo"]): Promise<void> => {
    if (!profile) return;
    const next: PortfolioProfile = { ...structuredClone(profile), seo };
    const updated = await persistDraft(cleanPortfolioDraft(next));
    applyPortfolio(updated, { plan } as UserRecord, undefined, { syncDraft: true });
  };

  useEffect(() => {
    const normalized = slugInput.trim().toLowerCase();
    if (!normalized || normalized === slug) {
      setSlugCheck({ status: "idle" });
      return;
    }
    const local = validateSlug(normalized);
    if (!local.ok) {
      setSlugCheck({ status: "unavailable", message: local.error ?? "Invalid handle." });
      return;
    }
    const controller = new AbortController();
    setSlugCheck({ status: "checking" });
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/slugs/check?slug=${encodeURIComponent(local.slug)}`,
          { signal: controller.signal, headers: { accept: "application/json" } },
        );
        const data = (await res.json()) as { available?: boolean; error?: string | null };
        if (controller.signal.aborted) return;
        if (res.ok && data.available) {
          setSlugCheck({ status: "available", slug: local.slug });
        } else {
          setSlugCheck({
            status: "unavailable",
            message: data.error || "That handle is already taken.",
          });
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setSlugCheck({ status: "idle" });
        }
      }
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [slugInput, slug]);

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
      setNotice(
        updated.isPublished
          ? `Your site moved to ${appHost}${buildPortfolioPath(nextSlug)} — the old address now returns 404.`
          : "Page address updated.",
      );
    });

  const claimWithRetrySlug = () =>
    runAction(async () => {
      if (!conflict) return;
      const result = await claimDraftWithSlug(createOnboardingDeps(), conflict.draft, retrySlug);
      if (result.kind === "claimed") {
        setConflict(null);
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
    <div class="db-shell min-h-screen bg-[#09090B] text-[#FAFAFA] lg:grid lg:grid-cols-[228px_minmax(0,1fr)]">
      {/* Desktop Left Sidebar (228px) */}
      <aside class="hidden border-r border-white/[0.08] bg-[#0E0E11] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:p-3">
        <a
          href="/"
          class="flex h-10 items-center gap-2.5 rounded-[8px] px-2 text-[14px] font-semibold tracking-[-0.02em] text-[#FAFAFA] hover:bg-white/[0.04]"
        >
          <span class="flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#FAFAFA] text-[12px] font-bold text-[#09090B]">
            M
          </span>
          <span>Monogram</span>
        </a>

        <nav aria-label="Dashboard sections" class="mt-3 flex-1 space-y-0.5">
          {DASHBOARD_TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                id={`dashboard-tab-${item.id}`}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => changeTab(item.id)}
                class={`flex h-9 w-full items-center justify-between gap-2 rounded-[8px] px-2.5 text-left text-[13px] font-medium transition ${
                  active
                    ? "border border-white/[0.08] bg-[#1A1A1F] text-[#FAFAFA]"
                    : "border border-transparent text-[#A1A1AA] hover:bg-white/[0.04] hover:text-[#FAFAFA]"
                }`}
              >
                <span class="flex min-w-0 items-center gap-2.5">
                  <NavIcon id={item.id} />
                  <span class="truncate">{item.label}</span>
                </span>
                {item.id === "editor" && dirty && (
                  <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
                )}
                {item.id === "inquiries" && unreadInquiries > 0 && (
                  <span
                    data-testid="sidebar-inquiries-badge"
                    class="db-mono inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[#3B82F6] px-1.5 text-[10.5px] font-semibold text-white"
                    aria-label={`${unreadInquiries} unread`}
                  >
                    {unreadInquiries > 99 ? "99+" : unreadInquiries}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div class="border-t border-white/[0.08] pt-3">
          {isAdmin && (
            <a
              href="/admin"
              class="mb-2 flex h-8 items-center rounded-[8px] px-2.5 text-[12px] font-medium text-[#A1A1AA] hover:bg-white/[0.04] hover:text-[#FAFAFA]"
            >
              Admin console
            </a>
          )}
          {authenticated && (
            <div class="flex items-center justify-between gap-2 px-1">
              <button
                type="button"
                onClick={() => changeTab("account")}
                aria-label="Open account"
                class="flex min-w-0 flex-1 items-center gap-2 rounded-[8px] py-1 text-left hover:bg-white/[0.04]"
              >
                <MonogramAvatar
                  avatar={accountAvatar}
                  fullName={accountName}
                  size={28}
                  class="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-white/15"
                />
                <span class="truncate text-[12.5px] font-medium text-[#FAFAFA]">
                  {accountName}
                </span>
              </button>
              <button
                type="button"
                onClick={signOut}
                title="Sign out"
                aria-label="Sign out"
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#8E8E98] hover:bg-white/[0.06] hover:text-[#FAFAFA]"
              >
                <svg viewBox="0 0 16 16" fill="none" class="h-3.5 w-3.5" aria-hidden="true">
                  <path d="M6 2.5H3.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1H6M10.5 11.5 14 8l-3.5-3.5M14 8H6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Top Bar + Horizontal Tab Rail (< 1024px) */}
      <div class="sticky top-0 z-20 lg:hidden">
        <header class="flex h-12 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0E0E11] px-4">
          <a href="/" class="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
            <span class="flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#FAFAFA] text-[12px] font-bold text-[#09090B]">
              M
            </span>
            <span>Monogram</span>
          </a>
          <div class="flex items-center gap-2">
            {isAdmin && (
              <a href="/admin" class="text-[12px] font-medium text-[#A1A1AA] hover:text-[#FAFAFA]">
                Admin
              </a>
            )}
            {authenticated && (
              <button
                type="button"
                onClick={signOut}
                class="rounded-[6px] border border-white/[0.08] bg-[#1A1A1F] px-2.5 py-1 text-[12px] font-medium text-[#FAFAFA]"
              >
                Sign out
              </button>
            )}
          </div>
        </header>
        <nav
          aria-label="Dashboard sections mobile"
          class="flex gap-1 overflow-x-auto border-b border-white/[0.08] bg-[#09090B] px-4 py-2"
        >
          {DASHBOARD_TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => changeTab(item.id)}
                class={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium transition ${
                  active
                    ? "border border-white/[0.08] bg-[#1A1A1F] text-[#FAFAFA]"
                    : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                }`}
              >
                <NavIcon id={item.id} />
                <span>{item.label}</span>
                {item.id === "inquiries" && unreadInquiries > 0 && (
                  <span
                    class="db-mono inline-flex h-[16px] min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#3B82F6] px-1 text-[10px] font-semibold text-white"
                    aria-label={`${unreadInquiries} unread`}
                  >
                    {unreadInquiries > 99 ? "99+" : unreadInquiries}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Main Content Container */}
      <main class="mx-auto w-full max-w-[1160px] min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
        {notice && (
          <div
            role="status"
            class="mb-4 rounded-[10px] border border-[#22C55E]/30 bg-[#22C55E]/10 px-4 py-2.5 text-[13px] text-[#86EFAC]"
          >
            {notice}
          </div>
        )}
        {error && (
          <div
            role="alert"
            class="mb-4 rounded-[10px] border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-[13px] text-[#FCA5A5]"
          >
            {error}
          </div>
        )}
        {content}
      </main>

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
      <div aria-busy="true" aria-label="Loading dashboard" class="space-y-4">
        <div class="db-card p-5">
          <div class="h-4 w-28 animate-pulse rounded bg-white/[0.08]" />
          <div class="mt-3 h-7 w-48 animate-pulse rounded bg-white/[0.08]" />
          <div class="mt-4 h-3.5 w-64 max-w-full animate-pulse rounded bg-white/[0.05]" />
        </div>
        <div class="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((card) => (
            <div key={card} class="db-card p-4">
              <div class="h-3.5 w-24 animate-pulse rounded bg-white/[0.08]" />
              <div class="mt-3 h-6 w-20 animate-pulse rounded bg-white/[0.08]" />
            </div>
          ))}
        </div>
      </div>,
    );
  }

  if (status === "empty") {
    return shell(
      <div class="db-card px-6 py-12 text-center sm:px-12 sm:py-16">
        <p class="db-mono text-[11px] uppercase tracking-[0.08em] text-[#8E8E98]">
          Let&rsquo;s get your page live
        </p>
        <h1 class="mt-3 text-[28px] font-semibold tracking-[-0.025em] text-[#FAFAFA] sm:text-[34px]">
          Your portfolio starts here.
        </h1>
        <p class="mx-auto mt-3 max-w-[46ch] text-[14px] leading-relaxed text-[#A1A1AA]">
          Pick your profession, choose a theme, and confirm the basics. We&rsquo;ll set up the page with sample content you can edit at any time.
        </p>
        <div class="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setOnboardingDismissed(false);
              setOnboardingOpen(true);
            }}
            class={primaryBtn}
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
        class="db-card p-6 sm:p-8"
        role="alertdialog"
        aria-label="Handle already taken"
      >
        <h1 class="text-[20px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
          That handle is taken
        </h1>
        <p class="mt-2 text-[13.5px] leading-relaxed text-[#A1A1AA]">
          <span class="db-mono text-[#FAFAFA]">{appHost}{buildPortfolioPath(conflict.slug)}</span> was just claimed by someone else. Pick a different handle and
          we&rsquo;ll publish your preview under it straight away.
        </p>
        <label class="mt-5 block text-left">
          <span class="db-mono block text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
            New handle
          </span>
          <span class="mt-1.5 flex items-center gap-2">
            <span class="db-mono shrink-0 text-[13px] text-[#8E8E98]">{appHost}/p/</span>
            <input
              class="db-input db-mono h-9 w-full max-w-xs px-3"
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
          class={`mt-5 ${primaryBtn}`}
        >
          {busy ? "Claiming…" : "Claim this handle →"}
        </button>
      </div>,
    );
  }

  if (status === "error" || !portfolio || !profile) {
    return shell(
      <div role="alert" class="db-card p-8 text-center">
        <h1 class="text-[18px] font-semibold text-[#FAFAFA]">
          We couldn&rsquo;t load your dashboard
        </h1>
        <p class="mt-2 text-[13.5px] text-[#A1A1AA]">{error ?? "Please try again."}</p>
        <button
          type="button"
          onClick={() => void load()}
          class={`mt-5 ${primaryBtn}`}
        >
          Try again
        </button>
      </div>,
    );
  }

  const statusLabel = isPublished ? "Live" : "Draft";

  const overview = profile ? (
    <DashboardOverview
      profile={profile}
      slug={slug}
      appHost={appHost}
      liveUrl={liveUrl}
      isPublished={isPublished}
      customDomain={activeDomain}
      onCopyUrl={() => void copyUrl()}
      copied={copied}
      onOpenQr={() => setShowQr(true)}
      onNavigateTab={(next) => changeTab(next)}
    />
  ) : null;

  const themesTab = profile ? (
    <ThemeGallery profile={profile} onApplyTheme={applyThemeFromGallery} />
  ) : null;

  const inquiriesTab = (
    <DashboardInquiries
      enabled={Boolean(profile?.inquiry?.enabled)}
      onUnreadChange={handleUnreadChange}
      refreshTick={inquiriesRefreshTick}
    />
  );

  const analyticsTab = profile ? (
    <AnalyticsSeoPanel
      profile={profile}
      slug={slug}
      appHost={appHost}
      isPublished={isPublished}
      onSaveSeo={saveSeoFromPanel}
      onDirtyChange={setDirty}
    />
  ) : null;

  const domainsTab = (
    <div class="space-y-5">
      <div class="border-b border-white/[0.08] pb-5">
        <h1 class="text-[20px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
          Domains
        </h1>
        <p class="mt-0.5 text-[13px] text-[#A1A1AA]">
          Manage your Monogram handle, QR code, and custom domain DNS.
        </p>
      </div>

      <section class="db-card p-5">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
              Page Address &amp; Share
            </p>
            <h2 class="mt-1 text-[15px] font-semibold text-[#FAFAFA]">Your Monogram handle</h2>
            <p class="mt-1 text-[13px] text-[#A1A1AA]">
              Share <span class="db-mono text-[#FAFAFA]">{appHost}{buildPortfolioPath(slug)}</span> or download a crisp QR code.
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" onClick={() => void copyUrl()} class={secondaryBtn}>
              {copied ? "Copied ✓" : "Copy URL"}
            </button>
            <button type="button" onClick={() => setShowQr(true)} class={primaryBtn}>
              Share &amp; QR
            </button>
          </div>
        </div>
        <div class="mt-4 flex flex-wrap items-center gap-2">
          <span class="db-mono text-[13px] text-[#8E8E98]">{appHost}/p/</span>
          <input
            id="domains-page-address"
            class="db-input db-mono h-9 w-52 px-3"
            value={slugInput}
            aria-label="Page address handle"
            onInput={(e) => setSlugInput((e.target as HTMLInputElement).value)}
          />
          <button
            type="button"
            disabled={
              busy ||
              !slugInput.trim() ||
              slugInput.trim().toLowerCase() === slug ||
              slugCheck.status === "checking" ||
              slugCheck.status === "unavailable"
            }
            onClick={renameSlug}
            class={secondaryBtn}
          >
            Update handle
          </button>
        </div>
        {slugCheck.status !== "idle" && (
          <p
            role="status"
            aria-live="polite"
            class={`mt-2 text-[12px] font-medium ${
              slugCheck.status === "available"
                ? "text-[#86EFAC]"
                : slugCheck.status === "unavailable"
                  ? "text-[#FCA5A5]"
                  : "text-[#8E8E98]"
            }`}
          >
            {slugCheck.status === "checking"
              ? "Checking handle availability..."
              : slugCheck.status === "available"
                ? `${appHost}/p/${slugCheck.slug} is available.`
                : slugCheck.message}
          </p>
        )}
      </section>

      <DomainSettings
        plan={plan}
        appHost={appHost}
        slug={slug}
        domainsAvailable={domainsAvailable}
        domain={domain as DomainSettingsDomain | null}
        isPublished={isPublished}
        onDomainChange={(next) => setDomain(next as DomainRecord | null)}
        onNotice={setNotice}
      />
    </div>
  );

  const accountTab = (
    <div class="space-y-5">
      <div class="border-b border-white/[0.08] pb-5">
        <h1 class="text-[20px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
          Account
        </h1>
        <p class="mt-0.5 text-[13px] text-[#A1A1AA]">
          Profile details, session controls, and avatar settings.
        </p>
      </div>

      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section class="db-card p-5 sm:p-6">
          <div class="flex flex-wrap items-center gap-4">
            <MonogramAvatar
              avatar={accountAvatar}
              fullName={accountName}
              size={64}
              class="h-16 w-16 rounded-[12px] object-cover ring-1 ring-white/10"
            />
            <div class="min-w-0">
              <p class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
                Your account
              </p>
              <h2 class="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">
                {accountName}
              </h2>
              {email && <p class="mt-0.5 break-all text-[13px] text-[#A1A1AA]">{email}</p>}
            </div>
          </div>

          <dl class="mt-6 grid gap-4 border-t border-white/[0.08] pt-5 text-[13px] sm:grid-cols-2">
            <div>
              <dt class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">Email</dt>
              <dd class="mt-1 break-all font-medium text-[#FAFAFA]">{email ?? "Not available"}</dd>
            </div>
            <div>
              <dt class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">Access</dt>
              <dd class="mt-1 font-medium text-[#FAFAFA]">All 9 themes included</dd>
            </div>
            <div>
              <dt class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">Page address</dt>
              <dd class="db-mono mt-1 break-all text-[12.5px] font-medium text-[#FAFAFA]">
                {appHost}{buildPortfolioPath(slug)}
              </dd>
            </div>
            <div>
              <dt class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">Status</dt>
              <dd class="mt-1 inline-flex items-center gap-2 font-medium text-[#FAFAFA]">
                <span class={`h-2 w-2 rounded-full ${isPublished ? "bg-[#22C55E]" : "bg-[#8E8E98]"}`} aria-hidden="true" />
                {statusLabel}
              </dd>
            </div>
          </dl>

          <div class="mt-6 flex flex-wrap gap-2 border-t border-white/[0.08] pt-5">
            <a href="/dashboard/editor?select=identity" class={primaryBtn}>
              Edit profile content
            </a>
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

        <aside class="db-card p-5">
          <p class="db-mono text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
            Profile image
          </p>
          <div class="mt-4 flex justify-center">
            <MonogramAvatar
              avatar={accountAvatar}
              fullName={accountName}
              size={112}
              class="h-28 w-28 rounded-[16px] object-cover ring-1 ring-white/10"
            />
          </div>
          <p class="mt-4 text-center text-[12.5px] leading-relaxed text-[#A1A1AA]">
            This image appears in your dashboard, account page, and chosen theme.
          </p>
          <a href="/dashboard/editor?select=identity" class={`mt-4 w-full ${secondaryBtn}`}>
            Change profile image
          </a>
        </aside>
      </div>
    </div>
  );

  return shell(
    <>
      {tab === "overview" && overview}
      {tab === "themes" && themesTab}
      {tab === "inquiries" && inquiriesTab}
      {tab === "analytics" && analyticsTab}
      {tab === "domains" && domainsTab}
      {tab === "account" && accountTab}

      {pendingTab && (
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPendingTab(null);
          }}
        >
          <div
            ref={discardDialogRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="db-discard-title"
            class="w-full max-w-sm rounded-[12px] border border-white/[0.1] bg-[#131316] p-5 text-[#FAFAFA] shadow-2xl"
          >
            <h2 id="db-discard-title" class="text-[15px] font-semibold tracking-[-0.01em] text-[#FAFAFA]">
              Discard unsaved changes?
            </h2>
            <p class="mt-1.5 text-[13px] leading-relaxed text-[#A1A1AA]">
              Switching tabs now will lose your unsaved edits on this page.
            </p>
            <div class="mt-4 flex flex-wrap justify-end gap-2">
              <button
                ref={keepEditingBtnRef}
                type="button"
                class="db-btn-secondary"
                onClick={() => setPendingTab(null)}
              >
                Keep editing
              </button>
              <button
                type="button"
                class="db-btn-danger"
                onClick={confirmDiscardTabChange}
              >
                Discard changes
              </button>
            </div>
          </div>
        </div>
      )}
    </>,
  );
}

export default DashboardApp;
