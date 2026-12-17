import { useState } from "preact/hooks";

export interface ConfirmActionProps {
  label: string;
  confirmLabel?: string;
  message: string;
  onConfirm: () => void | Promise<void>;
  busyLabel?: string;
}
/** Inline two-step confirmation for destructive or billing actions. */
export default function ConfirmAction({ label, confirmLabel = "Yes, confirm", message, onConfirm, busyLabel = "Working…" }: ConfirmActionProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!open) return <button type="button" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <div role="alertdialog" aria-label={label} class="flex flex-wrap items-center gap-2">
      <span class="text-sm">{message}</span>
      <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); setOpen(false); } }}>
        {busy ? busyLabel : confirmLabel}
      </button>
      <button type="button" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
    </div>
  );
}
