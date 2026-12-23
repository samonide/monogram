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

type WorkItem = PortfolioProfile["work"]["items"][number];
type WorkMetric = NonNullable<WorkItem["metrics"]>[number];
type WorkGallery = NonNullable<WorkItem["gallery"]>[number];

function trimOptional(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function isSectionKey(value: string): value is SectionKey {
  return (SECTION_KEYS as readonly string[]).includes(value);
}

function cleanMetrics(rows: ReadonlyArray<WorkMetric>): WorkMetric[] | undefined {
  const cleaned = rows
    .filter((row) => row.label.trim().length > 0 || row.value.trim().length > 0)
    .map((row) => ({ label: row.label.trim(), value: row.value.trim() }));
  return cleaned.length > 0 ? cleaned : undefined;
}

function cleanGallery(rows: ReadonlyArray<WorkGallery>): WorkGallery[] | undefined {
  const cleaned: WorkGallery[] = [];
  for (const row of rows) {
    const url = row.url.trim();
    const alt = trimOptional(row.alt);
    const caption = trimOptional(row.caption);
    if (!url && !alt && !caption) continue;
    cleaned.push({ url, alt, caption });
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function hasWorkContent(item: WorkItem): boolean {
  return (
    item.title.trim().length > 0 ||
    item.description.trim().length > 0 ||
    Boolean(item.subtitle?.trim()) ||
    Boolean(item.tag?.trim()) ||
    Boolean(item.url?.trim()) ||
    Boolean(item.thumbnailUrl?.trim()) ||
    Boolean(item.body?.trim()) ||
    Boolean(item.role?.trim()) ||
    Boolean(item.period?.trim()) ||
    Boolean(item.documentUrl?.trim()) ||
    Boolean(item.metrics?.some((row) => row.label.trim() || row.value.trim())) ||
    Boolean(item.gallery?.some((row) => row.url.trim() || row.alt?.trim() || row.caption?.trim()))
  );
}

/**
 * Normalize the in-memory draft for save/publish:
 * - trim entered values
 * - remove optional empty strings so https URL fields stay optional
 * - drop empty newly-added rows and empty optional arrays (never persist blank rows)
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

  if (next.availability) {
    next.availability = {
      ...next.availability,
      note: trimOptional(next.availability.note),
      updatedAt: trimOptional(next.availability.updatedAt),
    };
  }

  if (next.languages) {
    const languages = next.languages
      .map((language) => language.trim())
      .filter((language) => language.length > 0);
    next.languages = languages.length > 0 ? languages : undefined;
  }
  next.cvUrl = trimOptional(next.cvUrl);

  next.highlights.titleOverride = trimOptional(next.highlights.titleOverride);
  next.highlights.items = next.highlights.items
    .filter((item) => item.label.trim().length > 0 || item.value.trim().length > 0)
    .map((item) => ({
      ...item,
      label: item.label.trim(),
      value: item.value.trim(),
    }));

  if (next.testimonials) {
    const testimonials = next.testimonials
      .filter(
        (row) =>
          row.quote.trim().length > 0 ||
          row.author.trim().length > 0 ||
          Boolean(row.role?.trim()),
      )
      .map((row) => ({
        ...row,
        quote: row.quote.trim(),
        author: row.author.trim(),
        role: trimOptional(row.role),
      }));
    next.testimonials = testimonials.length > 0 ? testimonials : undefined;
  }

  next.work.titleOverride = trimOptional(next.work.titleOverride);
  next.work.items = next.work.items.filter(hasWorkContent).map((item) => ({
    ...item,
    title: item.title.trim(),
    subtitle: trimOptional(item.subtitle),
    description: item.description.trim(),
    url: trimOptional(item.url),
    tag: trimOptional(item.tag),
    thumbnailUrl: trimOptional(item.thumbnailUrl),
    body: trimOptional(item.body),
    role: trimOptional(item.role),
    period: trimOptional(item.period),
    documentUrl: trimOptional(item.documentUrl),
    metrics: item.metrics ? cleanMetrics(item.metrics) : undefined,
    gallery: item.gallery ? cleanGallery(item.gallery) : undefined,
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

  if (next.publications) {
    const publications = next.publications
      .filter(
        (row) =>
          row.title.trim().length > 0 ||
          Boolean(row.venue?.trim()) ||
          Boolean(row.year?.trim()) ||
          Boolean(row.doi?.trim()) ||
          Boolean(row.url?.trim()),
      )
      .map((row) => ({
        ...row,
        title: row.title.trim(),
        venue: trimOptional(row.venue),
        year: trimOptional(row.year),
        doi: trimOptional(row.doi),
        url: trimOptional(row.url),
      }));
    next.publications = publications.length > 0 ? publications : undefined;
  }

  if (next.faq) {
    const faq = next.faq
      .filter((row) => row.question.trim().length > 0 || row.answer.trim().length > 0)
      .map((row) => ({
        ...row,
        question: row.question.trim(),
        answer: row.answer.trim(),
      }));
    next.faq = faq.length > 0 ? faq : undefined;
  }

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

  if (next.inquiry) {
    const topics = next.inquiry.topics
      ?.map((topic) => topic.trim())
      .filter((topic) => topic.length > 0);
    next.inquiry = {
      ...next.inquiry,
      heading: trimOptional(next.inquiry.heading),
      intro: trimOptional(next.inquiry.intro),
      successMessage: trimOptional(next.inquiry.successMessage),
      topics: topics && topics.length > 0 ? topics : undefined,
    };
  }

  if (next.seo) {
    const title = trimOptional(next.seo.title);
    const description = trimOptional(next.seo.description);
    const ogImageUrl = trimOptional(next.seo.ogImageUrl);
    const noIndex = next.seo.noIndex === true ? true : undefined;
    next.seo =
      title || description || ogImageUrl || noIndex
        ? { title, description, ogImageUrl, noIndex }
        : undefined;
  }

  return next;
}

/** Normalize a value the same way cleaning does so cleaned rows match originals. */
function normalizeForMatch(value: unknown): unknown {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? undefined : trimmed;
  }
  if (Array.isArray(value)) {
    const items: unknown[] = [];
    for (const entry of value) {
      const normalized = normalizeForMatch(entry);
      if (normalized !== undefined) items.push(normalized);
    }
    return items;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      const normalized = normalizeForMatch(entry);
      if (normalized !== undefined) out[key] = normalized;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  return value;
}

function stableString(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableString).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b),
    );
    return `{${entries
      .map(([key, entry]) => `${JSON.stringify(key)}:${stableString(entry)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "undefined";
}

function rowSignature(row: unknown): string {
  return stableString(normalizeForMatch(row));
}

/** Map a row index from the cleaned list back to the original rendered list. */
function mapRowIndex(
  originalRows: ReadonlyArray<unknown> | undefined,
  cleanedRows: ReadonlyArray<unknown> | undefined,
  cleanedIndex: number,
): number {
  const cleanedRow = cleanedRows?.[cleanedIndex];
  if (!originalRows || cleanedRow === undefined) return cleanedIndex;

  if (cleanedRow && typeof cleanedRow === "object") {
    const id = (cleanedRow as { id?: unknown }).id;
    if (typeof id === "string") {
      const byId = originalRows.findIndex(
        (row) => row && typeof row === "object" && (row as { id?: unknown }).id === id,
      );
      if (byId >= 0) return byId;
    }
  }

  const signature = rowSignature(cleanedRow);
  const found = originalRows.findIndex((row) => rowSignature(row) === signature);
  return found >= 0 ? found : cleanedIndex;
}

function mapIssuePath(
  rawPath: ReadonlyArray<string | number>,
  profile: PortfolioProfile,
  cleaned: PortfolioProfile,
): Array<string | number> {
  const path = [...rawPath];
  const root = path[0];
  if (typeof root !== "string") return path;

  if (
    (root === "highlights" || root === "work" || root === "services" || root === "credentials") &&
    path[1] === "items" &&
    typeof path[2] === "number"
  ) {
    const cleanedIndex = path[2];
    const originalIndex = mapRowIndex(
      profile[root].items as ReadonlyArray<unknown>,
      cleaned[root].items as ReadonlyArray<unknown>,
      cleanedIndex,
    );
    path[2] = originalIndex;

    if (
      root === "work" &&
      (path[3] === "metrics" || path[3] === "gallery") &&
      typeof path[4] === "number"
    ) {
      const field = path[3];
      const originalNested =
        (profile.work.items[originalIndex]?.[field] as ReadonlyArray<unknown> | undefined) ?? [];
      const cleanedNested =
        (cleaned.work.items[cleanedIndex]?.[field] as ReadonlyArray<unknown> | undefined) ?? [];
      path[4] = mapRowIndex(originalNested, cleanedNested, path[4]);
    }
    return path;
  }

  if (root === "contact" && path[1] === "links" && typeof path[2] === "number") {
    path[2] = mapRowIndex(profile.contact.links, cleaned.contact.links, path[2]);
    return path;
  }

  if (
    (root === "publications" ||
      root === "testimonials" ||
      root === "faq" ||
      root === "languages") &&
    typeof path[1] === "number"
  ) {
    path[1] = mapRowIndex(
      profile[root] as ReadonlyArray<unknown> | undefined,
      cleaned[root] as ReadonlyArray<unknown> | undefined,
      path[1],
    );
    return path;
  }

  if (root === "inquiry" && path[1] === "topics" && typeof path[2] === "number") {
    path[2] = mapRowIndex(profile.inquiry?.topics, cleaned.inquiry?.topics, path[2]);
    return path;
  }

  return path;
}

function sectionForRoot(root: string): EditorSection {
  if (root === "identity") return "identity";
  if (isSectionKey(root)) return root;
  if (root === "availability" || root === "languages" || root === "cvUrl") return "about";
  if (root === "publications" || root === "faq") return "credentials";
  if (root === "testimonials") return "highlights";
  if (root === "inquiry") return "contact";
  return "identity";
}

export interface ValidateDraftOptions {
  openAccess?: boolean;
  plan?: portfolioContract.Plan;
}

/**
 * Validate the draft with PortfolioSchemaV1. Errors are mapped back to the
 * original rendered row index (by row id or normalized row content) so the
 * dashboard focuses the actual invalid input, even when empty rows are dropped
 * during cleaning. Skips Free-plan tier caps when `openAccess` is `true` (default).
 */
export function validatePortfolioDraft(
  profile: PortfolioProfile,
  options: ValidateDraftOptions = {},
): DraftValidationError[] {
  const cleaned = cleanPortfolioDraft(profile);
  const parsed = portfolioContract.PortfolioSchemaV1.safeParse(cleaned);
  if (!parsed.success) {
    const seen = new Set<string>();
    const errors: DraftValidationError[] = [];
    for (const issue of parsed.error.issues) {
      const rawPath = issue.path.map((part) =>
        typeof part === "number" ? part : String(part),
      );
      const mapped = mapIssuePath(rawPath, profile, cleaned);
      const path = mapped.map((part) => String(part));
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

  if (options.openAccess === false) {
    const entitlement = portfolioContract.enforcePlanEntitlements(
      parsed.data,
      options.plan ?? "free",
    );
    if (!entitlement.ok) {
      return entitlement.errors.map((message, index) => ({
        section: "identity",
        fieldId: `field-plan-${index}`,
        message,
      }));
    }
  }

  return [];
}
