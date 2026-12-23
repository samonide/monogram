import { useRef, useState } from "preact/hooks";
import {
  isSectionVisible,
  validateSlug,
  type PortfolioSchemaV1 as PortfolioProfile,
  type ProfessionPreset,
  type SectionKey,
} from "../../lib/schema/portfolio";
import { THEME_REGISTRY } from "../../themes/registry";
import { compressAvatarToWebp, compressThumbnailToWebp } from "../../lib/media/client-webp";
import { uploadWebpBlob } from "../../lib/media/upload-webp";
import type { SelectedNode } from "./EditorLeftRail";

const SECTION_LABELS: Record<string, string> = {
  page: "Page Settings",
  identity: "Hero & Identity",
  about: "About",
  highlights: "Highlights",
  work: "Work",
  services: "Services",
  credentials: "Credentials",
  contact: "Contact",
};

export interface EditorInspectorProps {
  profile: PortfolioProfile;
  slug: string;
  appHost: string;
  selectedNode: SelectedNode;
  fieldErrors: Record<string, string>;
  onUpdateProfile: (updater: (draft: PortfolioProfile) => void, coalesce?: boolean) => void;
  onToggleVisibility: (key: SectionKey) => void;
  onMoveSection: (key: SectionKey, delta: -1 | 1) => void;
  onOpenStylesTab: () => void;
  onSelectNode: (node: SelectedNode) => void;
  onRenameSlug: (nextSlug: string) => Promise<void>;
}

