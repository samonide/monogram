import {
  isSectionVisible,
  type PortfolioSchemaV1 as PortfolioProfile,
  type SectionKey,
} from "../../lib/schema/portfolio";
import { THEME_REGISTRY } from "../../themes/registry";

export const HISTORY_LIMIT = 50;

export interface EditorHistoryState {
  past: PortfolioProfile[];
  present: PortfolioProfile;
  future: PortfolioProfile[];
}

export function createHistoryState(initial: PortfolioProfile): EditorHistoryState {
  return {
    past: [],
    present: structuredClone(initial),
    future: [],
  };
}

export function pushHistory(
  state: EditorHistoryState,
  next: PortfolioProfile,
  options: { coalesce?: boolean } = {},
): EditorHistoryState {
  const snapshot = structuredClone(next);
  if (JSON.stringify(state.present) === JSON.stringify(snapshot)) {
    return state;
  }
  if (options.coalesce && state.past.length > 0) {
    return {
      past: state.past,
      present: snapshot,
      future: [],
    };
  }
  const past = [...state.past, state.present];
  const trimmedPast = past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past;
  return {
    past: trimmedPast,
    present: snapshot,
    future: [],
  };
}

export function undoHistory(state: EditorHistoryState): EditorHistoryState {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future].slice(0, HISTORY_LIMIT),
  };
}

export function redoHistory(state: EditorHistoryState): EditorHistoryState {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  return {
    past: [...state.past, state.present].slice(-HISTORY_LIMIT),
    present: next,
    future: state.future.slice(1),
  };
}

export function canUndo(state: EditorHistoryState): boolean {
  return state.past.length > 0;
}

export function canRedo(state: EditorHistoryState): boolean {
  return state.future.length > 0;
}

export interface ProfileDiffItem {
  group: string;
  summary: string;
}

const SECTION_LABELS: Record<SectionKey, string> = {
  about: "About",
  highlights: "Highlights",
  work: "Work",
  services: "Services",
  credentials: "Credentials",
  contact: "Contact",
};

const ALL_SECTIONS: readonly SectionKey[] = [
  "about",
  "highlights",
  "work",
  "services",
  "credentials",
  "contact",
];

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/**
 * Compute a concise, section-grouped summary of unpublished changes between
 * `published` and `draft` for the Publish Review Changes modal.
 */
