import { useEffect, useState } from "preact/hooks";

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

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900";
const secondaryBtn = `inline-flex min-h-[44px] items-center justify-center rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 ${focusRing}`;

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

export function DashboardInquiries({ enabled }: { enabled: boolean }) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [rows, setRows] = useState<InquiryRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = async () => {
    setStatus("loading");
    setError(null);
    try {
      const response = await fetch("/api/inquiries", { headers: { Accept: "application/json" } });
      const body = (await response.json()) as { inquiries?: InquiryRow[]; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not load inquiries.");
      setRows(Array.isArray(body.inquiries) ? body.inquiries : []);
      setStatus("ready");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load inquiries.");
      setStatus("error");
    }
  };

  useEffect(() => {
    if (enabled) void load();
  }, [enabled]);

  const updateStatus = async (id: string, next: InquiryRow["status"]) => {
    setBusyId(id);
    try {
      const response = await fetch(`/api/inquiries/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) throw new Error("Could not update this inquiry.");
      setRows((prev) => prev.map((row) => (row.id === id ? { ...row, status: next } : row)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this inquiry.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (id: string) => {
    if (typeof window !== "undefined" && !window.confirm("Delete this inquiry permanently?")) return;
    setBusyId(id);
    try {
      const response = await fetch(`/api/inquiries/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete this inquiry.");
      setRows((prev) => prev.filter((row) => row.id !== id));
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
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 class="text-lg font-bold text-slate-900">Inquiries</h2>
        <p class="mt-2 text-sm text-slate-600">
          Enable the inquiry form in the Editor&rsquo;s Contact section to start receiving messages here.
        </p>
      </section>
    );
  }

  const visible = rows.filter((row) => {
    if (filter === "all") return row.status !== "archived";
    return row.status === filter;
  });
  const unread = rows.filter((row) => row.status === "unread").length;

  return (
    <section class="space-y-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-slate-900">Inquiries</h2>
          <p class="mt-1 text-sm text-slate-600">
            Messages sent through your page&rsquo;s inquiry form are stored here.
          </p>
        </div>
        <div class="flex flex-wrap gap-1" role="group" aria-label="Filter inquiries">
          {(["all", "unread", "read", "archived"] as Filter[]).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
              class={`min-h-[44px] rounded-full px-4 text-sm font-semibold capitalize ${
                filter === item
                  ? "bg-slate-900 text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              } ${focusRing}`}
            >
              {item}
              {item === "unread" && unread > 0 ? ` (${unread})` : ""}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {status === "loading" && (
        <div class="space-y-3" aria-busy="true" aria-label="Loading inquiries">
          {[0, 1, 2].map((key) => (
            <div key={key} class="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div class="h-4 w-1/3 rounded bg-slate-200" />
              <div class="mt-3 h-3 w-1/2 rounded bg-slate-100" />
              <div class="mt-4 h-3 w-full rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {status === "error" && (
        <button type="button" onClick={() => void load()} class={secondaryBtn}>
          Try again
        </button>
      )}

      {status === "ready" && visible.length === 0 && (
        <div class="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p class="font-semibold text-slate-900">
            {rows.length === 0 ? "No inquiries yet" : "Nothing in this view"}
          </p>
          <p class="mt-1 text-sm text-slate-600">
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
              class={`rounded-2xl border bg-white p-5 shadow-sm ${
                row.status === "unread" ? "border-slate-900/25" : "border-slate-200"
              }`}
            >
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                    {row.name}
                    {row.status === "unread" && (
                      <span class="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        New
                      </span>
                    )}
                    {row.status === "archived" && (
                      <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                        Archived
                      </span>
                    )}
                  </p>
                  <p class="mt-1 break-all text-sm text-slate-600">
                    <a href={`mailto:${row.email}`} class="underline">{row.email}</a>
                    {row.organisation ? ` · ${row.organisation}` : ""}
                    {row.phone ? ` · ${row.phone}` : ""}
                  </p>
                  {row.topic && (
                    <p class="mt-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                      Topic: {row.topic}
                    </p>
                  )}
                </div>
                <time class="shrink-0 text-xs text-slate-500" datetime={row.createdAt}>
                  {formatWhen(row.createdAt)}
                </time>
              </div>
              <p class="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{row.message}</p>
              <div class="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => void copy(row)} class={secondaryBtn} disabled={busyId === row.id}>
                  {copiedId === row.id ? "Copied ✓" : "Copy details"}
                </button>
                {row.status === "archived" ? (
                  <button
                    type="button"
                    onClick={() => void updateStatus(row.id, "read")}
                    class={secondaryBtn}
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
                        class={secondaryBtn}
                        disabled={busyId === row.id}
                      >
                        Mark unread
                      </button>
                    )}
                    {row.status !== "read" && (
                      <button
                        type="button"
                        onClick={() => void updateStatus(row.id, "read")}
                        class={secondaryBtn}
                        disabled={busyId === row.id}
                      >
                        Mark read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void updateStatus(row.id, "archived")}
                      class={secondaryBtn}
                      disabled={busyId === row.id}
                    >
                      Archive
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => void remove(row.id)}
                  class="inline-flex min-h-[44px] items-center justify-center rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
                  disabled={busyId === row.id}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
