import { useEffect, useRef, useState } from "preact/hooks";
import {
  isSectionVisible,
  type DensityScale,
  type FontPairing,
  type PortfolioSchemaV1 as PortfolioProfile,
  type RadiusScale,
  type SectionKey,
  type ThemeId,
} from "../../lib/schema/portfolio";
import { THEME_LIST, THEME_REGISTRY } from "../../themes/registry";
import { compressThumbnailToWebp } from "../../lib/media/client-webp";
import { uploadWebpBlob } from "../../lib/media/upload-webp";
import { collectPortfolioAssets } from "./editor-history";

export type LeftRailTab = "layers" | "styles" | "assets";
export type SelectedNode =
  | "page"
  | "identity"
  | SectionKey
  | `work:${string}`;

const SECTION_LABELS: Record<SectionKey, string> = {
  about: "About",
  highlights: "Highlights",
  work: "Work",
  services: "Services",
  credentials: "Credentials",
  contact: "Contact",
};

const THEME_PREVIEW_COLORS: Record<ThemeId, { bg: string; fg: string }> = {
  aurelia: { bg: "#F7F1E8", fg: "#241F1A" },
  meridian: { bg: "#F2F3F0", fg: "#0D1B2A" },
  monograph: { bg: "#FAF8F5", fg: "#1C1917" },
  nocturne: { bg: "#0E0D0C", fg: "#F2ECE2" },
  folio: { bg: "#F9F7F3", fg: "#1B1917" },
  salon: { bg: "#F6F3EE", fg: "#1D1B1A" },
  dossier: { bg: "#F4F5F7", fg: "#0F172A" },
  kinetic: { bg: "#F5F5F4", fg: "#111111" },
  signal: { bg: "#F8F9FA", fg: "#111827" },
};

const CURATED_ACCENTS = [
  "#8C3B2E",
  "#9F1D2C",
  "#1F5AA6",
  "#0B4A6F",
  "#C8754B",
  "#8A6A1F",
  "#2F6F4E",
  "#3F3F46",
];

export interface EditorLeftRailProps {
  profile: PortfolioProfile;
  activeTab: LeftRailTab;
  selectedNode: SelectedNode;
  onTabChange: (tab: LeftRailTab) => void;
  onSelectNode: (node: SelectedNode) => void;
  onToggleVisibility: (key: SectionKey) => void;
  onReorderSection: (fromIndex: number, toIndex: number) => void;
  onAddWorkItem: () => void;
  onDuplicateWorkItem: (id: string) => void;
  onDeleteWorkItem: (id: string) => void;
  onChangeTheme: (id: ThemeId) => void;
  onChangeAccent: (hex: string) => void;
  onChangeStyleToken: (patch: {
    fontPairing?: FontPairing;
    density?: DensityScale;
    radius?: RadiusScale;
  }) => void;
  onToggleFooterBadge: (hide: boolean) => void;
  onResetThemeDefaults: () => void;
  onApplyAsset: (url: string, target: "avatar" | "work" | "og") => void;
}

