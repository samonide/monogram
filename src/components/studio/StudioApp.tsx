import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  DEMO_PERSONAS,
  EDITORIAL_MEDIA_LIBRARY,
  getDefaultPersona,
  getPersonaById,
  type EditorialMediaAsset,
} from "../../data/personas";
import {
  createStudioHistory,
  isStudioThemeId,
  pushStudioChange,
  redoStudioChange,
  STUDIO_THEME_CATALOG,
  STUDIO_THEME_LIST,
  undoStudioChange,
  type PortfolioDocument,
  type StudioHistoryState,
  type StudioSectionId,
} from "../../schema/portfolio";
import { STUDIO_THEME_COMPONENTS } from "../../themes/studio";
import { ContentInspector } from "./ContentInspector";
import {
  DomainSeoInspector,
  MediaInspector,
  MonogramQrInspector,
  StyleInspector,
  ThemesInspector,
} from "./StudioInspectors";
import {
  clearStudioState,
  loadStudioState,
  saveStudioState,
} from "./studio-storage";
import { PlanUsageInspector, ProUpgradeModal } from "./PlanUsageInspector";
import { findTenantById, localAdminRepository } from "../../data/adminStore";
import { buildTenantPortfolioDocument } from "../../schema/admin";

type RailTab =
  | "content"
  | "themes"
  | "style"
  | "media"
  | "monogram"
  | "domain"
  | "plan";
type ViewportMode = "desktop" | "tablet" | "mobile";

const RAIL_ITEMS: Array<{ id: RailTab; label: string; short: string }> = [
  { id: "content", label: "Content", short: "Content" },
  { id: "themes", label: "Themes", short: "Themes" },
  { id: "style", label: "Style & Type", short: "Type" },
  { id: "media", label: "Media", short: "Media" },
  { id: "monogram", label: "Monogram & QR", short: "QR" },
  { id: "domain", label: "Domain & SEO", short: "Domain" },
  { id: "plan", label: "Plan & Usage", short: "Plan" },
];

