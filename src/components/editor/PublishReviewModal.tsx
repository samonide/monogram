import { useEffect, useState } from "preact/hooks";
import type { PortfolioSchemaV1 as PortfolioProfile } from "../../lib/schema/portfolio";
import {
  validatePortfolioDraft,
  type DraftValidationError,
} from "../console/portfolio-draft";
import { computeProfileDiff } from "./editor-history";

export interface PublishReviewModalProps {
  open: boolean;
  draft: PortfolioProfile;
  published: PortfolioProfile | null;
  isPublished: boolean;
  liveUrl: string;
  publishing: boolean;
  onClose: () => void;
  onConfirmPublish: () => Promise<void>;
  onConfirmUnpublish: () => Promise<void>;
  onSelectError: (err: DraftValidationError) => void;
}

export function PublishReviewModal({
  open,
  draft,
  published,
  isPublished,
  liveUrl,
  publishing,
  onClose,
  onConfirmPublish,
  onConfirmUnpublish,
  onSelectError,
}: PublishReviewModalProps) {
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmUnpublish(false);
      setCopied(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const diffItems = computeProfileDiff(isPublished ? published : null, draft);
  const errors = validatePortfolioDraft(draft, { openAccess: true });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div
      class="ve-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ve-publish-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="ve-modal">
        <div class="ve-inspector-header">
          <div>
            <h2 id="ve-publish-title" style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>
              Review Changes
            </h2>
            <p style={{ margin: "2px 0 0", fontSize: "11.5px", color: "var(--text-2)" }}>
              Verify your updates before publishing live.
            </p>
          </div>
          <button
            type="button"
            class="ve-btn ve-btn--icon"
            onClick={onClose}
            aria-label="Close publish review"
          >
            ✕
          </button>
        </div>

        <div style={{ padding: "14px", overflowY: "auto", flex: 1 }}>
          <div class="ve-card-box" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: "10.5px", fontFamily: "var(--font-mono)", color: "var(--text-3)", textTransform: "uppercase" }}>
                Live URL
              </div>
              <div style={{ fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--text-1)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {liveUrl}
              </div>
            </div>
            <button type="button" class="ve-btn ve-btn--surface" onClick={copyLink}>
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>

          {errors.length > 0 && (
            <div class="ve-card-box" style={{ borderColor: "rgba(239, 68, 68, 0.4)", background: "var(--state-danger-bg)" }}>
              <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--state-danger-ink)", marginBottom: "6px" }}>
                Fix {errors.length} validation {errors.length === 1 ? "issue" : "issues"} before publishing
              </div>
              <ul style={{ margin: 0, paddingLeft: "16px", display: "flex", flexDirection: "column", gap: "4px" }}>
                {errors.map((err) => (
                  <li key={err.fieldId}>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectError(err);
                      }}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        color: "var(--state-danger-ink)",
                        textDecoration: "underline",
                        cursor: "pointer",
                        textAlign: "left",
                        fontSize: "12px",
                      }}
                    >
                      {err.section}: {err.message}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div class="ve-section-heading">Changes summary</div>
          {diffItems.length === 0 ? (
            <div class="ve-card-box" style={{ color: "var(--text-2)" }}>
              No unpublished changes.
            </div>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
              {diffItems.map((item, idx) => (
                <li
                  key={`${item.group}-${idx}`}
                  class="ve-card-box"
                  style={{ margin: 0, display: "flex", alignItems: "baseline", gap: "8px" }}
                >
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "10.5px", color: "var(--ed-select)", flexShrink: 0 }}>
                    {item.group}
                  </span>
                  <span style={{ fontSize: "12px", color: "var(--text-1)" }}>{item.summary}</span>
                </li>
              ))}
            </ul>
          )}

          {isPublished && confirmUnpublish && (
            <div class="ve-card-box" style={{ marginTop: "12px", borderColor: "rgba(239, 68, 68, 0.45)" }}>
              <p style={{ margin: "0 0 8px", fontSize: "12px", color: "var(--state-danger-ink)" }}>
                Take this page offline? Visitors will see a 404 until you publish again.
              </p>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  class="ve-btn ve-btn--danger"
                  disabled={publishing}
                  onClick={onConfirmUnpublish}
                >
                  Yes, unpublish now
                </button>
                <button
                  type="button"
                  class="ve-btn ve-btn--surface"
                  onClick={() => setConfirmUnpublish(false)}
                >
                  Keep live
                </button>
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px",
            padding: "10px 14px",
            borderTop: "1px solid var(--border-1)",
          }}
        >
          <div>
            {isPublished && !confirmUnpublish && (
              <button
                type="button"
                class="ve-btn ve-btn--danger"
                disabled={publishing}
                onClick={() => setConfirmUnpublish(true)}
              >
                Unpublish
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <button type="button" class="ve-btn ve-btn--surface" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              class="ve-btn ve-btn--primary"
              disabled={publishing || errors.length > 0}
              onClick={onConfirmPublish}
            >
              {publishing ? "Publishing..." : "Publish live now"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