export function EditorLeftRail({
  profile,
  activeTab,
  selectedNode,
  onTabChange,
  onSelectNode,
  onToggleVisibility,
  onReorderSection,
  onAddWorkItem,
  onDuplicateWorkItem,
  onDeleteWorkItem,
  onChangeTheme,
  onChangeAccent,
  onChangeStyleToken,
  onToggleFooterBadge,
  onResetThemeDefaults,
  onApplyAsset,
}: EditorLeftRailProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [workExpanded, setWorkExpanded] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedAssets, setUploadedAssets] = useState<string[]>([]);
  const [activeAssetUrl, setActiveAssetUrl] = useState<string | null>(null);
  const [accentInput, setAccentInput] = useState(profile.theme.accentColor);

  useEffect(() => {
    setAccentInput(profile.theme.accentColor.toUpperCase());
  }, [profile.theme.accentColor]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const orderedSections: SectionKey[] =
    profile.sectionOrder.length > 0
      ? profile.sectionOrder
      : ["about", "highlights", "work", "services", "credentials", "contact"];

  const themeName = THEME_REGISTRY[profile.theme.id].name;
  const tokens = profile.styleTokens ?? {};
  const portfolioAssets = collectPortfolioAssets(profile);
  const extraAssets = uploadedAssets
    .filter((u) => !portfolioAssets.some((a) => a.url === u))
    .map((url) => ({ url, label: "Uploaded image", source: "work" as const }));
  const allAssets = [...portfolioAssets, ...extraAssets];

  const handleUploadFile = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const { blob } = await compressThumbnailToWebp(file);
      const url = await uploadWebpBlob(blob, "project", `asset-${Date.now()}`);
      setUploadedAssets((prev) => [url, ...prev]);
      setActiveAssetUrl(url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <aside class="ve-rail-left" aria-label="Studio sidebar">
      <div class="ve-rail-tabs" role="tablist" aria-label="Left panel">
        {(
          [
            ["layers", "Layers"],
            ["styles", "Styles"],
            ["assets", "Assets"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            class="ve-seg-btn"
            onClick={() => onTabChange(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div class="ve-rail-scroll">
        {activeTab === "layers" && (
          <div role="tree" aria-label="Page layers">
            <div
              role="treeitem"
              aria-selected={selectedNode === "page"}
              tabIndex={0}
              class={`ve-layer-row${selectedNode === "page" ? " ve-layer-row--selected" : ""}`}
              onClick={() => onSelectNode("page")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectNode("page");
                }
              }}
            >
              <span style={{ fontSize: "11px", color: "var(--text-3)" }}>◈</span>
              <span class="ve-layer-label" style={{ fontWeight: 600 }}>
                Page ({themeName})
              </span>
            </div>

            <div
              role="treeitem"
              aria-selected={selectedNode === "identity"}
              tabIndex={0}
              class={`ve-layer-row${selectedNode === "identity" ? " ve-layer-row--selected" : ""}`}
              style={{ paddingLeft: "16px" }}
              onClick={() => onSelectNode("identity")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectNode("identity");
                }
              }}
            >
              <span style={{ fontSize: "11px", color: "var(--text-3)" }}>●</span>
              <span class="ve-layer-label">Hero &amp; Identity</span>
            </div>

            {orderedSections.map((key, index) => {
              const visible = isSectionVisible(profile, key);
              const isSelected = selectedNode === key;
              const isWork = key === "work";
              const count =
                key === "work"
                  ? profile.work.items.length
                  : key === "highlights"
                    ? profile.highlights.items.length
                    : key === "services"
                      ? profile.services.items.length
                      : key === "credentials"
                        ? profile.credentials.items.length
                        : null;

              return (
                <div key={key}>
                  <div
                    role="treeitem"
                    aria-selected={isSelected}
                    tabIndex={0}
                    draggable
                    class={`ve-layer-row${isSelected ? " ve-layer-row--selected" : ""}${!visible ? " ve-layer-row--hidden" : ""}${dragOverIndex === index ? " ve-layer-row--dragover" : ""}`}
                    style={{ paddingLeft: "14px" }}
                    onClick={() => onSelectNode(key)}
                    onDragStart={(e) => {
                      setDragIndex(index);
                      if (e.dataTransfer) {
                        e.dataTransfer.setData("text/plain", key);
                        e.dataTransfer.effectAllowed = "move";
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
                      setDragOverIndex(index);
                    }}
                    onDragLeave={() => setDragOverIndex(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null && dragIndex !== index) {
                        onReorderSection(dragIndex, index);
                      }
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.altKey && e.key === "ArrowUp" && index > 0) {
                        e.preventDefault();
                        onReorderSection(index, index - 1);
                      } else if (
                        e.altKey &&
                        e.key === "ArrowDown" &&
                        index < orderedSections.length - 1
                      ) {
                        e.preventDefault();
                        onReorderSection(index, index + 1);
                      } else if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectNode(key);
                      }
                    }}
                  >
                    <span
                      title="Drag to reorder (or Alt+Up/Down)"
                      style={{ cursor: "grab", color: "var(--text-3)", fontSize: "11px" }}
                      aria-hidden="true"
                    >
                      ⋮⋮
                    </span>
                    {isWork && profile.work.items.length > 0 && (
                      <button
                        type="button"
                        class="ve-mini-icon-btn"
                        style={{ width: "16px", height: "16px", fontSize: "10px" }}
                        aria-label={workExpanded ? "Collapse work items" : "Expand work items"}
                        onClick={(e) => {
                          e.stopPropagation();
                          setWorkExpanded((v) => !v);
                        }}
                      >
                        {workExpanded ? "▾" : "▸"}
                      </button>
                    )}
                    <span class="ve-layer-label">
                      {SECTION_LABELS[key]}
                      {count !== null ? ` (${count})` : ""}
                    </span>
                    <div class="ve-layer-actions">
                      {isWork && profile.work.items.length < 8 && (
                        <button
                          type="button"
                          class="ve-mini-icon-btn"
                          title="Add work item"
                          aria-label="Add work item"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddWorkItem();
                          }}
                        >
                          +
                        </button>
                      )}
                      <button
                        type="button"
                        class="ve-mini-icon-btn"
                        title={visible ? `Hide ${SECTION_LABELS[key]}` : `Show ${SECTION_LABELS[key]}`}
                        aria-label={visible ? `Hide ${SECTION_LABELS[key]}` : `Show ${SECTION_LABELS[key]}`}
                        aria-pressed={!visible}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleVisibility(key);
                        }}
                      >
                        {visible ? "◉" : "◌"}
                      </button>
                    </div>
                  </div>

                  {isWork && workExpanded && profile.work.items.map((item) => {
                    const nodeKey: SelectedNode = `work:${item.id}`;
                    const itemSelected = selectedNode === nodeKey;
                    return (
                      <div
                        key={item.id}
                        role="treeitem"
                        aria-selected={itemSelected}
                        tabIndex={0}
                        class={`ve-layer-row ve-layer-sub${itemSelected ? " ve-layer-row--selected" : ""}`}
                        onClick={() => onSelectNode(nodeKey)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectNode(nodeKey);
                          }
                        }}
                      >
                        <span class="ve-layer-label">{item.title || "Untitled project"}</span>
                        <div class="ve-layer-actions">
                          {profile.work.items.length < 8 && (
                            <button
                              type="button"
                              class="ve-mini-icon-btn"
                              title="Duplicate project"
                              aria-label={`Duplicate ${item.title || "project"}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onDuplicateWorkItem(item.id);
                              }}
                            >
                              ⧉
                            </button>
                          )}
                          <button
                            type="button"
                            class="ve-mini-icon-btn"
                            title="Delete project"
                            aria-label={`Delete ${item.title || "project"}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteWorkItem(item.id);
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {profile.work.items.length < 8 && (
              <div style={{ marginTop: "12px" }}>
                <button
                  type="button"
                  class="ve-btn ve-btn--surface"
                  style={{ width: "100%" }}
                  onClick={onAddWorkItem}
                >
                  + Add Work Item
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === "styles" && (
          <div>
            <div class="ve-section-heading">Themes (All 9 included)</div>
            <div class="ve-theme-grid">
              {THEME_LIST.map((theme) => {
                const active = profile.theme.id === theme.id;
                const colors = THEME_PREVIEW_COLORS[theme.id];
                return (
                  <button
                    key={theme.id}
                    type="button"
                    class={`ve-theme-card${active ? " ve-theme-card--active" : ""}`}
                    aria-pressed={active}
                    onClick={() => onChangeTheme(theme.id)}
                  >
                    <div class="ve-theme-swatch" style={{ background: colors.bg, color: colors.fg }}>
                      <span style={{ fontFamily: "var(--font-display)", fontSize: "13px", fontWeight: 600 }}>
                        Aa
                      </span>
                      <span
                        style={{
                          width: "10px",
                          height: "10px",
                          borderRadius: "999px",
                          background: theme.defaultAccent,
                        }}
                      />
                    </div>
                    <div
                      style={{
                        fontSize: "11px",
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {theme.name}
                    </div>
                  </button>
                );
              })}
            </div>

            <div class="ve-section-heading">Accent Color</div>
            <div class="ve-swatch-row" style={{ marginBottom: "8px" }}>
              {CURATED_ACCENTS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  class={`ve-color-dot${profile.theme.accentColor.toUpperCase() === hex ? " ve-color-dot--active" : ""}`}
                  style={{ background: hex }}
                  aria-label={`Set accent color ${hex}`}
                  onClick={() => {
                    setAccentInput(hex);
                    onChangeAccent(hex);
                  }}
                />
              ))}
            </div>
            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
              <input
                type="color"
                aria-label="Pick custom accent color"
                value={profile.theme.accentColor}
                onInput={(e) => {
                  const v = (e.currentTarget as HTMLInputElement).value.toUpperCase();
                  setAccentInput(v);
                  onChangeAccent(v);
                }}
                style={{ width: "32px", height: "30px", padding: "2px", background: "var(--surface-well)", border: "1px solid var(--border-1)", borderRadius: "6px", cursor: "pointer" }}
              />
              <input
                type="text"
                class="ve-input"
                aria-label="Accent hex color"
                value={accentInput}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  setAccentInput(val);
                  if (/^#[0-9A-Fa-f]{6}$/.test(val.trim())) {
                    onChangeAccent(val.trim().toUpperCase());
                  }
                }}
                style={{ fontFamily: "var(--font-mono)", fontSize: "11.5px" }}
              />
            </div>

            <div class="ve-section-heading">Font Pairing</div>
            <div class="ve-segmented" style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", width: "100%" }}>
              {(
                [
                  ["editorial", "Editorial"],
                  ["swiss", "Swiss"],
                  ["mono", "Mono"],
                  ["modern", "Modern"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  class="ve-seg-btn"
                  aria-pressed={(tokens.fontPairing ?? "editorial") === id}
                  onClick={() => onChangeStyleToken({ fontPairing: id })}
                >
                  {label}
                </button>
              ))}
            </div>

            <div class="ve-section-heading">Spacing Density</div>
            <div class="ve-segmented" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", width: "100%" }}>
              {(
                [
                  ["compact", "Compact"],
                  ["comfortable", "Normal"],
                  ["airy", "Airy"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  class="ve-seg-btn"
                  aria-pressed={(tokens.density ?? "comfortable") === id}
                  onClick={() => onChangeStyleToken({ density: id })}
                >
                  {label}
                </button>
              ))}
            </div>

            <div class="ve-section-heading">Corner Radius</div>
            <div class="ve-segmented" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", width: "100%" }}>
              {(
                [
                  ["sharp", "Sharp"],
                  ["soft", "Soft"],
                  ["rounded", "Rounded"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  class="ve-seg-btn"
                  aria-pressed={(tokens.radius ?? "soft") === id}
                  onClick={() => onChangeStyleToken({ radius: id })}
                >
                  {label}
                </button>
              ))}
            </div>

            <div class="ve-section-heading">Footer</div>
            <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", padding: "6px 0", cursor: "pointer" }}>
              <span style={{ fontSize: "12px", color: "var(--text-2)" }}>
                Hide &ldquo;Built with Monogram&rdquo; badge
              </span>
              <input
                type="checkbox"
                class="ve-switch"
                checked={profile.theme.hideFooterBadge}
                onChange={(e) => onToggleFooterBadge((e.currentTarget as HTMLInputElement).checked)}
              />
            </label>

            <button
              type="button"
              class="ve-btn"
              style={{ marginTop: "8px", padding: "0 4px", color: "var(--text-2)", fontSize: "11.5px" }}
              onClick={onResetThemeDefaults}
            >
              Reset theme defaults
            </button>
          </div>
        )}

        {activeTab === "assets" && (
          <div>
            <div class="ve-section-heading">Upload Image</div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = (e.currentTarget as HTMLInputElement).files?.[0];
                if (file) void handleUploadFile(file);
                (e.currentTarget as HTMLInputElement).value = "";
              }}
            />
            <button
              type="button"
              class="ve-btn ve-btn--surface"
              style={{ width: "100%", height: "38px" }}
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? "Compressing & uploading..." : "Upload image"}
            </button>
            {uploadError && <div class="ve-field-error" style={{ marginTop: "6px" }}>{uploadError}</div>}

            <div class="ve-section-heading">Portfolio Media ({allAssets.length})</div>
            {allAssets.length === 0 ? (
              <div class="ve-card-box" style={{ color: "var(--text-2)", fontSize: "12px" }}>
                No uploaded images yet. Upload a WebP image above to use as your portrait, project cover, or social OG image.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {allAssets.map((asset) => (
                  <div key={asset.url} class="ve-card-box" style={{ margin: 0, padding: "8px" }}>
                    <button
                      type="button"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        width: "100%",
                        background: "none",
                        border: "none",
                        padding: 0,
                        color: "inherit",
                        cursor: "pointer",
                        textAlign: "left",
                      }}
                      onClick={() => setActiveAssetUrl(activeAssetUrl === asset.url ? null : asset.url)}
                    >
                      <img
                        src={asset.url}
                        alt={asset.label}
                        style={{ width: "40px", height: "40px", objectFit: "cover", borderRadius: "5px", flexShrink: 0 }}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: "12px", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {asset.label}
                        </div>
                        <div style={{ fontSize: "10.5px", color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
                          {asset.source}
                        </div>
                      </div>
                    </button>
                    {activeAssetUrl === asset.url && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "8px", paddingTop: "8px", borderTop: "1px solid var(--border-1)" }}>
                        <button
                          type="button"
                          class="ve-btn ve-btn--surface"
                          style={{ height: "24px", fontSize: "11px" }}
                          onClick={() => onApplyAsset(asset.url, "avatar")}
                        >
                          Use as Portrait
                        </button>
                        <button
                          type="button"
                          class="ve-btn ve-btn--surface"
                          style={{ height: "24px", fontSize: "11px" }}
                          onClick={() => onApplyAsset(asset.url, "work")}
                        >
                          Use on Project
                        </button>
                        <button
                          type="button"
                          class="ve-btn ve-btn--surface"
                          style={{ height: "24px", fontSize: "11px" }}
                          onClick={() => onApplyAsset(asset.url, "og")}
                        >
                          Use as OG Image
                        </button>
                        <button
                          type="button"
                          class="ve-btn"
                          style={{ height: "24px", fontSize: "11px" }}
                          onClick={() => void navigator.clipboard?.writeText(asset.url)}
                        >
                          Copy URL
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
