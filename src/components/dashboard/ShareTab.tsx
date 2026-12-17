import { useMemo, useState } from "preact/hooks";
import { renderSVG } from "uqr";
import { buildPortfolioPath } from "../../lib/routing/host";

export function generateDashboardQrSvg(url: string): string {
  return renderSVG(url, { border: 2, pixelSize: 8, whiteColor: "#FFFFFF", blackColor: "#14181F" });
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

export interface ShareTabProps {
  appHost: string;
  slug: string;
  isPublished: boolean;
  liveUrl?: string;
  onOpenEditor: () => void;
}

export function ShareTab({
  appHost,
  slug,
  isPublished,
  liveUrl,
  onOpenEditor,
}: ShareTabProps) {
  const [copied, setCopied] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);
  const [qrAttempt, setQrAttempt] = useState(0);
  const pageUrl = liveUrl || `https://${appHost}${buildPortfolioPath(slug)}`;
  const displayUrl = `${appHost}${buildPortfolioPath(slug)}`;
  const stem = (slug || "monogram").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "monogram";

  const svg = useMemo(() => {
    try {
      return generateDashboardQrSvg(pageUrl);
    } catch {
      return "";
    }
  }, [pageUrl, qrAttempt]);

  const failure = svg.length === 0 || qrFailed;

  const copyLink = async () => {
    if (!isPublished) return;
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const downloadSvg = () => {
    if (!isPublished || !svg) return;
    downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), `${stem}-qr.svg`);
  };

  const downloadPng = () => {
    if (!isPublished || !svg) return;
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
        setQrFailed(true);
        return;
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(objectUrl);
      canvas.toBlob((blob) => {
        if (blob) downloadBlob(blob, `${stem}-qr.png`);
        else setQrFailed(true);
      }, "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setQrFailed(true);
    };
    img.src = objectUrl;
  };

  return (
    <div class="grid grid--2">
      <section class="card card--pad" aria-labelledby="share-link-h">
        <div class="card__head">
          <div>
            <p class="eyebrow">Public address</p>
            <h2 id="share-link-h" style="margin-top:5px">Your page address</h2>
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
            aria-describedby={!isPublished ? "share-draft-reason" : undefined}
            onClick={() => void copyLink()}
          >
            Copy link
          </button>
        </div>
        {copied && (
          <p class="meta share-copied" role="status">Link copied</p>
        )}
        {!isPublished ? (
          <>
            <p class="meta" id="share-draft-reason" style="margin-top:8px">
              Publish your page first. A draft link does not work for visitors.
            </p>
            <button type="button" class="btn btn--primary btn--sm" style="margin-top:12px" onClick={onOpenEditor}>
              Go to editor
            </button>
          </>
        ) : (
          <p class="meta" style="margin-top:8px">
            Anyone with this link can read your page. It is the same address your QR code points to.
          </p>
        )}
      </section>

      <section class="card card--pad" aria-labelledby="share-qr-h">
        <div class="card__head">
          <div>
            <p class="eyebrow">QR code</p>
            <h2 id="share-qr-h" style="margin-top:5px">Scan or download</h2>
          </div>
          {!isPublished && <span class="chip chip--draft">Draft</span>}
        </div>
        {failure ? (
          <>
            <div class="notice notice--danger" role="alert">
              <p>We could not create your QR code.</p>
            </div>
            <p class="meta" style="margin-top:8px">Your page is still {isPublished ? "live" : "saved"}. Try again, or copy the link instead.</p>
            <div class="row" style="margin-top:12px">
              <button
                type="button"
                class="btn btn--secondary btn--sm"
                onClick={() => {
                  setQrFailed(false);
                  setQrAttempt((n) => n + 1);
                }}
              >
                Try again
              </button>
              {isPublished && (
                <button type="button" class="btn btn--ghost btn--sm" onClick={() => void copyLink()}>
                  Copy link
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div
              class="qr"
              role="img"
              aria-label={`QR code for ${displayUrl}`}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
            <div class="row" style="justify-content:center;margin-top:14px">
              <button
                type="button"
                class="btn btn--primary btn--sm"
                disabled={!isPublished}
                aria-describedby={!isPublished ? "share-qr-draft-reason" : undefined}
                onClick={downloadSvg}
              >
                Download SVG
              </button>
              <button
                type="button"
                class="btn btn--secondary btn--sm"
                disabled={!isPublished}
                aria-describedby={!isPublished ? "share-qr-draft-reason" : undefined}
                onClick={downloadPng}
              >
                Download PNG
              </button>
              {isPublished && (
                <a class="btn btn--secondary btn--sm" href={pageUrl} target="_blank" rel="noopener">
                  Open in new tab
                </a>
              )}
            </div>
            {!isPublished && (
              <p class="meta center" id="share-qr-draft-reason" style="margin-top:10px">
                Publish your page first. A draft link does not work for visitors.
              </p>
            )}
            <p class="meta center" style="margin-top:10px">
              The QR code points to your public page. It updates when your address changes.
            </p>
          </>
        )}
      </section>
    </div>
  );
}

export default ShareTab;
