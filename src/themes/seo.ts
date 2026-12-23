import type { PortfolioSchemaV1 } from "../lib/schema/portfolio";
import { formatSafeHttpsUrl } from "./components/SafeLink";

export interface SeoMeta {
  title: string;
  description: string;
  canonical: string;
  image: string | null;
  noIndex: boolean;
  sameAs: string[];
}

export function buildSeoMeta(
  profile: PortfolioSchemaV1,
  canonical: string,
): SeoMeta {
  const title =
    profile.seo?.title?.trim() ||
    `${profile.identity.fullName} — ${profile.identity.headline}`;
  const description =
    profile.seo?.description?.trim() || profile.identity.headline;
  const customOgImage = formatSafeHttpsUrl(profile.seo?.ogImageUrl);
  const avatarImage =
    profile.identity.avatar.mode === "image"
      ? formatSafeHttpsUrl(profile.identity.avatar.imageUrl)
      : null;
  const image = customOgImage ?? avatarImage;
  const noIndex = profile.seo?.noIndex === true;
  const sameAs = profile.contact.links
    .map((link) => formatSafeHttpsUrl(link.url))
    .filter((url): url is string => Boolean(url));
  return { title, description, canonical, image, noIndex, sameAs };
}

/** Schema.org Person JSON-LD, XSS-safe to inline in a <script> tag. */
export function buildPersonJsonLd(
  profile: PortfolioSchemaV1,
  canonical: string,
): Record<string, unknown> {
  const seo = buildSeoMeta(profile, canonical);
  const person: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.identity.fullName,
    jobTitle: profile.identity.headline,
    url: canonical,
  };
  if (seo.image) person.image = seo.image;
  if (profile.identity.location) {
    person.address = {
      "@type": "PostalAddress",
      addressLocality: profile.identity.location,
    };
  }
  if (seo.sameAs.length) person.sameAs = seo.sameAs;
  return person;
}

/** Serialize JSON-LD with `<` escaped as < so `</script>` injection
 *  in names/headlines cannot break out of the script element. */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
