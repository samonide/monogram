import { useMemo, useState } from "preact/hooks";
import type { EditorialMediaAsset } from "../../data/personas";
import {
  deriveInitials,
  normalizeSlug,
  renderMonogramSvgString,
  STUDIO_ACCENT_PALETTES,
  STUDIO_FONT_PAIRINGS,
  STUDIO_THEME_CATALOG,
  STUDIO_THEME_LIST,
  type FontPairingId,
  type LayoutDensity,
  type MonogramFinish,
  type MonogramFrameStyle,
  type MonogramWeight,
  type PortfolioDocument,
} from "../../schema/portfolio";
import {
  buildCallingCardSvg,
  buildThemedQrSvg,
  downloadSvgAsPng,
  downloadSvgString,
} from "./studio-storage";

interface SharedInspectorProps {
  doc: PortfolioDocument;
  onUpdate: (updater: (prev: PortfolioDocument) => PortfolioDocument) => void;
}

const inputCls =
  "w-full rounded-[4px] border border-white/[0.09] bg-[#0A0B0E] px-3 py-2 text-[12.5px] leading-[1.45] text-[#F3F2EE] placeholder:text-white/35 focus:border-[#B88B4A]/65 focus:outline-none";

const labelCls =
  "block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-white/60";

// ---------------------------------------------------------------------------
// 1. Themes Inspector
// ---------------------------------------------------------------------------

