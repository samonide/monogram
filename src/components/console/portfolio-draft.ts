import * as portfolioContract from "../../lib/schema/portfolio";
import type {
  PortfolioSchemaV1 as PortfolioProfile,
  SectionKey,
} from "../../lib/schema/portfolio";

export type EditorSection = "identity" | SectionKey;

export interface DraftValidationError {
  section: EditorSection;
  fieldId: string;
  message: string;
}

const SECTION_KEYS: readonly SectionKey[] = [
  "about",
  "highlights",
  "work",
  "services",
  "credentials",
  "contact",
];

export const EDITOR_SECTIONS: ReadonlyArray<{ id: EditorSection; label: string }> = [
  { id: "identity", label: "Identity" },
  { id: "about", label: "About" },
  { id: "highlights", label: "Highlights" },
  { id: "work", label: "Work" },
  { id: "services", label: "Services" },
  { id: "credentials", label: "Credentials" },
  { id: "contact", label: "Contact" },
];

function trimOptional(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function isSectionKey(value: string): value is SectionKey {
  return (SECTION_KEYS as readonly string[]).includes(value);
}

/**
 * Normalize the in-memory draft for save/publish:
 * - trim entered values
 * - remove optional empty strings so https URL fields stay optional
 * - drop empty newly-added rows (never persist blank rows)
 */
export function cleanPortfolioDraft(profile: PortfolioProfile): PortfolioProfile {
  const next = structuredClone(profile);

  next.identity.fullName = next.identity.fullName.trim();
  next.identity.headline = next.identity.headline.trim();
  next.identity.location = trimOptional(next.identity.location);
  next.identity.avatar.initials = next.identity.avatar.initials.trim().toUpperCase();
  next.identity.avatar.imageUrl = trimOptional(next.identity.avatar.imageUrl);
  if (next.identity.avatar.mode === "monogram") {
    delete next.identity.avatar.imageUrl;
  }

  next.about.bio = next.about.bio.trim();
  next.about.titleOverride = trimOptional(next.about.titleOverride);

  next.highlights.titleOverride = trimOptional(next.highlights.titleOverride);
  next.highlights.items = next.highlights.items
    .filter((item) => item.label.trim().length > 0 || item.value.trim().length > 0)
    .map((item) => ({
      ...item,
      label: item.label.trim(),
      value: item.value.trim(),
    }));

  next.work.titleOverride = trimOptional(next.work.titleOverride);
  next.work.items = next.work.items
    .filter(
      (item) =>
        item.title.trim().length > 0 ||
        item.description.trim().length > 0 ||
        Boolean(item.subtitle?.trim()) ||
        Boolean(item.tag?.trim()) ||
        Boolean(item.url?.trim()) ||
        Boolean(item.thumbnailUrl?.trim()),
    )
    .map((item) => ({
      ...item,
      title: item.title.trim(),
      subtitle: trimOptional(item.subtitle),
      description: item.description.trim(),
      url: trimOptional(item.url),
      tag: trimOptional(item.tag),
      thumbnailUrl: trimOptional(item.thumbnailUrl),
    }));

  next.services.titleOverride = trimOptional(next.services.titleOverride);
  next.services.items = next.services.items
    .filter(
      (item) =>
        item.name.trim().length > 0 ||
        Boolean(item.description?.trim()) ||
        Boolean(item.meta?.trim()),
    )
    .map((item) => ({
      ...item,
      name: item.name.trim(),
      description: trimOptional(item.description),
      meta: trimOptional(item.meta),
    }));

  next.credentials.titleOverride = trimOptional(next.credentials.titleOverride);
  next.credentials.items = next.credentials.items
    .filter(
      (item) =>
        item.title.trim().length > 0 ||
        item.organization.trim().length > 0 ||
        Boolean(item.period?.trim()),
    )
    .map((item) => ({
      ...item,
      title: item.title.trim(),
      organization: item.organization.trim(),
      period: trimOptional(item.period),
    }));

  next.contact.ctaHeading = trimOptional(next.contact.ctaHeading);
  next.contact.primaryAction.label = next.contact.primaryAction.label.trim();
  next.contact.primaryAction.value = next.contact.primaryAction.value.trim();
  next.contact.links = next.contact.links
    .filter(
      (link) =>
        link.url.trim().length > 0 ||
        (link.label?.trim().length ?? 0) > 0,
    )
    .map((link) => ({
      ...link,
      label: trimOptional(link.label),
      url: link.url.trim(),
    }));

  return next;
}

function sectionForRoot(root: string): EditorSection {
  return root === "identity" || isSectionKey(root) ? root : "identity";
}

/**
 * Validate the cleaned draft with PortfolioSchemaV1. Returns field-level
 * errors with stable DOM ids so the dashboard can focus the first bad input.
 */
export function validatePortfolioDraft(profile: PortfolioProfile): DraftValidationError[] {
  const cleaned = cleanPortfolioDraft(profile);
  const parsed = portfolioContract.PortfolioSchemaV1.safeParse(cleaned);
  if (parsed.success) return [];

  const seen = new Set<string>();
  const errors: DraftValidationError[] = [];
  for (const issue of parsed.error.issues) {
    const path = issue.path.map((part) => String(part));
    const root = path[0] ?? "identity";
    const fieldId = `field-${path.join("-")}`;
    if (seen.has(fieldId)) continue;
    seen.add(fieldId);
    errors.push({
      section: sectionForRoot(root),
      fieldId,
      message: issue.message,
    });
  }
  return errors;
}
