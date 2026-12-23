import { useCallback, useEffect, useRef, useState } from "preact/hooks";

interface InquiryRow {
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

type Filter = "all" | "unread" | "read" | "archived";

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function DashboardInquiries({
  enabled,
  onUnreadChange,
  refreshTick = 0,
}: {
  enabled: boolean;
  onUnreadChange?: (count: number) => void;
  refreshTick?: number;
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [rows, setRows] = useState<InquiryRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const deleteBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const prevConfirmIdRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);
  const lastRefreshAtRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const load = useCallback(async (opts?: { silent?: boolean; dedupe?: boolean }) => {
    const silent = opts?.silent === true;
    const now = Date.now();
    if (opts?.dedupe && lastRefreshAtRef.current > 0 && now - lastRefreshAtRef.current < 500) {
      return;
    }
    lastRefreshAtRef.current = now;
    abortRef.current?.abort();
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    if (!silent) {
      setStatus("loading");
      setError(null);
    }
    try {
      const response = await fetch("/api/inquiries", {
        headers: { Accept: "application/json" },
        signal: controller?.signal,
      });
      const body = (await response.json()) as { inquiries?: InquiryRow[]; error?: string };
      if (!mountedRef.current || controller?.signal.aborted || reqSeqRef.current !== seq) return;
      if (!response.ok) throw new Error(body.error ?? "Could not load inquiries.");
      const nextRows = Array.isArray(body.inquiries) ? body.inquiries : [];
      setRows(nextRows);
      onUnreadChange?.(nextRows.filter((row) => row.status === "unread").length);
      setStatus("ready");
    } catch (err) {
      if (!mountedRef.current || controller?.signal.aborted || reqSeqRef.current !== seq) return;
      if (!silent) {
        setError(err instanceof Error ? err.message : "Could not load inquiries.");
        setStatus("error");
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, [onUnreadChange]);

  useEffect(() => {
    if (enabled) void load();
  }, [enabled, load]);

  useEffect(() => {
    if (!enabled || refreshTick === 0) return;
    void load({ silent: true });
  }, [enabled, refreshTick, load]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || typeof document === "undefined") return;
    const onFocus = () => void load({ silent: true, dedupe: true });
    const onVisibility = () => {
      if (document.visibilityState === "visible") void load({ silent: true, dedupe: true });
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, load]);

  useEffect(() => {
    const prevId = prevConfirmIdRef.current;
    prevConfirmIdRef.current = confirmDeleteId;
    if (confirmDeleteId !== null) {
      cancelBtnRef.current?.focus();
      if (typeof window === "undefined") return;
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault();
          setConfirmDeleteId(null);
        }
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }
    if (prevId !== null) {
      deleteBtnRefs.current[prevId]?.focus();
    }
  }, [confirmDeleteId]);

  const updateStatus = async (id: string, next: InquiryRow["status"]) => {
    setBusyId(id);
    try {
      const response = await fetch(`/api/inquiries/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) throw new Error("Could not update this inquiry.");
      setRows((prev) => {
        const updated = prev.map((row) => (row.id === id ? { ...row, status: next } : row));
        onUnreadChange?.(updated.filter((row) => row.status === "unread").length);
        return updated;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this inquiry.");
    } finally {
      setBusyId(null);
    }
  };

  const executeRemove = async (id: string) => {
    setBusyId(id);
    setConfirmDeleteId(null);
    try {
      const response = await fetch(`/api/inquiries/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete this inquiry.");
      setRows((prev) => {
        const updated = prev.filter((row) => row.id !== id);
        onUnreadChange?.(updated.filter((row) => row.status === "unread").length);
        return updated;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this inquiry.");
    } finally {
      setBusyId(null);
    }
  };

  const copy = async (row: InquiryRow) => {
    const text = `${row.name} <${row.email}>
${row.organisation ?? ""}${row.phone ? ` · ${row.phone}` : ""}
${row.message}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(row.id);
      window.setTimeout(() => setCopiedId((id) => (id === row.id ? null : id)), 1600);
    } catch {
      setError("Could not copy to clipboard.");
    }
  };

  if (!enabled) {
    return (
      <div class="space-y-5">
        <div class="border-b border-white/[0.08] pb-5">
          <h1 class="text-[20px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">Inquiries</h1>
        </div>
        <section class="db-card p-5">
          <p class="text-[13.5px] text-[#A1A1AA]">
            Enable the inquiry form in the Editor&rsquo;s Contact section to start receiving messages here.
          </p>
        </section>
      </div>
    );
  }

  const visible = rows.filter((row) => {
    if (filter === "all") return row.status !== "archived";
    return row.status === filter;
  });
  const unread = rows.filter((row) => row.status === "unread").length;

  return (
    <section class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
        <div>
          <h1 class="text-[20px] font-semibold tracking-[-0.02em] text-[#FAFAFA]">Inquiries</h1>
          <p class="mt-0.5 text-[13px] text-[#A1A1AA]">
            Messages sent through your page&rsquo;s inquiry form are stored here.
          </p>
        </div>
        <div
          class="inline-flex rounded-[8px] border border-white/[0.08] bg-[#131316] p-0.5"
          role="group"
          aria-label="Filter inquiries"
        >
          {(["all", "unread", "read", "archived"] as Filter[]).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
              class={`rounded-[6px] px-3 py-1 text-[12px] font-medium capitalize transition ${
                filter === item
                  ? "bg-[#1A1A1F] text-[#FAFAFA]"
                  : "text-[#8E8E98] hover:text-[#FAFAFA]"
              }`}
            >
              {item}
              {item === "unread" && unread > 0 ? ` (${unread})` : ""}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" class="rounded-[10px] border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-[13px] text-[#FCA5A5]">
          {error}
        </div>
      )}

      {status === "loading" && (
        <div class="space-y-3" aria-busy="true" aria-label="Loading inquiries">
          {[0, 1, 2].map((key) => (
            <div key={key} class="db-card animate-pulse p-4">
              <div class="h-4 w-1/3 rounded bg-white/[0.08]" />
              <div class="mt-2.5 h-3 w-1/2 rounded bg-white/[0.05]" />
              <div class="mt-3 h-3 w-full rounded bg-white/[0.05]" />
            </div>
          ))}
        </div>
      )}

      {status === "error" && (
        <button type="button" onClick={() => void load()} class="db-btn-secondary">
          Try again
        </button>
      )}

      {status === "ready" && visible.length === 0 && (
        <div class="db-card p-8 text-center">
          <p class="text-[14px] font-semibold text-[#FAFAFA]">
            {rows.length === 0 ? "No inquiries yet" : "Nothing in this view"}
          </p>
          <p class="mt-1 text-[13px] text-[#8E8E98]">
            {rows.length === 0
              ? "Messages sent through your page will appear here."
              : "Try another filter."}
          </p>
        </div>
      )}

      {status === "ready" && visible.length > 0 && (
        <ul class="space-y-3">
          {visible.map((row) => (
            <li
              key={row.id}
              class={`db-card p-4 ${
                row.status === "unread" ? "border-[#3B82F6]/45" : ""
              }`}
            >
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-[#FAFAFA]">
                    {row.name}
                    {row.status === "unread" && (
                      <span class="rounded-full bg-[#3B82F6]/15 px-2 py-0.5 text-[11px] font-medium text-[#93C5FD]">
                        New
                      </span>
                    )}
                    {row.status === "archived" && (
                      <span class="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-[#8E8E98]">
                        Archived
                      </span>
                    )}
                  </p>
                  <p class="mt-1 break-all text-[12.5px] text-[#A1A1AA]">
                    <a href={`mailto:${row.email}`} class="text-[#93C5FD] hover:underline">{row.email}</a>
                    {row.organisation ? ` · ${row.organisation}` : ""}
                    {row.phone ? ` · ${row.phone}` : ""}
                  </p>
                  {row.topic && (
                    <p class="db-mono mt-1 text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
                      Topic: {row.topic}
                    </p>
                  )}
                </div>
                <time class="db-mono shrink-0 text-[11.5px] text-[#8E8E98]" datetime={row.createdAt}>
                  {formatWhen(row.createdAt)}
                </time>
              </div>
              <p class="mt-3 whitespace-pre-wrap break-words text-[13.5px] leading-relaxed text-[#D4D4D8]">
                {row.message}
              </p>
              <div class="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => void copy(row)} class="db-btn-secondary" disabled={busyId === row.id}>
                  {copiedId === row.id ? "Copied ✓" : "Copy details"}
                </button>
                {row.status === "archived" ? (
                  <button
                    type="button"
                    onClick={() => void updateStatus(row.id, "read")}
                    class="db-btn-secondary"
                    disabled={busyId === row.id}
                  >
                    Restore
                  </button>
                ) : (
                  <>
                    {row.status !== "unread" && (
                      <button
                        type="button"
                        onClick={() => void updateStatus(row.id, "unread")}
                        class="db-btn-secondary"
                        disabled={busyId === row.id}
                      >
                        Mark unread
                      </button>
                    )}
                    {row.status !== "read" && (
                      <button
                        type="button"
                        onClick={() => void updateStatus(row.id, "read")}
                        class="db-btn-secondary"
                        disabled={busyId === row.id}
                      >
                        Mark read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void updateStatus(row.id, "archived")}
                      class="db-btn-secondary"
                      disabled={busyId === row.id}
                    >
                      Archive
                    </button>
                  </>
                )}
                {confirmDeleteId === row.id ? (
                  <div
                    role="group"
                    aria-label="Confirm delete inquiry"
                    class="inline-flex flex-wrap items-center gap-2 rounded-[8px] border border-[#EF4444]/35 bg-[#EF4444]/10 px-2.5 py-1"
                  >
                    <span class="text-[12px] font-medium text-[#FCA5A5]">
                      Delete permanently?
                    </span>
                    <button
                      type="button"
                      onClick={() => void executeRemove(row.id)}
                      class="db-btn-danger h-7 px-2.5 text-[12px]"
                      disabled={busyId === row.id}
                    >
                      Confirm delete
                    </button>
                    <button
                      ref={cancelBtnRef}
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      class="db-btn-secondary h-7 px-2.5 text-[12px]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    ref={(el) => {
                      deleteBtnRefs.current[row.id] = el;
                    }}
                    type="button"
                    onClick={() => setConfirmDeleteId(row.id)}
                    class="db-btn-danger"
                    disabled={busyId === row.id}
                  >
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