export function computeProfileDiff(
  published: PortfolioProfile | null,
  draft: PortfolioProfile,
): ProfileDiffItem[] {
  if (!published) {
    return [
      {
        group: "First Publish",
        summary: `Publish ${draft.identity.fullName} with ${THEME_REGISTRY[draft.theme.id].name} theme`,
      },
    ];
  }

  const items: ProfileDiffItem[] = [];

  if (published.theme.id !== draft.theme.id) {
    items.push({
      group: "Theme",
      summary: `${THEME_REGISTRY[published.theme.id].name} -> ${THEME_REGISTRY[draft.theme.id].name}`,
    });
  }
  if (published.theme.accentColor.toLowerCase() !== draft.theme.accentColor.toLowerCase()) {
    items.push({
      group: "Theme",
      summary: `Accent color ${published.theme.accentColor} -> ${draft.theme.accentColor}`,
    });
  }
  if (published.theme.hideFooterBadge !== draft.theme.hideFooterBadge) {
    items.push({
      group: "Theme",
      summary: draft.theme.hideFooterBadge ? "Hidden footer badge" : "Shown footer badge",
    });
  }
  if (!sameJson(published.styleTokens, draft.styleTokens)) {
    items.push({
      group: "Styles",
      summary: "Updated typography, density, or corner radius tokens",
    });
  }

  // Identity
  if (published.identity.fullName !== draft.identity.fullName) {
    items.push({ group: "Identity", summary: `Updated name to "${draft.identity.fullName}"` });
  }
  if (published.identity.headline !== draft.identity.headline) {
    items.push({ group: "Identity", summary: "Updated headline" });
  }
  if ((published.identity.location ?? "") !== (draft.identity.location ?? "")) {
    items.push({ group: "Identity", summary: "Updated location" });
  }
  if (!sameJson(published.identity.avatar, draft.identity.avatar)) {
    items.push({ group: "Identity", summary: "Updated portrait / monogram" });
  }
  if (published.identity.preset !== draft.identity.preset) {
    items.push({ group: "Identity", summary: `Changed role preset to ${draft.identity.preset}` });
  }
  if (!sameJson(published.availability, draft.availability)) {
    items.push({ group: "Identity", summary: "Updated availability status" });
  }

  // About
  if (
    published.about.bio !== draft.about.bio ||
    (published.about.titleOverride ?? "") !== (draft.about.titleOverride ?? "")
  ) {
    items.push({ group: "About", summary: "Updated biography or heading" });
  }

  // Highlights
  if (!sameJson(published.highlights.items, draft.highlights.items)) {
    const delta = draft.highlights.items.length - published.highlights.items.length;
    items.push({
      group: "Highlights",
      summary:
        delta > 0
          ? `Added ${delta} highlight${delta === 1 ? "" : "s"}`
          : delta < 0
            ? `Removed ${Math.abs(delta)} highlight${delta === -1 ? "" : "s"}`
            : "Updated highlights",
    });
  }

  // Work
  if (
    !sameJson(published.work.items, draft.work.items) ||
    (published.work.titleOverride ?? "") !== (draft.work.titleOverride ?? "")
  ) {
    const delta = draft.work.items.length - published.work.items.length;
    if (delta === 1) {
      const added = draft.work.items.find(
        (w) => !published.work.items.some((pw) => pw.id === w.id),
      );
      items.push({
        group: "Work",
        summary: added ? `+1 project ("${added.title}")` : "+1 project",
      });
    } else if (delta > 1) {
      items.push({ group: "Work", summary: `+${delta} projects added` });
    } else if (delta < 0) {
      items.push({
        group: "Work",
        summary: `Removed ${Math.abs(delta)} project${delta === -1 ? "" : "s"}`,
      });
    } else {
      items.push({ group: "Work", summary: "Updated project details" });
    }
  }

  // Services
  if (
    !sameJson(published.services.items, draft.services.items) ||
    (published.services.titleOverride ?? "") !== (draft.services.titleOverride ?? "")
  ) {
    items.push({ group: "Services", summary: "Updated services" });
  }

  // Credentials
  if (
    !sameJson(published.credentials.items, draft.credentials.items) ||
    (published.credentials.titleOverride ?? "") !== (draft.credentials.titleOverride ?? "") ||
    !sameJson(published.publications, draft.publications)
  ) {
    items.push({ group: "Credentials", summary: "Updated credentials or publications" });
  }

  // Contact & Inquiry
  if (!sameJson(published.contact, draft.contact) || !sameJson(published.inquiry, draft.inquiry)) {
    items.push({ group: "Contact", summary: "Updated contact action, links, or inquiry settings" });
  }

  // Section order
  if (!sameJson(published.sectionOrder, draft.sectionOrder)) {
    items.push({ group: "Sections", summary: "Reordered page sections" });
  }

  // Visibility
  for (const key of ALL_SECTIONS) {
    const prevVis = isSectionVisible(published, key);
    const nextVis = isSectionVisible(draft, key);
    if (prevVis !== nextVis) {
      items.push({
        group: "Visibility",
        summary: `${nextVis ? "Showed" : "Hid"} ${SECTION_LABELS[key]}`,
      });
    }
  }

  // SEO
  if (!sameJson(published.seo, draft.seo)) {
    items.push({ group: "SEO", summary: "Updated SEO title, description, social image, or indexing" });
  }

  return items;
}

export interface PortfolioAsset {
  url: string;
  label: string;
  source: "avatar" | "work" | "gallery" | "seo";
}

export function collectPortfolioAssets(profile: PortfolioProfile): PortfolioAsset[] {
  const seen = new Set<string>();
  const assets: PortfolioAsset[] = [];
  const push = (url: string | undefined, label: string, source: PortfolioAsset["source"]) => {
    const clean = url?.trim();
    if (!clean || !clean.startsWith("https://") || seen.has(clean)) return;
    seen.add(clean);
    assets.push({ url: clean, label, source });
  };

  push(profile.identity.avatar.imageUrl, "Portrait", "avatar");
  push(profile.seo?.ogImageUrl, "Social OG Image", "seo");
  for (const item of profile.work.items) {
    push(item.thumbnailUrl, `${item.title || "Project"} cover`, "work");
    for (const img of item.gallery ?? []) {
      push(img.url, img.alt || `${item.title || "Project"} gallery`, "gallery");
    }
  }
  return assets;
}