function ThemeMiniPreview({
  theme,
}: {
  theme: (typeof STUDIO_THEME_LIST)[number];
}) {
  const baseStyle = {
    backgroundColor: theme.canvasBg,
    borderColor: theme.ruleColor,
    color: theme.inkColor,
  };

  if (theme.id === "broadsheet") {
    return (
      <div
        class="mb-3 flex h-[74px] w-full flex-col justify-between overflow-hidden rounded-[3px] border p-2.5"
        style={baseStyle}
      >
        <div
          class="flex items-center justify-between border-y py-0.5 text-[7px] font-mono uppercase tracking-[0.14em]"
          style={{ borderColor: theme.ruleColor, opacity: 0.7 }}
        >
          <span>Vol. IV · 2026</span>
          <span>Broadsheet</span>
        </div>
        <div class="grid grid-cols-[1.2fr_0.8fr] gap-2 pt-1">
          <div class="space-y-1">
            <div
              class="text-[14px] leading-none tracking-[-0.02em]"
              style={{ fontFamily: '"Instrument Serif", Georgia, serif' }}
            >
              Editorial Masthead
            </div>
            <div class="h-[2px] w-full opacity-20" style={{ backgroundColor: theme.inkColor }} />
            <div class="h-[2px] w-4/5 opacity-15" style={{ backgroundColor: theme.inkColor }} />
          </div>
          <div
            class="rounded-[1px] border p-1"
            style={{ backgroundColor: theme.surfaceBg, borderColor: theme.ruleColor }}
          >
            <div class="h-full w-full" style={{ backgroundColor: theme.defaultAccent, opacity: 0.2 }} />
          </div>
        </div>
      </div>
    );
  }

  if (theme.id === "galleria") {
    return (
      <div
        class="mb-3 flex h-[74px] w-full flex-col justify-between overflow-hidden rounded-[3px] border p-2.5"
        style={baseStyle}
      >
        <div class="flex items-center gap-2">
          <div
            class="h-10 w-8 shrink-0 rounded-[1px] border p-1"
            style={{ backgroundColor: theme.surfaceBg, borderColor: theme.ruleColor }}
          >
            <div class="h-full w-full" style={{ backgroundColor: theme.defaultAccent, opacity: 0.35 }} />
          </div>
          <div
            class="h-10 w-14 shrink-0 rounded-[1px] border p-1"
            style={{ backgroundColor: "#161412", borderColor: theme.ruleColor }}
          >
            <div class="h-full w-full bg-white/10" />
          </div>
          <div
            class="h-10 flex-1 rounded-[1px] border p-1"
            style={{ backgroundColor: theme.surfaceBg, borderColor: theme.ruleColor }}
          >
            <div class="h-full w-full bg-white/[0.06]" />
          </div>
        </div>
        <div class="flex items-center justify-between gap-2">
          <div class="h-[2px] flex-1 bg-white/10">
            <div class="h-full w-1/3" style={{ backgroundColor: theme.defaultAccent }} />
          </div>
          <span class="font-mono text-[7.5px] uppercase tracking-[0.14em] text-white/50">
            01 / 05
          </span>
        </div>
      </div>
    );
  }

  if (theme.id === "archival") {
    return (
      <div
        class="mb-3 flex h-[74px] w-full flex-col justify-between overflow-hidden rounded-[3px] border p-2"
        style={baseStyle}
      >
        <div class="flex items-center justify-center gap-1.5">
          <span
            class="flex h-5 w-5 items-center justify-center rounded-full border text-[8px] font-serif"
            style={{ borderColor: theme.defaultAccent, color: theme.defaultAccent }}
          >
            M
          </span>
          <span class="font-mono text-[7.5px] uppercase tracking-[0.14em] opacity-60">
            Archival Dossier
          </span>
        </div>
        <div class="flex items-end gap-1 border-b" style={{ borderColor: theme.ruleColor }}>
          <span
            class="rounded-t-[2px] border border-b-0 px-1.5 py-0.5 font-mono text-[7px] uppercase"
            style={{ backgroundColor: theme.canvasBg, borderColor: theme.ruleColor }}
          >
            01 Dossier
          </span>
          <span
            class="rounded-t-[2px] px-1.5 py-0.5 font-mono text-[7px] uppercase opacity-55"
            style={{ backgroundColor: theme.surfaceBg }}
          >
            02 Works
          </span>
          <span
            class="rounded-t-[2px] px-1.5 py-0.5 font-mono text-[7px] uppercase opacity-55"
            style={{ backgroundColor: theme.surfaceBg }}
          >
            03 Contact
          </span>
        </div>
        <div class="h-[3px] w-2/3 opacity-20" style={{ backgroundColor: theme.inkColor }} />
      </div>
    );
  }

  if (theme.id === "obsidian") {
    return (
      <div
        class="mb-3 grid h-[74px] w-full grid-cols-[1.3fr_0.7fr] gap-1.5 overflow-hidden rounded-[3px] border p-2"
        style={baseStyle}
      >
        <div
          class="flex flex-col justify-between rounded-[2px] border p-2"
          style={{ backgroundColor: theme.surfaceBg, borderColor: theme.ruleColor }}
        >
          <div class="h-[2px] w-6" style={{ backgroundColor: theme.defaultAccent }} />
          <div class="text-[12px] font-semibold leading-none tracking-[-0.02em]">
            Obsidian
          </div>
        </div>
        <div class="grid grid-rows-2 gap-1.5">
          <div
            class="rounded-[2px] border"
            style={{ backgroundColor: theme.surfaceBg, borderColor: theme.ruleColor }}
          />
          <div
            class="rounded-[2px]"
            style={{ backgroundColor: theme.defaultAccent, opacity: 0.7 }}
          />
        </div>
      </div>
    );
  }

  if (theme.id === "atelier") {
    return (
      <div
        class="mb-3 flex h-[74px] w-full items-center justify-between gap-3 overflow-hidden rounded-[3px] border px-3 py-2"
        style={baseStyle}
      >
        <div class="space-y-1">
          <div class="h-[1px] w-6" style={{ backgroundColor: theme.defaultAccent }} />
          <div
            class="text-[15px] leading-none"
            style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
          >
            Atelier
          </div>
          <div class="font-mono text-[7px] uppercase tracking-[0.14em] opacity-55">
            Quiet Luxury
          </div>
        </div>
        <div
          class="h-12 w-10 shrink-0 border p-1"
          style={{ backgroundColor: theme.surfaceBg, borderColor: theme.ruleColor }}
        >
          <div class="h-full w-full" style={{ backgroundColor: theme.defaultAccent, opacity: 0.22 }} />
        </div>
      </div>
    );
  }

  // Monograph
  return (
    <div
      class="mb-3 grid h-[74px] w-full grid-cols-[0.42fr_1fr] overflow-hidden rounded-[3px] border"
      style={baseStyle}
    >
      <div
        class="flex flex-col justify-between border-r p-2"
        style={{ borderColor: theme.ruleColor }}
      >
        <div class="h-3.5 w-3.5" style={{ backgroundColor: theme.defaultAccent }} />
        <div class="space-y-1">
          <div class="h-[2px] w-full opacity-25" style={{ backgroundColor: theme.inkColor }} />
          <div class="h-[2px] w-2/3 opacity-20" style={{ backgroundColor: theme.inkColor }} />
        </div>
      </div>
      <div class="flex flex-col justify-between p-2">
        <div class="flex items-center justify-between font-mono text-[7px] uppercase opacity-50">
          <span>00 · Ledger</span>
          <span>01</span>
        </div>
        <div
          class="text-[13px] leading-none tracking-[-0.02em]"
          style={{ fontFamily: '"Instrument Serif", Georgia, serif' }}
        >
          Monograph
        </div>
        <div class="h-[1px] w-full opacity-15" style={{ backgroundColor: theme.inkColor }} />
      </div>
    </div>
  );
}

