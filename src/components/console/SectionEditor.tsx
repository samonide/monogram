import { useState } from "preact/hooks";
import {
  compressAvatarToWebp,
  compressThumbnailToWebp,
} from "../../lib/media/client-webp";
import { CURATED_ACCENT_COLORS } from "../../lib/presets/roles";
import {
  FREE_WORK_ITEM_LIMIT,
  PRO_WORK_ITEM_LIMIT,
  type Plan,
  type PortfolioSchemaV1 as PortfolioProfile,
} from "../../lib/schema/portfolio";
import {
  EDITOR_SECTIONS,
  type EditorSection,
} from "./portfolio-draft";

export interface SectionEditorProps {
  profile: PortfolioProfile;
  plan: Plan;
  onChange: (next: PortfolioProfile) => void;
  activeSection?: EditorSection;
  fieldErrors?: Record<string, string>;
  /** Injectable uploader (tests); defaults to the R2 presigned flow. */
  uploadWebp?: (
    blob: Blob,
    kind: "avatar" | "project",
    itemId?: string,
  ) => Promise<string>;
}

interface PresignedUploadResponse {
  uploadUrl?: unknown;
  publicUrl?: unknown;
  requiredHeaders?: unknown;
  error?: unknown;
}

/**
 * Direct-to-R2 upload: ask `POST /api/media/upload-url` for a 60s
 * presigned PUT, then PUT the compressed WebP bytes straight to R2
 * with the required headers. Resolves the public CDN URL.
 */
export async function uploadCompressedWebp(
  blob: Blob,
  kind: "avatar" | "project",
  itemId?: string,
): Promise<string> {
  const res = await fetch("/api/media/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind,
      ...(itemId ? { itemId } : {}),
      contentType: "image/webp",
      sizeBytes: blob.size,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as PresignedUploadResponse;
  if (!res.ok || typeof body.uploadUrl !== "string" || typeof body.publicUrl !== "string") {
    throw new Error(
      typeof body.error === "string" ? body.error : "Could not start the photo upload.",
    );
  }
  const headers: Record<string, string> = {};
  if (body.requiredHeaders && typeof body.requiredHeaders === "object") {
    for (const [name, value] of Object.entries(body.requiredHeaders as Record<string, unknown>)) {
      if (typeof value === "string") headers[name] = value;
    }
  }
  const put = await fetch(body.uploadUrl, { method: "PUT", headers, body: blob });
  if (!put.ok) throw new Error("Photo upload failed — please try again.");
  return body.publicUrl;
}

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900";
const inputCls = `min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none ${focusRing}`;
const labelCls = "block text-xs font-semibold tracking-wide text-slate-500 uppercase";
const sectionCls = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
const secondaryBtnCls = `min-h-[44px] rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 ${focusRing}`;
const smallBtnCls = `min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 ${focusRing}`;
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

function newId(prefix: string, existing: string[]): string {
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
    <p id={`${id}-error`} role="alert" class="mt-1 text-sm text-red-600">
      {message}
    </p>
  );
}

function describedBy(id: string, message?: string): string | undefined {
  return message ? `${id}-error` : undefined;
}

