import {
  FREE_WORK_ITEM_LIMIT,
  PRO_WORK_ITEM_LIMIT,
  type Plan,
  type PortfolioSchemaV1 as Profile,
} from "./schema/portfolio";
import { THEME_REGISTRY } from "../themes/registry";
import { EDITOR_SECTIONS, type EditorSection } from "./dashboard/state";

export interface StudioSection {
  id: EditorSection;
  label: string;
  status: string;
  enabled: boolean;
  toggleable: boolean;
}

export const REORDERABLE_SECTIONS: readonly EditorSection[] = [
  "about",
  "highlights",
  "work",
  "services",
  "credentials",
  "contact",
];

export function workLimit(plan: Plan): number {
  return plan === "pro" ? PRO_WORK_ITEM_LIMIT : FREE_WORK_ITEM_LIMIT;
}

function filled(...values: Array<string | number | boolean | null | undefined>): boolean {
  return values.some((value) =>
    typeof value === "string" ? value.trim().length > 0 : Boolean(value),
  );
}

function sectionHasContent(profile: Profile, section: EditorSection): boolean {
  switch (section) {
    case "identity":
      return filled(profile.identity.fullName, profile.identity.headline, profile.identity.location);
    case "about":
      return filled(profile.about.bio);
    case "highlights":
      return (profile.highlights.items?.length ?? 0) > 0;
    case "work":
      return profile.work.items.length > 0;
    case "services":
      return profile.services.items.length > 0;
    case "credentials":
      return profile.credentials.items.length > 0;
    case "contact":
      return filled(profile.contact.ctaHeading, profile.contact.primaryAction?.value) ||
        profile.contact.links.length > 0;
    default:
      return false;
  }
}

function isToggleable(section: EditorSection): boolean {
  return section !== "identity" && section !== "contact";
}

function isEnabled(profile: Profile, section: EditorSection): boolean {
  if (!isToggleable(section)) return true;
  return (profile[section] as { enabled: boolean }).enabled;
}

export function sectionStatus(profile: Profile, section: EditorSection, plan: Plan): string {
  if (!isEnabled(profile, section)) return "Off";
  if (section === "work") {
    return `${profile.work.items.length} of ${workLimit(plan)}`;
  }
  return sectionHasContent(profile, section) ? "Filled" : "Empty";
}

/** Content-mode rows in profile.sectionOrder order, Identity pinned first. */
export function studioSections(profile: Profile, plan: Plan): StudioSection[] {
  const order = ["identity", ...profile.sectionOrder] as EditorSection[];
  // sectionOrder may omit sections (schema allows 0-6); every section still shows.
  for (const section of EDITOR_SECTIONS) {
    if (!order.includes(section.id)) order.push(section.id);
  }
  const seen = new Set<EditorSection>();
  const rows: StudioSection[] = [];
  for (const id of order) {
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({
      id,
      label: id.charAt(0).toUpperCase() + id.slice(1),
      status: sectionStatus(profile, id, plan),
      enabled: isEnabled(profile, id),
      toggleable: isToggleable(id),
    });
  }
  return rows;
}

/** Move one reorderable section in sectionOrder; null when already at the bound. */
export function moveSectionOrder(
  order: readonly string[],
  section: EditorSection,
  direction: -1 | 1,
): string[] | null {
  const index = order.indexOf(section);
  if (index < 0) return null;
  const nextIndex = index + direction;
  if (nextIndex < 0 || nextIndex >= order.length) return null;
  const next = [...order];
  const [moved] = next.splice(index, 1);
  if (!moved) return null;
  next.splice(nextIndex, 0, moved);
  return next;
}

export function themeIsLocked(themeId: keyof typeof THEME_REGISTRY, plan: Plan): boolean {
  return plan === "free" && THEME_REGISTRY[themeId].tier === "pro";
}

export function themeLockNotice(
  themeId: keyof typeof THEME_REGISTRY,
  billingAvailable: boolean,
): string {
  const name = THEME_REGISTRY[themeId].name;
  return billingAvailable
    ? `${name} is a Pro theme. Upgrade to use it \u2014 Free includes Precision Index and Field Notes.`
    : `${name} is a Pro theme. Pro upgrades are coming soon \u2014 Free includes Precision Index and Field Notes.`;
}

export const FOOTER_BADGE_LOCK_NOTICE = "Hiding the footer badge is a Pro feature. Pro upgrades are coming soon.";
