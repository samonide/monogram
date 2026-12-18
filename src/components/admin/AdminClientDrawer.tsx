import { useEffect, useRef, useState } from "preact/hooks";
import type { AdminClientRecord } from "../../lib/admin/dashboard";
import { AdminIcon } from "./AdminIcon";
import { copyText, formatDate, formatDateTime, siteUrlFor } from "./admin-format";
import {
  domainStatusLabel,
  planLabel,
  sslLabel,
  subscriptionLabel,
  subscriptionTone,
  siteStateLabel,
  siteStateTone,
} from "./admin-labels";

interface Props {
  client: AdminClientRecord;
  appHost: string;
  onClose: () => void;
}

export function AdminClientDrawer({ client, appHost, onClose }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const liveUrl = siteUrlFor(client, appHost);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus?.();
    };
    // Mount-only dialog lifecycle; props are read from the render scope.
  }, []);

  useEffect(() => {
    if (copyState === "idle") return;
    const timeout = window.setTimeout(() => setCopyState("idle"), 1800);
    return () => window.clearTimeout(timeout);
  }, [copyState]);

  return (
    <div class="ad-drawer-backdrop" onClick={(event) => {
      if (event.currentTarget === event.target) onClose();
    }}>
      <div
        ref={dialogRef}
        class="ad-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`client-drawer-${client.id}`}
      >
        <div class="ad-drawer-head">
          <div>
            <p class="ad-eyebrow">Client record</p>
            <h2 id={`client-drawer-${client.id}`} class="ad-drawer-title">{client.displayName}</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            class="ad-icon-btn"
            onClick={onClose}
            aria-label="Close client record"
          >
            <AdminIcon name="close" />
          </button>
        </div>

        <div class="ad-drawer-body">
          <div class="ad-drawer-id">
            <span class="ad-avatar ad-avatar--lg" aria-hidden="true">{client.initials}</span>
            <div class="min-w-0">
              <p class="ad-drawer-email">{client.email}</p>
              <div class="ad-chip-row">
                <span class={`ad-chip ad-chip--${client.plan === "pro" ? "accent" : "neutral"}`}>
                  {planLabel(client.plan)}
                </span>
                <span class={`ad-chip ad-chip--${siteStateTone(client.siteState)}`}>
                  {siteStateLabel(client.siteState)}
                </span>
                {client.role === "admin" && <span class="ad-chip ad-chip--neutral">Admin</span>}
                {!client.hasPassword && <span class="ad-chip ad-chip--warn">No password set</span>}
              </div>
            </div>
          </div>

          <dl class="ad-detail-list">
            <div>
              <dt>Joined</dt>
              <dd>{formatDateTime(client.createdAt)}</dd>
            </div>
            <div>
              <dt>Last account update</dt>
              <dd>{formatDateTime(client.updatedAt)}</dd>
            </div>
            <div>
              <dt>Subscription</dt>
              <dd>
                <span class={`ad-chip ad-chip--${subscriptionTone(client.subscriptionStatus)}`}>
                  {subscriptionLabel(client.subscriptionStatus)}
                </span>
              </dd>
            </div>
            <div>
              <dt>Renewal</dt>
              <dd>{client.currentPeriodEnd ? formatDate(client.currentPeriodEnd) : "—"}</dd>
            </div>
            <div>
              <dt>Inquiries</dt>
              <dd>{client.inquiryCount} total{client.unreadInquiryCount > 0 ? ` · ${client.unreadInquiryCount} unread` : ""}</dd>
            </div>
            <div>
              <dt>Billing reference</dt>
              <dd class="ad-mono-break">{client.externalSubscriptionId ?? "—"}</dd>
            </div>
          </dl>

          <section class="ad-drawer-section" aria-labelledby={`site-heading-${client.id}`}>
            <h3 id={`site-heading-${client.id}`} class="ad-drawer-section__title">Site</h3>
            {client.portfolio ? (
              <div class="ad-drawer-card">
                <div class="ad-drawer-card__top">
                  <div>
                    <p class="ad-drawer-card__title">/p/{client.portfolio.slug}</p>
                    <p class="ad-drawer-card__meta">{client.portfolio.themeName} · updated {formatDate(client.portfolio.updatedAt)}</p>
                  </div>
                  {liveUrl && (
                    <a href={liveUrl} target="_blank" rel="noreferrer" class="ad-icon-btn" aria-label="Open live site">
                      <AdminIcon name="external" />
                    </a>
                  )}
                </div>
                {client.domain && (
                  <p class="ad-drawer-card__meta">
                    Custom domain: {client.domain.hostname} · {domainStatusLabel(client.domain.status)} · {sslLabel(client.domain.sslStatus)}
                  </p>
                )}
                {!liveUrl && <p class="ad-drawer-card__meta">Not published yet.</p>}
              </div>
            ) : (
              <p class="ad-drawer-empty">No portfolio has been created for this client yet.</p>
            )}
          </section>

          {!client.hasPassword && (
            <div class="ad-note ad-note--warn">
              <strong>Sign-in reset needed.</strong> This account has no password hash. It came from the legacy auth import and needs a reset flow before the client can sign in.
            </div>
          )}
        </div>

        <div class="ad-drawer-foot">
          <button
            type="button"
            class="ad-btn ad-btn--secondary"
            onClick={() => {
              void copyText(client.email)
                .then(() => setCopyState("copied"))
                .catch(() => setCopyState("failed"));
            }}
          >
            {copyState === "copied" ? "Copied email" : copyState === "failed" ? "Copy failed" : "Copy email"}
          </button>
          <button type="button" class="ad-btn ad-btn--primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