function RailIcon({ id }: { id: RailTab }) {
  switch (id) {
    case "content":
      return (
        <svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path d="M3 4.5h12M3 9h9M3 13.5h11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
        </svg>
      );
    case "themes":
      return (
        <svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2.5" y="2.5" width="5.5" height="13" rx="1" stroke="currentColor" stroke-width="1.4" />
          <rect x="10" y="2.5" width="5.5" height="5.5" rx="1" stroke="currentColor" stroke-width="1.4" />
          <rect x="10" y="10" width="5.5" height="5.5" rx="1" stroke="currentColor" stroke-width="1.4" />
        </svg>
      );
    case "style":
      return (
        <svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path d="M4 4.5h10M9 4.5v9.5M6.5 14h5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
        </svg>
      );
    case "media":
      return (
        <svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2.5" y="3" width="13" height="12" rx="1.5" stroke="currentColor" stroke-width="1.4" />
          <circle cx="6.2" cy="6.8" r="1.1" fill="currentColor" />
          <path d="M3.5 13l3.6-3.6 2.6 2.5 2.2-2.2 2.6 3.3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      );
    case "monogram":
      return (
        <svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2.5" y="2.5" width="5" height="5" stroke="currentColor" stroke-width="1.4" />
          <rect x="10.5" y="2.5" width="5" height="5" stroke="currentColor" stroke-width="1.4" />
          <rect x="2.5" y="10.5" width="5" height="5" stroke="currentColor" stroke-width="1.4" />
          <path d="M10.5 10.5h2v2h-2zM13.5 13.5h2v2h-2zM13.5 10.5h2v1.5h-2zM10.5 13.5h1.5v2h-1.5z" fill="currentColor" />
        </svg>
      );
    case "domain":
      return (
        <svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="6.5" stroke="currentColor" stroke-width="1.4" />
          <path d="M2.8 9h12.4M9 2.5c2 1.8 3 4 3 6.5s-1 4.7-3 6.5c-2-1.8-3-4-3-6.5s1-4.7 3-6.5Z" stroke="currentColor" stroke-width="1.3" />
        </svg>
      );
    case "plan":
      return (
        <svg width="17" height="17" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2.5" y="3.5" width="13" height="11" rx="1.5" stroke="currentColor" stroke-width="1.4" />
          <path d="M2.5 7.5h13M5.5 11h3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
        </svg>
      );
  }
}

export function StudioApp() {
  const [history, setHistory] = useState<StudioHistoryState>(() =>
    createStudioHistory(getDefaultPersona()),
  );
  const [hydrated, setHydrated] = useState(false);
  const [customMedia, setCustomMedia] = useState<EditorialMediaAsset[]>([]);
  const [activeTab, setActiveTab] = useState<RailTab>("content");
  const [openSection, setOpenSection] = useState<StudioSectionId>("identity");
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const [fullscreen, setFullscreen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [slugCopied, setSlugCopied] = useState(false);

  const doc = history.present;

  const notify = (message: string) => {
    setToast(message);
  };

  const canvasScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    canvasScrollRef.current?.scrollTo({ top: 0 });
  }, [doc.id, doc.themeId]);

  // Hydrate from localStorage + optional URL params (?persona=..., ?theme=..., ?tenant=...)
  useEffect(() => {
    const stored = loadStudioState();
    const params = new URLSearchParams(window.location.search);
    const queryTenant = params.get("tenant");
    const queryPersona = params.get("persona");
    const queryTheme = params.get("theme");

    if (queryTenant) {
      const adminState = localAdminRepository.load();
      const matchedTenant = findTenantById(adminState, queryTenant);
      if (matchedTenant) {
        const tenantDoc = buildTenantPortfolioDocument(matchedTenant);
        if (isStudioThemeId(queryTheme)) {
          tenantDoc.themeId = queryTheme;
          tenantDoc.themeOptions.accentColor = STUDIO_THEME_CATALOG[queryTheme].defaultAccent;
          tenantDoc.themeOptions.fontPairing = STUDIO_THEME_CATALOG[queryTheme].defaultFontPairing;
        }
        setHistory(createStudioHistory(tenantDoc));
        setCustomMedia(stored?.customMedia ?? []);
        notify(`Impersonating tenant: ${matchedTenant.ownerName}`);
        setHydrated(true);
        return;
      }
    }

    if (queryPersona) {
      const p = getPersonaById(queryPersona);
      if (isStudioThemeId(queryTheme)) {
        p.themeId = queryTheme;
        p.themeOptions.accentColor = STUDIO_THEME_CATALOG[queryTheme].defaultAccent;
        p.themeOptions.fontPairing = STUDIO_THEME_CATALOG[queryTheme].defaultFontPairing;
      }
      setHistory(createStudioHistory(p));
      setCustomMedia(stored?.customMedia ?? []);
    } else if (stored) {
      const next = stored.doc;
      if (isStudioThemeId(queryTheme)) {
        next.themeId = queryTheme;
        next.themeOptions.accentColor = STUDIO_THEME_CATALOG[queryTheme].defaultAccent;
        next.themeOptions.fontPairing = STUDIO_THEME_CATALOG[queryTheme].defaultFontPairing;
      }
      setHistory(createStudioHistory(next));
      setCustomMedia(stored.customMedia);
    } else if (isStudioThemeId(queryTheme)) {
      const p = getDefaultPersona();
      p.themeId = queryTheme;
      p.themeOptions.accentColor = STUDIO_THEME_CATALOG[queryTheme].defaultAccent;
      p.themeOptions.fontPairing = STUDIO_THEME_CATALOG[queryTheme].defaultFontPairing;
      setHistory(createStudioHistory(p));
    }
    setHydrated(true);
  }, []);

  // Persist every change to localStorage once hydrated
  useEffect(() => {
    if (!hydrated) return;
    saveStudioState(doc, customMedia);
  }, [doc, customMedia, hydrated]);

  // Keyboard shortcuts for Undo / Redo + Escape fullscreen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && fullscreen) {
        setFullscreen(false);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        if (e.shiftKey) {
          setHistory((h) => redoStudioChange(h));
        } else {
          setHistory((h) => undoStudioChange(h));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen]);

  const updateDoc = (updater: (prev: PortfolioDocument) => PortfolioDocument) => {
    setHistory((prev) => pushStudioChange(prev, updater(prev.present)));
  };

  const handleSwitchPersona = (personaId: string) => {
    const next = getPersonaById(personaId);
    setHistory((prev) => pushStudioChange(prev, next));
    notify(`Loaded persona: ${next.identity.name}`);
  };

  const handleResetDemo = () => {
    const fresh = clearStudioState();
    setCustomMedia([]);
    setHistory(createStudioHistory(fresh));
    setActiveTab("content");
    setOpenSection("identity");
    setViewport("desktop");
    notify("Demo restored to default state");
  };

  const handleCopySlug = () => {
    const url = `https://${doc.slug}.monogram.cv`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setSlugCopied(true);
    notify(`Copied ${doc.slug}.monogram.cv`);
    window.setTimeout(() => setSlugCopied(false), 1800);
  };

  const handlePublish = () => {
    saveStudioState(doc, customMedia);
    notify(`Published live to ${doc.slug}.monogram.cv (Demo Saved)`);
  };

  const handleReadFileAsDataUrl = (
    file: File,
    onReady?: (dataUrl: string) => void,
  ) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) return;
      const asset: EditorialMediaAsset = {
        id: `upload-${Date.now().toString(36)}`,
        label: file.name.replace(/\.[^.]+$/, ""),
        category: "Portrait",
        url: result,
        aspect: "4:3",
      };
      setCustomMedia((prev) => [asset, ...prev]);
      onReady?.(result);
      notify(`Uploaded "${asset.label}" to Media library`);
    };
    reader.readAsDataURL(file);
  };

  const handleCanvasSelectSection = (section: StudioSectionId) => {
    setActiveTab("content");
    setOpenSection(section);
  };

  const allMedia = useMemo(
    () => [...customMedia, ...EDITORIAL_MEDIA_LIBRARY],
    [customMedia],
  );

  const ActiveThemeComponent = STUDIO_THEME_COMPONENTS[doc.themeId];
  const activeThemeMeta = STUDIO_THEME_CATALOG[doc.themeId];

  const frameWidthClass =
    viewport === "mobile"
      ? "w-[390px]"
      : viewport === "tablet"
        ? "w-[768px]"
        : "w-full";

  return (
    <div class="flex h-screen w-screen flex-col overflow-hidden bg-[#0A0B0E] text-[#F3F2EE]">
      {/* TOP BAR — 52px Obsidian Chrome */}
      <header class="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0A0B0E] px-3">
        {/* Left: Brand mark + 3-Surface Workspace Switcher + Live Slug Pill */}
        <div class="flex min-w-0 items-center gap-3">
          <a
            href="/"
            class="flex shrink-0 items-center gap-2 whitespace-nowrap text-[14px] font-semibold tracking-[-0.02em] text-[#F3F2EE]"
          >
            <span class="flex h-6 w-6 items-center justify-center rounded-[3px] border border-[#B88B4A]/45 bg-[#13151A] font-serif text-[13px] text-[#B88B4A]">
              M
            </span>
            <span>monogram.cv</span>
          </a>

          <div class="h-4 w-px bg-white/[0.08]" aria-hidden="true" />

          {/* 3-Surface Workspace Switcher: Landing · Studio · Owner */}
          <nav
            aria-label="Workspace switcher"
            class="flex shrink-0 items-center rounded-[5px] border border-white/[0.08] bg-[#13151A] p-0.5 text-[11.5px]"
          >
            <a
              href="/"
              class="marketing-press whitespace-nowrap rounded-[4px] px-2.5 py-1 text-white/55 hover:text-[#F3F2EE]"
            >
              Landing
            </a>
            <a
              href="/studio"
              aria-current="page"
              class="marketing-press whitespace-nowrap rounded-[4px] bg-white/[0.1] px-2.5 py-1 font-medium text-[#F3F2EE]"
            >
              Studio
            </a>
            <a
              href="/admin"
              class="marketing-press whitespace-nowrap rounded-[4px] px-2.5 py-1 text-white/55 hover:text-[#F3F2EE]"
            >
              Owner
            </a>
          </nav>

          {/* Live Slug Pill + Copy */}
          <div class="hidden items-center gap-1.5 rounded-[5px] border border-white/[0.08] bg-[#13151A] py-1 pl-2.5 pr-1.5 xl:flex">
            <span class="max-w-[190px] truncate font-mono text-[11px] text-white/75">
              {doc.slug}.monogram.cv
            </span>
            <button
              type="button"
              onClick={handleCopySlug}
              class="marketing-press rounded-[3px] border border-white/[0.08] bg-[#0A0B0E] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/65 hover:border-white/25 hover:text-white"
            >
              {slugCopied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        {/* Center: Persona Switcher + Desktop/Tablet/Mobile Toggle */}
        <div class="flex shrink-0 items-center gap-2.5">
          <label class="sr-only" for="studio-persona-select">Switch demo persona</label>
          <select
            id="studio-persona-select"
            value={DEMO_PERSONAS.some((p) => p.id === doc.id) ? doc.id : "__custom__"}
            onChange={(e) => {
              const val = (e.currentTarget as HTMLSelectElement).value;
              if (val !== "__custom__") handleSwitchPersona(val);
            }}
            class="marketing-press h-8 rounded-[5px] border border-white/[0.09] bg-[#13151A] px-2.5 text-[12px] text-[#F3F2EE] focus:border-[#B88B4A]/65 focus:outline-none"
          >
            {!DEMO_PERSONAS.some((p) => p.id === doc.id) && (
              <option value="__custom__" class="bg-[#13151A] text-[#B88B4A]">
                {doc.identity.name} (Impersonated)
              </option>
            )}
            {DEMO_PERSONAS.map((persona) => (
              <option key={persona.id} value={persona.id} class="bg-[#13151A] text-[#F3F2EE]">
                {persona.identity.name}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Preview viewport size"
            class="hidden items-center rounded-[5px] border border-white/[0.08] bg-[#13151A] p-0.5 text-[11px] md:flex"
          >
            {(["desktop", "tablet", "mobile"] as ViewportMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={viewport === mode}
                onClick={() => setViewport(mode)}
                class={`marketing-press whitespace-nowrap rounded-[4px] px-2.5 py-1 capitalize ${
                  viewport === mode
                    ? "bg-white/[0.12] font-medium text-[#F3F2EE]"
                    : "text-white/50 hover:text-white/85"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Plan Trigger, Undo/Redo (0.42 disabled contrast), Reset Demo, Publish */}
        <div class="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("plan")}
            class={`marketing-press hidden whitespace-nowrap rounded-[5px] border px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.11em] lg:inline-flex ${
              doc.plan === "pro"
                ? "border-[#B88B4A]/45 bg-[#B88B4A]/10 text-[#B88B4A] hover:border-[#B88B4A]"
                : "border-white/[0.09] bg-[#13151A] text-white/70 hover:border-white/25 hover:text-white"
            }`}
          >
            {doc.plan === "pro" ? "Pro Plan" : "Free Plan"}
          </button>

          <div class="hidden items-center rounded-[5px] border border-white/[0.08] bg-[#13151A] p-0.5 sm:flex">
            <button
              type="button"
              aria-label="Undo"
              title="Undo (Cmd/Ctrl+Z)"
              disabled={history.past.length === 0}
              onClick={() => setHistory((h) => undoStudioChange(h))}
              class="marketing-press rounded-[3px] px-2 py-1 font-mono text-[12px] text-white/85 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:text-[rgba(255,255,255,0.42)] disabled:hover:bg-transparent"
            >
              ↶
            </button>
            <button
              type="button"
              aria-label="Redo"
              title="Redo (Cmd/Ctrl+Shift+Z)"
              disabled={history.future.length === 0}
              onClick={() => setHistory((h) => redoStudioChange(h))}
              class="marketing-press rounded-[3px] px-2 py-1 font-mono text-[12px] text-white/85 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:text-[rgba(255,255,255,0.42)] disabled:hover:bg-transparent"
            >
              ↷
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetDemo}
            class="marketing-press whitespace-nowrap rounded-[5px] border border-white/[0.09] bg-[#13151A] px-2.5 py-1.5 text-[11.5px] text-white/70 hover:border-white/25 hover:text-[#F3F2EE]"
          >
            Reset Demo
          </button>

          <button
            type="button"
            onClick={handlePublish}
            class="marketing-press whitespace-nowrap rounded-[5px] bg-[#F3F2EE] px-3.5 py-1.5 text-[11.5px] font-semibold text-[#0A0B0E] hover:bg-white"
          >
            Publish
          </button>
        </div>
      </header>

      {/* WORKSPACE BODY — 56px Rail + 360px Inspector + Live Interactive Canvas */}
      <div class="flex min-h-0 flex-1 overflow-hidden">
        {/* Far-Left Icon Rail (56px) */}
        <aside
          aria-label="Studio tools"
          class="flex w-[56px] shrink-0 flex-col items-center gap-1 border-r border-white/[0.08] bg-[#0A0B0E] py-2.5"
        >
          {RAIL_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-pressed={active}
                title={item.label}
                onClick={() => setActiveTab(item.id)}
                class={`studio-btn relative flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-[6px] ${
                  active
                    ? "bg-white/[0.09] text-[#F3F2EE]"
                    : "text-white/45 hover:bg-white/[0.04] hover:text-white/80"
                }`}
              >
                {active && (
                  <span
                    class="absolute left-0 top-2.5 bottom-2.5 w-[2px] rounded-r bg-[#C8A97E]"
                    aria-hidden="true"
                  />
                )}
                <RailIcon id={item.id} />
                <span class="text-[8.5px] font-medium tracking-[0.04em]">
                  {item.short}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Left Contextual Inspector (360px) */}
        <aside
          aria-label="Contextual inspector"
          class="studio-scroll flex w-[360px] shrink-0 flex-col overflow-y-auto border-r border-white/[0.08] bg-[#13151A] p-4"
        >
          <div class="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <div class="text-[10px] font-medium uppercase tracking-[0.14em] text-[#C8A97E]">
                Inspector
              </div>
              <h1 class="mt-0.5 text-[14px] font-semibold tracking-[-0.015em] text-[#F3F2EE]">
                {RAIL_ITEMS.find((r) => r.id === activeTab)?.label}
              </h1>
            </div>
            <span class="font-mono text-[10px] uppercase tracking-[0.1em] text-white/35">
              Demo Mode
            </span>
          </div>

          {activeTab === "content" && (
            <ContentInspector
              doc={doc}
              openSection={openSection}
              onSelectSection={setOpenSection}
              onUpdate={updateDoc}
              onUploadLocalImage={(file, cb) => handleReadFileAsDataUrl(file, cb)}
            />
          )}
          {activeTab === "themes" && (
            <ThemesInspector doc={doc} onUpdate={updateDoc} />
          )}
          {activeTab === "style" && (
            <StyleInspector doc={doc} onUpdate={updateDoc} />
          )}
          {activeTab === "media" && (
            <MediaInspector
              doc={doc}
              mediaAssets={allMedia}
              onUpdate={updateDoc}
              onUploadFile={(file) => handleReadFileAsDataUrl(file)}
              onNotify={notify}
            />
          )}
          {activeTab === "monogram" && (
            <MonogramQrInspector
              doc={doc}
              onUpdate={updateDoc}
              onNotify={notify}
            />
          )}
          {activeTab === "domain" && (
            <DomainSeoInspector
              doc={doc}
              onUpdate={updateDoc}
              onNotify={notify}
            />
          )}
          {activeTab === "plan" && (
            <PlanUsageInspector
              doc={doc}
              customMedia={customMedia}
              onUpdate={updateDoc}
              onOpenUpgradeModal={() => setUpgradeModalOpen(true)}
              onNotify={notify}
            />
          )}
        </aside>

        {/* Right Live Interactive Canvas */}
        <section
          aria-label="Live portfolio canvas"
          class="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#08090C]"
        >
          {/* Canvas Chrome Subbar */}
          <div class="flex h-10 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0B0C0F]/80 px-4">
            <div class="flex items-center gap-3 font-mono text-[10.5px] text-white/50 studio-tabular">
              <span class="uppercase tracking-[0.12em] text-white/80">
                {activeThemeMeta.name}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeThemeMeta.subtitle}</span>
              <span aria-hidden="true">·</span>
              <span class="uppercase">{viewport}</span>
            </div>

            <button
              type="button"
              onClick={() => setFullscreen(true)}
              class="studio-btn whitespace-nowrap rounded-[4px] border border-white/[0.1] bg-[#13151A] px-2.5 py-1 text-[11px] font-medium text-white/80 hover:border-white/25 hover:text-white"
            >
              Open Fullscreen Preview ↗
            </button>
          </div>

          {/* Framed Interactive Portfolio Viewport */}
          <div
            ref={canvasScrollRef}
            class="studio-scroll flex flex-1 justify-center overflow-y-auto p-4 sm:p-6"
          >
            <div
              class={`studio-scroll h-fit min-h-full overflow-hidden rounded-[6px] border border-white/[0.1] transition-[width] duration-300 ease-out ${frameWidthClass}`}
              style={{
                backgroundColor: activeThemeMeta.canvasBg,
                maxWidth: "100%",
              }}
            >
              <ActiveThemeComponent
                doc={doc}
                viewportMode={viewport}
                onSelectSection={handleCanvasSelectSection}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Fullscreen Live Portfolio Preview Overlay */}
      {fullscreen && (
        <div
          class="fixed inset-0 z-50 flex flex-col bg-[#090A0D] studio-sheet-in"
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen portfolio preview"
        >
          <div class="flex h-12 shrink-0 items-center justify-between border-b border-white/[0.09] bg-[#0B0C0F] px-5">
            <div class="flex items-center gap-3">
              <span class="font-mono text-[11px] text-white/75">
                {doc.slug}.monogram.cv
              </span>
              <div class="flex items-center gap-1 overflow-x-auto rounded-[5px] border border-white/[0.08] bg-[#13151A] p-0.5">
                {STUDIO_THEME_LIST.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      updateDoc((prev) => ({
                        ...prev,
                        themeId: t.id,
                        themeOptions: {
                          ...prev.themeOptions,
                          accentColor: t.defaultAccent,
                          fontPairing: t.defaultFontPairing,
                        },
                      }))
                    }
                    class={`studio-btn whitespace-nowrap rounded-[4px] px-2.5 py-1 text-[11px] ${
                      doc.themeId === t.id
                        ? "bg-white/[0.12] font-medium text-white"
                        : "text-white/50 hover:text-white/85"
                    }`}
                  >
                    {t.name}
                    {t.tier === "pro" && (
                      <span class="ml-1 font-mono text-[9px] uppercase text-[#C8A97E]">
                        Pro
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFullscreen(false)}
              class="studio-btn rounded-[4px] border border-white/15 px-3 py-1 text-[11px] font-medium text-white hover:border-white/35"
            >
              Exit Preview [Esc]
            </button>
          </div>
          <div class="studio-scroll flex-1 overflow-y-auto">
            <ActiveThemeComponent doc={doc} viewportMode="desktop" />
          </div>
        </div>
      )}

      {/* Pro Upgrade Preview Modal */}
      <ProUpgradeModal
        open={upgradeModalOpen}
        doc={doc}
        onClose={() => setUpgradeModalOpen(false)}
        onTogglePreviewPlan={() => {
          const nextPlan = doc.plan === "pro" ? "free" : "pro";
          updateDoc((prev) => ({
            ...prev,
            plan: nextPlan,
            themeOptions: {
              ...prev.themeOptions,
              hideFooterBadge: nextPlan === "pro" ? prev.themeOptions.hideFooterBadge : false,
            },
          }));
          notify(
            nextPlan === "pro"
              ? "Preview plan switched to Pro — all 6 themes & unbranded mode unlocked"
              : "Preview plan switched to Free tier",
          );
        }}
      />

      {/* Origin-aware Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          class="studio-popover-in fixed right-5 bottom-5 z-50 flex items-center gap-2.5 rounded-[6px] border border-white/15 bg-[#13151A] px-4 py-2.5 text-[12px] text-[#F3F2EE]"
        >
          <span class="h-1.5 w-1.5 rounded-full bg-[#B88B4A]" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default StudioApp;
