import { useEffect, useRef, useState } from "preact/hooks";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
  ThemeId,
} from "../../lib/schema/portfolio";
import type {
  DomainRecord,
  PortfolioRecord,
} from "../../lib/db/schema";
import {
  DEFAULT_APP_HOST,
  buildPortfolioUrl,
  buildTenantBaseUrl,
} from "../../lib/routing/host";
import {
  DASHBOARD_TABS,
  clearPendingTheme,
  parseDashboardTab,
  parseEditorSection,
  parseSignUpContext,
  readPendingTheme,
  readSelectedTheme,
  resolveThemeForPlan,
  SELECTED_THEME_STORAGE_KEY,
  suggestHandles,
  writePendingTheme,
  writeSelectedTheme,
  type DashboardTab,
  type EditorSection,
  type SignUpContext,
} from "../../lib/dashboard/state";
import { clearWizardDraft, loadWizardDraft, saveWizardDraft } from "../../lib/wizard/draft-storage";
import { createInitialWizardForm } from "../../lib/wizard/wizard-state";
import { THEME_REGISTRY } from "../../themes/registry";
import { claimDraftWithSlug, type WizardDraftLike } from "../console/onboarding-claim";
import { createOnboardingDeps, fetchJson } from "../console/onboarding-client";
import {
  cleanPortfolioDraft,
  validatePortfolioDraft,
  type DraftValidationError,
} from "../console/portfolio-draft";
import { OverviewTab, PendingThemeNotice } from "./OverviewTab";
import { DashboardEditor } from "./DashboardEditor";
import { DashboardInquiries, type InquiryRow } from "./DashboardInquiries";
import { ShareTab } from "./ShareTab";
import { DomainsTab } from "./DomainsTab";
import { BillingTab } from "./BillingTab";
import { AccountTab } from "./AccountTab";
import { useModalA11y } from "./useModalA11y";

export { DASHBOARD_TABS, parseDashboardTab };
export type { DashboardTab };

type LoadStatus = "loading" | "ready" | "empty" | "error";

interface ConsoleUserLike {
  id?: string;
  email?: string;
  plan?: Plan;
  subscriptionStatus?: string | null;
  currentPeriodEnd?: string | Date | number | null;
  hasCustomerPortal?: boolean;
  billingProvider?: string | null;
}

interface LocalDraft extends WizardDraftLike {
  updatedAt?: string;
}

interface ConflictState {
  draft: LocalDraft;
  slug: string;
  message: string;
  retrySlug: string;
}

interface ActionError {
  message: string;
  retry?: () => void;
}

export interface DashboardAppProps {
  appHost?: string;
  hasClerk?: boolean;
  initialTab?: DashboardTab;
  initialSection?: EditorSection;
  billingAvailable?: boolean;
  domainsAvailable?: boolean;
}

function planFromUser(user: ConsoleUserLike | null): Plan {
  return user?.plan === "pro" ? "pro" : "free";
}

function portfolioProfile(record: PortfolioRecord | null): PortfolioProfile | null {
  if (!record) return null;
  return structuredClone(record.draftJson) as PortfolioProfile;
}

const SIGNUP_INTENT_KEY = "monogram:signup-intent";

interface SignupIntent {
  theme?: string;
  handle?: string;
}

/**
 * Apply theme/handle carried through sign-up to the local draft before claiming it.
 * A Pro choice is kept as a pending theme for later; it is never written onto the
 * Free draft. Intent keys are consumed once applied.
 */
