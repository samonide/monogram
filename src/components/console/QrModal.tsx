import { useMemo, useState } from "preact/hooks";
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

export function QrModal({ url, slug, onClose }: QrModalProps) {
  const [copied, setCopied] = useState(false);
  const svg = useMemo(() => generateQrSvg(url), [url]);
  const stem = (slug ?? "monogram").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "monogram";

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
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="QR code for your portfolio"
        class="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold">Your QR code</h2>
            <p class="mt-1 text-sm text-slate-500">
              Point it at <span class="font-mono font-semibold text-slate-800">{url}</span>
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              class="min-h-[44px] rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              Close
            </button>
          )}
        </div>
        <div
          class="mx-auto mt-5 w-fit rounded-xl border border-slate-200 p-3"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <div class="mt-5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={downloadSvg}
            class="min-h-[44px] rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            Download SVG
          </button>
          <button
            type="button"
            onClick={downloadPng}
            class="min-h-[44px] rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            Download PNG
          </button>
          <button
            type="button"
            onClick={copyUrl}
            class="min-h-[44px] rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            {copied ? "Copied ✓" : "Copy URL"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default QrModal;
