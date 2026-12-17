import { useState } from "preact/hooks";
import type { Plan, PortfolioSchemaV1 as PortfolioProfile } from "../../lib/schema/portfolio";
import type { PortfolioRecord, DomainRecord } from "../../lib/db/schema";
import { buildPortfolioPath } from "../../lib/routing/host";
import {
  formatDraftDate,
  formatRelativeTime,
  pendingProNotice,
  type DashboardTab,
  type EditorSection,
} from "../../lib/dashboard/state";
import type { InquiryRow } from "./DashboardInquiries";

export function PendingThemeNotice({
  themeId,
  onReviewTheme,
  onDismissPending,
}: {
  themeId: string;
  onReviewTheme?: () => void;
  onDismissPending?: () => void;
}) {
  return (
    <section class="card card--pad" aria-labelledby="pending-h">
      <p class="eyebrow">Theme</p>
      <h2 id="pending-h" class="sr-only">Pending Pro theme</h2>
      <div class="notice notice--pro">
        <div>
          <b>{pendingProNotice(themeId as never)}</b>
          <p>Nothing has been changed without telling you.</p>
          <div class="actions">
            {onReviewTheme && (
              <button type="button" class="btn btn--secondary btn--sm" onClick={onReviewTheme}>
                Review your theme
              </button>
            )}
            {onDismissPending && (
              <button type="button" class="btn btn--ghost btn--sm" onClick={onDismissPending}>
                Dismiss
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export interface OverviewTabProps {
  appHost: string;
  liveUrl?: string;
  plan: Plan;
  planLabel: string;
  portfolio: PortfolioRecord | null;
  profile: PortfolioProfile | null;
  domain: DomainRecord | null;
  slug: string;
  isPublished: boolean;
  dirty: boolean;
  copied: boolean;
  onCopy: () => void;
  onGoTab: (tab: DashboardTab) => void;
  onGoEditor: (section?: EditorSection, focus?: "theme" | "publish" | null) => void;
  onGoWizard: (handle?: string) => void;
  draftDate?: string | null;
  draftSlug?: string | null;
  pendingThemeId?: string | null;
  carriedHandle?: string | null;
  conflict?: { slug: string; message: string; retrySlug: string; busy: boolean } | null;
  onRetrySlugChange?: (value: string) => void;
  onClaimNewAddress?: () => void;
  onClaimDraft?: () => void;
  onDiscardDraft?: () => void;
  onReviewTheme?: () => void;
  onDismissPending?: () => void;
  inquiries?: InquiryRow[];
  inquiriesStatus?: string;
  onReloadInquiries?: () => void;
}

export function OverviewTab({
  appHost,
  liveUrl,
  plan,
  planLabel,
  portfolio,
  profile,
  domain,
  slug,
  isPublished,
  dirty,
  copied,
  onCopy,
  onGoTab,
  onGoEditor,
  onGoWizard,
  draftDate,
  draftSlug,
  pendingThemeId,
  carriedHandle,
  conflict,
  onRetrySlugChange,
  onClaimNewAddress,
  onClaimDraft,
  onDiscardDraft,
  onReviewTheme,
  onDismissPending,
  inquiries = [],
  inquiriesStatus = "idle",
  onReloadInquiries,
}: OverviewTabProps) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const pagePath = `${appHost}${buildPortfolioPath(slug || "your-name")}`;
  const displayUrl = liveUrl || pagePath;
  const unread = inquiries.filter((row) => row.status === "unread").length;

  if (conflict) {
    return (
      <div class="grid grid--main">
        <div class="stack">
          <section class="card card--pad" aria-labelledby="conflict-h">
            <p class="eyebrow">Page address</p>
            <h2 id="conflict-h" class="overview-serif">That address is taken.</h2>
            <p>Your preview is safe. Choose a new address.</p>
            <div class="field" style="margin-top:12px;max-width:420px">
              <label for="handle-conflict-input">New address</label>
              <div class="handle">
                <span>{appHost}/p/</span>
                <input
                  id="handle-conflict-input"
                  value={conflict.retrySlug}
                  placeholder="your-name"
                  onInput={(e) => onRetrySlugChange?.((e.currentTarget as HTMLInputElement).value)}
                />
              </div>
            </div>
            <button
              type="button"
              class="btn btn--primary"
              style="margin-top:12px"
              disabled={conflict.busy || !conflict.retrySlug.trim()}
              onClick={() => onClaimNewAddress?.()}
            >
              {conflict.busy ? "Claiming..." : "Claim a new address"}
            </button>
          </section>
        </div>
        <PlanRail
          appHost={appHost}
          liveUrl={liveUrl}
          planLabel={planLabel}
          slug={slug}
          domain={domain}
          onGoTab={onGoTab}
        />
      </div>
    );
  }

  if (!portfolio || !profile) {
    const variant = draftSlug
      ? "draft"
      : pendingThemeId
        ? "pending"
        : carriedHandle
          ? "handle"
          : "first-run";

    return (
      <div class="grid grid--main">
        <div class="stack">
          {variant === "draft" && (
            <section class="card card--pad" aria-labelledby="resume-h">
              <p class="eyebrow">Saved preview</p>
              <h2 id="resume-h" class="overview-serif">
                We found your saved preview from {formatDraftDate(draftDate ?? undefined)}.
              </h2>
              <p>The draft stays in this browser only.</p>
              <div class="row" style="margin-top:14px">
                <button type="button" class="btn btn--primary" onClick={() => onClaimDraft?.()}>
                  Finish claiming your page
                </button>
                <button
                  type="button"
                  class="btn btn--danger"
                  onClick={() => setConfirmDiscard(true)}
                >
                  Discard preview
                </button>
              </div>
              {confirmDiscard && (
                <div class="notice notice--danger" role="alertdialog" aria-labelledby="discard-h" style="margin-top:12px">
                  <div>
                    <b id="discard-h">This deletes your saved preview.</b>
                    <div class="actions">
                      <button
                        type="button"
                        class="btn btn--secondary btn--sm"
                        onClick={() => setConfirmDiscard(false)}
                      >
                        Keep preview
                      </button>
                      <button
                        type="button"
                        class="btn btn--danger btn--sm"
                        onClick={() => {
                          setConfirmDiscard(false);
                          onDiscardDraft?.();
                        }}
                      >
                        Discard preview
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {variant === "pending" && pendingThemeId && (
            <PendingThemeNotice
              themeId={pendingThemeId}
              onReviewTheme={onReviewTheme}
              onDismissPending={onDismissPending}
            />
          )}

          {variant === "handle" && carriedHandle && (
            <section class="card card--pad" aria-labelledby="handle-h">
              <p class="eyebrow">Your page address</p>
              <h2 id="handle-h" class="overview-serif">
                Claim your page address: {carriedHandle}
              </h2>
              <p>Add your details, choose a theme and publish. We will use this address for your page.</p>
              <button
                type="button"
                class="btn btn--primary"
                style="margin-top:14px"
                onClick={() => onGoWizard(carriedHandle)}
              >
                Claim this address
              </button>
            </section>
          )}

          {variant === "first-run" && (
            <section class="card card--pad" aria-labelledby="firstrun-h">
              <p class="eyebrow">First run</p>
              <h2 id="firstrun-h" class="overview-serif">Your page is not built yet.</h2>
              <p>Start with your details, choose a theme, and publish. It takes about five minutes.</p>
              <div class="progress" style="margin:18px 0 6px">
                <div class="progress__bar"><i style="width:0"></i></div>
                <span>0 of 3 done</span>
              </div>
              <ul class="checklist">
                <li>
                  <span class="tick">1</span>
                  <span>Add your details</span>
                  <button type="button" class="btn--link" onClick={() => onGoEditor("identity")}>
                    Start
                  </button>
                </li>
                <li>
                  <span class="tick">2</span>
                  <span>Choose a theme</span>
                  <button
                    type="button"
                    class="btn--link"
                    onClick={() => onGoEditor("identity", "theme")}
                  >
                    Choose
                  </button>
                </li>
                <li>
                  <span class="tick">3</span>
                  <span>Publish your page</span>
                  <button
                    type="button"
                    class="btn--link"
                    onClick={() => onGoEditor("identity", "publish")}
                  >
                    Publish
                  </button>
                </li>
              </ul>
              <button
                type="button"
                class="btn btn--primary"
                style="margin-top:16px"
                onClick={() => onGoEditor("identity")}
              >
                Start with your details →
              </button>
            </section>
          )}
        </div>
        <PlanRail
          appHost={appHost}
          liveUrl={liveUrl}
          planLabel={planLabel}
          slug={slug}
          domain={domain}
          onGoTab={onGoTab}
          firstRun
        />
      </div>
    );
  }

  const nextActionLabel = !isPublished
    ? "Publish your page"
    : dirty
      ? "Finish your changes"
      : "Edit your page";
  const statusTitle = isPublished ? "Live and looking good." : "Saved as a draft.";
  const savedLine = formatRelativeTime(portfolio.updatedAt as Date | string | null | undefined);
  const publishedLine =
    isPublished && portfolio.publishedAt
      ? `Last published ${new Date(portfolio.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
      : "Not published yet";
  const domainLabel = domain
    ? `${domain.hostname} · ${domain.status === "active" && domain.sslStatus === "active" ? "Verified" : "Pending"}`
    : "Not connected";

  return (
    <div class="grid grid--main">
      <div class="stack">
        {pendingThemeId && (
          <PendingThemeNotice
            themeId={pendingThemeId}
            onReviewTheme={onReviewTheme}
            onDismissPending={onDismissPending}
          />
        )}
        <section class="card card--pad" aria-labelledby="status-h">
          <div class="card__head">
            <div>
              <p class="eyebrow">Your page</p>
              <h2 id="status-h" style="margin-top:5px">{statusTitle}</h2>
            </div>
            <span class={`chip ${isPublished ? "chip--live" : "chip--draft"}`}>
              {isPublished ? "Live" : "Draft"}
            </span>
          </div>
          <div class="copyrow">
            <code>{displayUrl}</code>
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              disabled={!isPublished}
              aria-describedby={!isPublished ? "overview-draft-reason" : undefined}
              onClick={onCopy}
            >
              {copied ? "Link copied" : "Copy link"}
            </button>
          </div>
          {!isPublished && (
            <p class="meta" id="overview-draft-reason" style="margin-top:6px">
              Publish your page first. A draft link does not work for visitors.
            </p>
          )}
          <p class="meta" style="margin-top:8px">
            {savedLine} · {publishedLine}
          </p>
          <div class="row" style="margin-top:14px">
            <button
              type="button"
              class="btn btn--primary"
              onClick={() => onGoEditor("identity")}
            >
              {nextActionLabel} →
            </button>
            <button
              type="button"
              class="btn btn--secondary"
              onClick={() => onGoTab("share")}
            >
              Share / QR
            </button>
          </div>
        </section>

        <section class="card" aria-labelledby="overview-inq-h">
          <div class="card__head">
            <div>
              <p class="eyebrow">Inquiries</p>
              <h2 id="overview-inq-h" style="margin-top:5px">
                {inquiriesStatus === "loading"
                  ? "Loading messages..."
                  : unread > 0
                    ? `${unread} unread message${unread === 1 ? "" : "s"}`
                    : "No unread messages"}
              </h2>
            </div>
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              onClick={() => onGoTab("inquiries")}
            >
              View inquiries
            </button>
          </div>
          {inquiriesStatus === "error" ? (
            <div class="notice notice--danger" role="alert">
              <div>
                <b>We could not load your inquiries.</b>
                <div class="actions">
                  <button
                    type="button"
                    class="btn btn--secondary btn--sm"
                    onClick={() => onReloadInquiries?.()}
                  >
                    Try again
                  </button>
                </div>
              </div>
            </div>
          ) : inquiries.length > 0 ? (
            <ul class="list">
              {inquiries.slice(0, 2).map((row) => (
                <li key={row.id}>
                  <div class="spread">
                    <b>{row.name}</b>
                    <span class="meta">
                      {new Date(row.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                  <span>
                    {row.topic ? `${row.topic} · ` : ""}
                    {row.message}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p class="meta" style="margin-top:8px">
              Messages from your portfolio&rsquo;s inquiry form will appear here.
            </p>
          )}
        </section>
      </div>

      <aside class="stack" aria-label="Account summary">
        <section class="card">
          <p class="eyebrow">Plan</p>
          <h3 style="margin-top:6px">{planLabel} plan</h3>
          <p class="meta">
            {plan === "pro"
              ? "All 4 themes · up to 8 work items · 1 portfolio"
              : "Precision Index and Field Notes · 4 work items · 1 portfolio"}
          </p>
          <hr class="divider" />
          <p class="eyebrow">Your page</p>
          <p class="small mono" style="margin:4px 0 0">{displayUrl}</p>
          <p class="eyebrow" style="margin-top:12px">Custom domain</p>
          <p class="small" style="margin:4px 0 0">{domainLabel}</p>
          <button
            type="button"
            class="btn btn--secondary btn--block"
            style="margin-top:12px"
            onClick={() => onGoTab("billing")}
          >
            Manage plan
          </button>
        </section>
        <section class="card">
          <p class="eyebrow">Share</p>
          <h3 style="margin-top:6px">
            {isPublished ? "Your page is live" : "Publish before sharing"}
          </h3>
          <p class="meta">
            {isPublished
              ? "Copy the link or open the QR code."
              : "Your link and QR code work once your page is live."}
          </p>
          <div class="row" style="margin-top:12px">
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              disabled={!isPublished}
              aria-describedby={!isPublished ? "overview-share-draft-reason" : undefined}
              onClick={onCopy}
            >
              Copy link
            </button>
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              onClick={() => onGoTab("share")}
            >
              Open QR
            </button>
          </div>
          {!isPublished && (
            <p class="meta" id="overview-share-draft-reason" style="margin-top:6px">
              Publish your page first. A draft link does not work for visitors.
            </p>
          )}
        </section>
      </aside>
    </div>
  );
}

function PlanRail({
  appHost,
  liveUrl,
  planLabel,
  slug,
  domain,
  onGoTab,
  firstRun = false,
}: {
  appHost: string;
  liveUrl?: string;
  planLabel: string;
  slug: string;
  domain: DomainRecord | null;
  onGoTab: (tab: DashboardTab) => void;
  firstRun?: boolean;
}) {
  const pagePath = liveUrl || `${appHost}/p/${slug || "your-name"}`;
  return (
    <aside class="stack" aria-label="Account summary">
      <section class="card">
        <p class="eyebrow">Plan</p>
        <h3 style="margin-top:6px">{planLabel} plan</h3>
        <p class="meta">
          {firstRun
            ? "2 themes · 4 work items · 1 portfolio"
            : domain
              ? `Custom domain: ${domain.hostname}`
              : "Custom domain: not connected"}
        </p>
        {!firstRun && slug && <p class="small mono" style="margin:4px 0 0">{pagePath}</p>}
        <button
          type="button"
          class="btn btn--secondary btn--block"
          style="margin-top:12px"
          onClick={() => onGoTab("billing")}
        >
          Manage plan
        </button>
      </section>
      {firstRun && (
        <p class="small muted">Nothing saved yet. Your progress stays in this browser until you publish.</p>
      )}
    </aside>
  );
}

export default OverviewTab;
