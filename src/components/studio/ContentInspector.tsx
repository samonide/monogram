import {
  deriveInitials,
  reorderSectionList,
  SECTION_META,
  toggleSectionVisibility,
  type PortfolioDocument,
  type PortfolioWorkItem,
  type StudioSectionId,
} from "../../schema/portfolio";

interface ContentInspectorProps {
  doc: PortfolioDocument;
  openSection: StudioSectionId;
  onSelectSection: (section: StudioSectionId) => void;
  onUpdate: (updater: (prev: PortfolioDocument) => PortfolioDocument) => void;
  onUploadLocalImage: (file: File, onReady: (dataUrl: string) => void) => void;
}

const inputCls =
  "w-full rounded-[4px] border border-white/[0.09] bg-[#0A0B0E] px-3 py-2 text-[12.5px] leading-[1.45] text-[#F3F2EE] placeholder:text-white/35 focus:border-[#B88B4A]/65 focus:outline-none";

const labelCls =
  "block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-white/60";

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function ContentInspector({
  doc,
  openSection,
  onSelectSection,
  onUpdate,
  onUploadLocalImage,
}: ContentInspectorProps) {
  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= doc.sectionOrder.length) return;
    onUpdate((prev) => ({
      ...prev,
      sectionOrder: reorderSectionList(prev.sectionOrder, index, target),
    }));
  };

  const toggleVisibility = (sectionId: StudioSectionId) => {
    onUpdate((prev) => ({
      ...prev,
      sectionVisibility: toggleSectionVisibility(prev.sectionVisibility, sectionId),
    }));
  };

  const addWorkItem = () => {
    const newItem: PortfolioWorkItem = {
      id: makeId("work"),
      title: "Untitled Commission",
      category: "Case Study",
      year: String(new Date().getFullYear()),
      summary: "Concise one-line overview of scope and measurable outcome.",
      caseStudyBody:
        "Document the architectural brief, constraints, methodology, and verified outcomes.",
      metrics: [{ label: "Outcome", value: "Verified" }],
      coverUrl: "",
      gallery: [],
    };
    onUpdate((prev) => ({
      ...prev,
      work: [newItem, ...prev.work],
    }));
  };

  return (
    <div class="space-y-5">
      {/* Reorderable Section Structure */}
      <div>
        <div class="flex items-center justify-between">
          <h2 class="text-[10px] font-medium uppercase tracking-[0.14em] text-white/50">
            Section Architecture
          </h2>
          <span class="font-mono text-[10px] text-white/35 studio-tabular">
            {doc.sectionOrder.filter((s) => doc.sectionVisibility[s] !== false).length}/
            {doc.sectionOrder.length} visible
          </span>
        </div>

        <div class="mt-2.5 divide-y divide-white/[0.06] rounded-[6px] border border-white/[0.08] bg-[#0E1014]">
          {doc.sectionOrder.map((secId, index) => {
            const meta = SECTION_META[secId];
            const isVisible = doc.sectionVisibility[secId] !== false;
            const isActive = openSection === secId;

            return (
              <div
                key={secId}
                class={`flex items-center justify-between gap-2 px-2.5 py-2 transition-colors ${
                  isActive ? "bg-white/[0.06]" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSection(secId)}
                  class="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <span class="font-mono text-[10px] text-white/35 studio-tabular">
                    {String(index).padStart(2, "0")}
                  </span>
                  <span
                    class={`truncate text-[12px] font-medium ${
                      isVisible ? "text-[#F3F2EE]" : "text-white/35 line-through"
                    }`}
                  >
                    {meta.label}
                  </span>
                </button>

                <div class="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    aria-label={`Move ${meta.label} up`}
                    disabled={index === 0}
                    onClick={() => moveSection(index, -1)}
                    class="studio-btn rounded-[3px] px-1.5 py-1 text-[11px] text-white/45 hover:bg-white/[0.06] hover:text-white disabled:opacity-20"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${meta.label} down`}
                    disabled={index === doc.sectionOrder.length - 1}
                    onClick={() => moveSection(index, 1)}
                    class="studio-btn rounded-[3px] px-1.5 py-1 text-[11px] text-white/45 hover:bg-white/[0.06] hover:text-white disabled:opacity-20"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={isVisible ? `Hide ${meta.label}` : `Show ${meta.label}`}
                    aria-pressed={isVisible}
                    disabled={Boolean(meta.alwaysVisible)}
                    onClick={() => toggleVisibility(secId)}
                    class={`studio-btn rounded-[3px] p-1.5 ${
                      isVisible ? "text-white/75 hover:bg-white/[0.06]" : "text-white/25 hover:text-white/60"
                    } disabled:opacity-30`}
                    title={meta.alwaysVisible ? "Identity is always visible" : isVisible ? "Hide section" : "Show section"}
                  >
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      {isVisible ? (
                        <>
                          <path
                            d="M1.5 8s2.5-4.2 6.5-4.2S14.5 8 14.5 8s-2.5 4.2-6.5 4.2S1.5 8 1.5 8Z"
                            stroke="currentColor"
                            stroke-width="1.3"
                          />
                          <circle cx="8" cy="8" r="1.8" stroke="currentColor" stroke-width="1.3" />
                        </>
                      ) : (
                        <>
                          <path
                            d="M2 2l12 12M6.4 6.5a2 2 0 0 0 3.1 2.5M3.6 5.2C2.2 6.4 1.5 8 1.5 8s2.5 4.2 6.5 4.2c1.2 0 2.3-.3 3.2-.8M12.7 10.4C13.9 9.3 14.5 8 14.5 8s-2.5-4.2-6.5-4.2c-.8 0-1.5.1-2.2.4"
                            stroke="currentColor"
                            stroke-width="1.3"
                            stroke-linecap="round"
                          />
                        </>
                      )}
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Section Editor */}
      <div class="rounded-[6px] border border-white/[0.08] bg-[#13151A] p-3.5">
        <div class="mb-3.5 flex items-center justify-between border-b border-white/[0.08] pb-2.5">
          <div>
            <h3 class="text-[12.5px] font-semibold text-[#F3F2EE]">
              {SECTION_META[openSection].label}
            </h3>
            <p class="mt-0.5 text-[11px] text-white/45">
              {SECTION_META[openSection].hint}
            </p>
          </div>
        </div>

        {/* IDENTITY */}
        {openSection === "identity" && (
          <div class="space-y-3">
            <div>
              <label class={labelCls} for="studio-name">Full Name</label>
              <input
                id="studio-name"
                type="text"
                value={doc.identity.name}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdate((prev) => ({
                    ...prev,
                    identity: {
                      ...prev.identity,
                      name: val,
                      monogramConfig: {
                        ...prev.identity.monogramConfig,
                        initials: prev.identity.monogramConfig.initials || deriveInitials(val),
                      },
                    },
                  }));
                }}
                class={`mt-1 ${inputCls}`}
              />
            </div>

            <div>
              <label class={labelCls} for="studio-headline">Headline / Title</label>
              <input
                id="studio-headline"
                type="text"
                value={doc.identity.headline}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdate((prev) => ({
                    ...prev,
                    identity: { ...prev.identity, headline: val },
                  }));
                }}
                class={`mt-1 ${inputCls}`}
              />
            </div>

            <div>
              <label class={labelCls} for="studio-location">Location</label>
              <input
                id="studio-location"
                type="text"
                value={doc.identity.location}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdate((prev) => ({
                    ...prev,
                    identity: { ...prev.identity, location: val },
                  }));
                }}
                class={`mt-1 ${inputCls}`}
              />
            </div>

            <div>
              <label class={labelCls} for="studio-availability">Availability</label>
              <input
                id="studio-availability"
                type="text"
                value={doc.identity.availability}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdate((prev) => ({
                    ...prev,
                    identity: { ...prev.identity, availability: val },
                  }));
                }}
                class={`mt-1 ${inputCls}`}
              />
            </div>

            <div>
              <label class={labelCls} for="studio-bio">Practice Statement / Bio</label>
              <textarea
                id="studio-bio"
                rows={5}
                value={doc.identity.bio}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLTextAreaElement).value;
                  onUpdate((prev) => ({
                    ...prev,
                    identity: { ...prev.identity, bio: val },
                  }));
                }}
                class={`mt-1 resize-y leading-[1.55] ${inputCls}`}
              />
            </div>

            <div>
              <div class="flex items-center justify-between">
                <label class={labelCls} for="studio-avatar">Portrait Image URL</label>
                <label class="cursor-pointer font-mono text-[10px] uppercase tracking-[0.1em] text-[#C8A97E] hover:underline">
                  Upload File
                  <input
                    type="file"
                    accept="image/*"
                    class="hidden"
                    onChange={(e) => {
                      const file = (e.currentTarget as HTMLInputElement).files?.[0];
                      if (!file) return;
                      onUploadLocalImage(file, (url) => {
                        onUpdate((prev) => ({
                          ...prev,
                          identity: { ...prev.identity, avatarUrl: url },
                        }));
                      });
                    }}
                  />
                </label>
              </div>
              <input
                id="studio-avatar"
                type="text"
                value={doc.identity.avatarUrl}
                placeholder="/images/portrait-arif-rahman.jpg or https://..."
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdate((prev) => ({
                    ...prev,
                    identity: { ...prev.identity, avatarUrl: val },
                  }));
                }}
                class={`mt-1 font-mono text-[11px] ${inputCls}`}
              />
            </div>
          </div>
        )}

        {/* HIGHLIGHTS */}
        {openSection === "highlights" && (
          <div class="space-y-3">
            {doc.highlights.map((item, idx) => (
              <div
                key={item.id}
                class="space-y-2 rounded-[5px] border border-white/[0.08] bg-[#0B0C0F] p-2.5"
              >
                <div class="flex items-center justify-between">
                  <span class="font-mono text-[10px] text-white/40 studio-tabular">
                    METRIC {String(idx + 1).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        highlights: prev.highlights.filter((h) => h.id !== item.id),
                      }))
                    }
                    class="studio-btn text-[10px] uppercase tracking-[0.1em] text-white/40 hover:text-rose-400"
                  >
                    Remove
                  </button>
                </div>
                <div class="grid grid-cols-[100px_1fr] gap-2">
                  <input
                    type="text"
                    aria-label="Metric value"
                    value={item.value}
                    placeholder="4,800+"
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        highlights: prev.highlights.map((h) =>
                          h.id === item.id ? { ...h, value: val } : h,
                        ),
                      }));
                    }}
                    class={`font-mono ${inputCls}`}
                  />
                  <input
                    type="text"
                    aria-label="Metric label"
                    value={item.label}
                    placeholder="Complex PCI Cases"
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        highlights: prev.highlights.map((h) =>
                          h.id === item.id ? { ...h, label: val } : h,
                        ),
                      }));
                    }}
                    class={inputCls}
                  />
                </div>
                <input
                  type="text"
                  aria-label="Metric context"
                  value={item.context ?? ""}
                  placeholder="Context / timeframe"
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value;
                    onUpdate((prev) => ({
                      ...prev,
                      highlights: prev.highlights.map((h) =>
                        h.id === item.id ? { ...h, context: val } : h,
                      ),
                    }));
                  }}
                  class={inputCls}
                />
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  highlights: [
                    ...prev.highlights,
                    { id: makeId("h"), value: "100%", label: "New Benchmark", context: "Verified" },
                  ],
                }))
              }
              class="studio-btn w-full rounded-[4px] border border-dashed border-white/15 py-2 text-[11px] font-medium text-white/70 hover:border-white/30 hover:text-white"
            >
              + Add Metric
            </button>
          </div>
        )}

        {/* WORK */}
        {openSection === "work" && (
          <div class="space-y-3.5">
            <button
              type="button"
              onClick={addWorkItem}
              class="studio-btn w-full rounded-[4px] border border-white/15 bg-white/[0.04] py-2 text-[11px] font-medium text-[#F3F2EE] hover:bg-white/[0.08]"
            >
              + Add Project / Dossier
            </button>

            {doc.work.map((work, wIdx) => (
              <div
                key={work.id}
                class="space-y-2.5 rounded-[5px] border border-white/[0.08] bg-[#0B0C0F] p-3"
              >
                <div class="flex items-center justify-between">
                  <span class="font-mono text-[10px] uppercase tracking-[0.12em] text-white/45 studio-tabular">
                    Work {String(wIdx + 1).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        work: prev.work.filter((w) => w.id !== work.id),
                      }))
                    }
                    class="studio-btn text-[10px] uppercase tracking-[0.1em] text-white/40 hover:text-rose-400"
                  >
                    Delete
                  </button>
                </div>

                <input
                  type="text"
                  aria-label="Project title"
                  value={work.title}
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value;
                    onUpdate((prev) => ({
                      ...prev,
                      work: prev.work.map((w) => (w.id === work.id ? { ...w, title: val } : w)),
                    }));
                  }}
                  class={`font-medium ${inputCls}`}
                />

                <div class="grid grid-cols-[1fr_74px] gap-2">
                  <input
                    type="text"
                    aria-label="Project category"
                    value={work.category}
                    placeholder="Category"
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        work: prev.work.map((w) => (w.id === work.id ? { ...w, category: val } : w)),
                      }));
                    }}
                    class={inputCls}
                  />
                  <input
                    type="text"
                    aria-label="Project year"
                    value={work.year}
                    placeholder="2026"
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        work: prev.work.map((w) => (w.id === work.id ? { ...w, year: val } : w)),
                      }));
                    }}
                    class={`font-mono studio-tabular ${inputCls}`}
                  />
                </div>

                <textarea
                  rows={2}
                  aria-label="Project summary"
                  value={work.summary}
                  placeholder="Executive summary"
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLTextAreaElement).value;
                    onUpdate((prev) => ({
                      ...prev,
                      work: prev.work.map((w) => (w.id === work.id ? { ...w, summary: val } : w)),
                    }));
                  }}
                  class={inputCls}
                />

                <textarea
                  rows={3}
                  aria-label="Case study body"
                  value={work.caseStudyBody}
                  placeholder="Full case study body (double newline for paragraphs)"
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLTextAreaElement).value;
                    onUpdate((prev) => ({
                      ...prev,
                      work: prev.work.map((w) =>
                        w.id === work.id ? { ...w, caseStudyBody: val } : w,
                      ),
                    }));
                  }}
                  class={inputCls}
                />

                <div class="space-y-1.5">
                  <div class="flex items-center justify-between">
                    <span class={labelCls}>Cover Plate</span>
                    <label class="cursor-pointer font-mono text-[10px] uppercase tracking-[0.1em] text-[#C8A97E] hover:underline">
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        class="hidden"
                        onChange={(e) => {
                          const file = (e.currentTarget as HTMLInputElement).files?.[0];
                          if (!file) return;
                          onUploadLocalImage(file, (url) => {
                            onUpdate((prev) => ({
                              ...prev,
                              work: prev.work.map((w) =>
                                w.id === work.id
                                  ? { ...w, coverUrl: url, gallery: [url, ...w.gallery.slice(1)] }
                                  : w,
                              ),
                            }));
                          });
                        }}
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    aria-label="Cover image URL"
                    value={work.coverUrl}
                    placeholder="Leave blank for typographic archival plate"
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        work: prev.work.map((w) =>
                          w.id === work.id ? { ...w, coverUrl: val } : w,
                        ),
                      }));
                    }}
                    class={`font-mono text-[11px] ${inputCls}`}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* SERVICES */}
        {openSection === "services" && (
          <div class="space-y-3">
            {doc.services.map((srv) => (
              <div
                key={srv.id}
                class="space-y-2 rounded-[5px] border border-white/[0.08] bg-[#0B0C0F] p-2.5"
              >
                <div class="flex items-center justify-between">
                  <input
                    type="text"
                    value={srv.title}
                    aria-label="Service title"
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        services: prev.services.map((s) =>
                          s.id === srv.id ? { ...s, title: val } : s,
                        ),
                      }));
                    }}
                    class={`mr-2 font-medium ${inputCls}`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        services: prev.services.filter((s) => s.id !== srv.id),
                      }))
                    }
                    class="studio-btn shrink-0 text-[10px] uppercase tracking-[0.1em] text-white/40 hover:text-rose-400"
                  >
                    Remove
                  </button>
                </div>
                <input
                  type="text"
                  value={srv.cadence}
                  aria-label="Service cadence"
                  placeholder="Cadence / scope"
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value;
                    onUpdate((prev) => ({
                      ...prev,
                      services: prev.services.map((s) =>
                        s.id === srv.id ? { ...s, cadence: val } : s,
                      ),
                    }));
                  }}
                  class={inputCls}
                />
                <textarea
                  rows={2}
                  value={srv.description}
                  aria-label="Service description"
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLTextAreaElement).value;
                    onUpdate((prev) => ({
                      ...prev,
                      services: prev.services.map((s) =>
                        s.id === srv.id ? { ...s, description: val } : s,
                      ),
                    }));
                  }}
                  class={inputCls}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  services: [
                    ...prev.services,
                    {
                      id: makeId("srv"),
                      title: "Private Advisory Mandate",
                      cadence: "By engagement",
                      description: "Direct principal counsel scoped to strategic milestones.",
                    },
                  ],
                }))
              }
              class="studio-btn w-full rounded-[4px] border border-dashed border-white/15 py-2 text-[11px] font-medium text-white/70 hover:border-white/30 hover:text-white"
            >
              + Add Practice Offering
            </button>
          </div>
        )}

        {/* CREDENTIALS */}
        {openSection === "credentials" && (
          <div class="space-y-3">
            {doc.credentials.map((cred) => (
              <div
                key={cred.id}
                class="space-y-2 rounded-[5px] border border-white/[0.08] bg-[#0B0C0F] p-2.5"
              >
                <div class="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={cred.title}
                    aria-label="Credential title"
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        credentials: prev.credentials.map((c) =>
                          c.id === cred.id ? { ...c, title: val } : c,
                        ),
                      }));
                    }}
                    class={`font-medium ${inputCls}`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        credentials: prev.credentials.filter((c) => c.id !== cred.id),
                      }))
                    }
                    class="studio-btn shrink-0 text-[10px] uppercase tracking-[0.1em] text-white/40 hover:text-rose-400"
                  >
                    Remove
                  </button>
                </div>
                <div class="grid grid-cols-[1fr_104px] gap-2">
                  <input
                    type="text"
                    value={cred.institution}
                    aria-label="Institution"
                    placeholder="Institution"
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        credentials: prev.credentials.map((c) =>
                          c.id === cred.id ? { ...c, institution: val } : c,
                        ),
                      }));
                    }}
                    class={inputCls}
                  />
                  <input
                    type="text"
                    value={cred.period}
                    aria-label="Period"
                    placeholder="2020 — Present"
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        credentials: prev.credentials.map((c) =>
                          c.id === cred.id ? { ...c, period: val } : c,
                        ),
                      }));
                    }}
                    class={`font-mono text-[11px] studio-tabular ${inputCls}`}
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  credentials: [
                    ...prev.credentials,
                    {
                      id: makeId("cred"),
                      title: "Visiting Fellow",
                      institution: "ETH Zurich",
                      period: "2026",
                    },
                  ],
                }))
              }
              class="studio-btn w-full rounded-[4px] border border-dashed border-white/15 py-2 text-[11px] font-medium text-white/70 hover:border-white/30 hover:text-white"
            >
              + Add Credential
            </button>
          </div>
        )}

        {/* TESTIMONIALS */}
        {openSection === "testimonials" && (
          <div class="space-y-3">
            {doc.testimonials.map((t) => (
              <div
                key={t.id}
                class="space-y-2 rounded-[5px] border border-white/[0.08] bg-[#0B0C0F] p-2.5"
              >
                <div class="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        testimonials: prev.testimonials.filter((x) => x.id !== t.id),
                      }))
                    }
                    class="studio-btn text-[10px] uppercase tracking-[0.1em] text-white/40 hover:text-rose-400"
                  >
                    Remove
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={t.quote}
                  aria-label="Endorsement quote"
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLTextAreaElement).value;
                    onUpdate((prev) => ({
                      ...prev,
                      testimonials: prev.testimonials.map((x) =>
                        x.id === t.id ? { ...x, quote: val } : x,
                      ),
                    }));
                  }}
                  class={inputCls}
                />
                <div class="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={t.author}
                    aria-label="Author"
                    placeholder="Author"
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        testimonials: prev.testimonials.map((x) =>
                          x.id === t.id ? { ...x, author: val } : x,
                        ),
                      }));
                    }}
                    class={inputCls}
                  />
                  <input
                    type="text"
                    value={t.organization}
                    aria-label="Organization"
                    placeholder="Organization"
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        testimonials: prev.testimonials.map((x) =>
                          x.id === t.id ? { ...x, organization: val } : x,
                        ),
                      }));
                    }}
                    class={inputCls}
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  testimonials: [
                    ...prev.testimonials,
                    {
                      id: makeId("test"),
                      quote: "Precision, discretion, and remarkable clarity from first briefing to completion.",
                      author: "Dr. Claire Moreau",
                      role: "Director",
                      organization: "European Consortium",
                    },
                  ],
                }))
              }
              class="studio-btn w-full rounded-[4px] border border-dashed border-white/15 py-2 text-[11px] font-medium text-white/70 hover:border-white/30 hover:text-white"
            >
              + Add Endorsement
            </button>
          </div>
        )}

        {/* CONTACT */}
        {openSection === "contact" && (
          <div class="space-y-3">
            <div>
              <label class={labelCls} for="studio-email">Direct Email</label>
              <input
                id="studio-email"
                type="email"
                value={doc.contact.email}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdate((prev) => ({
                    ...prev,
                    contact: { ...prev.contact, email: val },
                  }));
                }}
                class={`mt-1 font-mono text-[11.5px] ${inputCls}`}
              />
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class={labelCls} for="studio-phone">Office Line</label>
                <input
                  id="studio-phone"
                  type="text"
                  value={doc.contact.phone}
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value;
                    onUpdate((prev) => ({
                      ...prev,
                      contact: { ...prev.contact, phone: val },
                    }));
                  }}
                  class={`mt-1 font-mono text-[11.5px] ${inputCls}`}
                />
              </div>
              <div>
                <label class={labelCls} for="studio-booking-label">Primary CTA</label>
                <input
                  id="studio-booking-label"
                  type="text"
                  value={doc.contact.bookingLabel ?? ""}
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value;
                    onUpdate((prev) => ({
                      ...prev,
                      contact: { ...prev.contact, bookingLabel: val },
                    }));
                  }}
                  class={`mt-1 ${inputCls}`}
                />
              </div>
            </div>

            <div>
              <label class={labelCls} for="studio-address">Office Address / Note</label>
              <input
                id="studio-address"
                type="text"
                value={doc.contact.locationNote ?? ""}
                onInput={(e) => {
                  const val = (e.currentTarget as HTMLInputElement).value;
                  onUpdate((prev) => ({
                    ...prev,
                    contact: { ...prev.contact, locationNote: val },
                  }));
                }}
                class={`mt-1 ${inputCls}`}
              />
            </div>

            <div class="space-y-2 border-t border-white/[0.08] pt-3">
              <div class="flex items-center justify-between">
                <span class={labelCls}>External Links</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      contact: {
                        ...prev.contact,
                        links: [
                          ...prev.contact.links,
                          { id: makeId("lnk"), label: "New Link", url: "https://example.com" },
                        ],
                      },
                    }))
                  }
                  class="studio-btn font-mono text-[10px] uppercase tracking-[0.1em] text-[#C8A97E] hover:underline"
                >
                  + Add
                </button>
              </div>
              {doc.contact.links.map((lnk) => (
                <div key={lnk.id} class="grid grid-cols-[100px_1fr_auto] items-center gap-1.5">
                  <input
                    type="text"
                    aria-label="Link label"
                    value={lnk.label}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        contact: {
                          ...prev.contact,
                          links: prev.contact.links.map((l) =>
                            l.id === lnk.id ? { ...l, label: val } : l,
                          ),
                        },
                      }));
                    }}
                    class={inputCls}
                  />
                  <input
                    type="text"
                    aria-label="Link URL"
                    value={lnk.url}
                    onInput={(e) => {
                      const val = (e.currentTarget as HTMLInputElement).value;
                      onUpdate((prev) => ({
                        ...prev,
                        contact: {
                          ...prev.contact,
                          links: prev.contact.links.map((l) =>
                            l.id === lnk.id ? { ...l, url: val } : l,
                          ),
                        },
                      }));
                    }}
                    class={`font-mono text-[11px] ${inputCls}`}
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${lnk.label}`}
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        contact: {
                          ...prev.contact,
                          links: prev.contact.links.filter((l) => l.id !== lnk.id),
                        },
                      }))
                    }
                    class="studio-btn px-1.5 py-1 text-[11px] text-white/40 hover:text-rose-400"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