function applySignupIntent(): void {
  if (typeof window === "undefined") return;
  let intent: SignupIntent = {};
  try {
    const raw = window.sessionStorage.getItem(SIGNUP_INTENT_KEY);
    if (raw) intent = JSON.parse(raw) as SignupIntent;
  } catch {
    intent = {};
  }
  const rawTheme =
    typeof intent.theme === "string" && intent.theme
      ? intent.theme
      : readSelectedTheme();
  const themeId =
    rawTheme && rawTheme in THEME_REGISTRY ? (rawTheme as ThemeId) : null;
  const handle = (typeof intent.handle === "string" ? intent.handle : "")
    .trim()
    .toLowerCase();
  if (themeId || handle) {
    const isPro = Boolean(themeId && THEME_REGISTRY[themeId].tier === "pro");
    const existing = loadWizardDraft();
    const draft = existing ?? {
      version: 1 as const,
      slug: "",
      currentStep: 1,
      form: createInitialWizardForm(),
      updatedAt: new Date().toISOString(),
    };
    saveWizardDraft({
      ...draft,
      slug: handle || draft.slug,
      form: themeId && !isPro ? { ...draft.form, themeId } : draft.form,
      updatedAt: new Date().toISOString(),
    });
    if (isPro && themeId) writePendingTheme(themeId);
    else if (themeId) clearPendingTheme();
  }
  try {
    window.sessionStorage.removeItem(SIGNUP_INTENT_KEY);
    window.sessionStorage.removeItem(SELECTED_THEME_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing to consume.
  }
}

export function DashboardApp({
  appHost = DEFAULT_APP_HOST,
  hasClerk = false,
  initialTab = "overview",
  initialSection = "identity",
  billingAvailable = true,
  domainsAvailable = true,
}: DashboardAppProps) {
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<DashboardTab>(parseDashboardTab(initialTab));
  const [activeSection, setActiveSection] = useState<EditorSection>(
    parseEditorSection(initialSection),
  );
  const [user, setUser] = useState<ConsoleUserLike | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioRecord | null>(null);
  const [domain, setDomain] = useState<DomainRecord | null>(null);
  const [profile, setProfile] = useState<PortfolioProfile | null>(null);
  const [savedProfile, setSavedProfile] = useState<PortfolioProfile | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<ActionError | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [offline, setOffline] = useState(false);
  const [localDraft, setLocalDraft] = useState<LocalDraft | null>(null);
  const [conflict, setConflict] = useState<ConflictState | null>(null);
  const [conflictBusy, setConflictBusy] = useState(false);
  const [pendingTheme, setPendingTheme] = useState<string | null>(null);
  const [carriedTheme, setCarriedTheme] = useState<string | null>(null);
  const [carriedHandle, setCarriedHandle] = useState<string | null>(null);
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [inquiriesStatus, setInquiriesStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [inquiriesError, setInquiriesError] = useState<string | null>(null);
  const [dirtyGuard, setDirtyGuard] = useState<{ nextTab: DashboardTab; section?: EditorSection } | null>(null);
  const [headerSignOutOpen, setHeaderSignOutOpen] = useState(false);
  const [editorFocus, setEditorFocus] = useState<"theme" | "publish" | null>(null);
  const dirtyDialogRef = useModalA11y(Boolean(dirtyGuard), () => setDirtyGuard(null));
  const headerSignOutDialogRef = useModalA11y(headerSignOutOpen, () => {
    setHeaderSignOutOpen(false);
  });
  const [signingOut, setSigningOut] = useState(false);
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const savedProfileRef = useRef(savedProfile);
  savedProfileRef.current = savedProfile;

  const applyPortfolio = (
    nextPortfolio: PortfolioRecord,
    nextUser?: ConsoleUserLike | null,
    nextDomain?: DomainRecord | null,
    opts?: { syncDraft?: boolean },
  ) => {
    setPortfolio(nextPortfolio);
    if (nextUser !== undefined) setUser(nextUser);
    if (nextDomain !== undefined) setDomain(nextDomain);
    if (opts?.syncDraft !== false) {
      const nextProfile = portfolioProfile(nextPortfolio);
      if (nextProfile) {
        setProfile(nextProfile);
        setSavedProfile(structuredClone(nextProfile));
        setDirty(false);
        setFieldErrors({});
        setSavedFlash(false);
      }
    }
    setStatus("ready");
  };

  const loadInquiries = async (hasPortfolio: boolean) => {
    if (!hasPortfolio) {
      setInquiries([]);
      setInquiriesStatus("ready");
      return;
    }
    setInquiriesStatus("loading");
    setInquiriesError(null);
    try {
      const response = await fetch("/api/inquiries", { headers: { Accept: "application/json" } });
      const body = (await response.json().catch(() => ({}))) as { inquiries?: InquiryRow[]; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not load inquiries.");
      setInquiries(Array.isArray(body.inquiries) ? body.inquiries : []);
      setInquiriesStatus("ready");
    } catch (err) {
      setInquiriesError(err instanceof Error ? err.message : "Could not load inquiries.");
      setInquiriesStatus("error");
    }
  };

  const applyEntryContext = (ctx: SignUpContext, plan: Plan, draft: LocalDraft | null) => {
    let themeId = ctx.theme ?? readSelectedTheme();
    let nextDraft = draft;
    let pending = readPendingTheme();
    if (ctx.theme) {
      writeSelectedTheme(ctx.theme);
      themeId = ctx.theme;
    }
    if (ctx.redirectUrl) {
      const redirectParams = new URLSearchParams(
        ctx.redirectUrl.includes("?") ? ctx.redirectUrl.slice(ctx.redirectUrl.indexOf("?") + 1) : "",
      );
      const redirectContext = parseSignUpContext(redirectParams);
      if (redirectContext.theme) themeId = redirectContext.theme;
      if (redirectContext.handle) setCarriedHandle(redirectContext.handle);
    }
    if (ctx.handle) setCarriedHandle(ctx.handle);
    setCarriedTheme(themeId);

    if (themeId) {
      const resolved = resolveThemeForPlan(themeId as never, plan);
      if (resolved.pendingProTheme) {
        pending = resolved.pendingProTheme;
        writePendingTheme(resolved.pendingProTheme);
      }
      if (nextDraft?.profile && resolved.theme) {
        nextDraft = {
          ...nextDraft,
          profile: {
            ...nextDraft.profile,
            theme: {
              ...nextDraft.profile.theme,
              id: resolved.theme,
            },
          },
        };
      }
    }
    if (nextDraft?.profile) {
      const draftResolved = resolveThemeForPlan(nextDraft.profile.theme.id, plan);
      if (draftResolved.pendingProTheme) {
        pending = draftResolved.pendingProTheme;
        writePendingTheme(draftResolved.pendingProTheme);
      }
      if (draftResolved.theme && draftResolved.theme !== nextDraft.profile.theme.id) {
        nextDraft = {
          ...nextDraft,
          profile: {
            ...nextDraft.profile,
            theme: { ...nextDraft.profile.theme, id: draftResolved.theme, hideFooterBadge: false },
          },
        };
      }
    }
    setPendingTheme(pending);
    return nextDraft;
  };

  const load = async () => {
    setStatus("loading");
    setLoadError(null);
    setActionError(null);
    try {
      const { status: code, body } = await fetchJson("/api/portfolio");
      if (code !== 200) {
        throw new Error(
          typeof body.error === "string" && body.error
            ? body.error
            : "The connection was interrupted. Your page is still safe.",
        );
      }
      const nextUser = (body.user as ConsoleUserLike | null) ?? null;
      const nextPlan = planFromUser(nextUser);
      setUser(nextUser);
      const serverPortfolio = (body.portfolio as PortfolioRecord | null) ?? null;
      const serverDomain = (body.domain as DomainRecord | null) ?? null;
      setDomain(serverDomain);
      const urlCtx = typeof window !== "undefined"
        ? parseSignUpContext(window.location.search, window.location.origin)
        : parseSignUpContext("");

      if (serverPortfolio) {
        applyPortfolio(serverPortfolio, nextUser, serverDomain, { syncDraft: true });
        void loadInquiries(true);
        return;
      }

      const storedDraft = loadWizardDraft() as LocalDraft | null;
      const draft = storedDraft?.profile ? storedDraft : null;
      const appliedDraft = applyEntryContext(urlCtx, nextPlan, draft);
      setLocalDraft(appliedDraft);
      setStatus("empty");
      void loadInquiries(false);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "The connection was interrupted. Your page is still safe.",
      );
      setStatus("error");
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    applySignupIntent();
    const params = new URLSearchParams(window.location.search);
    const rawTab = params.get("tab");
    if (rawTab === "subscription") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", "billing");
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
    const initialRawTab = parseDashboardTab(rawTab);
    setTab(initialRawTab);
    setActiveSection(parseEditorSection(params.get("section")));
    setOffline(navigator.onLine === false);
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    setPendingTheme(readPendingTheme());
    void load();
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
    // Load once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (editorFocus && (tab !== "editor" || !portfolio || !profile)) setEditorFocus(null);
  }, [editorFocus, tab, portfolio, profile]);

  useEffect(() => {
    if (!savedFlash || typeof window === "undefined") return;
    const timer = window.setTimeout(() => setSavedFlash(false), 4000);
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
    if (typeof window === "undefined") return;
    const onPop = () => {
      const params = new URLSearchParams(window.location.search);
      const nextTab = parseDashboardTab(params.get("tab"));
      const nextSection = parseEditorSection(params.get("section"));
      if (nextTab === tabRef.current) {
        setActiveSection(nextSection);
        return;
      }
      if (dirtyRef.current) {
        const url = new URL(window.location.href);
        url.searchParams.set("tab", tabRef.current);
        if (tabRef.current === "editor") url.searchParams.set("section", activeSection);
        else url.searchParams.delete("section");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
        setDirtyGuard({ nextTab, section: nextTab === "editor" ? nextSection : undefined });
        return;
      }
      setTab(nextTab);
      if (nextTab === "editor") setActiveSection(nextSection);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [activeSection]);

  const syncUrl = (
    nextTab: DashboardTab,
    nextSection: EditorSection,
    mode: "push" | "replace",
  ) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", nextTab);
    if (nextTab === "editor") url.searchParams.set("section", nextSection);
    else url.searchParams.delete("section");
    const next = `${url.pathname}${url.search}${url.hash}`;
    if (mode === "push") window.history.pushState({}, "", next);
    else window.history.replaceState({}, "", next);
  };

  const discardDraft = () => {
    const baseline = savedProfileRef.current;
    if (baseline) setProfile(structuredClone(baseline));
    setDirty(false);
    setFieldErrors({});
    setSavedFlash(false);
    setActionError(null);
  };

  const performTabChange = (
    nextTab: DashboardTab,
    section?: EditorSection,
  ) => {
    const nextSection = section ?? activeSection;
    setTab(nextTab);
    if (nextTab === "editor") setActiveSection(nextSection);
    syncUrl(nextTab, nextSection, "push");
    setActionError(null);
  };

  const changeTab = (nextTab: DashboardTab, section?: EditorSection) => {
    if (nextTab === tab) {
      if (nextTab === "editor" && section && section !== activeSection) {
        setActiveSection(section);
        syncUrl(nextTab, section, "replace");
      }
      return;
    }
    if (dirty) {
      setDirtyGuard({ nextTab, section });
      return;
    }
    performTabChange(nextTab, section);
  };

  const changeSection = (section: EditorSection) => {
    if (section === activeSection) return;
    setActiveSection(section);
    syncUrl("editor", section, "replace");
  };

  const focusFirstError = (errors: DraftValidationError[], firstSection: EditorSection) => {
    setActiveSection(firstSection);
    if (tab !== "editor") {
      setTab("editor");
      syncUrl("editor", firstSection, "push");
    } else {
      syncUrl("editor", firstSection, "replace");
    }
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        const target = document.getElementById(errors[0]?.fieldId ?? "");
        target?.focus();
      }, 0);
    }
  };

  const presentValidationErrors = (errors: DraftValidationError[], message: string) => {
    const map: Record<string, string> = {};
    for (const item of errors) {
      if (!map[item.fieldId]) map[item.fieldId] = item.message;
    }
    setFieldErrors(map);
    setActionError({ message });
    if (errors[0]) focusFirstError(errors, errors[0].section);
  };

  const handleProfileChange = (next: PortfolioProfile) => {
    setProfile(next);
    setDirty(true);
    setFieldErrors({});
    setSavedFlash(false);
    setActionError(null);
    setPublishedUrl(null);
  };

  const persistDraft = async (draft: PortfolioProfile): Promise<PortfolioRecord> => {
    const { status: code, body } = await fetchJson("/api/portfolio", {
      method: "PATCH",
      body: JSON.stringify({ draftJson: draft }),
    });
    if (code !== 200) {
      throw new Error(typeof body.error === "string" ? body.error : "Could not save your draft.");
    }
    return body.portfolio as PortfolioRecord;
  };

  const saveDraft = async (): Promise<void> => {
    if (!profile || saving || publishing || offline) return;
    const validationErrors = validatePortfolioDraft(profile);
    if (validationErrors.length) {
      presentValidationErrors(validationErrors, "Check the highlighted fields before saving.");
      return;
    }
    const cleaned = cleanPortfolioDraft(profile);
    setSaving(true);
    setActionError(null);
    try {
      const updated = await persistDraft(cleaned);
      applyPortfolio(updated, undefined, undefined, { syncDraft: true });
      setSavedFlash(true);
    } catch {
      setActionError({
        message: "We could not save your changes. Your draft is still here.",
        retry: () => void saveDraft(),
      });
    } finally {
      setSaving(false);
    }
  };

  const publish = async (): Promise<void> => {
    if (!profile || !portfolio || saving || publishing || offline) return;
    const validationErrors = validatePortfolioDraft(profile);
    if (validationErrors.length) {
      presentValidationErrors(validationErrors, "Check the highlighted fields before publishing.");
      return;
    }
    const cleaned = cleanPortfolioDraft(profile);
    setPublishing(true);
    setActionError(null);
    try {
      let saved: PortfolioRecord;
      try {
        saved = await persistDraft(cleaned);
      } catch (err) {
        const detail = err instanceof Error && err.message ? ` ${err.message}` : "";
        setActionError({
          message: `We could not save your draft before publishing.${detail}`,
          retry: () => void publish(),
        });
        return;
      }
      const { status: code, body } = await fetchJson("/api/portfolio/publish", { method: "POST" });
      if (code !== 200) {
        const detail =
          typeof body.error === "string" && body.error ? body.error : "Could not publish.";
        setActionError({
          message: `We could not publish: ${detail} Your draft is saved.`,
          retry: () => void publish(),
        });
        return;
      }
      const published = (body.portfolio as PortfolioRecord) ?? saved;
      applyPortfolio(published, undefined, undefined, { syncDraft: true });
      const live = typeof body.liveUrl === "string" && body.liveUrl
        ? body.liveUrl
        : buildPortfolioUrl(published.slug, appHost);
      setPublishedUrl(live);
      setSavedFlash(false);
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` ${err.message}` : "";
      setActionError({
        message: `We could not publish. Your draft is saved.${detail}`,
        retry: () => void publish(),
      });
    } finally {
      setPublishing(false);
    }
  };

  const unpublish = async (): Promise<void> => {
    if (!portfolio || publishing || saving) return;
    setPublishing(true);
    setActionError(null);
    try {
      const { status: code, body } = await fetchJson("/api/portfolio/unpublish", { method: "POST" });
      if (code !== 200) throw new Error(typeof body.error === "string" ? body.error : "Could not unpublish.");
      const updated = body.portfolio as PortfolioRecord;
      applyPortfolio(updated, undefined, undefined, { syncDraft: false });
      setPublishedUrl(null);
      setNotice("Your page is unpublished. Your content stays saved.");
    } catch {
      setActionError({
        message: "We could not unpublish. Please try again.",
        retry: () => void unpublish(),
      });
    } finally {
      setPublishing(false);
    }
  };

  const normalizeDraftForClaim = (draft: LocalDraft): { draft: LocalDraft; pending: string | null } => {
    const currentPlan = planFromUser(user);
    let nextDraft = draft;
    let pending = pendingTheme;
    const selected = carriedTheme ?? ctxThemeFromUrl();
    const requestedTheme = draft.profile?.theme.id ?? selected;
    if (requestedTheme) {
      const resolved = resolveThemeForPlan(requestedTheme as never, currentPlan);
      if (resolved.pendingProTheme) {
        pending = resolved.pendingProTheme;
        writePendingTheme(resolved.pendingProTheme);
      }
      if (draft.profile && resolved.theme) {
        nextDraft = {
          ...draft,
          profile: {
            ...draft.profile,
            theme: {
              ...draft.profile.theme,
              id: resolved.theme,
              ...(currentPlan === "free" ? { hideFooterBadge: false } : {}),
            },
          },
        };
      }
    }
    return { draft: nextDraft, pending };
  };

  const ctxThemeFromUrl = (): string | null => {
    if (typeof window === "undefined") return null;
    return parseSignUpContext(window.location.search, window.location.origin).theme;
  };

  const finishClaim = async (draftToClaim: LocalDraft, slug: string) => {
    const { draft: normalized, pending } = normalizeDraftForClaim(draftToClaim);
    setPendingTheme(pending);
    const result = await claimDraftWithSlug(createOnboardingDeps(), normalized, slug);
    if (result.kind === "claimed") {
      setConflict(null);
      setLocalDraft(null);
      const claimedPortfolio = result.portfolio as PortfolioRecord | null;
      if (claimedPortfolio) {
        applyPortfolio(claimedPortfolio, undefined, undefined, { syncDraft: true });
      } else {
        await load();
      }
      setStatus("ready");
      setTab("editor");
      setActiveSection("identity");
      syncUrl("editor", "identity", "push");
      void loadInquiries(true);
      if (result.normalizedNotice?.length && !pending) {
        setNotice("Your preview was adjusted for the Free plan.");
      }
      return;
    }
    if (result.kind === "slug-conflict") {
      setConflict({
        draft: result.draft as LocalDraft,
        slug: result.slug,
        retrySlug: suggestHandles(result.slug)[0] ?? result.slug,
        message: result.message,
      });
      return;
    }
    throw new Error(result.kind === "error" ? result.message : "Could not claim your page.");
  };

  const claimDraft = async () => {
    if (!localDraft) return;
    setConflictBusy(true);
    setActionError(null);
    try {
      await finishClaim(localDraft, carriedHandle ?? localDraft.slug);
    } catch (err) {
      setActionError({
        message: err instanceof Error ? err.message : "Could not claim your page.",
        retry: () => void claimDraft(),
      });
    } finally {
      setConflictBusy(false);
    }
  };

  const claimNewAddress = async () => {
    if (!conflict || !conflict.retrySlug.trim()) return;
    const retry = conflict;
    setConflictBusy(true);
    setActionError(null);
    try {
      await finishClaim(retry.draft, retry.retrySlug);
    } catch (err) {
      setConflict({
        ...conflict,
        message: err instanceof Error ? err.message : "Could not claim that address.",
      });
    } finally {
      setConflictBusy(false);
    }
  };

  const discardLocalDraft = () => {
    clearWizardDraft();
    setLocalDraft(null);
    setConflict(null);
    setStatus("empty");
  };

  const dismissPending = () => {
    clearPendingTheme();
    setPendingTheme(null);
  };

  const copyLink = async () => {
    if (!isPublished || !liveUrl || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const updateInquiryStatus = async (id: string, nextStatus: InquiryRow["status"]) => {
    const { status: code, body } = await fetchJson(`/api/inquiries/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus }),
    });
    if (code !== 200) {
      throw new Error(typeof body.error === "string" ? body.error : "Could not update this inquiry.");
    }
    setInquiries((prev) =>
      prev.map((row) => (row.id === id ? { ...row, status: nextStatus } : row)),
    );
  };

  const openBillingCheckout = async (): Promise<void> => {
    if (!billingAvailable) throw new Error("We could not open billing.");
    const returnUrl = `${window.location.origin}/dashboard?tab=billing`;
    const { status: code, body } = await fetchJson("/api/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ returnUrl }),
    });
    if (code !== 200 || typeof body.url !== "string") {
      throw new Error("We could not open billing.");
    }
    window.location.href = body.url;
  };

  const openBillingPortal = async (): Promise<void> => {
    if (!billingAvailable) throw new Error("We could not open billing.");
    const returnUrl = `${window.location.origin}/dashboard?tab=billing`;
    const { status: code, body } = await fetchJson("/api/billing/portal", {
      method: "POST",
      body: JSON.stringify({ returnUrl }),
    });
    if (code !== 200 || typeof body.url !== "string") {
      throw new Error("We could not open billing.");
    }
    window.location.href = body.url;
  };

  const signOut = async (): Promise<void> => {
    const clerk = (
      window as unknown as {
        Clerk?: { signOut?: (opts?: { redirectUrl?: string }) => Promise<void> | void };
      }
    ).Clerk;
    if (!clerk?.signOut) {
      throw new Error("We could not sign you out. Please try again.");
    }
    await clerk.signOut({ redirectUrl: "/sign-in" });
  };

  const plan = planFromUser(user);
  const planLabel = plan === "pro" ? "Pro" : "Free";
  const profileReady = Boolean(portfolio && profile);
  const activeDomain =
    domain && domain.status === "active" && domain.sslStatus === "active" ? domain.hostname : null;
  const devPort = typeof window !== "undefined" ? window.location.port : "";
  const slug = portfolio?.slug ?? localDraft?.slug ?? "";
  const liveUrl =
    portfolio && slug
      ? activeDomain
        ? buildTenantBaseUrl(activeDomain, devPort)
        : buildPortfolioUrl(slug, appHost, devPort)
      : "";
  const isPublished = Boolean(portfolio?.isPublished);
  const tabMeta = DASHBOARD_TABS.find((item) => item.id === tab) ?? DASHBOARD_TABS[0]!;
  const unreadCount = inquiries.filter((row) => row.status === "unread").length;
  const email = user?.email ?? null;
  const initials = (email?.[0] ?? "A").toUpperCase();

  const dirtyNext = dirtyGuard;

  const shell = (content: unknown) => (
    <div class="shell">
      <a class="skip" href="#main">Skip to content</a>
      <aside class="side" aria-label="Dashboard">
        <a class="side__brand" href="/" aria-label="Monogram home">
          <span class="side__mark">M</span>Monogram
        </a>
        <p class="side__label">Dashboard</p>
        <nav class="side__nav" aria-label="Dashboard">
          {DASHBOARD_TABS.map((item) => (
            <a
              key={item.id}
              href={`/dashboard?tab=${item.id}`}
              aria-current={tab === item.id ? "page" : undefined}
              onClick={(event) => {
                event.preventDefault();
                changeTab(item.id);
              }}
            >
              <span class="side__icon" aria-hidden="true">{item.icon}</span>
              {item.label}
              {item.id === "editor" && dirty && <span class="dot" aria-label="Unsaved changes" />}
              {item.id === "inquiries" && unreadCount > 0 && (
                <span class="badge" aria-label={`${unreadCount} unread`}>{unreadCount}</span>
              )}
            </a>
          ))}
        </nav>
        <div class="side__account">
          <span class="avatar" aria-hidden="true">{initials}</span>
          <div>
            <b>{profile?.identity.fullName || email || "Your account"}</b>
            <span>{email ? `${email} · ${planLabel} plan` : `${planLabel} plan`}</span>
          </div>
        </div>
      </aside>

      <main class="main" id="main">
        {offline && (
          <div class="banner" role="status" style="margin-top:12px">
            You are offline. Changes will not save until you reconnect.
          </div>
        )}
        <header class="dhead">
          <div>
            <p class="crumb">Dashboard</p>
            <h1>{tabMeta.label}</h1>
          </div>
          <div class="dhead__actions">
            <a class="side__brand mobile-brand" href="/" aria-label="Monogram home">
              <span class="side__mark">M</span>Monogram
            </a>
            {isPublished && liveUrl && (
              <a
                class="btn btn--ghost hide-sm"
                href={liveUrl}
                target="_blank"
                rel="noopener"
              >
                View site ↗
              </a>
            )}
            <details class="menu">
              <summary class="btn btn--secondary btn--sm">Account</summary>
              <div class="menu__panel">
                <button
                  type="button"
                  class="menu__item"
                  onClick={() => {
                    const details = document.querySelector<HTMLDetailsElement>(".dhead .menu");
                    if (details) details.open = false;
                    changeTab("account");
                  }}
                >
                  Account settings
                </button>
                {hasClerk && (
                  <button
                    type="button"
                    class="menu__item menu__item--danger"
                    onClick={() => {
                      const details = document.querySelector<HTMLDetailsElement>(".dhead .menu");
                      if (details) details.open = false;
                      setHeaderSignOutOpen(true);
                    }}
                  >
                    Sign out
                  </button>
                )}
              </div>
            </details>
          </div>
        </header>
        <nav class="mtabs" aria-label="Dashboard sections">
          {DASHBOARD_TABS.map((item) => (
            <a
              key={item.id}
              href={`/dashboard?tab=${item.id}`}
              aria-current={tab === item.id ? "page" : undefined}
              onClick={(event) => {
                event.preventDefault();
                changeTab(item.id);
              }}
            >
              {item.label}
              {item.id === "editor" && dirty && <span class="dot" aria-label="Unsaved changes" />}
              {item.id === "inquiries" && unreadCount > 0 && (
                <span class="badge" aria-label={`${unreadCount} unread`}>{unreadCount}</span>
              )}
            </a>
          ))}
        </nav>

        {pendingTheme && tab !== "overview" && (
          <div style="margin-bottom:16px">
            <PendingThemeNotice
              themeId={pendingTheme}
              onReviewTheme={() => changeTab("editor", "identity")}
              onDismissPending={dismissPending}
            />
          </div>
        )}
        {notice && (
          <div class="notice notice--info" role="status" style="margin-bottom:16px">
            <div class="spread" style="width:100%">
              <span>{notice}</span>
              <button type="button" class="btn btn--ghost btn--sm" onClick={() => setNotice(null)}>
                Dismiss
              </button>
            </div>
          </div>
        )}
        {tab !== "editor" && actionError && (
          <div class="notice notice--danger" role="alert" style="margin-bottom:16px">
            <div>
              <b>{actionError.message}</b>
              {actionError.retry && (
                <div class="actions">
                  <button type="button" class="btn btn--secondary btn--sm" onClick={actionError.retry}>
                    Try again
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
        {content as never}
      </main>

      {dirtyNext && (
        <div class="modal-backdrop">
          <div ref={dirtyDialogRef} role="dialog" aria-modal="true" aria-labelledby="dirty-h" class="modal">
            <h2 id="dirty-h">Discard unsaved changes?</h2>
            <p>Your latest edits will be lost.</p>
            <div class="row" style="justify-content:flex-end;margin-top:16px">
              <button
                type="button"
                class="btn btn--primary"
                onClick={() => setDirtyGuard(null)}
              >
                Keep editing
              </button>
              <button
                type="button"
                class="btn btn--danger"
                onClick={() => {
                  const target = dirtyNext;
                  discardDraft();
                  setDirtyGuard(null);
                  performTabChange(target.nextTab, target.section);
                }}
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}

      {headerSignOutOpen && (
        <div class="modal-backdrop">
          <div ref={headerSignOutDialogRef} role="dialog" aria-modal="true" aria-labelledby="header-signout-h" class="modal">
            <h2 id="header-signout-h">Sign out of Monogram?</h2>
            <p>You will return to the sign-in page. Your saved portfolio stays on your account.</p>
            <div class="row" style="justify-content:flex-end;margin-top:16px">
              <button
                type="button"
                class="btn btn--secondary"
                disabled={signingOut}
                onClick={() => setHeaderSignOutOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                class="btn btn--danger"
                disabled={signingOut}
                onClick={() => {
                  setSigningOut(true);
                  void signOut()
                    .catch(() => setNotice("We could not sign you out. Please try again."))
                    .finally(() => {
                      setSigningOut(false);
                      setHeaderSignOutOpen(false);
                    });
                }}
              >
                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (status === "loading") {
    return shell(
      <div aria-busy="true" aria-label="Loading dashboard">
        <div class="card card--pad" style="margin-bottom:16px">
          <div class="skeleton skeleton--title" />
          <div class="skeleton skeleton--line" />
          <div class="skeleton skeleton--line" />
          <div class="skeleton skeleton--card" />
        </div>
        <div class="grid grid--2">
          <div class="card"><div class="skeleton skeleton--card" /></div>
          <div class="card"><div class="skeleton skeleton--card" /></div>
        </div>
      </div>,
    );
  }

  if (status === "error") {
    return shell(
      <section class="card card--pad" role="alert">
        <h2 class="empty__serif" style="text-align:left">We could not load your dashboard.</h2>
        <p>{loadError ?? "The connection was interrupted. Your page is still safe."}</p>
        <button type="button" class="btn btn--primary" style="margin-top:12px" onClick={() => void load()}>
          Try again
        </button>
      </section>,
    );
  }

  const goEditor = (
    section: EditorSection = "identity",
    focus: "theme" | "publish" | null = null,
  ) => {
    if (tab !== "editor" && dirty) {
      changeTab("editor", section);
      return;
    }
    setEditorFocus(tab === "editor" || profileReady ? focus : null);
    changeTab("editor", section);
  };

  const goWizard = (handle?: string) => {
    if (typeof window === "undefined") return;
    window.location.href = handle
      ? `/wizard?handle=${encodeURIComponent(handle)}`
      : "/wizard";
  };

  const renderTab = () => {
    if (tab === "overview") {
      return (
        <OverviewTab
          appHost={appHost}
          liveUrl={liveUrl}
          plan={plan}
          planLabel={planLabel}
          portfolio={portfolio}
          profile={profile}
          domain={domain}
          slug={slug}
          isPublished={isPublished}
          dirty={dirty}
          copied={copied}
          onCopy={() => void copyLink()}
          onGoTab={(next) => changeTab(next)}
          onGoEditor={goEditor}
          onGoWizard={goWizard}
          draftDate={localDraft?.updatedAt ?? null}
          draftSlug={localDraft?.profile ? localDraft.slug : null}
          pendingThemeId={pendingTheme}
          carriedHandle={carriedHandle}
          conflict={
            conflict
              ? {
                  slug: conflict.slug,
                  message: conflict.message,
                  retrySlug: conflict.retrySlug,
                  busy: conflictBusy,
                }
              : null
          }
          onRetrySlugChange={(value) =>
            setConflict((prev) => (prev ? { ...prev, retrySlug: value } : prev))
          }
          onClaimNewAddress={() => void claimNewAddress()}
          onClaimDraft={() => void claimDraft()}
          onDiscardDraft={discardLocalDraft}
          onReviewTheme={() => goEditor("identity")}
          onDismissPending={dismissPending}
          inquiries={inquiries}
          inquiriesStatus={inquiriesStatus}
          onReloadInquiries={() => void loadInquiries(true)}
        />
      );
    }

    if (tab === "editor") {
      if (!profileReady || !profile || !portfolio) {
        return (
          <section class="card card--pad">
            <h2 class="empty__serif" style="text-align:left">No page yet.</h2>
            <p>Start with your details, choose a theme and publish. Your page will appear here.</p>
            <button type="button" class="btn btn--primary" style="margin-top:12px" onClick={() => goWizard(carriedHandle ?? undefined)}>
              Build your page
            </button>
          </section>
        );
      }
      return (
        <DashboardEditor
          profile={profile}
          plan={plan}
          appHost={appHost}
          slug={portfolio.slug}
          liveUrl={liveUrl}
          isPublished={isPublished}
          dirty={dirty}
          saving={saving}
          publishing={publishing}
          saved={savedFlash}
          offline={offline}
          activeSection={activeSection}
          fieldErrors={fieldErrors}
          notice={notice}
          error={actionError?.message ?? null}
          onRetryError={actionError?.retry}
          publishedUrl={publishedUrl}
          billingAvailable={billingAvailable}
          onSectionChange={changeSection}
          onProfileChange={handleProfileChange}
          onSave={saveDraft}
          onPublish={publish}
          onUnpublish={unpublish}
          onOpenQr={() => changeTab("share")}
          onSeePro={() => changeTab("billing")}
          initialFocus={editorFocus}
          onInitialFocusHandled={() => setEditorFocus(null)}
        />
      );
    }

    if (tab === "inquiries") {
      return (
        <DashboardInquiries
          inquiries={inquiries}
          status={inquiriesStatus}
          error={inquiriesError}
          enabled={Boolean(profile?.inquiry?.enabled)}
          onReload={() => void loadInquiries(profileReady)}
          onUpdateStatus={updateInquiryStatus}
          onOpenEditor={() => goEditor("contact")}
        />
      );
    }

    if (tab === "share") {
      if (!profileReady || !portfolio) {
        return (
          <section class="card card--pad">
            <h2 class="empty__serif" style="text-align:left">No page yet.</h2>
            <p>Build your page first, then copy the link or download its QR code.</p>
            <button type="button" class="btn btn--primary" style="margin-top:12px" onClick={() => goWizard(carriedHandle ?? undefined)}>
              Build your page
            </button>
          </section>
        );
      }
      return (
        <ShareTab
          appHost={appHost}
          slug={portfolio.slug}
          isPublished={isPublished}
          liveUrl={liveUrl}
          onOpenEditor={() => goEditor("identity")}
        />
      );
    }

    if (tab === "domains") {
      return (
        <DomainsTab
          plan={plan}
          appHost={appHost}
          slug={slug}
          domainsAvailable={domainsAvailable}
          domain={domain}
          isPublished={isPublished}
          onDomainChange={(next) => setDomain(next as DomainRecord | null)}
          onNotice={(message) => setNotice(message)}
          onSeePro={() => changeTab("billing")}
        />
      );
    }

    if (tab === "billing") {
      return (
        <BillingTab
          plan={plan}
          appHost={appHost}
          slug={slug}
          billingAvailable={billingAvailable}
          subscriptionStatus={user?.subscriptionStatus ?? null}
          currentPeriodEnd={user?.currentPeriodEnd ?? null}
          hasCustomerPortal={Boolean(user?.hasCustomerPortal)}
          billingProvider={user?.billingProvider ?? null}
          onUpgrade={openBillingCheckout}
          onManage={openBillingPortal}
        />
      );
    }

    return (
      <AccountTab
        email={email}
        plan={plan}
        hasClerk={hasClerk}
        onViewBilling={() => changeTab("billing")}
        onSignOut={signOut}
      />
    );
  };

  return shell(renderTab());
}

export default DashboardApp;
