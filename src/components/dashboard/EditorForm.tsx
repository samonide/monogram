import { useState } from "preact/hooks";
import {
  FREE_WORK_ITEM_LIMIT,
  PRO_WORK_ITEM_LIMIT,
  type Plan,
  type PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import { CURATED_ACCENT_COLORS } from "../../lib/presets/roles";
import { compressAvatarToWebp, compressThumbnailToWebp } from "../../lib/media/client-webp";
import { uploadWebpBlob } from "../../lib/media/upload-webp";
import type { EditorSection } from "../../lib/dashboard/state";

export interface EditorFormProps {
  profile: PortfolioProfile;
  plan: Plan;
  activeSection: EditorSection;
  fieldErrors: Record<string, string>;
  onChange: (next: PortfolioProfile) => void;
  onSeePro?: () => void;
}

function nextId(prefix: string, existing: string[]): string {
  let n = existing.length + 1;
  let id = `${prefix}${n}`;
  while (existing.includes(id)) {
    n += 1;
    id = `${prefix}${n}`;
  }
  return id;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={`${id}-error`} role="alert" class="err">
      {message}
    </p>
  );
}

function describedBy(id: string, message?: string): string | undefined {
  return message ? `${id}-error` : undefined;
}

const SAFE_UPLOAD_SEGMENT_RE = /^[A-Za-z0-9_-]{1,128}$/;

function safeUploadItemId(itemId: string): string | undefined {
  return SAFE_UPLOAD_SEGMENT_RE.test(itemId) ? itemId : undefined;
}

function randomAlnum(length: number): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)] ?? "0";
  }
  return out;
}

function newGalleryImageId(): string {
  return `g${Date.now().toString(36)}${randomAlnum(6)}`.slice(0, 64);
}

const CONTACT_PLATFORMS = [
  "linkedin",
  "scholar",
  "orcid",
  "github",
  "x",
  "youtube",
  "instagram",
  "website",
] as const;

const ACTION_TYPES = ["email", "whatsapp", "phone", "booking", "url"] as const;

function SectionHead({
  eyebrow,
  title,
  enabled,
  onEnabled,
}: {
  eyebrow: string;
  title: string;
  enabled?: boolean;
  onEnabled?: (value: boolean) => void;
}) {
  return (
    <div class="card__head">
      <div>
        <p class="eyebrow">{eyebrow}</p>
        <h2 style="margin-top:5px">{title}</h2>
      </div>
      {enabled !== undefined && onEnabled && (
        <label class="row small section-enabled">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => onEnabled((event.currentTarget as HTMLInputElement).checked)}
          />
          Enabled
        </label>
      )}
    </div>
  );
}