export function ThemesInspector({ doc, onUpdate }: SharedInspectorProps) {
  return (
    <div class="space-y-5">
      <div>
        <h2 class="text-[10px] font-medium uppercase tracking-[0.14em] text-white/50">
          Architectural Themes ({STUDIO_THEME_LIST.length})
        </h2>
        <p class="mt-1 text-[12px] leading-[1.5] text-white/45">
          Six isolated visual worlds. Switching themes preserves your complete archive.
        </p>

        <div class="mt-3.5 space-y-2.5">
          {STUDIO_THEME_LIST.map((theme) => {
            const active = doc.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    themeId: theme.id,
                    themeOptions: {
                      ...prev.themeOptions,
                      accentColor: theme.defaultAccent,
                      fontPairing: theme.defaultFontPairing,
                    },
                  }))
                }
                class={`studio-btn block w-full rounded-[6px] border p-3 text-left ${
                  active
                    ? "border-[#C8A97E]/70 bg-white/[0.06]"
                    : "border-white/[0.08] bg-[#0E1014] hover:border-white/20"
                }`}
              >
                <ThemeMiniPreview theme={theme} />

                <div class="flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-[13px] font-semibold text-[#F3F2EE]">
                      {theme.name}
                    </div>
                    <div class="truncate text-[11px] text-white/50">{theme.subtitle}</div>
                  </div>
                  <span
                    class={`shrink-0 rounded-[2px] border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] ${
                      theme.tier === "pro"
                        ? "border-[#C8A97E]/40 bg-[#C8A97E]/10 text-[#C8A97E]"
                        : "border-white/10 text-white/50"
                    }`}
                  >
                    {theme.tier === "pro" ? "Pro" : "Free"}
                  </span>
                </div>

                <p class="mt-2 text-[11.5px] leading-[1.5] text-white/50">
                  {theme.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Theme Controls */}
      <div class="space-y-4 rounded-[6px] border border-white/[0.08] bg-[#0E1014] p-3.5">
        <div>
          <span class={labelCls}>Layout Density</span>
          <div class="mt-2 grid grid-cols-3 gap-1.5">
            {(["airy", "balanced", "compact"] as LayoutDensity[]).map((density) => (
              <button
                key={density}
                type="button"
                aria-pressed={doc.themeOptions.density === density}
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    themeOptions: { ...prev.themeOptions, density },
                  }))
                }
                class={`studio-btn rounded-[4px] border py-1.5 text-[11px] capitalize ${
                  doc.themeOptions.density === density
                    ? "border-white/30 bg-white/10 text-[#F3F2EE]"
                    : "border-white/[0.08] text-white/50 hover:text-white/80"
                }`}
              >
                {density}
              </button>
            ))}
          </div>
        </div>

        <div class="flex items-center justify-between border-t border-white/[0.07] pt-3">
          <div>
            <div class="text-[12px] font-medium text-[#F3F2EE]">Hide Footer Attribution</div>
            <div class="text-[10.5px] text-white/45">Pro feature · clean monograph colophon</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={doc.themeOptions.hideFooterBadge}
            onClick={() =>
              onUpdate((prev) => ({
                ...prev,
                themeOptions: {
                  ...prev.themeOptions,
                  hideFooterBadge: !prev.themeOptions.hideFooterBadge,
                },
              }))
            }
            class={`studio-btn relative h-5 w-9 rounded-full border transition-colors ${
              doc.themeOptions.hideFooterBadge
                ? "border-[#C8A97E] bg-[#C8A97E]"
                : "border-white/15 bg-white/[0.06]"
            }`}
          >
            <span
              class={`block h-3.5 w-3.5 rounded-full bg-[#0B0C0F] transition-transform ${
                doc.themeOptions.hideFooterBadge ? "translate-x-4" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Style & Typography Inspector
// ---------------------------------------------------------------------------

export function StyleInspector({ doc, onUpdate }: SharedInspectorProps) {
  return (
    <div class="space-y-5">
      <div>
        <h2 class="text-[10px] font-medium uppercase tracking-[0.14em] text-white/50">
          Luxury Font Pairings
        </h2>
        <div class="mt-3 space-y-2">
          {(Object.keys(STUDIO_FONT_PAIRINGS) as FontPairingId[]).map((pairId) => {
            const pair = STUDIO_FONT_PAIRINGS[pairId];
            const active = doc.themeOptions.fontPairing === pairId;
            return (
              <button
                key={pairId}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    themeOptions: { ...prev.themeOptions, fontPairing: pairId },
                  }))
                }
                class={`studio-btn block w-full rounded-[6px] border p-3 text-left ${
                  active
                    ? "border-[#C8A97E]/70 bg-white/[0.06]"
                    : "border-white/[0.08] bg-[#0E1014] hover:border-white/20"
                }`}
              >
                <div
                  class="text-[20px] leading-tight tracking-[-0.02em] text-[#F3F2EE]"
                  style={{ fontFamily: pair.displayFont }}
                >
                  {pair.name}
                </div>
                <p class="mt-1 text-[11px] text-white/50">{pair.descriptor}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div class="rounded-[6px] border border-white/[0.08] bg-[#0E1014] p-3.5">
        <span class={labelCls}>Curated Accent Palette</span>
        <div class="mt-3 grid grid-cols-2 gap-2">
          {STUDIO_ACCENT_PALETTES.map((swatch) => {
            const active =
              doc.themeOptions.accentColor.toLowerCase() === swatch.hex.toLowerCase();
            return (
              <button
                key={swatch.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    themeOptions: { ...prev.themeOptions, accentColor: swatch.hex },
                  }))
                }
                class={`studio-btn flex items-center gap-2.5 rounded-[5px] border p-2 text-left ${
                  active
                    ? "border-[#C8A97E] bg-white/[0.06]"
                    : "border-white/[0.08] bg-[#0B0C0F] hover:border-white/20"
                }`}
              >
                <span
                  class="h-5 w-5 shrink-0 rounded-[3px] border border-white/15"
                  style={{ backgroundColor: swatch.hex }}
                />
                <div class="min-w-0">
                  <div class="truncate text-[11.5px] font-medium text-[#F3F2EE]">
                    {swatch.name}
                  </div>
                  <div class="font-mono text-[10px] text-white/40">{swatch.hex}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div class="mt-3.5 border-t border-white/[0.07] pt-3">
          <label class={labelCls} for="studio-custom-hex">Custom Hex Accent</label>
          <div class="mt-1.5 flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick accent color"
              value={doc.themeOptions.accentColor}
              onInput={(e) => {
                const val = (e.currentTarget as HTMLInputElement).value;
                onUpdate((prev) => ({
                  ...prev,
                  themeOptions: { ...prev.themeOptions, accentColor: val },
                }));
              }}
              class="h-8 w-9 cursor-pointer rounded-[4px] border border-white/15 bg-transparent p-0.5"
            />
            <input
              id="studio-custom-hex"
              type="text"
              value={doc.themeOptions.accentColor}
              onInput={(e) => {
                const val = (e.currentTarget as HTMLInputElement).value;
                onUpdate((prev) => ({
                  ...prev,
                  themeOptions: { ...prev.themeOptions, accentColor: val },
                }));
              }}
              class={`font-mono uppercase ${inputCls}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Media Inspector
// ---------------------------------------------------------------------------

export function MediaInspector({
  doc,
  mediaAssets,
  onUpdate,
  onUploadFile,
  onNotify,
}: SharedInspectorProps & {
  mediaAssets: EditorialMediaAsset[];
  onUploadFile: (file: File) => void;
  onNotify: (msg: string) => void;
}) {
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith("image/")) {
      onUploadFile(file);
    }
  };

  return (
    <div class="space-y-4">
      <div>
        <h2 class="text-[10px] font-medium uppercase tracking-[0.14em] text-white/50">
          Editorial Asset Library
        </h2>
        <p class="mt-1 text-[11.5px] leading-[1.5] text-white/45">
          Upload local photography or assign archival plates directly to your portrait or project dossiers.
        </p>
      </div>

      {/* Drag-and-Drop Uploader */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        class={`studio-btn flex cursor-pointer flex-col items-center justify-center rounded-[6px] border border-dashed px-4 py-6 text-center transition-colors ${
          dragging
            ? "border-[#C8A97E] bg-[#C8A97E]/10"
            : "border-white/15 bg-[#0E1014] hover:border-white/30"
        }`}
      >
        <span class="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C8A97E]">
          Drop Image or Browse
        </span>
        <span class="mt-1 text-[11px] text-white/45">
          JPG, PNG, or WebP · stored locally in demo session
        </span>
        <input
          type="file"
          accept="image/*"
          class="hidden"
          onChange={(e) => {
            const file = (e.currentTarget as HTMLInputElement).files?.[0];
            if (file) onUploadFile(file);
          }}
        />
      </label>

      {/* Asset Grid */}
      <div class="grid grid-cols-2 gap-2.5">
        {mediaAssets.map((asset) => (
          <div
            key={asset.id}
            class="overflow-hidden rounded-[6px] border border-white/[0.08] bg-[#0E1014]"
          >
            <div class="aspect-[4/3] w-full overflow-hidden bg-[#090A0D]">
              <img
                src={asset.url}
                alt={asset.label}
                referrerPolicy="no-referrer"
                class="h-full w-full object-cover"
              />
            </div>
            <div class="p-2">
              <div class="truncate text-[11px] font-medium text-[#F3F2EE]">
                {asset.label}
              </div>
              <div class="mt-1.5 flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onUpdate((prev) => ({
                      ...prev,
                      identity: { ...prev.identity, avatarUrl: asset.url },
                    }));
                    onNotify(`Assigned "${asset.label}" as portrait`);
                  }}
                  class="studio-btn rounded-[3px] border border-white/10 bg-white/[0.04] py-1 text-[10px] text-white/75 hover:border-white/25 hover:text-white"
                >
                  Set as Portrait
                </button>
                {doc.work.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetTitle = doc.work[0].title;
                      onUpdate((prev) => ({
                        ...prev,
                        work: prev.work.map((w, idx) =>
                          idx === 0
                            ? { ...w, coverUrl: asset.url, gallery: [asset.url, ...w.gallery.slice(1)] }
                            : w,
                        ),
                      }));
                      onNotify(`Assigned plate to "${targetTitle}"`);
                    }}
                    class="studio-btn rounded-[3px] border border-white/[0.07] py-1 text-[10px] text-white/55 hover:border-white/20 hover:text-white"
                  >
                    Set Lead Cover
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Monogram & QR Calling Card Inspector
// ---------------------------------------------------------------------------

