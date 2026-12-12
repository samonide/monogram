import { useState } from "preact/hooks";
import {
  compressAvatarToWebp,
  compressThumbnailToWebp,
} from "../../lib/media/client-webp";
import { CURATED_ACCENT_COLORS } from "../../lib/presets/roles";
import type {
  Plan,
  PortfolioSchemaV1 as PortfolioProfile,
  SectionKey,
} from "../../lib/schema/portfolio";

export interface SectionEditorProps {
  profile: PortfolioProfile;
  plan: Plan;
  onChange: (next: PortfolioProfile) => void;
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

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none";
const labelCls = "block text-xs font-semibold tracking-wide text-slate-500 uppercase";
const sectionCls = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const ALL_SECTIONS: SectionKey[] = ["about", "highlights", "work", "services", "credentials", "contact"];
const CONTACT_PLATFORMS = [
  "linkedin", "scholar", "orcid", "github", "x", "youtube", "instagram", "website",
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

function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

export function SectionEditor({ profile, plan, onChange, uploadWebp }: SectionEditorProps) {
  const workLimit = plan === "pro" ? 8 : 4;
  const set = (patch: Partial<PortfolioProfile>) => onChange({ ...profile, ...patch });
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [thumbBusyId, setThumbBusyId] = useState<string | null>(null);
  const [thumbError, setThumbError] = useState<string | null>(null);
  const doUpload = uploadWebp ?? uploadCompressedWebp;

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

  function updateWorkById(id: string, patch: Partial<PortfolioProfile["work"]["items"][number]>) {
    const items = profile.work.items.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    );
    set({ work: { ...profile.work, items } });
  }

  const removeThumbnail = (id: string) => {
    updateWorkById(id, { thumbnailUrl: undefined });
  };

  const sectionOrder = ALL_SECTIONS.filter((key) => profile.sectionOrder.includes(key)).length
    ? [
        ...profile.sectionOrder.filter((key) => ALL_SECTIONS.includes(key)),
        ...ALL_SECTIONS.filter((key) => !profile.sectionOrder.includes(key)),
      ]
    : [...ALL_SECTIONS];

  const enabledOf = (key: SectionKey): boolean => {
    if (key === "contact") return true;
    return (profile[key] as { enabled: boolean }).enabled;
  };
  const toggleSection = (key: SectionKey, enabled: boolean) => {
    if (key === "contact") return;
    set({ [key]: { ...(profile[key] as object), enabled } } as Partial<PortfolioProfile>);
  };

  return (
    <div class="space-y-6">
      {/* Identity */}
      <section class={sectionCls} aria-label="Identity">
        <h2 class="text-lg font-bold">Identity</h2>
        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          <label class="block">
            <span class={labelCls}>Full name</span>
            <input
              class={inputCls}
              value={profile.identity.fullName}
              onInput={(e) =>
                set({ identity: { ...profile.identity, fullName: (e.target as HTMLInputElement).value } })
              }
            />
          </label>
          <label class="block">
            <span class={labelCls}>Headline</span>
            <input
              class={inputCls}
              value={profile.identity.headline}
              onInput={(e) =>
                set({ identity: { ...profile.identity, headline: (e.target as HTMLInputElement).value } })
              }
            />
          </label>
          <label class="block">
            <span class={labelCls}>Location</span>
            <input
              class={inputCls}
              value={profile.identity.location ?? ""}
              placeholder="City, Country"
              onInput={(e) =>
                set({ identity: { ...profile.identity, location: (e.target as HTMLInputElement).value } })
              }
            />
          </label>
          <label class="block">
            <span class={labelCls}>Monogram initials</span>
            <input
              class={inputCls}
              maxLength={3}
              value={profile.identity.avatar.initials}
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
          </label>
        </div>
        <div class="mt-4">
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
                  class={`h-8 w-8 rounded-full border-2 ${selected ? "border-slate-900" : "border-white shadow"}`}
                  style={{ backgroundColor: color }}
                />
              );
            })}
          </div>
        </div>
        <div class="mt-4">
          <span class={labelCls}>Profile photo</span>
          {profile.identity.avatar.mode === "image" && profile.identity.avatar.imageUrl ? (
            <div class="mt-2 flex flex-wrap items-center gap-3">
              <img
                src={profile.identity.avatar.imageUrl}
                alt="Profile photo preview"
                class="h-20 w-20 rounded-full object-cover"
              />
              <label class="cursor-pointer rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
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
              <button
                type="button"
                class="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
                onClick={useMonogramBadge}
              >
                Use monogram badge
              </button>
            </div>
          ) : (
            <label class="mt-2 inline-block cursor-pointer rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">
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
        </div>
      </section>

      {/* Section order + enable toggles */}
      <section class={sectionCls} aria-label="Section order">
        <h2 class="text-lg font-bold">Section order</h2>
        <p class="mt-1 text-sm text-slate-500">Reorder sections and enable or disable the optional ones.</p>
        <ol class="mt-4 space-y-2">
          {sectionOrder.map((key, index) => (
            <li
              key={key}
              class="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 px-3 py-2"
            >
              <span class="w-24 text-sm font-semibold capitalize">{key}</span>
              <button
                type="button"
                aria-label={`Move ${key} up`}
                disabled={index === 0}
                onClick={() => set({ sectionOrder: moveItem(sectionOrder, index, -1) })}
                class="rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold disabled:opacity-40"
              >
                Move Up
              </button>
              <button
                type="button"
                aria-label={`Move ${key} down`}
                disabled={index === sectionOrder.length - 1}
                onClick={() => set({ sectionOrder: moveItem(sectionOrder, index, 1) })}
                class="rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold disabled:opacity-40"
              >
                Move Down
              </button>
              {key !== "contact" && (
                <label class="ml-auto inline-flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={enabledOf(key)}
                    aria-label={`Enable ${key}`}
                    onChange={(e) =>
                      toggleSection(key, (e.target as HTMLInputElement).checked)
                    }
                  />
                  {enabledOf(key) ? "Enabled" : "Disabled"}
                </label>
              )}
            </li>
          ))}
        </ol>
      </section>

      {/* About */}
      <section class={sectionCls} aria-label="About">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-bold">About</h2>
          <SectionEnabledToggle
            label="about"
            enabled={profile.about.enabled}
            onToggle={(enabled) => set({ about: { ...profile.about, enabled } })}
          />
        </div>
        <label class="mt-4 block">
          <span class={labelCls}>Bio</span>
          <textarea
            class={inputCls}
            rows={5}
            maxLength={1200}
            value={profile.about.bio}
            onInput={(e) =>
              set({ about: { ...profile.about, bio: (e.target as HTMLTextAreaElement).value } })
            }
          />
        </label>
      </section>

      {/* Highlights */}
      <section class={sectionCls} aria-label="Highlights">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-bold">Highlights <span class="text-sm font-normal text-slate-400">(up to 4)</span></h2>
          <SectionEnabledToggle
            label="highlights"
            enabled={profile.highlights.enabled}
            onToggle={(enabled) => set({ highlights: { ...profile.highlights, enabled } })}
          />
        </div>
        <div class="mt-4 space-y-3">
          {profile.highlights.items.map((item, i) => (
            <div key={item.id} class="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input
                class={inputCls}
                aria-label={`Highlight ${i + 1} label`}
                placeholder="Label — e.g. Years in Practice"
                value={item.label}
                onInput={(e) => {
                  const items = profile.highlights.items.map((it, idx) =>
                    idx === i ? { ...it, label: (e.target as HTMLInputElement).value } : it,
                  );
                  set({ highlights: { ...profile.highlights, items } });
                }}
              />
              <input
                class={inputCls}
                aria-label={`Highlight ${i + 1} value`}
                placeholder="Value — e.g. 12+"
                value={item.value}
                onInput={(e) => {
                  const items = profile.highlights.items.map((it, idx) =>
                    idx === i ? { ...it, value: (e.target as HTMLInputElement).value } : it,
                  );
                  set({ highlights: { ...profile.highlights, items } });
                }}
              />
              <button
                type="button"
                class="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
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
          ))}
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
      </section>

      {/* Work */}
      <section class={sectionCls} aria-label="Work">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-bold">
            Work <span class="text-sm font-normal text-slate-400">(up to {workLimit} on {plan})</span>
          </h2>
          <SectionEnabledToggle
            label="work"
            enabled={profile.work.enabled}
            onToggle={(enabled) => set({ work: { ...profile.work, enabled } })}
          />
        </div>
        <div class="mt-4 space-y-4">
          {profile.work.items.map((item, i) => (
            <div key={item.id} class="space-y-2 rounded-xl border border-slate-200 p-3">
              <input
                class={inputCls}
                aria-label={`Work ${i + 1} title`}
                placeholder="Title"
                value={item.title}
                onInput={(e) => updateWork(i, { title: (e.target as HTMLInputElement).value })}
              />
              <div class="grid gap-2 sm:grid-cols-2">
                <input
                  class={inputCls}
                  aria-label={`Work ${i + 1} subtitle`}
                  placeholder="Subtitle / role / year (optional)"
                  value={item.subtitle ?? ""}
                  onInput={(e) => updateWork(i, { subtitle: (e.target as HTMLInputElement).value })}
                />
                <input
                  class={inputCls}
                  aria-label={`Work ${i + 1} tag`}
                  placeholder="Tag (optional)"
                  value={item.tag ?? ""}
                  onInput={(e) => updateWork(i, { tag: (e.target as HTMLInputElement).value })}
                />
              </div>
              <textarea
                class={inputCls}
                aria-label={`Work ${i + 1} description`}
                placeholder="Description"
                rows={2}
                value={item.description}
                onInput={(e) => updateWork(i, { description: (e.target as HTMLTextAreaElement).value })}
              />
              <div class="flex gap-2">
                <input
                  class={`${inputCls} flex-1`}
                  aria-label={`Work ${i + 1} link URL`}
                  placeholder="https:// link (optional)"
                  value={item.url ?? ""}
                  onInput={(e) => updateWork(i, { url: (e.target as HTMLInputElement).value })}
                />
                <button
                  type="button"
                  class="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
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
                    <label class="cursor-pointer rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">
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
                      class="rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
                      onClick={() => removeThumbnail(item.id)}
                    >
                      Remove thumbnail
                    </button>
                  </>
                ) : (
                  <label class="cursor-pointer rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">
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
          ))}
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
      </section>

      {/* Services */}
      <section class={sectionCls} aria-label="Services">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-bold">Services <span class="text-sm font-normal text-slate-400">(up to 6)</span></h2>
          <SectionEnabledToggle
            label="services"
            enabled={profile.services.enabled}
            onToggle={(enabled) => set({ services: { ...profile.services, enabled } })}
          />
        </div>
        <div class="mt-4 space-y-3">
          {profile.services.items.map((item, i) => (
            <div key={item.id} class="space-y-2 rounded-xl border border-slate-200 p-3">
              <div class="flex gap-2">
                <input
                  class={`${inputCls} flex-1`}
                  aria-label={`Service ${i + 1} name`}
                  placeholder="Service name"
                  value={item.name}
                  onInput={(e) => updateService(i, { name: (e.target as HTMLInputElement).value })}
                />
                <button
                  type="button"
                  class="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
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
              <input
                class={inputCls}
                aria-label={`Service ${i + 1} description`}
                placeholder="Description (optional)"
                value={item.description ?? ""}
                onInput={(e) => updateService(i, { description: (e.target as HTMLInputElement).value })}
              />
              <input
                class={inputCls}
                aria-label={`Service ${i + 1} meta`}
                placeholder="Meta — e.g. In-person & Telehealth (optional)"
                value={item.meta ?? ""}
                onInput={(e) => updateService(i, { meta: (e.target as HTMLInputElement).value })}
              />
            </div>
          ))}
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
      </section>

      {/* Credentials */}
      <section class={sectionCls} aria-label="Credentials">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-bold">Credentials <span class="text-sm font-normal text-slate-400">(up to 6)</span></h2>
          <SectionEnabledToggle
            label="credentials"
            enabled={profile.credentials.enabled}
            onToggle={(enabled) => set({ credentials: { ...profile.credentials, enabled } })}
          />
        </div>
        <div class="mt-4 space-y-3">
          {profile.credentials.items.map((item, i) => (
            <div key={item.id} class="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <input
                class={inputCls}
                aria-label={`Credential ${i + 1} title`}
                placeholder="Degree / certification / award"
                value={item.title}
                onInput={(e) => updateCredential(i, { title: (e.target as HTMLInputElement).value })}
              />
              <input
                class={inputCls}
                aria-label={`Credential ${i + 1} organization`}
                placeholder="Organization"
                value={item.organization}
                onInput={(e) => updateCredential(i, { organization: (e.target as HTMLInputElement).value })}
              />
              <input
                class={inputCls}
                aria-label={`Credential ${i + 1} period`}
                placeholder="Period (optional)"
                value={item.period ?? ""}
                onInput={(e) => updateCredential(i, { period: (e.target as HTMLInputElement).value })}
              />
              <button
                type="button"
                class="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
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
          ))}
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
      </section>

      {/* Contact */}
      <section class={sectionCls} aria-label="Contact">
        <h2 class="text-lg font-bold">Contact</h2>
        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          <label class="block">
            <span class={labelCls}>CTA heading</span>
            <input
              class={inputCls}
              value={profile.contact.ctaHeading ?? ""}
              onInput={(e) =>
                set({
                  contact: {
                    ...profile.contact,
                    ctaHeading: (e.target as HTMLInputElement).value,
                  },
                })
              }
            />
          </label>
          <label class="block">
            <span class={labelCls}>Primary action type</span>
            <select
              class={inputCls}
              value={profile.contact.primaryAction.type}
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
          </label>
          <label class="block">
            <span class={labelCls}>Primary action label</span>
            <input
              class={inputCls}
              value={profile.contact.primaryAction.label}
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
          </label>
          <label class="block">
            <span class={labelCls}>Primary action value</span>
            <input
              class={inputCls}
              value={profile.contact.primaryAction.value}
              placeholder="Email, E.164 number, or https:// URL depending on type"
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
          </label>
        </div>
        <h3 class="mt-6 text-sm font-bold">Social links <span class="font-normal text-slate-400">(up to 6)</span></h3>
        <div class="mt-3 space-y-2">
          {profile.contact.links.map((link, i) => (
            <div key={link.id} class="grid gap-2 sm:grid-cols-[140px_1fr_1fr_auto]">
              <select
                class={inputCls}
                aria-label={`Link ${i + 1} platform`}
                value={link.platform}
                onChange={(e) => updateLink(i, { platform: (e.target as HTMLSelectElement).value as typeof link.platform })}
              >
                {CONTACT_PLATFORMS.map((platform) => (
                  <option key={platform} value={platform}>{platform}</option>
                ))}
              </select>
              <input
                class={inputCls}
                aria-label={`Link ${i + 1} label`}
                placeholder="Label (optional)"
                value={link.label ?? ""}
                onInput={(e) => updateLink(i, { label: (e.target as HTMLInputElement).value })}
              />
              <input
                class={inputCls}
                aria-label={`Link ${i + 1} URL`}
                placeholder="https://…"
                value={link.url}
                onInput={(e) => updateLink(i, { url: (e.target as HTMLInputElement).value })}
              />
              <button
                type="button"
                class="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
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
          ))}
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
                    url: "https://example.com",
                  },
                ],
              },
            })
          }
        />
      </section>
    </div>
  );

  function updateWork(index: number, patch: Partial<PortfolioProfile["work"]["items"][number]>) {
    const items = profile.work.items.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    set({ work: { ...profile.work, items } });
  }
  function updateService(index: number, patch: Partial<PortfolioProfile["services"]["items"][number]>) {
    const items = profile.services.items.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    set({ services: { ...profile.services, items } });
  }
  function updateCredential(index: number, patch: Partial<PortfolioProfile["credentials"]["items"][number]>) {
    const items = profile.credentials.items.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    set({ credentials: { ...profile.credentials, items } });
  }
  function updateLink(index: number, patch: Partial<PortfolioProfile["contact"]["links"][number]>) {
    const links = profile.contact.links.map((link, idx) =>
      idx === index ? { ...link, ...patch } : link,
    );
    set({ contact: { ...profile.contact, links } });
  }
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
    <label class="inline-flex items-center gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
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
      class="mt-4 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
    >
      {label}
    </button>
  );
}

export default SectionEditor;