export function EditorForm({
  profile,
  plan,
  activeSection,
  fieldErrors,
  onChange,
  onSeePro,
}: EditorFormProps) {
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [thumbBusyId, setThumbBusyId] = useState<string | null>(null);
  const [thumbError, setThumbError] = useState<string | null>(null);
  const [galleryBusyKey, setGalleryBusyKey] = useState<string | null>(null);
  const [galleryError, setGalleryError] = useState<{ key: string; message: string } | null>(null);
  const [workIndex, setWorkIndex] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const workLimit = plan === "pro" ? PRO_WORK_ITEM_LIMIT : FREE_WORK_ITEM_LIMIT;
  const err = (id: string) => fieldErrors[id];
  const set = (patch: Partial<PortfolioProfile>) => onChange({ ...profile, ...patch });

  const onAvatarFile = async (file: File | undefined) => {
    if (!file) return;
    setAvatarBusy(true);
    setAvatarError(null);
    try {
      const compressed = await compressAvatarToWebp(file, { size: 400, quality: 0.85 });
      const publicUrl = await uploadWebpBlob(compressed.blob, "avatar");
      set({
        identity: {
          ...profile.identity,
          avatar: {
            ...profile.identity.avatar,
            mode: "image",
            imageUrl: publicUrl,
          },
        },
      });
    } catch (error) {
      setAvatarError(error instanceof Error ? error.message : "Photo upload failed — please try again.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const setSectionEnabled = (
    key: "about" | "highlights" | "work" | "services" | "credentials",
    enabled: boolean,
  ) => {
    set({ [key]: { ...profile[key], enabled } } as Partial<PortfolioProfile>);
  };

  const moveWorkItem = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    const items = profile.work.items;
    if (nextIndex < 0 || nextIndex >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(nextIndex, 0, moved);
    set({ work: { ...profile.work, items: next } });
    setWorkIndex(nextIndex);
    setAnnouncement(`${moved.title || "Work item"} moved to position ${nextIndex + 1} of ${next.length}.`);
  };

  const updateWorkItem = (index: number, patch: Partial<PortfolioProfile["work"]["items"][number]>) => {
    const items = profile.work.items.map((item, i) => (i === index ? { ...item, ...patch } : item));
    set({ work: { ...profile.work, items } });
  };

  const updateWorkById = (
    id: string,
    patch: Partial<PortfolioProfile["work"]["items"][number]>,
  ) => {
    const items = profile.work.items.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    );
    set({ work: { ...profile.work, items } });
  };

  const onThumbnailFile = async (itemId: string, file: File | undefined) => {
    if (!file) return;
    setThumbBusyId(itemId);
    setThumbError(null);
    try {
      const compressed = await compressThumbnailToWebp(file, { maxDimension: 800, quality: 0.85 });
      const publicUrl = await uploadWebpBlob(compressed.blob, "project", itemId);
      updateWorkById(itemId, { thumbnailUrl: publicUrl });
    } catch (error) {
      setThumbError(error instanceof Error ? error.message : "Could not upload that thumbnail.");
    } finally {
      setThumbBusyId(null);
    }
  };

  const updateWorkMetric = (
    index: number,
    metricIndex: number,
    patch: Partial<{ label: string; value: string }>,
  ) => {
    const item = profile.work.items[index];
    if (!item) return;
    const metrics = (item.metrics ?? []).map((row, idx) =>
      idx === metricIndex ? { ...row, ...patch } : row,
    );
    updateWorkItem(index, { metrics });
  };

  const updateWorkGallery = (
    index: number,
    galleryIndex: number,
    patch: Partial<{ url: string; alt: string; caption: string }>,
  ) => {
    const item = profile.work.items[index];
    if (!item) return;
    const gallery = (item.gallery ?? []).map((row, idx) =>
      idx === galleryIndex ? { ...row, ...patch } : row,
    );
    updateWorkItem(index, { gallery });
  };

  const onGalleryFile = async (
    index: number,
    galleryIndex: number,
    itemId: string,
    file: File | undefined,
  ) => {
    if (!file) return;
    const rowKey = `${itemId}:${galleryIndex}`;
    setGalleryBusyKey(rowKey);
    setGalleryError(null);
    try {
      const compressed = await compressThumbnailToWebp(file, {
        maxDimension: 1600,
        quality: 0.85,
      });
      const publicUrl = await uploadWebpBlob(
        compressed.blob,
        "gallery",
        safeUploadItemId(itemId),
        newGalleryImageId(),
      );
      updateWorkGallery(index, galleryIndex, { url: publicUrl });
    } catch (error) {
      setGalleryError({
        key: rowKey,
        message: error instanceof Error ? error.message : "Could not upload that image.",
      });
    } finally {
      setGalleryBusyKey(null);
    }
  };

  const updatePublication = (
    index: number,
    patch: Partial<NonNullable<PortfolioProfile["publications"]>[number]>,
  ) => {
    const publications = (profile.publications ?? []).map((row, idx) =>
      idx === index ? { ...row, ...patch } : row,
    );
    set({ publications });
  };

  const updateTestimonial = (
    index: number,
    patch: Partial<NonNullable<PortfolioProfile["testimonials"]>[number]>,
  ) => {
    const testimonials = (profile.testimonials ?? []).map((row, idx) =>
      idx === index ? { ...row, ...patch } : row,
    );
    set({ testimonials });
  };

  const updateFaq = (
    index: number,
    patch: Partial<NonNullable<PortfolioProfile["faq"]>[number]>,
  ) => {
    const faq = (profile.faq ?? []).map((row, idx) =>
      idx === index ? { ...row, ...patch } : row,
    );
    set({ faq });
  };

  const updatePrimaryAction = (
    patch: Partial<PortfolioProfile["contact"]["primaryAction"]>,
  ) => {
    set({
      contact: {
        ...profile.contact,
        primaryAction: { ...profile.contact.primaryAction, ...patch },
      },
    });
  };

  const updateInquiry = (patch: Partial<NonNullable<PortfolioProfile["inquiry"]>>) => {
    set({
      inquiry: {
        enabled: false,
        ...(profile.inquiry ?? {}),
        ...patch,
      },
    });
  };

  const activeMeta = (() => {
    if (activeSection === "identity") return { eyebrow: "Section 01", title: "Identity" };
    if (activeSection === "about") return { eyebrow: "Section 02", title: "About" };
    if (activeSection === "highlights") return { eyebrow: "Section 03", title: "Highlights" };
    if (activeSection === "work") return { eyebrow: "Section 04", title: "Work" };
    if (activeSection === "services") return { eyebrow: "Section 05", title: "Services" };
    if (activeSection === "credentials") return { eyebrow: "Section 06", title: "Credentials" };
    return { eyebrow: "Section 07", title: "Contact" };
  })();

  const activeEnabled =
    activeSection === "identity" || activeSection === "contact"
      ? undefined
      : profile[activeSection].enabled;

  const activeWork =
    profile.work.items[Math.min(workIndex, Math.max(0, profile.work.items.length - 1))];

  return (
    <div class="stack">
      <p class="sr-only" aria-live="polite" role="status">
        {announcement}
      </p>
      <section class="card card--pad" aria-labelledby={`editor-h-${activeSection}`}>
        <SectionHead
          eyebrow={activeMeta.eyebrow}
          title={activeMeta.title}
          enabled={activeEnabled}
          onEnabled={
            activeSection !== "identity" && activeSection !== "contact"
              ? (value) => setSectionEnabled(activeSection, value)
              : undefined
          }
        />

        {activeSection === "identity" && (
          <>
            <div class="grid grid--2">
              <div class="field">
                <label for="field-identity-fullName">Full name</label>
                <input
                  id="field-identity-fullName"
                  value={profile.identity.fullName}
                  aria-invalid={err("field-identity-fullName") ? "true" : undefined}
                  aria-describedby={describedBy("field-identity-fullName", err("field-identity-fullName"))}
                  onInput={(e) =>
                    set({ identity: { ...profile.identity, fullName: (e.currentTarget as HTMLInputElement).value } })
                  }
                />
                <FieldError id="field-identity-fullName" message={err("field-identity-fullName")} />
              </div>
              <div class="field">
                <label for="field-identity-headline">Headline</label>
                <input
                  id="field-identity-headline"
                  value={profile.identity.headline}
                  aria-invalid={err("field-identity-headline") ? "true" : undefined}
                  aria-describedby={describedBy("field-identity-headline", err("field-identity-headline"))}
                  onInput={(e) =>
                    set({ identity: { ...profile.identity, headline: (e.currentTarget as HTMLInputElement).value } })
                  }
                />
                <p class="hint">Up to 120 characters.</p>
                <FieldError id="field-identity-headline" message={err("field-identity-headline")} />
              </div>
              <div class="field">
                <label for="field-identity-location">Location</label>
                <input
                  id="field-identity-location"
                  value={profile.identity.location ?? ""}
                  aria-invalid={err("field-identity-location") ? "true" : undefined}
                  aria-describedby={describedBy("field-identity-location", err("field-identity-location"))}
                  onInput={(e) =>
                    set({ identity: { ...profile.identity, location: (e.currentTarget as HTMLInputElement).value } })
                  }
                />
                <p class="hint">City and country, shown under your name.</p>
                <FieldError id="field-identity-location" message={err("field-identity-location")} />
              </div>
              <div class="field">
                <label for="field-identity-avatar-accentColor">Accent color</label>
                <input
                  id="field-identity-avatar-accentColor"
                  value={profile.identity.avatar.accentColor}
                  aria-invalid={err("field-identity-avatar-accentColor") ? "true" : undefined}
                  aria-describedby={describedBy("field-identity-avatar-accentColor", err("field-identity-avatar-accentColor"))}
                  onInput={(e) =>
                    set({
                      identity: {
                        ...profile.identity,
                        avatar: {
                          ...profile.identity.avatar,
                          accentColor: (e.currentTarget as HTMLInputElement).value,
                        },
                      },
                    })
                  }
                />
                <div class="row" style="margin-top:6px">
                  {CURATED_ACCENT_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      class="swatch"
                      style={`background:${color}`}
                      aria-label={`Use accent ${color}`}
                      aria-pressed={profile.identity.avatar.accentColor.toLowerCase() === color.toLowerCase()}
                      onClick={() =>
                        set({
                          identity: {
                            ...profile.identity,
                            avatar: { ...profile.identity.avatar, accentColor: color },
                          },
                        })
                      }
                    />
                  ))}
                </div>
                <p class="hint">Used for your monogram and small marks.</p>
                <FieldError id="field-identity-avatar-accentColor" message={err("field-identity-avatar-accentColor")} />
              </div>
            </div>
            <hr class="divider" />
            <div class="row">
              <span class="avatar avatar--lg" aria-hidden="true">
                {profile.identity.avatar.mode === "image" && profile.identity.avatar.imageUrl ? (
                  <img src={profile.identity.avatar.imageUrl} alt="" class="avatar__img" />
                ) : (
                  profile.identity.avatar.initials || "•"
                )}
              </span>
              <div>
                <b class="small">Profile image</b>
                <p class="meta" style="margin:0">
                  {profile.identity.avatar.mode === "image"
                    ? "Image avatar is in use."
                    : "Initials from your name. You can upload an image on any plan."}
                </p>
              </div>
              <div class="row" style="margin-left:auto">
                <label class="btn btn--secondary btn--sm" for="avatar-upload">
                  {avatarBusy ? "Uploading…" : "Upload image"}
                </label>
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  class="sr-only"
                  disabled={avatarBusy}
                  onChange={(event) => {
                    const input = event.currentTarget as HTMLInputElement;
                    void onAvatarFile(input.files?.[0]);
                    input.value = "";
                  }}
                />
                {profile.identity.avatar.mode === "image" && (
                  <button
                    type="button"
                    class="btn btn--ghost btn--sm"
                    onClick={() =>
                      set({
                        identity: {
                          ...profile.identity,
                          avatar: {
                            ...profile.identity.avatar,
                            mode: "monogram",
                            imageUrl: undefined,
                          },
                        },
                      })
                    }
                  >
                    Use initials
                  </button>
                )}
              </div>
            </div>
            {avatarError && (
              <p role="alert" class="notice notice--danger" style="margin-top:12px">
                {avatarError}
              </p>
            )}
            <div class="field" style="margin-top:14px;max-width:180px">
              <label for="field-identity-avatar-initials">Monogram initials</label>
              <input
                id="field-identity-avatar-initials"
                value={profile.identity.avatar.initials}
                maxLength={3}
                aria-invalid={err("field-identity-avatar-initials") ? "true" : undefined}
                aria-describedby={describedBy("field-identity-avatar-initials", err("field-identity-avatar-initials"))}
                onInput={(e) =>
                  set({
                    identity: {
                      ...profile.identity,
                      avatar: {
                        ...profile.identity.avatar,
                        initials: (e.currentTarget as HTMLInputElement).value.toUpperCase(),
                      },
                    },
                  })
                }
              />
              <FieldError id="field-identity-avatar-initials" message={err("field-identity-avatar-initials")} />
            </div>
          </>
        )}

        {activeSection === "about" && (
          <>
            <div class="field">
              <label for="field-about-titleOverride">Section title (optional)</label>
              <input
                id="field-about-titleOverride"
                value={profile.about.titleOverride ?? ""}
                onInput={(e) => set({ about: { ...profile.about, titleOverride: (e.currentTarget as HTMLInputElement).value } })}
              />
            </div>
            <div class="field" style="margin-top:14px">
              <label for="field-about-bio">Bio</label>
              <textarea
                id="field-about-bio"
                rows={7}
                value={profile.about.bio}
                aria-invalid={err("field-about-bio") ? "true" : undefined}
                aria-describedby={describedBy("field-about-bio", err("field-about-bio"))}
                onInput={(e) => set({ about: { ...profile.about, bio: (e.currentTarget as HTMLTextAreaElement).value } })}
              />
              <FieldError id="field-about-bio" message={err("field-about-bio")} />
            </div>
            <div class="grid grid--2" style="margin-top:14px">
              <div class="field">
                <label for="field-cvUrl">CV link (optional)</label>
                <input
                  id="field-cvUrl"
                  value={profile.cvUrl ?? ""}
                  placeholder="https://"
                  aria-invalid={err("field-cvUrl") ? "true" : undefined}
                  aria-describedby={describedBy("field-cvUrl", err("field-cvUrl"))}
                  onInput={(e) => set({ cvUrl: (e.currentTarget as HTMLInputElement).value })}
                />
                <FieldError id="field-cvUrl" message={err("field-cvUrl")} />
              </div>
              <div class="field">
                <label for="field-languages">Languages (comma separated)</label>
                <input
                  id="field-languages"
                  value={(profile.languages ?? []).join(", ")}
                  onInput={(e) =>
                    set({
                      languages: (e.currentTarget as HTMLInputElement).value
                        .split(",")
                        .map((x) => x.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </div>
            </div>
            <div class="grid grid--2" style="margin-top:14px">
              <div class="field">
                <label for="field-availability-status">Availability</label>
                <select
                  id="field-availability-status"
                  value={profile.availability?.status ?? ""}
                  onChange={(e) => {
                    const value = (e.currentTarget as HTMLSelectElement).value;
                    set({
                      availability: value
                        ? {
                            status: value as "available" | "limited" | "unavailable",
                            note: profile.availability?.note,
                            updatedAt: profile.availability?.updatedAt,
                          }
                        : undefined,
                    });
                  }}
                >
                  <option value="">Not shown</option>
                  <option value="available">Available</option>
                  <option value="limited">Limited</option>
                  <option value="unavailable">Unavailable</option>
                </select>
              </div>
              <div class="field">
                <label for="field-availability-note">Availability note (optional)</label>
                <input
                  id="field-availability-note"
                  value={profile.availability?.note ?? ""}
                  disabled={!profile.availability}
                  onInput={(e) =>
                    profile.availability &&
                    set({ availability: { ...profile.availability, note: (e.currentTarget as HTMLInputElement).value } })
                  }
                />
              </div>
            </div>
          </>
        )}

        {activeSection === "highlights" && (
          <>
            <div class="field">
              <label for="field-highlights-titleOverride">Section title (optional)</label>
              <input
                id="field-highlights-titleOverride"
                value={profile.highlights.titleOverride ?? ""}
                onInput={(e) =>
                  set({ highlights: { ...profile.highlights, titleOverride: (e.currentTarget as HTMLInputElement).value } })
                }
              />
            </div>
            <div class="stack" style="margin-top:14px">
              {profile.highlights.items.map((item, index) => (
                <div class="grid grid--2" key={item.id}>
                  <div class="field">
                    <label for={`field-highlights-items-${index}-label`}>Label {index + 1}</label>
                    <input
                      id={`field-highlights-items-${index}-label`}
                      value={item.label}
                      onInput={(e) => {
                        const items = profile.highlights.items.map((row, i) =>
                          i === index ? { ...row, label: (e.currentTarget as HTMLInputElement).value } : row,
                        );
                        set({ highlights: { ...profile.highlights, items } });
                      }}
                    />
                  </div>
                  <div class="field">
                    <label for={`field-highlights-items-${index}-value`}>Value {index + 1}</label>
                    <div class="row">
                      <input
                        id={`field-highlights-items-${index}-value`}
                        value={item.value}
                        onInput={(e) => {
                          const items = profile.highlights.items.map((row, i) =>
                            i === index ? { ...row, value: (e.currentTarget as HTMLInputElement).value } : row,
                          );
                          set({ highlights: { ...profile.highlights, items } });
                        }}
                      />
                      <button
                        type="button"
                        class="btn--link"
                        onClick={() =>
                          set({
                            highlights: {
                              ...profile.highlights,
                              items: profile.highlights.items.filter((_, i) => i !== index),
                            },
                          })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              style="margin-top:12px"
              disabled={profile.highlights.items.length >= 4}
              onClick={() => {
                const id = nextId("h", profile.highlights.items.map((x) => x.id));
                set({
                  highlights: {
                    ...profile.highlights,
                    items: [...profile.highlights.items, { id, label: "", value: "" }],
                  },
                });
              }}
            >
              + Add highlight
            </button>
            <hr class="divider" />
            <p class="eyebrow">Testimonials (up to 4)</p>
            <div class="stack" style="margin-top:10px">
              {(profile.testimonials ?? []).map((row, i) => {
                const quoteId = `field-testimonials-${i}-quote`;
                const authorId = `field-testimonials-${i}-author`;
                const roleId = `field-testimonials-${i}-role`;
                return (
                  <div class="work-editor" key={i}>
                    <div class="field">
                      <label for={quoteId}>Quote</label>
                      <textarea
                        id={quoteId}
                        rows={3}
                        maxLength={600}
                        placeholder="What they said"
                        value={row.quote}
                        aria-invalid={err(quoteId) ? "true" : undefined}
                        aria-describedby={describedBy(quoteId, err(quoteId))}
                        onInput={(e) => updateTestimonial(i, { quote: (e.currentTarget as HTMLTextAreaElement).value })}
                      />
                      <FieldError id={quoteId} message={err(quoteId)} />
                    </div>
                    <div class="grid grid--2" style="margin-top:10px">
                      <div class="field">
                        <label for={authorId}>Author</label>
                        <input
                          id={authorId}
                          maxLength={80}
                          value={row.author}
                          aria-invalid={err(authorId) ? "true" : undefined}
                          aria-describedby={describedBy(authorId, err(authorId))}
                          onInput={(e) => updateTestimonial(i, { author: (e.currentTarget as HTMLInputElement).value })}
                        />
                        <FieldError id={authorId} message={err(authorId)} />
                      </div>
                      <div class="field">
                        <label for={roleId}>Role (optional)</label>
                        <input
                          id={roleId}
                          maxLength={80}
                          placeholder="e.g. Programme Director"
                          value={row.role ?? ""}
                          aria-invalid={err(roleId) ? "true" : undefined}
                          aria-describedby={describedBy(roleId, err(roleId))}
                          onInput={(e) => updateTestimonial(i, { role: (e.currentTarget as HTMLInputElement).value })}
                        />
                        <FieldError id={roleId} message={err(roleId)} />
                      </div>
                    </div>
                    <button
                      type="button"
                      class="btn--link"
                      style="margin-top:8px"
                      aria-label={`Remove testimonial ${i + 1}`}
                      onClick={() =>
                        set({ testimonials: (profile.testimonials ?? []).filter((_, idx) => idx !== i) })
                      }
                    >
                      Remove testimonial
                    </button>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              style="margin-top:10px"
              disabled={(profile.testimonials ?? []).length >= 4}
              onClick={() =>
                set({
                  testimonials: [
                    ...(profile.testimonials ?? []),
                    { quote: "", author: "", role: "" },
                  ],
                })
              }
            >
              + Add testimonial
            </button>
          </>
        )}

        {activeSection === "work" && (
          <>
            <div class="field">
              <label for="field-work-titleOverride">Section title (optional)</label>
              <input
                id="field-work-titleOverride"
                value={profile.work.titleOverride ?? ""}
                onInput={(e) =>
                  set({ work: { ...profile.work, titleOverride: (e.currentTarget as HTMLInputElement).value } })
                }
              />
            </div>
            <div class="spread" style="margin-top:14px">
              <p class="eyebrow">Work items</p>
              <span class="mono meta">
                {profile.work.items.length} of {workLimit} work items used on {plan === "pro" ? "Pro" : "Free"}
              </span>
            </div>
            {profile.work.items.length === 0 && (
              <p class="meta" style="margin:10px 0">Nothing here yet. Add your first item.</p>
            )}
            <ul class="sectionlist">
              {profile.work.items.map((item, index) => (
                <li key={item.id}>
                  <span class="drag" aria-hidden="true">⠿</span>
                  <b class="small">{item.title || "Untitled work"}</b>
                  <div class="actions">
                    <button
                      type="button"
                      class="btn--link"
                      disabled={index === 0}
                      onClick={() => moveWorkItem(index, -1)}
                    >
                      Move up
                    </button>
                    <button
                      type="button"
                      class="btn--link"
                      disabled={index === profile.work.items.length - 1}
                      onClick={() => moveWorkItem(index, 1)}
                    >
                      Move down
                    </button>
                    <button
                      type="button"
                      class="btn--link"
                      aria-pressed={index === workIndex}
                      onClick={() => setWorkIndex(index)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      class="btn--link"
                      onClick={() => {
                        set({
                          work: {
                            ...profile.work,
                            items: profile.work.items.filter((_, i) => i !== index),
                          },
                        });
                        setWorkIndex(0);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <div class="row" style="margin-top:10px">
              <button
                type="button"
                class="btn btn--secondary btn--sm"
                disabled={profile.work.items.length >= workLimit}
                onClick={() => {
                  const id = nextId("w", profile.work.items.map((x) => x.id));
                  const items = [
                    ...profile.work.items,
                    { id, title: "", description: "" },
                  ];
                  set({ work: { ...profile.work, items } });
                  setWorkIndex(items.length - 1);
                }}
              >
                + Add work item
              </button>
              {profile.work.items.length >= workLimit && (
                <span class="meta">
                  {plan === "free"
                    ? "Free includes 4 work items. Remove one or upgrade to Pro for 8."
                    : "Work limit reached. Remove one to add another."}
                </span>
              )}
            </div>
            {activeWork && (
              <div class="work-editor">
                <p class="eyebrow" style="margin-bottom:10px">Edit item</p>
                <div class="grid grid--2">
                  <div class="field">
                    <label for={`field-work-items-${workIndex}-title`}>Title</label>
                    <input
                      id={`field-work-items-${workIndex}-title`}
                      value={activeWork.title}
                      aria-invalid={err(`field-work-items-${workIndex}-title`) ? "true" : undefined}
                      aria-describedby={describedBy(`field-work-items-${workIndex}-title`, err(`field-work-items-${workIndex}-title`))}
                      onInput={(e) => updateWorkItem(workIndex, { title: (e.currentTarget as HTMLInputElement).value })}
                    />
                    <FieldError id={`field-work-items-${workIndex}-title`} message={err(`field-work-items-${workIndex}-title`)} />
                  </div>
                  <div class="field">
                    <label for={`field-work-items-${workIndex}-subtitle`}>Subtitle (optional)</label>
                    <input
                      id={`field-work-items-${workIndex}-subtitle`}
                      aria-invalid={err(`field-work-items-${workIndex}-subtitle`) ? "true" : undefined}
                      aria-describedby={describedBy(`field-work-items-${workIndex}-subtitle`, err(`field-work-items-${workIndex}-subtitle`))}
                      value={activeWork.subtitle ?? ""}
                      onInput={(e) => updateWorkItem(workIndex, { subtitle: (e.currentTarget as HTMLInputElement).value })}
                    />
                      <FieldError id={`field-work-items-${workIndex}-subtitle`} message={err(`field-work-items-${workIndex}-subtitle`)} />
                  </div>
                  <div class="field">
                    <label for={`field-work-items-${workIndex}-description`}>Description</label>
                    <textarea
                      id={`field-work-items-${workIndex}-description`}
                      rows={3}
                      value={activeWork.description}
                      aria-invalid={err(`field-work-items-${workIndex}-description`) ? "true" : undefined}
                      aria-describedby={describedBy(`field-work-items-${workIndex}-description`, err(`field-work-items-${workIndex}-description`))}
                      onInput={(e) => updateWorkItem(workIndex, { description: (e.currentTarget as HTMLTextAreaElement).value })}
                    />
                    <FieldError id={`field-work-items-${workIndex}-description`} message={err(`field-work-items-${workIndex}-description`)} />
                  </div>
                  <div class="field">
                    <label for={`field-work-items-${workIndex}-tag`}>Tag (optional)</label>
                    <input
                      id={`field-work-items-${workIndex}-tag`}
                      aria-invalid={err(`field-work-items-${workIndex}-tag`) ? "true" : undefined}
                      aria-describedby={describedBy(`field-work-items-${workIndex}-tag`, err(`field-work-items-${workIndex}-tag`))}
                      value={activeWork.tag ?? ""}
                      onInput={(e) => updateWorkItem(workIndex, { tag: (e.currentTarget as HTMLInputElement).value })}
                    />
                      <FieldError id={`field-work-items-${workIndex}-tag`} message={err(`field-work-items-${workIndex}-tag`)} />
                  </div>
                  <div class="field">
                    <label for={`field-work-items-${workIndex}-url`}>Link (optional)</label>
                    <input
                      id={`field-work-items-${workIndex}-url`}
                      value={activeWork.url ?? ""}
                      placeholder="https://"
                      aria-invalid={err(`field-work-items-${workIndex}-url`) ? "true" : undefined}
                      aria-describedby={describedBy(`field-work-items-${workIndex}-url`, err(`field-work-items-${workIndex}-url`))}
                      onInput={(e) => updateWorkItem(workIndex, { url: (e.currentTarget as HTMLInputElement).value })}
                    />
                    <FieldError id={`field-work-items-${workIndex}-url`} message={err(`field-work-items-${workIndex}-url`)} />
                  </div>
                  <div class="field">
                    <label for={`field-work-items-${workIndex}-role`}>Role (optional)</label>
                    <input
                      id={`field-work-items-${workIndex}-role`}
                      aria-invalid={err(`field-work-items-${workIndex}-role`) ? "true" : undefined}
                      aria-describedby={describedBy(`field-work-items-${workIndex}-role`, err(`field-work-items-${workIndex}-role`))}
                      value={activeWork.role ?? ""}
                      onInput={(e) => updateWorkItem(workIndex, { role: (e.currentTarget as HTMLInputElement).value })}
                    />
                      <FieldError id={`field-work-items-${workIndex}-role`} message={err(`field-work-items-${workIndex}-role`)} />
                  </div>
                  <div class="field">
                    <label for={`field-work-items-${workIndex}-period`}>Period (optional)</label>
                    <input
                      id={`field-work-items-${workIndex}-period`}
                      aria-invalid={err(`field-work-items-${workIndex}-period`) ? "true" : undefined}
                      aria-describedby={describedBy(`field-work-items-${workIndex}-period`, err(`field-work-items-${workIndex}-period`))}
                      value={activeWork.period ?? ""}
                      onInput={(e) => updateWorkItem(workIndex, { period: (e.currentTarget as HTMLInputElement).value })}
                    />
                      <FieldError id={`field-work-items-${workIndex}-period`} message={err(`field-work-items-${workIndex}-period`)} />
                  </div>
                  <div class="field">
                    <label for={`field-work-items-${workIndex}-documentUrl`}>Document URL (optional)</label>
                    <input
                      id={`field-work-items-${workIndex}-documentUrl`}
                      aria-invalid={err(`field-work-items-${workIndex}-documentUrl`) ? "true" : undefined}
                      aria-describedby={describedBy(`field-work-items-${workIndex}-documentUrl`, err(`field-work-items-${workIndex}-documentUrl`))}
                      value={activeWork.documentUrl ?? ""}
                      placeholder="https://"
                      onInput={(e) => updateWorkItem(workIndex, { documentUrl: (e.currentTarget as HTMLInputElement).value })}
                    />
                      <FieldError id={`field-work-items-${workIndex}-documentUrl`} message={err(`field-work-items-${workIndex}-documentUrl`)} />
                  </div>
                </div>
                <div class="field" style="margin-top:12px">
                  <label for={`field-work-items-${workIndex}-body`}>Body (optional)</label>
                  <textarea
                    id={`field-work-items-${workIndex}-body`}
                    rows={4}
                    value={activeWork.body ?? ""}
                    aria-invalid={err(`field-work-items-${workIndex}-body`) ? "true" : undefined}
                    aria-describedby={describedBy(`field-work-items-${workIndex}-body`, err(`field-work-items-${workIndex}-body`))}
                    onInput={(e) => updateWorkItem(workIndex, { body: (e.currentTarget as HTMLTextAreaElement).value })}
                  />
                  <FieldError id={`field-work-items-${workIndex}-body`} message={err(`field-work-items-${workIndex}-body`)} />
                </div>
                <div class="field" style="margin-top:12px">
                  <label>Thumbnail</label>
                  <div class="row">
                    {activeWork.thumbnailUrl && (
                      <img
                        src={activeWork.thumbnailUrl}
                        alt={`Thumbnail preview for work ${workIndex + 1}`}
                        class="thumb-preview"
                      />
                    )}
                    <label class="btn btn--secondary btn--sm" for={`field-work-items-${workIndex}-thumbnail`}>
                      {thumbBusyId === activeWork.id
                        ? "Uploading…"
                        : activeWork.thumbnailUrl
                          ? "Replace thumbnail"
                          : "Upload thumbnail"}
                    </label>
                    <input
                      id={`field-work-items-${workIndex}-thumbnail`}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      class="sr-only"
                      disabled={thumbBusyId === activeWork.id}
                      onChange={(event) => {
                        const input = event.currentTarget as HTMLInputElement;
                        void onThumbnailFile(activeWork.id, input.files?.[0]);
                        input.value = "";
                      }}
                    />
                    {activeWork.thumbnailUrl && (
                      <button
                        type="button"
                        class="btn btn--ghost btn--sm"
                        onClick={() => updateWorkById(activeWork.id, { thumbnailUrl: undefined })}
                      >
                        Remove thumbnail
                      </button>
                    )}
                  </div>
                  {activeWork.thumbnailUrl && (
                    <div class="field" style="margin-top:8px">
                      <label for={`field-work-items-${workIndex}-thumbnailUrl`}>Thumbnail URL</label>
                      <input
                        id={`field-work-items-${workIndex}-thumbnailUrl`}
                        value={activeWork.thumbnailUrl}
                        placeholder="https://"
                        aria-invalid={err(`field-work-items-${workIndex}-thumbnailUrl`) ? "true" : undefined}
                        aria-describedby={describedBy(`field-work-items-${workIndex}-thumbnailUrl`, err(`field-work-items-${workIndex}-thumbnailUrl`))}
                        onInput={(e) => updateWorkItem(workIndex, { thumbnailUrl: (e.currentTarget as HTMLInputElement).value })}
                      />
                      <FieldError id={`field-work-items-${workIndex}-thumbnailUrl`} message={err(`field-work-items-${workIndex}-thumbnailUrl`)} />
                    </div>
                  )}
                </div>
                <div class="work-editor" style="margin-top:12px">
                  <p class="eyebrow">Metrics (up to 6)</p>
                  {(activeWork.metrics ?? []).map((metric, m) => {
                    const labelId = `field-work-items-${workIndex}-metrics-${m}-label`;
                    const valueId = `field-work-items-${workIndex}-metrics-${m}-value`;
                    return (
                      <div class="grid grid--2" key={m} style="margin-top:10px">
                        <div class="field">
                          <label for={labelId}>Label</label>
                          <input
                            id={labelId}
                            value={metric.label}
                            maxLength={80}
                            aria-invalid={err(labelId) ? "true" : undefined}
                            aria-describedby={describedBy(labelId, err(labelId))}
                            onInput={(e) => updateWorkMetric(workIndex, m, { label: (e.currentTarget as HTMLInputElement).value })}
                          />
                          <FieldError id={labelId} message={err(labelId)} />
                        </div>
                        <div class="field">
                          <label for={valueId}>Value</label>
                          <div class="row">
                            <input
                              id={valueId}
                              value={metric.value}
                              maxLength={40}
                              aria-invalid={err(valueId) ? "true" : undefined}
                              aria-describedby={describedBy(valueId, err(valueId))}
                              onInput={(e) => updateWorkMetric(workIndex, m, { value: (e.currentTarget as HTMLInputElement).value })}
                            />
                            <button
                              type="button"
                              class="btn--link"
                              aria-label={`Remove metric ${m + 1} from work ${workIndex + 1}`}
                              onClick={() =>
                                updateWorkItem(workIndex, {
                                  metrics: (activeWork.metrics ?? []).filter((_, idx) => idx !== m),
                                })
                              }
                            >
                              Remove
                            </button>
                          </div>
                          <FieldError id={valueId} message={err(valueId)} />
                        </div>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    class="btn btn--secondary btn--sm"
                    style="margin-top:10px"
                    disabled={(activeWork.metrics ?? []).length >= 6}
                    onClick={() =>
                      updateWorkItem(workIndex, {
                        metrics: [...(activeWork.metrics ?? []), { label: "", value: "" }],
                      })
                    }
                  >
                    + Add metric
                  </button>
                </div>
                <div class="work-editor" style="margin-top:12px">
                  <p class="eyebrow">Gallery (up to 8)</p>
                  {(activeWork.gallery ?? []).map((image, g) => {
                    const urlId = `field-work-items-${workIndex}-gallery-${g}-url`;
                    const altId = `field-work-items-${workIndex}-gallery-${g}-alt`;
                    const captionId = `field-work-items-${workIndex}-gallery-${g}-caption`;
                    const rowKey = `${activeWork.id}:${g}`;
                    const galleryBusy = galleryBusyKey === rowKey;
                    const galleryRowError = galleryError?.key === rowKey ? galleryError.message : null;
                    return (
                      <div class="work-editor" key={g} style="margin-top:10px">
                        <div class="row">
                          <label class="btn btn--secondary btn--sm" for={`field-work-items-${workIndex}-gallery-${g}-file`}>
                            {galleryBusy ? "Uploading…" : image.url ? "Replace image" : "Upload image"}
                          </label>
                          <input
                            id={`field-work-items-${workIndex}-gallery-${g}-file`}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            class="sr-only"
                            disabled={galleryBusy}
                            onChange={(event) => {
                              const input = event.currentTarget as HTMLInputElement;
                              void onGalleryFile(workIndex, g, activeWork.id, input.files?.[0]);
                              input.value = "";
                            }}
                          />
                          {image.url && <img src={image.url} alt="" class="thumb-preview" />}
                        </div>
                        {galleryRowError && (
                          <p role="alert" class="err" style="margin-top:6px">{galleryRowError}</p>
                        )}
                        <div class="field" style="margin-top:8px">
                          <label for={urlId}>Image URL</label>
                          <input
                            id={urlId}
                            value={image.url}
                            placeholder="https://"
                            aria-invalid={err(urlId) ? "true" : undefined}
                            aria-describedby={describedBy(urlId, err(urlId))}
                            onInput={(e) => updateWorkGallery(workIndex, g, { url: (e.currentTarget as HTMLInputElement).value })}
                          />
                          <FieldError id={urlId} message={err(urlId)} />
                        </div>
                        <div class="grid grid--2" style="margin-top:8px">
                          <div class="field">
                            <label for={altId}>Alt text (optional)</label>
                            <input
                              id={altId}
                              value={image.alt ?? ""}
                              maxLength={160}
                              aria-invalid={err(altId) ? "true" : undefined}
                              aria-describedby={describedBy(altId, err(altId))}
                              onInput={(e) => updateWorkGallery(workIndex, g, { alt: (e.currentTarget as HTMLInputElement).value })}
                            />
                            <FieldError id={altId} message={err(altId)} />
                          </div>
                          <div class="field">
                            <label for={captionId}>Caption (optional)</label>
                            <input
                              id={captionId}
                              value={image.caption ?? ""}
                              maxLength={200}
                              aria-invalid={err(captionId) ? "true" : undefined}
                              aria-describedby={describedBy(captionId, err(captionId))}
                              onInput={(e) => updateWorkGallery(workIndex, g, { caption: (e.currentTarget as HTMLInputElement).value })}
                            />
                            <FieldError id={captionId} message={err(captionId)} />
                          </div>
                        </div>
                        <button
                          type="button"
                          class="btn--link"
                          style="margin-top:8px"
                          aria-label={`Remove gallery image ${g + 1} from work ${workIndex + 1}`}
                          onClick={() =>
                            updateWorkItem(workIndex, {
                              gallery: (activeWork.gallery ?? []).filter((_, idx) => idx !== g),
                            })
                          }
                        >
                          Remove
                        </button>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    class="btn btn--secondary btn--sm"
                    style="margin-top:10px"
                    disabled={(activeWork.gallery ?? []).length >= 8}
                    onClick={() =>
                      updateWorkItem(workIndex, {
                        gallery: [...(activeWork.gallery ?? []), { url: "", alt: "", caption: "" }],
                      })
                    }
                  >
                    + Add gallery image
                  </button>
                </div>
              </div>
            )}
            {thumbError && (
              <p role="alert" class="err" style="margin-top:10px">{thumbError}</p>
            )}
          </>
        )}

        {activeSection === "services" && (
          <>
            <div class="field">
              <label for="field-services-titleOverride">Section title (optional)</label>
              <input
                id="field-services-titleOverride"
                value={profile.services.titleOverride ?? ""}
                onInput={(e) =>
                  set({ services: { ...profile.services, titleOverride: (e.currentTarget as HTMLInputElement).value } })
                }
              />
            </div>
            <div class="stack" style="margin-top:14px">
              {profile.services.items.map((item, index) => (
                <div class="service-row" key={item.id}>
                  <div class="grid grid--2">
                    <div class="field">
                      <label for={`field-services-items-${index}-name`}>Service {index + 1}</label>
                      <input
                        id={`field-services-items-${index}-name`}
                        value={item.name}
                        onInput={(e) => {
                          const items = profile.services.items.map((row, i) =>
                            i === index ? { ...row, name: (e.currentTarget as HTMLInputElement).value } : row,
                          );
                          set({ services: { ...profile.services, items } });
                        }}
                      />
                    </div>
                    <div class="field">
                      <label for={`field-services-items-${index}-meta`}>Meta (optional)</label>
                      <input
                        id={`field-services-items-${index}-meta`}
                        value={item.meta ?? ""}
                        onInput={(e) => {
                          const items = profile.services.items.map((row, i) =>
                            i === index ? { ...row, meta: (e.currentTarget as HTMLInputElement).value } : row,
                          );
                          set({ services: { ...profile.services, items } });
                        }}
                      />
                    </div>
                  </div>
                  <div class="field" style="margin-top:8px">
                    <label for={`field-services-items-${index}-description`}>Description (optional)</label>
                    <input
                      id={`field-services-items-${index}-description`}
                      value={item.description ?? ""}
                      onInput={(e) => {
                        const items = profile.services.items.map((row, i) =>
                          i === index ? { ...row, description: (e.currentTarget as HTMLInputElement).value } : row,
                        );
                        set({ services: { ...profile.services, items } });
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    class="btn--link"
                    style="margin-top:6px"
                    onClick={() =>
                      set({
                        services: {
                          ...profile.services,
                          items: profile.services.items.filter((_, i) => i !== index),
                        },
                      })
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              style="margin-top:12px"
              disabled={profile.services.items.length >= 6}
              onClick={() => {
                const id = nextId("s", profile.services.items.map((x) => x.id));
                set({
                  services: {
                    ...profile.services,
                    items: [...profile.services.items, { id, name: "" }],
                  },
                });
              }}
            >
              + Add service
            </button>
          </>
        )}

        {activeSection === "credentials" && (
          <>
            <div class="field">
              <label for="field-credentials-titleOverride">Section title (optional)</label>
              <input
                id="field-credentials-titleOverride"
                value={profile.credentials.titleOverride ?? ""}
                onInput={(e) =>
                  set({ credentials: { ...profile.credentials, titleOverride: (e.currentTarget as HTMLInputElement).value } })
                }
              />
            </div>
            <div class="stack" style="margin-top:14px">
              {profile.credentials.items.map((item, index) => (
                <div class="service-row" key={item.id}>
                  <div class="grid grid--2">
                    <div class="field">
                      <label for={`field-credentials-items-${index}-title`}>Title {index + 1}</label>
                      <input
                        id={`field-credentials-items-${index}-title`}
                        value={item.title}
                        onInput={(e) => {
                          const items = profile.credentials.items.map((row, i) =>
                            i === index ? { ...row, title: (e.currentTarget as HTMLInputElement).value } : row,
                          );
                          set({ credentials: { ...profile.credentials, items } });
                        }}
                      />
                    </div>
                    <div class="field">
                      <label for={`field-credentials-items-${index}-organization`}>Organization {index + 1}</label>
                      <input
                        id={`field-credentials-items-${index}-organization`}
                        value={item.organization}
                        onInput={(e) => {
                          const items = profile.credentials.items.map((row, i) =>
                            i === index ? { ...row, organization: (e.currentTarget as HTMLInputElement).value } : row,
                          );
                          set({ credentials: { ...profile.credentials, items } });
                        }}
                      />
                    </div>
                  </div>
                  <div class="field" style="margin-top:8px">
                    <label for={`field-credentials-items-${index}-period`}>Period (optional)</label>
                    <input
                      id={`field-credentials-items-${index}-period`}
                      value={item.period ?? ""}
                      onInput={(e) => {
                        const items = profile.credentials.items.map((row, i) =>
                          i === index ? { ...row, period: (e.currentTarget as HTMLInputElement).value } : row,
                        );
                        set({ credentials: { ...profile.credentials, items } });
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    class="btn--link"
                    style="margin-top:6px"
                    onClick={() =>
                      set({
                        credentials: {
                          ...profile.credentials,
                          items: profile.credentials.items.filter((_, i) => i !== index),
                        },
                      })
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              style="margin-top:12px"
              disabled={profile.credentials.items.length >= 6}
              onClick={() => {
                const id = nextId("c", profile.credentials.items.map((x) => x.id));
                set({
                  credentials: {
                    ...profile.credentials,
                    items: [...profile.credentials.items, { id, title: "", organization: "" }],
                  },
                });
              }}
            >
              + Add credential
            </button>
            <hr class="divider" />
            <p class="eyebrow">Publications (up to 12)</p>
            <div class="stack" style="margin-top:10px">
              {(profile.publications ?? []).map((row, i) => {
                const titleId = `field-publications-${i}-title`;
                const venueId = `field-publications-${i}-venue`;
                const yearId = `field-publications-${i}-year`;
                const doiId = `field-publications-${i}-doi`;
                const urlId = `field-publications-${i}-url`;
                return (
                  <div class="work-editor" key={i}>
                    <div class="field">
                      <label for={titleId}>Title</label>
                      <input
                        id={titleId}
                        maxLength={200}
                        placeholder="Publication title"
                        value={row.title}
                        aria-invalid={err(titleId) ? "true" : undefined}
                        aria-describedby={describedBy(titleId, err(titleId))}
                        onInput={(e) => updatePublication(i, { title: (e.currentTarget as HTMLInputElement).value })}
                      />
                      <FieldError id={titleId} message={err(titleId)} />
                    </div>
                    <div class="grid grid--3" style="margin-top:10px">
                      <div class="field">
                        <label for={venueId}>Venue (optional)</label>
                        <input
                          id={venueId}
                          maxLength={120}
                          value={row.venue ?? ""}
                          aria-invalid={err(venueId) ? "true" : undefined}
                          aria-describedby={describedBy(venueId, err(venueId))}
                          onInput={(e) => updatePublication(i, { venue: (e.currentTarget as HTMLInputElement).value })}
                        />
                        <FieldError id={venueId} message={err(venueId)} />
                      </div>
                      <div class="field">
                        <label for={yearId}>Year (optional)</label>
                        <input
                          id={yearId}
                          maxLength={20}
                          placeholder="e.g. 2025"
                          value={row.year ?? ""}
                          aria-invalid={err(yearId) ? "true" : undefined}
                          aria-describedby={describedBy(yearId, err(yearId))}
                          onInput={(e) => updatePublication(i, { year: (e.currentTarget as HTMLInputElement).value })}
                        />
                        <FieldError id={yearId} message={err(yearId)} />
                      </div>
                      <div class="field">
                        <label for={doiId}>DOI (optional)</label>
                        <input
                          id={doiId}
                          maxLength={120}
                          placeholder="e.g. 10.1000/xyz"
                          value={row.doi ?? ""}
                          aria-invalid={err(doiId) ? "true" : undefined}
                          aria-describedby={describedBy(doiId, err(doiId))}
                          onInput={(e) => updatePublication(i, { doi: (e.currentTarget as HTMLInputElement).value })}
                        />
                        <FieldError id={doiId} message={err(doiId)} />
                      </div>
                    </div>
                    <div class="field" style="margin-top:10px">
                      <label for={urlId}>URL (optional)</label>
                      <input
                        id={urlId}
                        placeholder="https://"
                        value={row.url ?? ""}
                        aria-invalid={err(urlId) ? "true" : undefined}
                        aria-describedby={describedBy(urlId, err(urlId))}
                        onInput={(e) => updatePublication(i, { url: (e.currentTarget as HTMLInputElement).value })}
                      />
                      <FieldError id={urlId} message={err(urlId)} />
                    </div>
                    <button
                      type="button"
                      class="btn--link"
                      style="margin-top:8px"
                      aria-label={`Remove publication ${i + 1}`}
                      onClick={() =>
                        set({ publications: (profile.publications ?? []).filter((_, idx) => idx !== i) })
                      }
                    >
                      Remove publication
                    </button>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              style="margin-top:10px"
              disabled={(profile.publications ?? []).length >= 12}
              onClick={() =>
                set({
                  publications: [
                    ...(profile.publications ?? []),
                    { title: "", venue: "", year: "", doi: "", url: "" },
                  ],
                })
              }
            >
              + Add publication
            </button>
            <hr class="divider" />
            <p class="eyebrow">FAQ (up to 8)</p>
            <div class="stack" style="margin-top:10px">
              {(profile.faq ?? []).map((row, i) => {
                const questionId = `field-faq-${i}-question`;
                const answerId = `field-faq-${i}-answer`;
                return (
                  <div class="work-editor" key={i}>
                    <div class="field">
                      <label for={questionId}>Question</label>
                      <input
                        id={questionId}
                        maxLength={200}
                        placeholder="e.g. How do I book a consultation?"
                        value={row.question}
                        aria-invalid={err(questionId) ? "true" : undefined}
                        aria-describedby={describedBy(questionId, err(questionId))}
                        onInput={(e) => updateFaq(i, { question: (e.currentTarget as HTMLInputElement).value })}
                      />
                      <FieldError id={questionId} message={err(questionId)} />
                    </div>
                    <div class="field" style="margin-top:10px">
                      <label for={answerId}>Answer</label>
                      <textarea
                        id={answerId}
                        rows={2}
                        maxLength={800}
                        value={row.answer}
                        aria-invalid={err(answerId) ? "true" : undefined}
                        aria-describedby={describedBy(answerId, err(answerId))}
                        onInput={(e) => updateFaq(i, { answer: (e.currentTarget as HTMLTextAreaElement).value })}
                      />
                      <FieldError id={answerId} message={err(answerId)} />
                    </div>
                    <button
                      type="button"
                      class="btn--link"
                      style="margin-top:8px"
                      aria-label={`Remove FAQ ${i + 1}`}
                      onClick={() => set({ faq: (profile.faq ?? []).filter((_, idx) => idx !== i) })}
                    >
                      Remove FAQ
                    </button>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              style="margin-top:10px"
              disabled={(profile.faq ?? []).length >= 8}
              onClick={() => set({ faq: [...(profile.faq ?? []), { question: "", answer: "" }] })}
            >
              + Add FAQ
            </button>
          </>
        )}

        {activeSection === "contact" && (
          <>
            <div class="field">
              <label for="field-contact-ctaHeading">CTA heading (optional)</label>
              <input
                id="field-contact-ctaHeading"
                value={profile.contact.ctaHeading ?? ""}
                onInput={(e) =>
                  set({ contact: { ...profile.contact, ctaHeading: (e.currentTarget as HTMLInputElement).value } })
                }
              />
            </div>
            <div class="grid grid--3" style="margin-top:14px">
              <div class="field">
                <label for="field-contact-primaryAction-type">Main contact button</label>
                <select
                  id="field-contact-primaryAction-type"
                  value={profile.contact.primaryAction.type}
                  onChange={(e) =>
                    updatePrimaryAction({
                      type: (e.currentTarget as HTMLSelectElement).value as PortfolioProfile["contact"]["primaryAction"]["type"],
                    })
                  }
                >
                  {ACTION_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
              <div class="field">
                <label for="field-contact-primaryAction-label">Button label</label>
                <input
                  id="field-contact-primaryAction-label"
                  value={profile.contact.primaryAction.label}
                  aria-invalid={err("field-contact-primaryAction-label") ? "true" : undefined}
                  aria-describedby={describedBy("field-contact-primaryAction-label", err("field-contact-primaryAction-label"))}
                  onInput={(e) => updatePrimaryAction({ label: (e.currentTarget as HTMLInputElement).value })}
                />
              </div>
              <div class="field">
                <label for="field-contact-primaryAction-value">Destination</label>
                <input
                  id="field-contact-primaryAction-value"
                  value={profile.contact.primaryAction.value}
                  aria-invalid={err("field-contact-primaryAction-value") ? "true" : undefined}
                  aria-describedby={describedBy("field-contact-primaryAction-value", err("field-contact-primaryAction-value"))}
                  onInput={(e) => updatePrimaryAction({ value: (e.currentTarget as HTMLInputElement).value })}
                />
                <FieldError id="field-contact-primaryAction-value" message={err("field-contact-primaryAction-value")} />
              </div>
            </div>
            <hr class="divider" />
            <p class="eyebrow">Links</p>
            <div class="stack" style="margin-top:8px">
              {profile.contact.links.map((link, index) => (
                <div class="grid grid--3" key={link.id}>
                  <div class="field">
                    <label for={`field-contact-links-${index}-platform`}>Platform</label>
                    <select
                      id={`field-contact-links-${index}-platform`}
                      value={link.platform}
                      onChange={(e) => {
                        const links = profile.contact.links.map((row, i) =>
                          i === index
                            ? { ...row, platform: (e.currentTarget as HTMLSelectElement).value as typeof row.platform }
                            : row,
                        );
                        set({ contact: { ...profile.contact, links } });
                      }}
                    >
                      {CONTACT_PLATFORMS.map((platform) => (
                        <option key={platform} value={platform}>{platform}</option>
                      ))}
                    </select>
                  </div>
                  <div class="field">
                    <label for={`field-contact-links-${index}-label`}>Label (optional)</label>
                    <input
                      id={`field-contact-links-${index}-label`}
                      value={link.label ?? ""}
                      onInput={(e) => {
                        const links = profile.contact.links.map((row, i) =>
                          i === index ? { ...row, label: (e.currentTarget as HTMLInputElement).value } : row,
                        );
                        set({ contact: { ...profile.contact, links } });
                      }}
                    />
                  </div>
                  <div class="field">
                    <label for={`field-contact-links-${index}-url`}>URL (https://)</label>
                    <div class="row">
                      <input
                        id={`field-contact-links-${index}-url`}
                        value={link.url}
                        placeholder="https://"
                        aria-invalid={err(`field-contact-links-${index}-url`) ? "true" : undefined}
                        aria-describedby={describedBy(`field-contact-links-${index}-url`, err(`field-contact-links-${index}-url`))}
                        onInput={(e) => {
                          const links = profile.contact.links.map((row, i) =>
                            i === index ? { ...row, url: (e.currentTarget as HTMLInputElement).value } : row,
                          );
                          set({ contact: { ...profile.contact, links } });
                        }}
                      />
                      <button
                        type="button"
                        class="btn--link"
                        onClick={() =>
                          set({
                            contact: {
                              ...profile.contact,
                              links: profile.contact.links.filter((_, i) => i !== index),
                            },
                          })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              style="margin-top:10px"
              disabled={profile.contact.links.length >= 6}
              onClick={() => {
                const id = nextId("l", profile.contact.links.map((x) => x.id));
                set({
                  contact: {
                    ...profile.contact,
                    links: [...profile.contact.links, { id, platform: "website", url: "" }],
                  },
                });
              }}
            >
              + Add link
            </button>
            <hr class="divider" />
            <p class="eyebrow">Inquiry form</p>
            <label class="row small" style="margin-top:8px">
              <input
                type="checkbox"
                checked={profile.inquiry?.enabled ?? false}
                onChange={(e) => updateInquiry({ enabled: (e.currentTarget as HTMLInputElement).checked })}
              />
              Enable inquiry form
            </label>
            <div class="grid grid--2" style="margin-top:10px">
              <div class="field">
                <label for="field-inquiry-heading">Heading (optional)</label>
                <input
                  id="field-inquiry-heading"
                  value={profile.inquiry?.heading ?? ""}
                  onInput={(e) => updateInquiry({ heading: (e.currentTarget as HTMLInputElement).value })}
                />
              </div>
              <div class="field">
                <label for="field-inquiry-successMessage">Success message (optional)</label>
                <input
                  id="field-inquiry-successMessage"
                  value={profile.inquiry?.successMessage ?? ""}
                  onInput={(e) => updateInquiry({ successMessage: (e.currentTarget as HTMLInputElement).value })}
                />
              </div>
            </div>
            <div class="field" style="margin-top:12px">
              <label for="field-inquiry-intro">Intro (optional)</label>
              <textarea
                id="field-inquiry-intro"
                rows={2}
                value={profile.inquiry?.intro ?? ""}
                onInput={(e) => updateInquiry({ intro: (e.currentTarget as HTMLTextAreaElement).value })}
              />
            </div>
            <div class="row" style="margin-top:10px">
              <label class="row small">
                <input
                  type="checkbox"
                  checked={profile.inquiry?.allowPhone ?? false}
                  onChange={(e) => updateInquiry({ allowPhone: (e.currentTarget as HTMLInputElement).checked })}
                />
                Ask for phone number (optional)
              </label>
              <label class="row small">
                <input
                  type="checkbox"
                  checked={profile.inquiry?.allowOrganisation ?? false}
                  onChange={(e) => updateInquiry({ allowOrganisation: (e.currentTarget as HTMLInputElement).checked })}
                />
                Ask for organisation (optional)
              </label>
            </div>
            <div class="field" style="margin-top:12px">
              <label>Topics</label>
              {(profile.inquiry?.topics ?? []).map((topic, index) => (
                <div class="row" key={index} style="margin-top:6px">
                  <input
                    id={`field-inquiry-topics-${index}`}
                    value={topic}
                    onInput={(e) => {
                      const topics = [...(profile.inquiry?.topics ?? [])];
                      topics[index] = (e.currentTarget as HTMLInputElement).value;
                      updateInquiry({ topics });
                    }}
                  />
                  <button
                    type="button"
                    class="btn--link"
                    onClick={() =>
                      updateInquiry({ topics: (profile.inquiry?.topics ?? []).filter((_, i) => i !== index) })
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                class="btn btn--secondary btn--sm"
                style="margin-top:8px"
                disabled={(profile.inquiry?.topics?.length ?? 0) >= 8}
                onClick={() => updateInquiry({ topics: [...(profile.inquiry?.topics ?? []), ""] })}
              >
                Add topic
              </button>
            </div>
          </>
        )}
      </section>

      <section class="card card--pad" aria-labelledby="badge-h">
        <div class="card__head">
          <div>
            <p class="eyebrow">Footer</p>
            <h2 id="badge-h" style="margin-top:5px">Footer badge</h2>
          </div>
          <span class="chip chip--pro">Pro</span>
        </div>
        <label class="row small">
          <input
            type="checkbox"
            checked={plan === "pro" ? !profile.theme.hideFooterBadge : true}
            disabled={plan === "free"}
            onChange={(e) =>
              set({
                theme: {
                  ...profile.theme,
                  hideFooterBadge: !(e.currentTarget as HTMLInputElement).checked,
                },
              })
            }
          />
          Show Monogram badge
        </label>
        {plan === "free" && (
          <div class="notice notice--pro" style="margin-top:10px">
            <div>
              <p>
                <b>Hiding the footer badge is a Pro feature.</b> Your badge stays visible on Free.
              </p>
              {onSeePro && (
                <div class="actions">
                  <button type="button" class="btn btn--secondary btn--sm" onClick={onSeePro}>
                    See Pro themes
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default EditorForm;