export function EditorInspector({
  profile,
  slug,
  appHost,
  selectedNode,
  fieldErrors,
  onUpdateProfile,
  onToggleVisibility,
  onMoveSection,
  onOpenStylesTab,
  onSelectNode,
  onRenameSlug,
}: EditorInspectorProps) {
  const [slugInput, setSlugInput] = useState(slug);
  const [slugStatus, setSlugStatus] = useState<string | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const avatarFileRef = useRef<HTMLInputElement>(null);
  const ogFileRef = useRef<HTMLInputElement>(null);
  const workFileRef = useRef<HTMLInputElement>(null);
  const galleryFileRef = useRef<HTMLInputElement>(null);

  const isWorkItem = selectedNode.startsWith("work:");
  const workItemId = isWorkItem ? selectedNode.slice(5) : null;
  const workItemIndex = workItemId
    ? profile.work.items.findIndex((i) => i.id === workItemId)
    : -1;
  const activeWorkItem = workItemIndex >= 0 ? profile.work.items[workItemIndex] : null;

  const headerTitle = isWorkItem
    ? activeWorkItem?.title || "Work Item"
    : SECTION_LABELS[selectedNode] ?? "Inspector";

  const checkAndSaveSlug = async () => {
    const res = validateSlug(slugInput);
    if (!res.ok) {
      setSlugStatus(res.error ?? "Invalid handle");
      return;
    }
    if (res.slug === slug) {
      setSlugStatus("Current handle");
      return;
    }
    setSlugStatus("Checking...");
    try {
      const check = await fetch(`/api/slugs/check?slug=${encodeURIComponent(res.slug)}`);
      const body = (await check.json().catch(() => ({}))) as { available?: boolean; error?: string };
      if (!body.available) {
        setSlugStatus(body.error ?? "Handle is already taken");
        return;
      }
      await onRenameSlug(res.slug);
      setSlugStatus("Handle updated");
    } catch {
      setSlugStatus("Could not check handle");
    }
  };

  const uploadAndSet = async (
    file: File,
    kind: "avatar" | "project" | "gallery",
    itemId: string | undefined,
    apply: (url: string) => void,
    imageId?: string,
  ) => {
    setUploadingKey(imageId ?? itemId ?? kind);
    try {
      const { blob } =
        kind === "avatar"
          ? await compressAvatarToWebp(file)
          : await compressThumbnailToWebp(file);
      const url = await uploadWebpBlob(blob, kind, itemId, imageId);
      apply(url);
    } finally {
      setUploadingKey(null);
    }
  };

  const seoTitle = profile.seo?.title ?? "";
  const seoDesc = profile.seo?.description ?? "";
  const previewTitle = seoTitle.trim() || `${profile.identity.fullName} - ${profile.identity.headline}`;
  const previewDesc = seoDesc.trim() || profile.identity.headline;
  const previewImg =
    profile.seo?.ogImageUrl ||
    (profile.identity.avatar.mode === "image" ? profile.identity.avatar.imageUrl : undefined);

  const sectionKey: SectionKey | null =
    selectedNode === "about" ||
    selectedNode === "highlights" ||
    selectedNode === "work" ||
    selectedNode === "services" ||
    selectedNode === "credentials" ||
    selectedNode === "contact"
      ? selectedNode
      : null;

  return (
    <aside class="ve-rail-right" aria-label="Property inspector">
      <div class="ve-inspector-header">
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: "13px", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {headerTitle}
          </div>
          {isWorkItem && (
            <button
              type="button"
              onClick={() => onSelectNode("work")}
              style={{ background: "none", border: "none", padding: 0, color: "var(--ed-select)", fontSize: "11px", cursor: "pointer" }}
            >
              ← Back to Work section
            </button>
          )}
        </div>
        {sectionKey && (
          <div style={{ display: "flex", gap: "4px" }}>
            <button
              type="button"
              class="ve-btn ve-btn--surface"
              style={{ height: "26px", padding: "0 8px", fontSize: "11px" }}
              onClick={() => onToggleVisibility(sectionKey)}
            >
              {isSectionVisible(profile, sectionKey) ? "Hide" : "Show"}
            </button>
          </div>
        )}
      </div>

      <div class="ve-rail-scroll">
        {/* PAGE SETTINGS + SEO / LIVE OG CARD */}
        {selectedNode === "page" && (
          <>
            <div class="ve-section-heading">Page Settings</div>
            <div class="ve-field">
              <label class="ve-label" for="ve-slug-input">
                <span>Site handle</span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: "10.5px", color: "var(--text-3)" }}>
                  /p/{slugInput || "..."}
                </span>
              </label>
              <div style={{ display: "flex", gap: "6px" }}>
                <input
                  id="ve-slug-input"
                  class="ve-input"
                  value={slugInput}
                  onInput={(e) => {
                    setSlugInput((e.currentTarget as HTMLInputElement).value);
                    setSlugStatus(null);
                  }}
                />
                <button type="button" class="ve-btn ve-btn--surface" onClick={() => void checkAndSaveSlug()}>
                  Apply
                </button>
              </div>
              {slugStatus && <div style={{ fontSize: "11px", color: "var(--text-2)" }}>{slugStatus}</div>}
            </div>

            <div class="ve-field">
              <label class="ve-label" for="ve-preset-select">Profession preset</label>
              <select
                id="ve-preset-select"
                class="ve-input"
                value={profile.identity.preset}
                onChange={(e) => {
                  const preset = (e.currentTarget as HTMLSelectElement).value as ProfessionPreset;
                  onUpdateProfile((d) => {
                    d.identity.preset = preset;
                  });
                }}
              >
                <option value="doctor">Doctor / Clinician</option>
                <option value="researcher">Researcher / Academic</option>
                <option value="consultant">Consultant / Advisor</option>
                <option value="freelancer">Designer / Freelancer</option>
                <option value="educator">Educator</option>
                <option value="general">General</option>
              </select>
            </div>

            <div class="ve-field">
              <label class="ve-label" for="ve-availability-select">Availability badge</label>
              <select
                id="ve-availability-select"
                class="ve-input"
                value={profile.availability?.status ?? "available"}
                onChange={(e) => {
                  const status = (e.currentTarget as HTMLSelectElement).value as
                    | "available"
                    | "limited"
                    | "unavailable";
                  onUpdateProfile((d) => {
                    d.availability = { ...(d.availability ?? { status }), status };
                  });
                }}
              >
                <option value="available">Available</option>
                <option value="limited">Limited availability</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </div>

            <div class="ve-field">
              <label class="ve-label" for="ve-availability-note">Availability note</label>
              <input
                id="ve-availability-note"
                class="ve-input"
                placeholder="e.g. Booking Q1 consultations"
                value={profile.availability?.note ?? ""}
                onInput={(e) => {
                  const note = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.availability = {
                      status: d.availability?.status ?? "available",
                      ...d.availability,
                      note: note || undefined,
                    };
                  }, true);
                }}
              />
            </div>

            <div class="ve-section-heading">Theme Tokens</div>
            <div class="ve-card-box" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <div>
                <div style={{ fontSize: "12.5px", fontWeight: 600 }}>
                  {THEME_REGISTRY[profile.theme.id].name}
                </div>
                <div style={{ fontSize: "11px", color: "var(--text-3)", fontFamily: "var(--font-mono)" }}>
                  {profile.styleTokens?.fontPairing ?? "editorial"} · {profile.styleTokens?.density ?? "comfortable"} · {profile.styleTokens?.radius ?? "soft"}
                </div>
              </div>
              <button type="button" class="ve-btn ve-btn--surface" onClick={onOpenStylesTab}>
                Open Styles →
              </button>
            </div>

            <div class="ve-section-heading">SEO &amp; Social Preview</div>
            <div class="ve-field">
              <label class="ve-label" for="field-seo-title">
                <span>SEO Title</span>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "10.5px",
                    color: seoTitle.length > 60 ? "var(--state-warn-ink)" : "var(--text-3)",
                  }}
                >
                  {seoTitle.length}/60
                </span>
              </label>
              <input
                id="field-seo-title"
                class="ve-input"
                placeholder={previewTitle}
                value={seoTitle}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.seo = { ...(d.seo ?? {}), title: val || undefined };
                  }, true);
                }}
              />
              {fieldErrors["field-seo-title"] && (
                <div class="ve-field-error">{fieldErrors["field-seo-title"]}</div>
              )}
            </div>

            <div class="ve-field">
              <label class="ve-label" for="field-seo-description">
                <span>Meta Description</span>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "10.5px",
                    color: seoDesc.length > 160 ? "var(--state-warn-ink)" : "var(--text-3)",
                  }}
                >
                  {seoDesc.length}/160
                </span>
              </label>
              <textarea
                id="field-seo-description"
                class="ve-textarea"
                placeholder={previewDesc}
                value={seoDesc}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLTextAreaElement).value;
                  onUpdateProfile((d) => {
                    d.seo = { ...(d.seo ?? {}), description: val || undefined };
                  }, true);
                }}
              />
              {fieldErrors["field-seo-description"] && (
                <div class="ve-field-error">{fieldErrors["field-seo-description"]}</div>
              )}
            </div>

            <div class="ve-field">
              <label class="ve-label" for="field-seo-ogImageUrl">Social OG Image</label>
              <div style={{ display: "flex", gap: "6px" }}>
                <input
                  id="field-seo-ogImageUrl"
                  class="ve-input"
                  placeholder="https://..."
                  value={profile.seo?.ogImageUrl ?? ""}
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value;
                    onUpdateProfile((d) => {
                      d.seo = { ...(d.seo ?? {}), ogImageUrl: val || undefined };
                    }, true);
                  }}
                />
                <input
                  ref={ogFileRef}
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = (e.currentTarget as HTMLInputElement).files?.[0];
                    if (f) {
                      void uploadAndSet(f, "project", "og-image", (url) => {
                        onUpdateProfile((d) => {
                          d.seo = { ...(d.seo ?? {}), ogImageUrl: url };
                        });
                      });
                    }
                    (e.currentTarget as HTMLInputElement).value = "";
                  }}
                />
                <button
                  type="button"
                  class="ve-btn ve-btn--surface"
                  disabled={uploadingKey === "og-image"}
                  onClick={() => ogFileRef.current?.click()}
                >
                  {uploadingKey === "og-image" ? "..." : "Upload"}
                </button>
              </div>
              {fieldErrors["field-seo-ogImageUrl"] && (
                <div class="ve-field-error">{fieldErrors["field-seo-ogImageUrl"]}</div>
              )}
            </div>

            <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "14px", cursor: "pointer" }}>
              <span style={{ fontSize: "12px", color: "var(--text-2)" }}>Hide from search engines (noindex)</span>
              <input
                type="checkbox"
                class="ve-switch"
                checked={profile.seo?.noIndex === true}
                onChange={(e) => {
                  const checked = (e.currentTarget as HTMLInputElement).checked;
                  onUpdateProfile((d) => {
                    d.seo = { ...(d.seo ?? {}), noIndex: checked || undefined };
                  });
                }}
              />
            </label>

            <div class="ve-section-heading">Live 1.91:1 Link Preview</div>
            <div class="ve-og-card">
              <div class="ve-og-media">
                {previewImg ? (
                  <img src={previewImg} alt="Social preview" />
                ) : (
                  <span style={{ fontFamily: "var(--font-display)", fontSize: "34px", color: "var(--text-2)" }}>
                    {profile.identity.avatar.initials}
                  </span>
                )}
              </div>
              <div class="ve-og-body">
                <span style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-3)" }}>
                  {appHost}/p/{slug || "draft"}
                </span>
                <span style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--text-1)" }}>
                  {previewTitle}
                </span>
                <span style={{ fontSize: "11.5px", color: "var(--text-2)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {previewDesc}
                </span>
              </div>
            </div>
          </>
        )}

        {/* IDENTITY */}
        {selectedNode === "identity" && (
          <>
            <div class="ve-section-heading">Content</div>
            <div class="ve-field">
              <label class="ve-label" for="field-identity-fullName">Full name</label>
              <input
                id="field-identity-fullName"
                class="ve-input"
                value={profile.identity.fullName}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.identity.fullName = val;
                  }, true);
                }}
              />
              {fieldErrors["field-identity-fullName"] && (
                <div class="ve-field-error">{fieldErrors["field-identity-fullName"]}</div>
              )}
            </div>

            <div class="ve-field">
              <label class="ve-label" for="field-identity-headline">Headline</label>
              <input
                id="field-identity-headline"
                class="ve-input"
                value={profile.identity.headline}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.identity.headline = val;
                  }, true);
                }}
              />
              {fieldErrors["field-identity-headline"] && (
                <div class="ve-field-error">{fieldErrors["field-identity-headline"]}</div>
              )}
            </div>

            <div class="ve-field">
              <label class="ve-label" for="field-identity-location">Location</label>
              <input
                id="field-identity-location"
                class="ve-input"
                value={profile.identity.location ?? ""}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.identity.location = val || undefined;
                  }, true);
                }}
              />
            </div>

            <div class="ve-section-heading">Portrait Media</div>
            <div class="ve-segmented" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", width: "100%", marginBottom: "10px" }}>
              <button
                type="button"
                class="ve-seg-btn"
                aria-pressed={profile.identity.avatar.mode === "monogram"}
                onClick={() =>
                  onUpdateProfile((d) => {
                    d.identity.avatar.mode = "monogram";
                  })
                }
              >
                Monogram
              </button>
              <button
                type="button"
                class="ve-seg-btn"
                aria-pressed={profile.identity.avatar.mode === "image"}
                onClick={() =>
                  onUpdateProfile((d) => {
                    d.identity.avatar.mode = "image";
                  })
                }
              >
                Photo
              </button>
            </div>

            <div class="ve-field">
              <label class="ve-label" for="field-identity-avatar-initials">Monogram initials (1-3 chars)</label>
              <input
                id="field-identity-avatar-initials"
                class="ve-input"
                maxLength={3}
                value={profile.identity.avatar.initials}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value.toUpperCase();
                  onUpdateProfile((d) => {
                    d.identity.avatar.initials = val;
                  }, true);
                }}
              />
            </div>

            <input
              ref={avatarFileRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = (e.currentTarget as HTMLInputElement).files?.[0];
                if (f) {
                  void uploadAndSet(f, "avatar", undefined, (url) => {
                    onUpdateProfile((d) => {
                      d.identity.avatar.mode = "image";
                      d.identity.avatar.imageUrl = url;
                    });
                  });
                }
                (e.currentTarget as HTMLInputElement).value = "";
              }}
            />
            <button
              type="button"
              class="ve-btn ve-btn--surface"
              style={{ width: "100%" }}
              disabled={uploadingKey === "avatar"}
              onClick={() => avatarFileRef.current?.click()}
            >
              {uploadingKey === "avatar" ? "Uploading portrait..." : "Upload portrait photo"}
            </button>
          </>
        )}

        {/* ABOUT */}
        {selectedNode === "about" && (
          <>
            <div class="ve-section-heading">Content</div>
            <div class="ve-field">
              <label class="ve-label" for="field-about-titleOverride">Section heading override</label>
              <input
                id="field-about-titleOverride"
                class="ve-input"
                placeholder="About"
                value={profile.about.titleOverride ?? ""}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.about.titleOverride = val || undefined;
                  }, true);
                }}
              />
            </div>
            <div class="ve-field">
              <label class="ve-label" for="field-about-bio">Biography</label>
              <textarea
                id="field-about-bio"
                class="ve-textarea"
                style={{ minHeight: "140px" }}
                value={profile.about.bio}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLTextAreaElement).value;
                  onUpdateProfile((d) => {
                    d.about.bio = val;
                  }, true);
                }}
              />
            </div>
          </>
        )}

        {/* HIGHLIGHTS */}
        {selectedNode === "highlights" && (
          <>
            <div class="ve-section-heading">Highlights ({profile.highlights.items.length}/4)</div>
            {profile.highlights.items.map((item, idx) => (
              <div key={item.id} class="ve-card-box">
                <div class="ve-field" style={{ marginBottom: "6px" }}>
                  <input
                    class="ve-input"
                    placeholder="Metric value (e.g. 12+ years)"
                    value={item.value}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdateProfile((d) => {
                        d.highlights.items[idx].value = val;
                      }, true);
                    }}
                  />
                </div>
                <div style={{ display: "flex", gap: "6px" }}>
                  <input
                    class="ve-input"
                    placeholder="Label"
                    value={item.label}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdateProfile((d) => {
                        d.highlights.items[idx].label = val;
                      }, true);
                    }}
                  />
                  <button
                    type="button"
                    class="ve-btn ve-btn--danger ve-btn--icon"
                    aria-label="Remove highlight"
                    onClick={() =>
                      onUpdateProfile((d) => {
                        d.highlights.items.splice(idx, 1);
                      })
                    }
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
            {profile.highlights.items.length < 4 && (
              <button
                type="button"
                class="ve-btn ve-btn--surface"
                style={{ width: "100%" }}
                onClick={() =>
                  onUpdateProfile((d) => {
                    d.highlights.items.push({
                      id: `hl-${Date.now()}`,
                      label: "New metric",
                      value: "10+",
                    });
                  })
                }
              >
                + Add Highlight
              </button>
            )}
          </>
        )}

        {/* WORK SECTION */}
        {selectedNode === "work" && (
          <>
            <div class="ve-section-heading">Work Section ({profile.work.items.length}/8)</div>
            <div class="ve-field">
              <label class="ve-label" for="field-work-titleOverride">Heading override</label>
              <input
                id="field-work-titleOverride"
                class="ve-input"
                placeholder="Selected Work"
                value={profile.work.titleOverride ?? ""}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.work.titleOverride = val || undefined;
                  }, true);
                }}
              />
            </div>
            {profile.work.items.map((item) => (
              <button
                key={item.id}
                type="button"
                class="ve-card-box"
                style={{ width: "100%", textAlign: "left", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
                onClick={() => onSelectNode(`work:${item.id}`)}
              >
                <span style={{ fontSize: "12.5px", fontWeight: 500, color: "var(--text-1)" }}>
                  {item.title || "Untitled project"}
                </span>
                <span style={{ color: "var(--text-3)" }}>→</span>
              </button>
            ))}
            {profile.work.items.length < 8 && (
              <button
                type="button"
                class="ve-btn ve-btn--surface"
                style={{ width: "100%" }}
                onClick={() => {
                  const id = `work-${Date.now()}`;
                  onUpdateProfile((d) => {
                    d.work.items.push({
                      id,
                      title: "New project",
                      description: "Describe the outcome and scope of this work.",
                    });
                  });
                  onSelectNode(`work:${id}`);
                }}
              >
                + Add Work Item
              </button>
            )}
          </>
        )}

        {/* SINGLE WORK ITEM */}
        {isWorkItem && activeWorkItem && (
          <>
            <div class="ve-section-heading">Project Content</div>
            <div class="ve-field">
              <label class="ve-label" for={`field-work-items-${workItemIndex}-title`}>Title</label>
              <input
                id={`field-work-items-${workItemIndex}-title`}
                class="ve-input"
                value={activeWorkItem.title}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.work.items[workItemIndex].title = val;
                  }, true);
                }}
              />
            </div>
            <div class="ve-field">
              <label class="ve-label" for={`field-work-items-${workItemIndex}-subtitle`}>Subtitle / Client</label>
              <input
                id={`field-work-items-${workItemIndex}-subtitle`}
                class="ve-input"
                value={activeWorkItem.subtitle ?? ""}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.work.items[workItemIndex].subtitle = val || undefined;
                  }, true);
                }}
              />
            </div>
            <div class="ve-field">
              <label class="ve-label" for={`field-work-items-${workItemIndex}-description`}>Description</label>
              <textarea
                id={`field-work-items-${workItemIndex}-description`}
                class="ve-textarea"
                value={activeWorkItem.description}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLTextAreaElement).value;
                  onUpdateProfile((d) => {
                    d.work.items[workItemIndex].description = val;
                  }, true);
                }}
              />
            </div>
            <div class="ve-field">
              <label class="ve-label" for={`field-work-items-${workItemIndex}-url`}>Project URL (https://)</label>
              <input
                id={`field-work-items-${workItemIndex}-url`}
                class="ve-input"
                placeholder="https://..."
                value={activeWorkItem.url ?? ""}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.work.items[workItemIndex].url = val || undefined;
                  }, true);
                }}
              />
            </div>
            <div class="ve-section-heading">Cover Image</div>
            <input
              ref={workFileRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = (e.currentTarget as HTMLInputElement).files?.[0];
                if (f) {
                  void uploadAndSet(f, "project", activeWorkItem.id, (url) => {
                    onUpdateProfile((d) => {
                      d.work.items[workItemIndex].thumbnailUrl = url;
                    });
                  });
                }
                (e.currentTarget as HTMLInputElement).value = "";
              }}
            />
            <button
              type="button"
              class="ve-btn ve-btn--surface"
              style={{ width: "100%" }}
              disabled={uploadingKey === activeWorkItem.id}
              onClick={() => workFileRef.current?.click()}
            >
              {uploadingKey === activeWorkItem.id ? "Uploading cover..." : "Upload project cover"}
            </button>

            <div class="ve-section-heading">Gallery ({activeWorkItem.gallery?.length ?? 0}/8)</div>
            {(activeWorkItem.gallery ?? []).map((img, gIdx) => (
              <div key={`${img.url}-${gIdx}`} class="ve-card-box" style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px" }}>
                <img
                  src={img.url}
                  alt={img.alt || `Gallery image ${gIdx + 1}`}
                  style={{ width: "36px", height: "36px", objectFit: "cover", borderRadius: "4px", flexShrink: 0 }}
                />
                <input
                  class="ve-input"
                  placeholder="Caption or alt text"
                  value={img.caption ?? img.alt ?? ""}
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value;
                    onUpdateProfile((d) => {
                      const list = d.work.items[workItemIndex].gallery;
                      if (list && list[gIdx]) {
                        list[gIdx].alt = val || undefined;
                        list[gIdx].caption = val || undefined;
                      }
                    }, true);
                  }}
                />
                <button
                  type="button"
                  class="ve-btn ve-btn--danger ve-btn--icon"
                  aria-label={`Remove gallery image ${gIdx + 1}`}
                  onClick={() =>
                    onUpdateProfile((d) => {
                      const list = d.work.items[workItemIndex].gallery;
                      if (list) {
                        list.splice(gIdx, 1);
                        if (list.length === 0) d.work.items[workItemIndex].gallery = undefined;
                      }
                    })
                  }
                >
                  ✕
                </button>
              </div>
            ))}
            {(activeWorkItem.gallery?.length ?? 0) < 8 && (
              <>
                <input
                  ref={galleryFileRef}
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = (e.currentTarget as HTMLInputElement).files?.[0];
                    if (f) {
                      const imgId = `gal-${Date.now()}`;
                      void uploadAndSet(
                        f,
                        "gallery",
                        activeWorkItem.id,
                        (url) => {
                          onUpdateProfile((d) => {
                            const existing = d.work.items[workItemIndex].gallery ?? [];
                            d.work.items[workItemIndex].gallery = [...existing, { url }];
                          });
                        },
                        imgId,
                      );
                    }
                    (e.currentTarget as HTMLInputElement).value = "";
                  }}
                />
                <button
                  type="button"
                  class="ve-btn ve-btn--surface"
                  style={{ width: "100%" }}
                  disabled={Boolean(uploadingKey?.startsWith("gal-"))}
                  onClick={() => galleryFileRef.current?.click()}
                >
                  {uploadingKey?.startsWith("gal-") ? "Uploading gallery image..." : "+ Upload gallery image"}
                </button>
              </>
            )}
          </>
        )}

        {/* SERVICES */}
        {selectedNode === "services" && (
          <>
            <div class="ve-section-heading">Services ({profile.services.items.length}/6)</div>
            {profile.services.items.map((item, idx) => (
              <div key={item.id} class="ve-card-box">
                <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
                  <input
                    class="ve-input"
                    placeholder="Service name"
                    value={item.name}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdateProfile((d) => {
                        d.services.items[idx].name = val;
                      }, true);
                    }}
                  />
                  <button
                    type="button"
                    class="ve-btn ve-btn--danger ve-btn--icon"
                    aria-label="Remove service"
                    onClick={() =>
                      onUpdateProfile((d) => {
                        d.services.items.splice(idx, 1);
                      })
                    }
                  >
                    ✕
                  </button>
                </div>
                <textarea
                  class="ve-textarea"
                  style={{ minHeight: "56px" }}
                  placeholder="Short description"
                  value={item.description ?? ""}
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLTextAreaElement).value;
                    onUpdateProfile((d) => {
                      d.services.items[idx].description = val || undefined;
                    }, true);
                  }}
                />
              </div>
            ))}
            {profile.services.items.length < 6 && (
              <button
                type="button"
                class="ve-btn ve-btn--surface"
                style={{ width: "100%" }}
                onClick={() =>
                  onUpdateProfile((d) => {
                    d.services.items.push({
                      id: `svc-${Date.now()}`,
                      name: "New service",
                      description: "Scope and deliverables.",
                    });
                  })
                }
              >
                + Add Service
              </button>
            )}
          </>
        )}

        {/* CREDENTIALS */}
        {selectedNode === "credentials" && (
          <>
            <div class="ve-section-heading">Credentials ({profile.credentials.items.length}/6)</div>
            {profile.credentials.items.map((item, idx) => (
              <div key={item.id} class="ve-card-box">
                <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
                  <input
                    class="ve-input"
                    placeholder="Role / Degree"
                    value={item.title}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdateProfile((d) => {
                        d.credentials.items[idx].title = val;
                      }, true);
                    }}
                  />
                  <button
                    type="button"
                    class="ve-btn ve-btn--danger ve-btn--icon"
                    aria-label="Remove credential"
                    onClick={() =>
                      onUpdateProfile((d) => {
                        d.credentials.items.splice(idx, 1);
                      })
                    }
                  >
                    ✕
                  </button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 90px", gap: "6px" }}>
                  <input
                    class="ve-input"
                    placeholder="Organization"
                    value={item.organization}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdateProfile((d) => {
                        d.credentials.items[idx].organization = val;
                      }, true);
                    }}
                  />
                  <input
                    class="ve-input"
                    placeholder="Period"
                    value={item.period ?? ""}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdateProfile((d) => {
                        d.credentials.items[idx].period = val || undefined;
                      }, true);
                    }}
                  />
                </div>
              </div>
            ))}
            {profile.credentials.items.length < 6 && (
              <button
                type="button"
                class="ve-btn ve-btn--surface"
                style={{ width: "100%" }}
                onClick={() =>
                  onUpdateProfile((d) => {
                    d.credentials.items.push({
                      id: `cred-${Date.now()}`,
                      title: "New credential",
                      organization: "Institution",
                      period: "2024",
                    });
                  })
                }
              >
                + Add Credential
              </button>
            )}
          </>
        )}

        {/* CONTACT */}
        {selectedNode === "contact" && (
          <>
            <div class="ve-section-heading">Contact CTA</div>
            <div class="ve-field">
              <label class="ve-label" for="field-contact-ctaHeading">Heading</label>
              <input
                id="field-contact-ctaHeading"
                class="ve-input"
                placeholder="Get in touch"
                value={profile.contact.ctaHeading ?? ""}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.contact.ctaHeading = val || undefined;
                  }, true);
                }}
              />
            </div>
            <div class="ve-field">
              <label class="ve-label" for="field-contact-primaryAction-label">Button label</label>
              <input
                id="field-contact-primaryAction-label"
                class="ve-input"
                value={profile.contact.primaryAction.label}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.contact.primaryAction.label = val;
                  }, true);
                }}
              />
            </div>
            <div class="ve-field">
              <label class="ve-label" for="field-contact-primaryAction-value">
                Destination ({profile.contact.primaryAction.type})
              </label>
              <input
                id="field-contact-primaryAction-value"
                class="ve-input"
                value={profile.contact.primaryAction.value}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdateProfile((d) => {
                    d.contact.primaryAction.value = val;
                  }, true);
                }}
              />
              {fieldErrors["field-contact-primaryAction-value"] && (
                <div class="ve-field-error">{fieldErrors["field-contact-primaryAction-value"]}</div>
              )}
            </div>

            <div class="ve-section-heading">Inquiry Form</div>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                marginBottom: "14px",
                cursor: "pointer",
              }}
            >
              <span style={{ fontSize: "12px", color: "var(--text-2)" }}>
                Enable inquiry form on live page
              </span>
              <input
                id="field-inquiry-enabled"
                type="checkbox"
                class="ve-switch"
                checked={profile.inquiry?.enabled === true}
                onChange={(e) => {
                  const checked = (e.currentTarget as HTMLInputElement).checked;
                  onUpdateProfile((d) => {
                    d.inquiry = {
                      ...(d.inquiry ?? { enabled: false }),
                      enabled: checked,
                    };
                  });
                }}
              />
            </label>

            {profile.inquiry?.enabled === true && (
              <>
                <div class="ve-field">
                  <label class="ve-label" for="field-inquiry-heading">Form heading</label>
                  <input
                    id="field-inquiry-heading"
                    class="ve-input"
                    maxLength={80}
                    placeholder="Send an inquiry"
                    value={profile.inquiry?.heading ?? ""}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdateProfile((d) => {
                        d.inquiry = {
                          ...(d.inquiry ?? { enabled: true }),
                          enabled: true,
                          heading: val || undefined,
                        };
                      }, true);
                    }}
                  />
                </div>
                <div class="ve-field">
                  <label class="ve-label" for="field-inquiry-intro">Intro text</label>
                  <textarea
                    id="field-inquiry-intro"
                    class="ve-textarea"
                    maxLength={320}
                    placeholder="Share a quick note about your project or question."
                    value={profile.inquiry?.intro ?? ""}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLTextAreaElement).value;
                      onUpdateProfile((d) => {
                        d.inquiry = {
                          ...(d.inquiry ?? { enabled: true }),
                          enabled: true,
                          intro: val || undefined,
                        };
                      }, true);
                    }}
                  />
                </div>
                <div class="ve-field">
                  <label class="ve-label" for="field-inquiry-topics">
                    Topics (one per line, max 8)
                  </label>
                  <textarea
                    id="field-inquiry-topics"
                    class="ve-textarea"
                    placeholder={"Consulting\nSpeaking\nCollaboration"}
                    value={(profile.inquiry?.topics ?? []).join("\n")}
                    onInput={(e) => {
                      const raw = (e.currentTarget as HTMLTextAreaElement).value;
                      const topics = raw
                        .split("\n")
                        .map((t) => t.trim().slice(0, 60))
                        .filter(Boolean)
                        .slice(0, 8);
                      onUpdateProfile((d) => {
                        d.inquiry = {
                          ...(d.inquiry ?? { enabled: true }),
                          enabled: true,
                          topics: topics.length > 0 ? topics : undefined,
                        };
                      }, true);
                    }}
                  />
                </div>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    marginBottom: "10px",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ fontSize: "12px", color: "var(--text-2)" }}>
                    Show phone field
                  </span>
                  <input
                    id="field-inquiry-allowPhone"
                    type="checkbox"
                    class="ve-switch"
                    checked={profile.inquiry?.allowPhone === true}
                    onChange={(e) => {
                      const checked = (e.currentTarget as HTMLInputElement).checked;
                      onUpdateProfile((d) => {
                        d.inquiry = {
                          ...(d.inquiry ?? { enabled: true }),
                          enabled: true,
                          allowPhone: checked,
                        };
                      });
                    }}
                  />
                </label>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    marginBottom: "14px",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ fontSize: "12px", color: "var(--text-2)" }}>
                    Show organisation field
                  </span>
                  <input
                    id="field-inquiry-allowOrganisation"
                    type="checkbox"
                    class="ve-switch"
                    checked={profile.inquiry?.allowOrganisation === true}
                    onChange={(e) => {
                      const checked = (e.currentTarget as HTMLInputElement).checked;
                      onUpdateProfile((d) => {
                        d.inquiry = {
                          ...(d.inquiry ?? { enabled: true }),
                          enabled: true,
                          allowOrganisation: checked,
                        };
                      });
                    }}
                  />
                </label>
                <div class="ve-field">
                  <label class="ve-label" for="field-inquiry-successMessage">
                    Success message
                  </label>
                  <input
                    id="field-inquiry-successMessage"
                    class="ve-input"
                    maxLength={200}
                    placeholder="Thanks — your message has been received."
                    value={profile.inquiry?.successMessage ?? ""}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdateProfile((d) => {
                        d.inquiry = {
                          ...(d.inquiry ?? { enabled: true }),
                          enabled: true,
                          successMessage: val || undefined,
                        };
                      }, true);
                    }}
                  />
                </div>
              </>
            )}
          </>
        )}

        {/* LAYOUT & VISIBILITY FOOTER FOR SECTIONS */}
        {sectionKey && (
          <>
            <div class="ve-section-heading">Section Order &amp; Visibility</div>
            <div style={{ display: "flex", gap: "6px" }}>
              <button
                type="button"
                class="ve-btn ve-btn--surface"
                style={{ flex: 1 }}
                onClick={() => onMoveSection(sectionKey, -1)}
              >
                Move Up
              </button>
              <button
                type="button"
                class="ve-btn ve-btn--surface"
                style={{ flex: 1 }}
                onClick={() => onMoveSection(sectionKey, 1)}
              >
                Move Down
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