export function MonogramQrInspector({
  doc,
  onUpdate,
  onNotify,
}: SharedInspectorProps & { onNotify: (msg: string) => void }) {
  const monogram = doc.identity.monogramConfig;
  const accent = doc.themeOptions.accentColor;

  const monogramPreviewSvg = useMemo(
    () => renderMonogramSvgString(monogram, accent, 88),
    [monogram, accent],
  );

  const qrSvg = useMemo(() => buildThemedQrSvg(doc), [
    doc.slug,
    doc.themeId,
    doc.themeOptions.accentColor,
  ]);

  const cardSvg = useMemo(() => buildCallingCardSvg(doc), [
    doc.slug,
    doc.themeId,
    doc.themeOptions.accentColor,
    doc.identity.name,
    doc.identity.headline,
    doc.identity.location,
    doc.identity.monogramConfig,
    doc.contact.email,
  ]);

  const theme = STUDIO_THEME_CATALOG[doc.themeId];
  const isDark = theme.isDark;

  return (
    <div class="space-y-5">
      {/* Geometric Monogram Emblem Studio */}
      <div class="rounded-[6px] border border-white/[0.08] bg-[#0E1014] p-3.5">
        <div class="flex items-center justify-between">
          <h2 class="text-[10px] font-medium uppercase tracking-[0.14em] text-white/50">
            Monogram Emblem Studio
          </h2>
          <button
            type="button"
            onClick={() =>
              onUpdate((prev) => ({
                ...prev,
                identity: {
                  ...prev.identity,
                  monogramConfig: {
                    ...prev.identity.monogramConfig,
                    initials: deriveInitials(prev.identity.name),
                  },
                },
              }))
            }
            class="studio-btn font-mono text-[10px] uppercase tracking-[0.1em] text-[#C8A97E] hover:underline"
          >
            Auto-Derive
          </button>
        </div>

        <div class="mt-4 flex items-center gap-4">
          <div
            class="flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-[6px] border border-white/[0.08] bg-[#090A0D]"
            dangerouslySetInnerHTML={{ __html: monogramPreviewSvg }}
          />
          <div class="min-w-0 flex-1 space-y-2.5">
            <div>
              <label class={labelCls} for="studio-initials">Initials (1–3)</label>
              <input
                id="studio-initials"
                type="text"
                maxLength={3}
                value={monogram.initials}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, "")
                    .slice(0, 3);
                  onUpdate((prev) => ({
                    ...prev,
                    identity: {
                      ...prev.identity,
                      monogramConfig: { ...prev.identity.monogramConfig, initials: val || "M" },
                    },
                  }));
                }}
                class={`mt-1 font-mono uppercase tracking-[0.16em] ${inputCls}`}
              />
            </div>

            <div>
              <span class={labelCls}>Stroke Weight</span>
              <div class="mt-1 grid grid-cols-3 gap-1">
                {(["light", "regular", "bold"] as MonogramWeight[]).map((weight) => (
                  <button
                    key={weight}
                    type="button"
                    aria-pressed={monogram.weight === weight}
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        identity: {
                          ...prev.identity,
                          monogramConfig: { ...prev.identity.monogramConfig, weight },
                        },
                      }))
                    }
                    class={`studio-btn rounded-[3px] border py-1 text-[10.5px] capitalize ${
                      monogram.weight === weight
                        ? "border-white/30 bg-white/10 text-white"
                        : "border-white/[0.08] text-white/45 hover:text-white"
                    }`}
                  >
                    {weight}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div class="mt-4">
          <span class={labelCls}>Frame Geometry</span>
          <div class="mt-1.5 grid grid-cols-4 gap-1.5">
            {(["circle", "square", "arch", "seal"] as MonogramFrameStyle[]).map((frame) => (
              <button
                key={frame}
                type="button"
                aria-pressed={monogram.frame === frame}
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    identity: {
                      ...prev.identity,
                      monogramConfig: { ...prev.identity.monogramConfig, frame },
                    },
                  }))
                }
                class={`studio-btn rounded-[4px] border py-1.5 text-[11px] capitalize ${
                  monogram.frame === frame
                    ? "border-[#C8A97E] bg-white/[0.08] text-[#F3F2EE]"
                    : "border-white/[0.08] text-white/50 hover:text-white/85"
                }`}
              >
                {frame}
              </button>
            ))}
          </div>
        </div>

        <div class="mt-3.5">
          <span class={labelCls}>Material Finish</span>
          <div class="mt-1.5 grid grid-cols-5 gap-1">
            {(
              [
                { id: "theme", label: "Theme", swatch: accent },
                { id: "ink", label: "Ink", swatch: "#1A273B" },
                { id: "brass", label: "Brass", swatch: "#C9A86A" },
                { id: "obsidian", label: "Obsidian", swatch: "#090A0D" },
                { id: "travertine", label: "Stone", swatch: "#ECE5D8" },
              ] as { id: MonogramFinish; label: string; swatch: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={monogram.finish === item.id}
                aria-label={item.id === "travertine" ? "Travertine" : item.label}
                title={item.id === "travertine" ? "Travertine" : item.label}
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    identity: {
                      ...prev.identity,
                      monogramConfig: { ...prev.identity.monogramConfig, finish: item.id },
                    },
                  }))
                }
                class={`studio-btn flex flex-col items-center gap-1 rounded-[4px] border px-1 py-1.5 text-[10px] ${
                  monogram.finish === item.id
                    ? "border-[#C8A97E] bg-white/[0.08] text-[#F3F2EE]"
                    : "border-white/[0.08] text-white/55 hover:text-white/90"
                }`}
              >
                <span
                  class="h-2.5 w-2.5 rounded-full border border-white/25"
                  style={{ backgroundColor: item.swatch }}
                />
                <span class="leading-none">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Themed QR Calling Card */}
      <div class="rounded-[6px] border border-white/[0.08] bg-[#0E1014] p-3.5">
        <div class="flex items-center justify-between">
          <h3 class="text-[10px] font-medium uppercase tracking-[0.14em] text-white/50">
            Themed QR Calling Card
          </h3>
          <span class="font-mono text-[10px] text-white/40">{theme.name}</span>
        </div>

        {/* Live Calling Card Preview — Emblem + QR Top Row, Full-Width Identity Below */}
        <div
          class="mt-3 rounded-[4px] border p-4"
          style={{
            backgroundColor: theme.canvasBg,
            borderColor: theme.ruleColor,
            color: theme.inkColor,
          }}
        >
          <div class="flex items-start justify-between gap-4">
            <div class="flex flex-col justify-between">
              <div
                class="h-11 w-11 shrink-0"
                dangerouslySetInnerHTML={{
                  __html: renderMonogramSvgString(monogram, accent, 44),
                }}
              />
              <span
                class="mt-5 font-mono text-[8.5px] uppercase tracking-[0.14em]"
                style={{ opacity: 0.52 }}
              >
                {doc.identity.location}
              </span>
            </div>

            <div
              class="h-[84px] w-[84px] shrink-0 overflow-hidden rounded-[2px] border p-1"
              style={{ backgroundColor: theme.surfaceBg, borderColor: theme.ruleColor }}
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          </div>

          <div
            class="mt-4 border-t pt-3.5"
            style={{ borderColor: theme.ruleColor }}
          >
            <div
              class="text-[20px] leading-[1.15] tracking-[-0.02em]"
              style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
            >
              {doc.identity.name}
            </div>
            <div
              class="mt-1 text-[11px] leading-[1.45]"
              style={{ opacity: 0.72 }}
            >
              {doc.identity.headline}
            </div>
            <div
              class="mt-3 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.06em]"
              style={{ color: isDark ? accent : theme.inkColor }}
            >
              {doc.slug}.monogram.cv
            </div>
          </div>
        </div>

        <div class="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              downloadSvgString(cardSvg, `${doc.slug || "monogram"}-calling-card.svg`);
              onNotify("Downloaded calling card SVG");
            }}
            class="studio-btn rounded-[4px] border border-white/15 bg-white/[0.05] py-2 text-[11px] font-medium text-[#F3F2EE] hover:bg-white/[0.1]"
          >
            Download SVG
          </button>
          <button
            type="button"
            onClick={() => {
              downloadSvgAsPng(
                cardSvg,
                `${doc.slug || "monogram"}-calling-card.png`,
                1280,
                720,
                theme.canvasBg,
              );
              onNotify("Downloaded high-res calling card PNG");
            }}
            class="studio-btn rounded-[4px] bg-[#F3F2EE] py-2 text-[11px] font-semibold text-[#0B0C0F] hover:bg-white"
          >
            Download PNG
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Domain & SEO Inspector
// ---------------------------------------------------------------------------

