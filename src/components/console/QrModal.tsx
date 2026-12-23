import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { renderSVG } from "uqr";

/**
 * Client-side QR generator (Phase 4). `uqr` renders the QR code as an
 * SVG string in the browser; PNG export draws that SVG onto a canvas.
 * No server rendering involved.
 */

export function generateQrSvg(url: string): string {
  return renderSVG(url, { border: 2, pixelSize: 8, whiteColor: "#FFFFFF", blackColor: "#0F172A" });
}

function downloadBlob(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export interface QrModalProps {
  url: string;
  /** Filename stem for downloads, e.g. the slug. */
  slug?: string;
  onClose?: () => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function QrModal({ url, slug, onClose }: QrModalProps) {
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const svg = useMemo(() => generateQrSvg(url), [url]);
  const stem = (slug ?? "monogram").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "monogram";

  useEffect(() => {
    if (typeof document === "undefined") return;
    const prevFocus = document.activeElement as HTMLElement | null;
    if (closeBtnRef.current) {
      closeBtnRef.current.focus();
    } else if (dialogRef.current) {
      const first = dialogRef.current.querySelector(FOCUSABLE_SELECTOR) as HTMLElement | null;
      first?.focus();
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key === "Tab" && dialogRef.current) {
        const items = Array.prototype.slice.call(
          dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR),
        ) as HTMLElement[];
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !dialogRef.current.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !dialogRef.current.contains(active))) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      prevFocus?.focus?.();
    };
  }, []);

  const downloadSvg = () => {
    downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${stem}-qr.svg`);
  };

  const downloadPng = () => {
    const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const objectUrl = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const size = 1024;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        return;
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(objectUrl);
      canvas.toBlob((blob) => {
        if (blob) downloadBlob(blob, `${stem}-qr.png`);
      }, "image/png");
    };
    img.src = objectUrl;
  };

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Clipboard API unavailable (insecure context) — URL stays visible to copy manually.
      setCopied(false);
    }
  };

  return (
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="QR code for your portfolio"
        class="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[12px] border border-white/[0.1] bg-[#131316] p-6 text-[#FAFAFA] shadow-2xl"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h2 class="text-[16px] font-semibold tracking-[-0.01em] text-[#FAFAFA]">
              Your QR code
            </h2>
            <p class="mt-1 break-all text-[12.5px] text-[#A1A1AA]">
              Point it at <span class="font-mono font-medium text-[#FAFAFA]">{url}</span>
            </p>
          </div>
          {onClose && (
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              class="inline-flex h-8 shrink-0 items-center rounded-[8px] border border-white/[0.1] bg-[#1A1A1F] px-3 text-[12.5px] font-medium text-[#FAFAFA] hover:border-white/[0.2]"
            >
              Close
            </button>
          )}
        </div>
        {/* Crisp white scan well so QR codes always scan reliably on dark UI */}
        <div
          class="mx-auto mt-5 w-fit rounded-[10px] bg-white p-3"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <div class="mt-5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={downloadSvg}
            class="inline-flex h-9 items-center rounded-[8px] bg-[#FAFAFA] px-4 text-[13px] font-semibold text-[#09090B] hover:bg-[#E4E4E7]"
          >
            Download SVG
          </button>
          <button
            type="button"
            onClick={downloadPng}
            class="inline-flex h-9 items-center rounded-[8px] border border-white/[0.1] bg-[#1A1A1F] px-4 text-[13px] font-medium text-[#FAFAFA] hover:border-white/[0.2]"
          >
            Download PNG
          </button>
          <button
            type="button"
            onClick={copyUrl}
            class="inline-flex h-9 items-center rounded-[8px] border border-white/[0.1] bg-[#1A1A1F] px-4 text-[13px] font-medium text-[#FAFAFA] hover:border-white/[0.2]"
          >
            {copied ? "Copied ✓" : "Copy URL"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default QrModal;