export function SectionEditor({
  profile,
  plan,
  onChange,
  activeSection = "identity",
  fieldErrors = {},
  uploadWebp,
}: SectionEditorProps) {
  const workLimit = plan === "pro" ? PRO_WORK_ITEM_LIMIT : FREE_WORK_ITEM_LIMIT;
  const set = (patch: Partial<PortfolioProfile>) => onChange({ ...profile, ...patch });
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [thumbBusyId, setThumbBusyId] = useState<string | null>(null);
  const [thumbError, setThumbError] = useState<string | null>(null);
  const doUpload = uploadWebp ?? uploadCompressedWebp;

  const sectionLabel =
    EDITOR_SECTIONS.find((section) => section.id === activeSection)?.label ?? "Identity";
  const enabled =
    activeSection === "identity" || activeSection === "contact"
      ? null
      : (profile[activeSection] as { enabled: boolean }).enabled;

  const setEnabled = (nextEnabled: boolean) => {
    if (activeSection === "identity" || activeSection === "contact") return;
    set({
      [activeSection]: { ...(profile[activeSection] as object), enabled: nextEnabled },
    } as Partial<PortfolioProfile>);
  };

  const onAvatarFile = async (file: File | undefined) => {
    if (!file) return;
    setAvatarBusy(true);
    setAvatarError(null);
    try {
      const compressed = await compressAvatarToWebp(file, { size: 400, quality: 0.85 });
      const publicUrl = await doUpload(compressed.blob, "avatar");
      set({
        identity: {
          ...profile.identity,
          avatar: { ...profile.identity.avatar, mode: "image", imageUrl: publicUrl },
        },
      });
    } catch (error) {
      setAvatarError(error instanceof Error ? error.message : "Could not upload that photo.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const useMonogramBadge = () => {
    const { imageUrl: _omitted, ...avatarRest } = profile.identity.avatar;
    set({ identity: { ...profile.identity, avatar: { ...avatarRest, mode: "monogram" } } });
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
      const publicUrl = await doUpload(compressed.blob, "project", itemId);
      updateWorkById(itemId, { thumbnailUrl: publicUrl });
    } catch (error) {
      setThumbError(error instanceof Error ? error.message : "Could not upload that thumbnail.");
    } finally {
      setThumbBusyId(null);
    }
  };

  const updateWork = (
    index: number,
    patch: Partial<PortfolioProfile["work"]["items"][number]>,
  ) => {
    const items = profile.work.items.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    set({ work: { ...profile.work, items } });
  };
  const updateService = (
    index: number,
    patch: Partial<PortfolioProfile["services"]["items"][number]>,
  ) => {
    const items = profile.services.items.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    set({ services: { ...profile.services, items } });
  };
  const updateCredential = (
    index: number,
    patch: Partial<PortfolioProfile["credentials"]["items"][number]>,
  ) => {
    const items = profile.credentials.items.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    set({ credentials: { ...profile.credentials, items } });
  };
  const updateLink = (
    index: number,
    patch: Partial<PortfolioProfile["contact"]["links"][number]>,
  ) => {
    const links = profile.contact.links.map((link, idx) =>
      idx === index ? { ...link, ...patch } : link,
    );
    set({ contact: { ...profile.contact, links } });
  };

  const identityError = (field: string) => fieldErrors[`field-identity-${field}`];

  return (
    <section class={sectionCls} aria-label={sectionLabel}>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-lg font-bold text-slate-900">
          {sectionLabel}
          {activeSection === "highlights" && (
            <span class="text-sm font-normal text-slate-400"> (up to 4)</span>
          )}
          {activeSection === "work" && (
            <span class="text-sm font-normal text-slate-400">
              {" "}(up to {workLimit} on {plan})
            </span>
          )}
          {(activeSection === "services" || activeSection === "credentials") && (
            <span class="text-sm font-normal text-slate-400"> (up to 6)</span>
          )}
        </h2>
        {enabled !== null && (
          <SectionEnabledToggle
            label={activeSection}
            enabled={enabled}
            onToggle={setEnabled}
          />
        )}
      </div>

      {activeSection === "identity" && (
        <div class="mt-4 space-y-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class={labelCls} for="field-identity-fullName">Full name</label>
              <input
                id="field-identity-fullName"
                class={inputCls}
                value={profile.identity.fullName}
                aria-invalid={Boolean(identityError("fullName"))}
                aria-describedby={describedBy("field-identity-fullName", identityError("fullName"))}
                onInput={(e) =>
                  set({ identity: { ...profile.identity, fullName: (e.target as HTMLInputElement).value } })
                }
              />
              <FieldError id="field-identity-fullName" message={identityError("fullName")} />
            </div>
            <div>
              <label class={labelCls} for="field-identity-headline">Headline</label>
              <input
                id="field-identity-headline"
                class={inputCls}
                value={profile.identity.headline}
                aria-invalid={Boolean(identityError("headline"))}
                aria-describedby={describedBy("field-identity-headline", identityError("headline"))}
                onInput={(e) =>
                  set({ identity: { ...profile.identity, headline: (e.target as HTMLInputElement).value } })
                }
              />
              <FieldError id="field-identity-headline" message={identityError("headline")} />
            </div>
            <div>
              <label class={labelCls} for="field-identity-location">Location</label>
              <input
                id="field-identity-location"
                class={inputCls}
                value={profile.identity.location ?? ""}
                placeholder="City, Country"
                aria-invalid={Boolean(identityError("location"))}
                aria-describedby={describedBy("field-identity-location", identityError("location"))}
                onInput={(e) =>
                  set({ identity: { ...profile.identity, location: (e.target as HTMLInputElement).value } })
                }
              />
              <FieldError id="field-identity-location" message={identityError("location")} />
            </div>
            <div>
              <label class={labelCls} for="field-identity-avatar-initials">Monogram initials</label>
              <input
                id="field-identity-avatar-initials"
                class={inputCls}
                maxLength={3}
                value={profile.identity.avatar.initials}
                aria-invalid={Boolean(identityError("avatar-initials"))}
                aria-describedby={describedBy("field-identity-avatar-initials", identityError("avatar-initials"))}
                onInput={(e) =>
                  set({
                    identity: {
                      ...profile.identity,
                      avatar: {
                        ...profile.identity.avatar,
                        initials: ((e.target as HTMLInputElement).value || "").toUpperCase(),
                      },
                    },
                  })
                }
              />
              <FieldError id="field-identity-avatar-initials" message={identityError("avatar-initials")} />
            </div>
          </div>

          <div>
            <span class={labelCls}>Accent color</span>
            <div class="mt-2 flex flex-wrap gap-2" role="group" aria-label="Accent color">
              {CURATED_ACCENT_COLORS.map((color) => {
                const selected = profile.identity.avatar.accentColor.toLowerCase() === color.toLowerCase();
                return (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Accent color ${color}`}
                    aria-pressed={selected}
                    title={color}
                    onClick={() =>
                      set({
                        identity: {
                          ...profile.identity,
                          avatar: { ...profile.identity.avatar, accentColor: color },
                        },
                        theme: { ...profile.theme, accentColor: color },
                      })
                    }
                    class={`h-9 w-9 rounded-full border-2 ${selected ? "border-slate-900" : "border-white shadow"} ${focusRing}`}
                    style={{ backgroundColor: color }}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <span class={labelCls}>Profile photo</span>
            {profile.identity.avatar.mode === "image" && profile.identity.avatar.imageUrl ? (
              <div class="mt-2 flex flex-wrap items-center gap-3">
                <img
                  src={profile.identity.avatar.imageUrl}
                  alt="Profile photo preview"
                  class="h-20 w-20 rounded-full object-cover"
                />
                <label class={`cursor-pointer ${secondaryBtnCls} inline-flex items-center`}>
                  {avatarBusy ? "Uploading…" : "Replace photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    class="sr-only"
                    aria-label="Replace profile photo"
                    disabled={avatarBusy}
                    onChange={(e) => {
                      const input = e.target as HTMLInputElement;
                      void onAvatarFile(input.files?.[0]);
                      input.value = "";
                    }}
                  />
                </label>
                <button type="button" class={secondaryBtnCls} onClick={useMonogramBadge}>
                  Use monogram badge
                </button>
              </div>
            ) : (
              <label class={`mt-2 inline-flex cursor-pointer items-center ${secondaryBtnCls}`}>
                {avatarBusy ? "Uploading…" : "Upload photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  class="sr-only"
                  aria-label="Upload profile photo"
                  disabled={avatarBusy}
                  onChange={(e) => {
                    const input = e.target as HTMLInputElement;
                    void onAvatarFile(input.files?.[0]);
                    input.value = "";
                  }}
                />
              </label>
            )}
            <p class="mt-1 text-xs text-slate-500">
              JPEG, PNG, or WebP under 5 MB — compressed and uploaded directly to your media storage.
            </p>
            {avatarError && (
              <p role="alert" class="mt-2 text-sm text-red-600">{avatarError}</p>
            )}
            <FieldError
              id="field-identity-avatar-imageUrl"
              message={fieldErrors["field-identity-avatar-imageUrl"]}
            />
          </div>
        </div>
      )}

      {activeSection === "about" && (
        <div class="mt-4">
          <label class={labelCls} for="field-about-bio">Bio</label>
          <textarea
            id="field-about-bio"
            class={inputCls}
            rows={6}
            maxLength={1200}
            value={profile.about.bio}
            aria-invalid={Boolean(fieldErrors["field-about-bio"])}
            aria-describedby={describedBy("field-about-bio", fieldErrors["field-about-bio"])}
            onInput={(e) =>
              set({ about: { ...profile.about, bio: (e.target as HTMLTextAreaElement).value } })
            }
          />
          <FieldError id="field-about-bio" message={fieldErrors["field-about-bio"]} />
        </div>
      )}

      {activeSection === "highlights" && (
        <>
          <div class="mt-4 space-y-3">
            {profile.highlights.items.map((item, i) => {
              const labelId = `field-highlights-items-${i}-label`;
              const valueId = `field-highlights-items-${i}-value`;
              return (
                <div key={item.id} class="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_1fr_auto]">
                  <div>
                    <label class={labelCls} for={labelId}>Label</label>
                    <input
                      id={labelId}
                      class={inputCls}
                      placeholder="e.g. Years in Practice"
                      value={item.label}
                      aria-invalid={Boolean(fieldErrors[labelId])}
                      aria-describedby={describedBy(labelId, fieldErrors[labelId])}
                      onInput={(e) => {
                        const items = profile.highlights.items.map((it, idx) =>
                          idx === i ? { ...it, label: (e.target as HTMLInputElement).value } : it,
                        );
                        set({ highlights: { ...profile.highlights, items } });
                      }}
                    />
                    <FieldError id={labelId} message={fieldErrors[labelId]} />
                  </div>
                  <div>
                    <label class={labelCls} for={valueId}>Value</label>
                    <input
                      id={valueId}
                      class={inputCls}
                      placeholder="e.g. 12+"
                      value={item.value}
                      aria-invalid={Boolean(fieldErrors[valueId])}
                      aria-describedby={describedBy(valueId, fieldErrors[valueId])}
                      onInput={(e) => {
                        const items = profile.highlights.items.map((it, idx) =>
                          idx === i ? { ...it, value: (e.target as HTMLInputElement).value } : it,
                        );
                        set({ highlights: { ...profile.highlights, items } });
                      }}
                    />
                    <FieldError id={valueId} message={fieldErrors[valueId]} />
                  </div>
                  <div class="flex items-end">
                    <button
                      type="button"
                      class={smallBtnCls}
                      aria-label={`Remove highlight ${i + 1}`}
                      onClick={() =>
                        set({
                          highlights: {
                            ...profile.highlights,
                            items: profile.highlights.items.filter((_, idx) => idx !== i),
                          },
                        })
                      }
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <AddButton
            disabled={profile.highlights.items.length >= 4}
            label="Add highlight"
            onAdd={() =>
              set({
                highlights: {
                  ...profile.highlights,
                  items: [
                    ...profile.highlights.items,
                    { id: newId("h", profile.highlights.items.map((x) => x.id)), label: "", value: "" },
                  ],
                },
              })
            }
          />
        </>
      )}

      {activeSection === "work" && (
        <>
          <div class="mt-4 space-y-4">
            {profile.work.items.map((item, i) => {
              const titleId = `field-work-items-${i}-title`;
              const subtitleId = `field-work-items-${i}-subtitle`;
              const tagId = `field-work-items-${i}-tag`;
              const descriptionId = `field-work-items-${i}-description`;
              const urlId = `field-work-items-${i}-url`;
              return (
                <div key={item.id} class="space-y-3 rounded-xl border border-slate-200 p-3">
                  <div>
                    <label class={labelCls} for={titleId}>Title</label>
                    <input
                      id={titleId}
                      class={inputCls}
                      placeholder="Title"
                      value={item.title}
                      aria-invalid={Boolean(fieldErrors[titleId])}
                      aria-describedby={describedBy(titleId, fieldErrors[titleId])}
                      onInput={(e) => updateWork(i, { title: (e.target as HTMLInputElement).value })}
                    />
                    <FieldError id={titleId} message={fieldErrors[titleId]} />
                  </div>
                  <div class="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label class={labelCls} for={subtitleId}>Subtitle / role / year (optional)</label>
                      <input
                        id={subtitleId}
                        class={inputCls}
                        placeholder="e.g. Case Study · 2025"
                        value={item.subtitle ?? ""}
                        aria-invalid={Boolean(fieldErrors[subtitleId])}
                        aria-describedby={describedBy(subtitleId, fieldErrors[subtitleId])}
                        onInput={(e) => updateWork(i, { subtitle: (e.target as HTMLInputElement).value })}
                      />
                      <FieldError id={subtitleId} message={fieldErrors[subtitleId]} />
                    </div>
                    <div>
                      <label class={labelCls} for={tagId}>Tag (optional)</label>
                      <input
                        id={tagId}
                        class={inputCls}
                        placeholder="Tag"
                        value={item.tag ?? ""}
                        aria-invalid={Boolean(fieldErrors[tagId])}
                        aria-describedby={describedBy(tagId, fieldErrors[tagId])}
                        onInput={(e) => updateWork(i, { tag: (e.target as HTMLInputElement).value })}
                      />
                      <FieldError id={tagId} message={fieldErrors[tagId]} />
                    </div>
                  </div>
                  <div>
                    <label class={labelCls} for={descriptionId}>Description</label>
                    <textarea
                      id={descriptionId}
                      class={inputCls}
                      placeholder="Description"
                      rows={2}
                      value={item.description}
                      aria-invalid={Boolean(fieldErrors[descriptionId])}
                      aria-describedby={describedBy(descriptionId, fieldErrors[descriptionId])}
                      onInput={(e) => updateWork(i, { description: (e.target as HTMLTextAreaElement).value })}
                    />
                    <FieldError id={descriptionId} message={fieldErrors[descriptionId]} />
                  </div>
                  <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div class="min-w-0 flex-1">
                      <label class={labelCls} for={urlId}>Link URL (optional)</label>
                      <input
                        id={urlId}
                        class={inputCls}
                        placeholder="https://…"
                        value={item.url ?? ""}
                        aria-invalid={Boolean(fieldErrors[urlId])}
                        aria-describedby={describedBy(urlId, fieldErrors[urlId])}
                        onInput={(e) => updateWork(i, { url: (e.target as HTMLInputElement).value })}
                      />
                      <FieldError id={urlId} message={fieldErrors[urlId]} />
                    </div>
                    <button
                      type="button"
                      class={smallBtnCls}
                      aria-label={`Remove work ${i + 1}`}
                      onClick={() =>
                        set({
                          work: {
                            ...profile.work,
                            items: profile.work.items.filter((_, idx) => idx !== i),
                          },
                        })
                      }
                    >
                      Remove
                    </button>
                  </div>
                  <div class="flex flex-wrap items-center gap-3">
                    {item.thumbnailUrl ? (
                      <>
                        <img
                          src={item.thumbnailUrl}
                          alt={`Thumbnail preview for work ${i + 1}`}
                          class="h-16 w-24 rounded-lg object-cover"
                        />
                        <label class={`inline-flex cursor-pointer items-center ${smallBtnCls}`}>
                          {thumbBusyId === item.id ? "Uploading…" : "Replace thumbnail"}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            class="sr-only"
                            aria-label={`Replace thumbnail for work ${i + 1}`}
                            disabled={thumbBusyId === item.id}
                            onChange={(e) => {
                              const input = e.target as HTMLInputElement;
                              void onThumbnailFile(item.id, input.files?.[0]);
                              input.value = "";
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          class={smallBtnCls}
                          onClick={() => updateWorkById(item.id, { thumbnailUrl: undefined })}
                        >
                          Remove thumbnail
                        </button>
                      </>
                    ) : (
                      <label class={`inline-flex cursor-pointer items-center ${smallBtnCls}`}>
                        {thumbBusyId === item.id ? "Uploading…" : "Upload thumbnail"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          class="sr-only"
                          aria-label={`Upload thumbnail for work ${i + 1}`}
                          disabled={thumbBusyId === item.id}
                          onChange={(e) => {
                            const input = e.target as HTMLInputElement;
                            void onThumbnailFile(item.id, input.files?.[0]);
                            input.value = "";
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {thumbError && (
            <p role="alert" class="mt-3 text-sm text-red-600">{thumbError}</p>
          )}
          <AddButton
            disabled={profile.work.items.length >= workLimit}
            label={profile.work.items.length >= workLimit ? `Work limit reached (${workLimit})` : "Add work item"}
            onAdd={() =>
              set({
                work: {
                  ...profile.work,
                  items: [
                    ...profile.work.items,
                    {
                      id: newId("w", profile.work.items.map((x) => x.id)),
                      title: "",
                      description: "",
                    },
                  ],
                },
              })
            }
          />
        </>
      )}

      {activeSection === "services" && (
        <>
          <div class="mt-4 space-y-3">
            {profile.services.items.map((item, i) => {
              const nameId = `field-services-items-${i}-name`;
              const descriptionId = `field-services-items-${i}-description`;
              const metaId = `field-services-items-${i}-meta`;
              return (
                <div key={item.id} class="space-y-3 rounded-xl border border-slate-200 p-3">
                  <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div class="min-w-0 flex-1">
                      <label class={labelCls} for={nameId}>Service name</label>
                      <input
                        id={nameId}
                        class={inputCls}
                        placeholder="Service name"
                        value={item.name}
                        aria-invalid={Boolean(fieldErrors[nameId])}
                        aria-describedby={describedBy(nameId, fieldErrors[nameId])}
                        onInput={(e) => updateService(i, { name: (e.target as HTMLInputElement).value })}
                      />
                      <FieldError id={nameId} message={fieldErrors[nameId]} />
                    </div>
                    <button
                      type="button"
                      class={smallBtnCls}
                      aria-label={`Remove service ${i + 1}`}
                      onClick={() =>
                        set({
                          services: {
                            ...profile.services,
                            items: profile.services.items.filter((_, idx) => idx !== i),
                          },
                        })
                      }
                    >
                      Remove
                    </button>
                  </div>
                  <div>
                    <label class={labelCls} for={descriptionId}>Description (optional)</label>
                    <input
                      id={descriptionId}
                      class={inputCls}
                      placeholder="Description"
                      value={item.description ?? ""}
                      aria-invalid={Boolean(fieldErrors[descriptionId])}
                      aria-describedby={describedBy(descriptionId, fieldErrors[descriptionId])}
                      onInput={(e) => updateService(i, { description: (e.target as HTMLInputElement).value })}
                    />
                    <FieldError id={descriptionId} message={fieldErrors[descriptionId]} />
                  </div>
                  <div>
                    <label class={labelCls} for={metaId}>Meta (optional)</label>
                    <input
                      id={metaId}
                      class={inputCls}
                      placeholder="e.g. In-person & Telehealth"
                      value={item.meta ?? ""}
                      aria-invalid={Boolean(fieldErrors[metaId])}
                      aria-describedby={describedBy(metaId, fieldErrors[metaId])}
                      onInput={(e) => updateService(i, { meta: (e.target as HTMLInputElement).value })}
                    />
                    <FieldError id={metaId} message={fieldErrors[metaId]} />
                  </div>
                </div>
              );
            })}
          </div>
          <AddButton
            disabled={profile.services.items.length >= 6}
            label="Add service"
            onAdd={() =>
              set({
                services: {
                  ...profile.services,
                  items: [
                    ...profile.services.items,
                    { id: newId("s", profile.services.items.map((x) => x.id)), name: "" },
                  ],
                },
              })
            }
          />
        </>
      )}

      {activeSection === "credentials" && (
        <>
          <div class="mt-4 space-y-3">
            {profile.credentials.items.map((item, i) => {
              const titleId = `field-credentials-items-${i}-title`;
              const organizationId = `field-credentials-items-${i}-organization`;
              const periodId = `field-credentials-items-${i}-period`;
              return (
                <div key={item.id} class="space-y-3 rounded-xl border border-slate-200 p-3">
                  <div class="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label class={labelCls} for={titleId}>Title</label>
                      <input
                        id={titleId}
                        class={inputCls}
                        placeholder="Degree / certification / award"
                        value={item.title}
                        aria-invalid={Boolean(fieldErrors[titleId])}
                        aria-describedby={describedBy(titleId, fieldErrors[titleId])}
                        onInput={(e) => updateCredential(i, { title: (e.target as HTMLInputElement).value })}
                      />
                      <FieldError id={titleId} message={fieldErrors[titleId]} />
                    </div>
                    <div>
                      <label class={labelCls} for={organizationId}>Organization</label>
                      <input
                        id={organizationId}
                        class={inputCls}
                        placeholder="Organization"
                        value={item.organization}
                        aria-invalid={Boolean(fieldErrors[organizationId])}
                        aria-describedby={describedBy(organizationId, fieldErrors[organizationId])}
                        onInput={(e) => updateCredential(i, { organization: (e.target as HTMLInputElement).value })}
                      />
                      <FieldError id={organizationId} message={fieldErrors[organizationId]} />
                    </div>
                    <div>
                      <label class={labelCls} for={periodId}>Period (optional)</label>
                      <input
                        id={periodId}
                        class={inputCls}
                        placeholder="e.g. 2010 – 2014"
                        value={item.period ?? ""}
                        aria-invalid={Boolean(fieldErrors[periodId])}
                        aria-describedby={describedBy(periodId, fieldErrors[periodId])}
                        onInput={(e) => updateCredential(i, { period: (e.target as HTMLInputElement).value })}
                      />
                      <FieldError id={periodId} message={fieldErrors[periodId]} />
                    </div>
                  </div>
                  <button
                    type="button"
                    class={smallBtnCls}
                    aria-label={`Remove credential ${i + 1}`}
                    onClick={() =>
                      set({
                        credentials: {
                          ...profile.credentials,
                          items: profile.credentials.items.filter((_, idx) => idx !== i),
                        },
                      })
                    }
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
          <AddButton
            disabled={profile.credentials.items.length >= 6}
            label="Add credential"
            onAdd={() =>
              set({
                credentials: {
                  ...profile.credentials,
                  items: [
                    ...profile.credentials.items,
                    {
                      id: newId("c", profile.credentials.items.map((x) => x.id)),
                      title: "",
                      organization: "",
                    },
                  ],
                },
              })
            }
          />
        </>
      )}

      {activeSection === "contact" && (
        <>
          <div class="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label class={labelCls} for="field-contact-ctaHeading">CTA heading</label>
              <input
                id="field-contact-ctaHeading"
                class={inputCls}
                value={profile.contact.ctaHeading ?? ""}
                aria-invalid={Boolean(fieldErrors["field-contact-ctaHeading"])}
                aria-describedby={describedBy("field-contact-ctaHeading", fieldErrors["field-contact-ctaHeading"])}
                onInput={(e) =>
                  set({
                    contact: {
                      ...profile.contact,
                      ctaHeading: (e.target as HTMLInputElement).value,
                    },
                  })
                }
              />
              <FieldError id="field-contact-ctaHeading" message={fieldErrors["field-contact-ctaHeading"]} />
            </div>
            <div>
              <label class={labelCls} for="field-contact-primaryAction-type">Primary action type</label>
              <select
                id="field-contact-primaryAction-type"
                class={inputCls}
                value={profile.contact.primaryAction.type}
                aria-invalid={Boolean(fieldErrors["field-contact-primaryAction-type"])}
                aria-describedby={describedBy("field-contact-primaryAction-type", fieldErrors["field-contact-primaryAction-type"])}
                onChange={(e) =>
                  set({
                    contact: {
                      ...profile.contact,
                      primaryAction: {
                        ...profile.contact.primaryAction,
                        type: (e.target as HTMLSelectElement).value as PortfolioProfile["contact"]["primaryAction"]["type"],
                      },
                    },
                  })
                }
              >
                {["email", "whatsapp", "phone", "booking", "url"].map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              <FieldError id="field-contact-primaryAction-type" message={fieldErrors["field-contact-primaryAction-type"]} />
            </div>
            <div>
              <label class={labelCls} for="field-contact-primaryAction-label">Primary action label</label>
              <input
                id="field-contact-primaryAction-label"
                class={inputCls}
                value={profile.contact.primaryAction.label}
                aria-invalid={Boolean(fieldErrors["field-contact-primaryAction-label"])}
                aria-describedby={describedBy("field-contact-primaryAction-label", fieldErrors["field-contact-primaryAction-label"])}
                onInput={(e) =>
                  set({
                    contact: {
                      ...profile.contact,
                      primaryAction: {
                        ...profile.contact.primaryAction,
                        label: (e.target as HTMLInputElement).value,
                      },
                    },
                  })
                }
              />
              <FieldError id="field-contact-primaryAction-label" message={fieldErrors["field-contact-primaryAction-label"]} />
            </div>
            <div>
              <label class={labelCls} for="field-contact-primaryAction-value">Primary action value</label>
              <input
                id="field-contact-primaryAction-value"
                class={inputCls}
                value={profile.contact.primaryAction.value}
                placeholder="Email, E.164 number, or https:// URL depending on type"
                aria-invalid={Boolean(fieldErrors["field-contact-primaryAction-value"])}
                aria-describedby={describedBy("field-contact-primaryAction-value", fieldErrors["field-contact-primaryAction-value"])}
                onInput={(e) =>
                  set({
                    contact: {
                      ...profile.contact,
                      primaryAction: {
                        ...profile.contact.primaryAction,
                        value: (e.target as HTMLInputElement).value,
                      },
                    },
                  })
                }
              />
              <FieldError id="field-contact-primaryAction-value" message={fieldErrors["field-contact-primaryAction-value"]} />
            </div>
          </div>

          <h3 class="mt-6 text-sm font-bold text-slate-900">
            Social links <span class="font-normal text-slate-400">(up to 6)</span>
          </h3>
          <div class="mt-3 space-y-3">
            {profile.contact.links.map((link, i) => {
              const platformId = `field-contact-links-${i}-platform`;
              const labelId = `field-contact-links-${i}-label`;
              const urlId = `field-contact-links-${i}-url`;
              return (
                <div key={link.id} class="space-y-3 rounded-xl border border-slate-200 p-3">
                  <div class="grid gap-3 sm:grid-cols-[160px_1fr_2fr]">
                    <div>
                      <label class={labelCls} for={platformId}>Platform</label>
                      <select
                        id={platformId}
                        class={inputCls}
                        value={link.platform}
                        aria-invalid={Boolean(fieldErrors[platformId])}
                        aria-describedby={describedBy(platformId, fieldErrors[platformId])}
                        onChange={(e) => updateLink(i, { platform: (e.target as HTMLSelectElement).value as typeof link.platform })}
                      >
                        {CONTACT_PLATFORMS.map((platform) => (
                          <option key={platform} value={platform}>{platform}</option>
                        ))}
                      </select>
                      <FieldError id={platformId} message={fieldErrors[platformId]} />
                    </div>
                    <div>
                      <label class={labelCls} for={labelId}>Label (optional)</label>
                      <input
                        id={labelId}
                        class={inputCls}
                        placeholder="Label"
                        value={link.label ?? ""}
                        aria-invalid={Boolean(fieldErrors[labelId])}
                        aria-describedby={describedBy(labelId, fieldErrors[labelId])}
                        onInput={(e) => updateLink(i, { label: (e.target as HTMLInputElement).value })}
                      />
                      <FieldError id={labelId} message={fieldErrors[labelId]} />
                    </div>
                    <div>
                      <label class={labelCls} for={urlId}>URL</label>
                      <input
                        id={urlId}
                        class={inputCls}
                        placeholder="https://…"
                        value={link.url}
                        aria-invalid={Boolean(fieldErrors[urlId])}
                        aria-describedby={describedBy(urlId, fieldErrors[urlId])}
                        onInput={(e) => updateLink(i, { url: (e.target as HTMLInputElement).value })}
                      />
                      <FieldError id={urlId} message={fieldErrors[urlId]} />
                    </div>
                  </div>
                  <button
                    type="button"
                    class={smallBtnCls}
                    aria-label={`Remove link ${i + 1}`}
                    onClick={() =>
                      set({
                        contact: {
                          ...profile.contact,
                          links: profile.contact.links.filter((_, idx) => idx !== i),
                        },
                      })
                    }
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
          <AddButton
            disabled={profile.contact.links.length >= 6}
            label="Add link"
            onAdd={() =>
              set({
                contact: {
                  ...profile.contact,
                  links: [
                    ...profile.contact.links,
                    {
                      id: newId("l", profile.contact.links.map((x) => x.id)),
                      platform: "website",
                      url: "",
                    },
                  ],
                },
              })
            }
          />
        </>
      )}
    </section>
  );
}

function SectionEnabledToggle({
  label,
  enabled,
  onToggle,
}: {
  label: string;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
}) {
  return (
    <label class="inline-flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
        class={focusRing}
        checked={enabled}
        aria-label={`Enable ${label}`}
        onChange={(e) => onToggle((e.target as HTMLInputElement).checked)}
      />
      {enabled ? "Enabled" : "Disabled"}
    </label>
  );
}

function AddButton({
  label,
  disabled,
  onAdd,
}: {
  label: string;
  disabled?: boolean;
  onAdd: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onAdd}
      class={`mt-4 ${secondaryBtnCls}`}
    >
      {label}
    </button>
  );
}

export default SectionEditor;
