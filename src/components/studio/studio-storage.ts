import { renderSVG } from "uqr";
import type { EditorialMediaAsset } from "../../data/personas";
import { getDefaultPersona } from "../../data/personas";
import {
  renderMonogramSvgString,
  STUDIO_THEME_CATALOG,
  type PortfolioDocument,
} from "../../schema/portfolio";

export const STUDIO_STORAGE_KEY = "monogram:studio:v1";

export interface StoredStudioState {
  version: 1;
  doc: PortfolioDocument;
  customMedia: EditorialMediaAsset[];
  lastSavedAt: string;
}

export function loadStudioState(): StoredStudioState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredStudioState>;
    if (parsed.version !== 1 || !parsed.doc || !parsed.doc.identity) {
      return null;
    }
    return {
      version: 1,
      doc: parsed.doc,
      customMedia: Array.isArray(parsed.customMedia) ? parsed.customMedia : [],
      lastSavedAt: typeof parsed.lastSavedAt === "string" ? parsed.lastSavedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveStudioState(
  doc: PortfolioDocument,
  customMedia: EditorialMediaAsset[],
): void {
  if (typeof window === "undefined") return;
  try {
    const payload: StoredStudioState = {
      version: 1,
      doc,
      customMedia,
      lastSavedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors cleanly in demo mode.
  }
}

export function clearStudioState(): PortfolioDocument {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STUDIO_STORAGE_KEY);
    } catch {
      // Ignore storage access errors.
    }
  }
  return getDefaultPersona();
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Generates a real, scannable QR code SVG string tinted to the active theme.
 */
export function buildThemedQrSvg(doc: PortfolioDocument): string {
  const theme = STUDIO_THEME_CATALOG[doc.themeId];
  const url = `https://${doc.slug || "monogram"}.monogram.cv`;
  const isDark = theme.isDark;
  return renderSVG(url, {
    border: 2,
    pixelSize: 6,
    whiteColor: isDark ? theme.surfaceBg : theme.surfaceBg,
    blackColor: isDark ? doc.themeOptions.accentColor || "#DFC496" : theme.inkColor,
  });
}

/**
 * Composes a complete print-ready Calling Card SVG (640x360) combining the
 * deterministic Monogram Emblem, identity typography, and scannable QR matrix.
 */
export function buildCallingCardSvg(doc: PortfolioDocument): string {
  const theme = STUDIO_THEME_CATALOG[doc.themeId];
  const isDark = theme.isDark;
  const bg = theme.canvasBg;
  const fg = theme.inkColor;
  const muted = isDark ? "rgba(243,242,238,0.62)" : "rgba(17,18,20,0.62)";
  const rule = theme.ruleColor;
  const accent = doc.themeOptions.accentColor || theme.defaultAccent;
  const url = `${doc.slug || "monogram"}.monogram.cv`;

  const qrRaw = buildThemedQrSvg(doc);
  const viewBoxMatch = qrRaw.match(/viewBox="([^"]+)"/);
  const qrViewBox = viewBoxMatch ? viewBoxMatch[1] : "0 0 200 200";
  const qrInner = qrRaw.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");

  const monogramRaw = renderMonogramSvgString(doc.identity.monogramConfig, accent, 56);
  const monogramInner = monogramRaw.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">`,
    `<rect width="640" height="360" fill="${bg}" />`,
    `<rect x="16" y="16" width="608" height="328" fill="none" stroke="${rule}" stroke-width="1" />`,
    `<g transform="translate(44, 44)"><svg width="56" height="56" viewBox="0 0 100 100">${monogramInner}</svg></g>`,
    `<text x="44" y="154" fill="${fg}" font-family="'Cormorant Garamond', Georgia, serif" font-size="32" font-weight="500" letter-spacing="-0.02em">${escapeXml(doc.identity.name)}</text>`,
    `<text x="44" y="182" fill="${muted}" font-family="'Plus Jakarta Sans', sans-serif" font-size="13">${escapeXml(doc.identity.headline.slice(0, 52))}</text>`,
    `<line x1="44" y1="214" x2="364" y2="214" stroke="${rule}" stroke-width="1" />`,
    `<text x="44" y="246" fill="${muted}" font-family="'JetBrains Mono', monospace" font-size="11" letter-spacing="0.08em">${escapeXml(doc.identity.location.toUpperCase())}</text>`,
    `<text x="44" y="272" fill="${fg}" font-family="'JetBrains Mono', monospace" font-size="12">${escapeXml(doc.contact.email)}</text>`,
    `<text x="44" y="304" fill="${accent}" font-family="'JetBrains Mono', monospace" font-size="11" letter-spacing="0.08em">HTTPS://${escapeXml(url.toUpperCase())}</text>`,
    `<rect x="424" y="72" width="168" height="168" fill="${theme.surfaceBg}" stroke="${rule}" stroke-width="1" />`,
    `<g transform="translate(436, 84)"><svg width="144" height="144" viewBox="${qrViewBox}">${qrInner}</svg></g>`,
    `<text x="508" y="266" text-anchor="middle" fill="${muted}" font-family="'JetBrains Mono', monospace" font-size="9.5" letter-spacing="0.14em">SCAN DOSSIER</text>`,
    `</svg>`,
  ].join("");
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export function downloadSvgString(svg: string, filename: string): void {
  triggerBlobDownload(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), filename);
}

export function downloadSvgAsPng(
  svg: string,
  filename: string,
  width = 1280,
  height = 720,
  bgFill = "#090A0D",
): void {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      URL.revokeObjectURL(objectUrl);
      return;
    }
    ctx.fillStyle = bgFill;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    URL.revokeObjectURL(objectUrl);
    canvas.toBlob((pngBlob) => {
      if (pngBlob) triggerBlobDownload(pngBlob, filename);
    }, "image/png");
  };
  img.onerror = () => {
    URL.revokeObjectURL(objectUrl);
  };
  img.src = objectUrl;
}
