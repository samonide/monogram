import { useEffect, useState } from "preact/hooks";

export interface InquiryRow {
  id: string;
  name: string;
  email: string;
  organisation: string | null;
  phone: string | null;
  topic: string | null;
  message: string;
  status: "unread" | "read" | "archived";
  createdAt: string;
}

export type InquiryFilter = "all" | "unread" | "read" | "archived";

export interface DashboardInquiriesProps {
  inquiries: InquiryRow[];
  status: "idle" | "loading" | "ready" | "error";
  error?: string | null;
  enabled: boolean;
  onReload: () => void;
  onUpdateStatus: (id: string, status: InquiryRow["status"]) => Promise<void>;
  onOpenEditor?: () => void;
}

export function formatInquiryDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function filterInquiries(
  rows: InquiryRow[],
  filter: InquiryFilter,
): InquiryRow[] {
  if (filter === "all") return rows;
  return rows.filter((row) => row.status === filter);
}

export function inquiryFilterLabel(filter: InquiryFilter): string {
  if (filter === "all") return "All";
  if (filter === "unread") return "Unread";
  if (filter === "read") return "Read";
  return "Archived";
}

export function DashboardInquiries({
  inquiries,
  status,
  error,
  enabled,
  onReload,
  onUpdateStatus,
  onOpenEditor,
}: DashboardInquiriesProps) {
  const [filter, setFilter] = useState<InquiryFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visible = filterInquiries(inquiries, filter);
  const selected =
    visible.find((row) => row.id === selectedId) ??
    inquiries.find((row) => row.id === selectedId) ??
    null;
  const unread = inquiries.filter((row) => row.status === "unread").length;

  useEffect(() => {
    if (selectedId && !inquiries.some((row) => row.id === selectedId)) {
      setSelectedId(null);
    }
  }, [inquiries, selectedId]);

  const updateStatus = async (row: InquiryRow, next: InquiryRow["status"]) => {
    setBusyId(row.id);
    setActionError(null);
    try {
      await onUpdateStatus(row.id, next);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not update this inquiry.");
    } finally {
      setBusyId(null);
    }
  };

  const copyDetails = async (row: InquiryRow) => {
    const text = `${row.name} <${row.email}>
${row.organisation ?? ""}${row.phone ? ` · ${row.phone}` : ""}
${row.message}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(row.id);
      window.setTimeout(() => setCopiedId((id) => (id === row.id ? null : id)), 1600);
    } catch {
      setActionError("Could not copy details to the clipboard.");
    }
  };

  if (status === "error") {
    return (
      <section class="card card--pad" role="alert">
        <h2>We could not load your inquiries.</h2>
        <p>{error ?? "The connection was interrupted. Your messages are not lost."}</p>
        <button type="button" class="btn btn--primary" style="margin-top:12px" onClick={onReload}>
          Try again
        </button>
      </section>
    );
  }

  if (status === "loading" || status === "idle") {
    return (
      <div class="inq" aria-busy="true" aria-label="Loading inquiries">
        <div class="inq__list">
          <div class="inq__filters">
            <span class="skeleton" style="width:180px" />
          </div>
          {[0, 1, 2, 3, 4].map((n) => (
            <div class="inq__row inq__row--skeleton" key={n}>
              <div class="skeleton skeleton--title" />
              <div class="skeleton skeleton--line" />
            </div>
          ))}
        </div>
        <div class="inq__detail">
          <div class="skeleton skeleton--title" />
          <div class="skeleton skeleton--line" />
          <div class="skeleton skeleton--card" />
        </div>
      </div>
    );
  }

  if (inquiries.length === 0) {
    return (
      <section class="card card--pad">
        {!enabled ? (
          <div class="empty">
            <h2 class="empty__serif">The inquiry form is turned off.</h2>
            <p>Turn it on in Editor, Contact.</p>
            {onOpenEditor && (
              <button type="button" class="btn btn--secondary" onClick={onOpenEditor}>
                Open editor
              </button>
            )}
          </div>
        ) : (
          <div class="empty">
            <h2 class="empty__serif">No inquiries yet.</h2>
            <p>Messages from your portfolio&rsquo;s inquiry form will appear here.</p>
          </div>
        )}
      </section>
    );
  }

  const counts: Record<InquiryFilter, number> = {
    all: inquiries.length,
    unread: inquiries.filter((row) => row.status === "unread").length,
    read: inquiries.filter((row) => row.status === "read").length,
    archived: inquiries.filter((row) => row.status === "archived").length,
  };

  return (
    <div class="stack">
      {!enabled && (
        <div class="notice notice--warn">
          <div class="spread" style="width:100%">
            <span>The inquiry form is turned off. Turn it on in Editor, Contact.</span>
            {onOpenEditor && (
              <button type="button" class="btn btn--secondary btn--sm" onClick={onOpenEditor}>
                Open editor
              </button>
            )}
          </div>
        </div>
      )}
      {actionError && (
        <div class="notice notice--danger" role="alert">
          <p>{actionError}</p>
        </div>
      )}
      <div class={`inq ${selected ? "inq--detail-open" : ""}`}>
        <div class="inq__list">
          <div class="inq__filters" role="group" aria-label="Filter inquiries">
            {(Object.keys(counts) as InquiryFilter[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => {
                  setFilter(key);
                  setSelectedId(null);
                }}
              >
                {inquiryFilterLabel(key)} {counts[key]}
              </button>
            ))}
          </div>
          {visible.length === 0 ? (
            <div class="empty" style="padding:26px 16px">
              <h2 class="empty__serif">No {filter} inquiries.</h2>
              <p>Your messages are still here under another filter.</p>
              <button type="button" class="btn btn--secondary btn--sm" onClick={() => setFilter("all")}>
                Show all inquiries
              </button>
            </div>
          ) : (
            visible.map((row) => (
              <button
                key={row.id}
                type="button"
                class="inq__row"
                aria-current={selected?.id === row.id ? "true" : undefined}
                onClick={() => setSelectedId(row.id)}
              >
                <div class="inq__rowTop">
                  <b>
                    {row.status === "unread" && <span class="unread-dot" aria-label="Unread" />}
                    {row.name}
                  </b>
                  <time datetime={row.createdAt}>{formatInquiryDate(row.createdAt).split(",")[0]}</time>
                </div>
                <p>
                  {row.topic ? `${row.topic} · ` : ""}
                  {row.message}
                </p>
              </button>
            ))
          )}
        </div>
        <div class="inq__detail">
          {selected ? (
            <>
              <button
                type="button"
                class="btn btn--ghost btn--sm inq__back"
                onClick={() => setSelectedId(null)}
              >
                ← Back to inquiries
              </button>
              <div class="spread">
                <div>
                  <h2>{selected.name}</h2>
                  <p class="meta" style="margin:2px 0 0">
                    <a href={`mailto:${selected.email}`}>{selected.email}</a>
                    {selected.organisation ? ` · ${selected.organisation}` : ""}
                    {selected.phone ? ` · ${selected.phone}` : ""}
                    {" · "}
                    {formatInquiryDate(selected.createdAt)}
                    {selected.topic ? ` · ${selected.topic}` : ""}
                  </p>
                </div>
                <span class={`chip chip--${selected.status === "unread" ? "info" : "draft"}`}>
                  {selected.status === "unread" ? "Unread" : selected.status === "archived" ? "Archived" : "Read"}
                </span>
              </div>
              <div class="inq__msg">{selected.message}</div>
              <div class="row">
                {selected.status === "archived" ? (
                  <button
                    type="button"
                    class="btn btn--secondary btn--sm"
                    disabled={busyId === selected.id}
                    onClick={() => void updateStatus(selected, "read")}
                  >
                    {busyId === selected.id ? "Working..." : "Restore"}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      class="btn btn--secondary btn--sm"
                      disabled={busyId === selected.id}
                      onClick={() =>
                        void updateStatus(selected, selected.status === "unread" ? "read" : "unread")
                      }
                    >
                      {busyId === selected.id
                        ? "Working..."
                        : selected.status === "unread"
                          ? "Mark as read"
                          : "Mark as unread"}
                    </button>
                    <button
                      type="button"
                      class="btn btn--secondary btn--sm"
                      disabled={busyId === selected.id}
                      onClick={() => void updateStatus(selected, "archived")}
                    >
                      {busyId === selected.id ? "Working..." : "Archive"}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  class="btn btn--secondary btn--sm"
                  disabled={busyId === selected.id}
                  onClick={() => void copyDetails(selected)}
                >
                  {copiedId === selected.id ? "Copied" : "Copy details"}
                </button>
                <a class="btn btn--primary btn--sm" href={`mailto:${selected.email}`}>
                  Email {selected.name.split(" ")[0] || "sender"}
                </a>
              </div>
              <p class="meta" style="margin-top:10px">
                No in-app reply: email opens your mail app with the sender&rsquo;s address. Unread messages: {unread}.
              </p>
            </>
          ) : (
            <div class="empty" style="padding:40px 18px">
              <h2 class="empty__serif">Choose a message</h2>
              <p>Select an inquiry from the list to read the full message and update its status.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default DashboardInquiries;