export function DomainSeoInspector({
  doc,
  onUpdate,
  onNotify,
}: SharedInspectorProps & { onNotify: (msg: string) => void }) {
  return (
    <div class="space-y-5">
      {/* Subdomain Slug */}
      <div class="rounded-[6px] border border-white/[0.08] bg-[#0E1014] p-3.5">
        <label class={labelCls} for="studio-slug">Monogram Subdomain</label>
        <div class="mt-1.5 flex items-center rounded-[4px] border border-white/[0.09] bg-[#0B0C0F] focus-within:border-white/30">
          <input
            id="studio-slug"
            type="text"
            value={doc.slug}
            onInput={(e) => {
              const raw = (e.currentTarget as HTMLInputElement).value;
              onUpdate((prev) => ({
                ...prev,
                slug: normalizeSlug(raw) || "portfolio",
              }));
            }}
            class="min-w-0 flex-1 bg-transparent px-2.5 py-2 font-mono text-[12px] text-[#F3F2EE] focus:outline-none"
          />
          <span class="pr-2.5 font-mono text-[11px] text-white/40">.monogram.cv</span>
        </div>
        <p class="mt-1.5 text-[11px] text-white/45">
          Instant global edge TLS included on Free and Pro.
        </p>
      </div>

      {/* Pro Custom Domain DNS Preview */}
      <div class="rounded-[6px] border border-white/[0.08] bg-[#0E1014] p-3.5">
        <div class="flex items-center justify-between">
          <span class={labelCls}>Custom Domain (Pro)</span>
          <span
            class={`font-mono text-[10px] uppercase tracking-[0.12em] ${
              doc.domain.verified ? "text-emerald-400" : "text-amber-400"
            }`}
          >
            {doc.domain.verified ? "SSL Verified" : "Pending DNS"}
          </span>
        </div>

        <input
          type="text"
          aria-label="Custom domain"
          value={doc.domain.customDomain}
          placeholder="yourdomain.com"
          onInput={(e) => {
            const val = (e.currentTarget as HTMLInputElement).value.trim().toLowerCase();
            onUpdate((prev) => ({
              ...prev,
              domain: { ...prev.domain, customDomain: val },
            }));
          }}
          class={`mt-2 font-mono text-[12px] ${inputCls}`}
        />

        <div class="mt-3 space-y-1.5 rounded-[4px] border border-white/[0.07] bg-[#090A0D] p-2.5 font-mono text-[10.5px] studio-tabular">
          <div class="grid grid-cols-[54px_48px_1fr] gap-2 text-white/40">
            <span>TYPE</span>
            <span>HOST</span>
            <span>VALUE</span>
          </div>
          <div class="grid grid-cols-[54px_48px_1fr] gap-2 text-white/80">
            <span class="text-[#C8A97E]">CNAME</span>
            <span>www</span>
            <span class="truncate">{doc.domain.dnsTarget}</span>
          </div>
          <div class="grid grid-cols-[54px_48px_1fr] gap-2 text-white/80">
            <span class="text-[#C8A97E]">A</span>
            <span>@</span>
            <span>76.76.21.21</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onUpdate((prev) => ({
              ...prev,
              domain: { ...prev.domain, verified: !prev.domain.verified },
            }));
            onNotify(
              doc.domain.verified
                ? "Marked domain DNS as pending"
                : "Simulated DNS & TLS verification passed",
            );
          }}
          class="studio-btn mt-2.5 w-full rounded-[4px] border border-white/12 py-1.5 text-[11px] text-white/75 hover:border-white/30 hover:text-white"
        >
          {doc.domain.verified ? "Re-Check DNS Records" : "Verify DNS & Provision TLS"}
        </button>
      </div>

      {/* SEO & Live OpenGraph Card Preview */}
      <div class="space-y-3 rounded-[6px] border border-white/[0.08] bg-[#0E1014] p-3.5">
        <span class={labelCls}>OpenGraph & Search Metadata</span>

        <div>
          <label class="text-[10px] text-white/45" for="studio-seo-title">Meta Title</label>
          <input
            id="studio-seo-title"
            type="text"
            value={doc.seo.title}
            onInput={(e) => {
              const val = (e.currentTarget as HTMLInputElement).value;
              onUpdate((prev) => ({
                ...prev,
                seo: { ...prev.seo, title: val },
              }));
            }}
            class={`mt-1 ${inputCls}`}
          />
        </div>

        <div>
          <label class="text-[10px] text-white/45" for="studio-seo-desc">Meta Description</label>
          <textarea
            id="studio-seo-desc"
            rows={2}
            value={doc.seo.description}
            onInput={(e) => {
              const val = (e.currentTarget as HTMLTextAreaElement).value;
              onUpdate((prev) => ({
                ...prev,
                seo: { ...prev.seo, description: val },
              }));
            }}
            class={`mt-1 ${inputCls}`}
          />
        </div>

        {/* Live OG Social Share Card */}
        <div class="overflow-hidden rounded-[5px] border border-white/12 bg-[#090A0D]">
          <div class="relative aspect-[1.91/1] w-full overflow-hidden bg-[#13151A]">
            {doc.work[0]?.coverUrl || doc.identity.avatarUrl ? (
              <img
                src={doc.work[0]?.coverUrl || doc.identity.avatarUrl}
                alt="Social preview"
                referrerPolicy="no-referrer"
                class="h-full w-full object-cover opacity-85"
              />
            ) : (
              <div class="flex h-full w-full items-center justify-center font-serif text-3xl text-white/35">
                {doc.identity.monogramConfig.initials}
              </div>
            )}
            <div class="absolute inset-0 bg-gradient-to-t from-[#090A0D] via-[#090A0D]/30 to-transparent" />
            <div class="absolute bottom-2.5 left-3 right-3">
              <div class="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#C8A97E]">
                {doc.domain.verified && doc.domain.customDomain
                  ? doc.domain.customDomain
                  : `${doc.slug}.monogram.cv`}
              </div>
              <div class="mt-0.5 truncate text-[12.5px] font-medium text-[#F3F2EE]">
                {doc.seo.title || doc.identity.name}
              </div>
            </div>
          </div>
          <div class="border-t border-white/[0.07] px-3 py-2 text-[11px] leading-[1.45] text-white/55">
            {doc.seo.description || doc.identity.headline}
          </div>
        </div>
      </div>
    </div>
  );
}
