import { useMemo, useState } from "preact/hooks";
import type { AdminDashboardData } from "../../lib/admin/dashboard";
import { filterAdminInquiries } from "../../lib/admin/dashboard";
import { AdminIcon } from "./AdminIcon";
import { formatDateTime } from "./admin-format";
import { inquiryLabel, inquiryTone } from "./admin-labels";

interface Props {
  dashboard: AdminDashboardData;
}

export function AdminInquiries({ dashboard }: Props) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "unread" | "read" | "archived">("all");
  const filtered = useMemo(
    () => filterAdminInquiries(dashboard.inquiries, { query, status }),
    [dashboard.inquiries, query, status],
  );
  const hasFilters = Boolean(query.trim()) || status !== "all";

  return (
    <div class="ad-view">
      <div class="ad-view-head">
        <div>
          <p class="ad-eyebrow">Inbox</p>
          <h1 class="ad-title">Inquiries</h1>
          <p class="ad-lede">Messages sent through published portfolio pages, newest first.</p>
        </div>
      </div>

      <section class="ad-card ad-toolbar-card" aria-label="Filter inquiries">
        <div class="ad-toolbar ad-toolbar--two">
          <label class="ad-filter ad-filter--search">
            <span class="ad-filter__label">Search</span>
            <span class="ad-search-field">
              <AdminIcon name="search" />
              <input
                type="search"
                value={query}
                onInput={(event) => setQuery((event.currentTarget as HTMLInputElement).value)}
                placeholder="Sender, email, site, message…"
              />
            </span>
          </label>
          <label class="ad-filter">
            <span class="ad-filter__label">Status</span>
            <select value={status} onChange={(event) => setStatus((event.currentTarget as HTMLSelectElement).value as typeof status)}>
              <option value="all">All inquiries</option>
              <option value="unread">Unread</option>
              <option value="read">Read</option>
              <option value="archived">Archived</option>
            </select>
          </label>
        </div>
        <div class="ad-toolbar-meta" aria-live="polite">
          <span>Showing <strong>{filtered.length}</strong> of {dashboard.inquiries.length} inquiries</span>
          {hasFilters && (
            <button
              type="button"
              class="ad-link-btn"
              onClick={() => { setQuery(""); setStatus("all"); }}
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {filtered.length === 0 ? (
        <section class="ad-card ad-empty">
          <p class="ad-empty__title">{dashboard.inquiries.length === 0 ? "No inquiries yet" : "No inquiries match those filters"}</p>
          <p class="ad-empty__copy">
            {dashboard.inquiries.length === 0
              ? "Messages sent through a published page's inquiry form will land here."
              : "Try a different search term or clear the status filter."}
          </p>
          {hasFilters && (
            <button type="button" class="ad-btn ad-btn--secondary" onClick={() => { setQuery(""); setStatus("all"); }}>Clear filters</button>
          )}
        </section>
      ) : (
        <div class="ad-inquiry-list">
          {filtered.map((inquiry) => (
            <details key={inquiry.id} class="ad-card ad-inquiry">
              <summary>
                <span class={`ad-inquiry__dot ad-inquiry__dot--${inquiry.status}`} aria-hidden="true" />
                <span class="min-w-0 flex-1">
                  <span class="ad-inquiry__sender">{inquiry.name}</span>
                  <span class="ad-inquiry__meta">
                    {inquiry.organisation ? `${inquiry.organisation} · ` : ""}
                    {inquiry.email} · to {inquiry.portfolioSlug}
                  </span>
                </span>
                <span class="ad-inquiry__right">
                  <span class={`ad-chip ad-chip--${inquiryTone(inquiry.status)}`}>{inquiryLabel(inquiry.status)}</span>
                  <span class="ad-mono">{formatDateTime(inquiry.createdAt)}</span>
                </span>
              </summary>
              <div class="ad-inquiry__body">
                {inquiry.topic && <p class="ad-inquiry__topic">Topic: {inquiry.topic}</p>}
                <p class="ad-inquiry__message">{inquiry.message}</p>
                <div class="ad-inquiry__actions">
                  <a class="ad-btn ad-btn--secondary" href={`mailto:${inquiry.email}?subject=${encodeURIComponent(`Re: ${inquiry.topic || "Your inquiry"}`)}`}>
                    Reply by email <AdminIcon name="external" class="h-3.5 w-3.5" />
                  </a>
                  {inquiry.phone && <span class="ad-inquiry__contact">Phone: {inquiry.phone}</span>}
                  {inquiry.clientName && <span class="ad-inquiry__contact">Site owner: {inquiry.clientName}</span>}
                </div>
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
