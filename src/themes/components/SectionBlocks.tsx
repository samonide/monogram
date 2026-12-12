import type { PortfolioSchemaV1 } from "../../lib/schema/portfolio";
import { MonogramAvatar } from "./MonogramAvatar";
import { SafeLink, formatPrimaryActionHref, formatSafeHttpsUrl, type SafeLinkProps } from "./SafeLink";
import { PLATFORM_LABELS, ThemeIcon } from "./ThemeIcons";
import { CoverArt, type CoverVariant } from "./CoverArt";

/** Bio paragraphs: split on blank lines, drop empties (sparse-safe). */
export function bioParagraphs(bio: string): string[] {
  return bio.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
}

export function BioParagraphs({
  bio,
  class: cls,
  dropCap = false,
}: { bio: string; class?: string; dropCap?: boolean }) {
  return (
    <>
      {bioParagraphs(bio).map((para, i) => {
        const base = cls ?? "leading-relaxed";
        const drop =
          dropCap && i === 0
            ? " first-letter:float-left first-letter:mr-3 first-letter:font-serif first-letter:text-6xl first-letter:leading-[0.82] first-letter:font-semibold"
            : "";
        return (
          <p key={i} class={`${base}${drop}`}>
            {para}
          </p>
        );
      })}
    </>
  );
}

type P = PortfolioSchemaV1;

export function HighlightItems({
  profile,
  class: cls,
}: { profile: P; class?: string }) {
  const items = profile.highlights.items;
  if (!items.length) return null;
  return (
    <dl class={cls ?? "grid grid-cols-2 gap-4 sm:grid-cols-4"}>
      {items.map((item) => (
        <div key={item.id}>
          <dt class="order-2 text-sm opacity-70">{item.label}</dt>
          <dd class="text-xl font-bold">
            <span data-count-value>{item.value}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function WorkItems({
  profile,
  numbered = false,
  class: cls,
  coverVariant = "swiss",
  accentColor,
  buttonClass,
  coverClass,
  featuredFirst = false,
}: {
  profile: P;
  numbered?: boolean;
  class?: string;
  coverVariant?: CoverVariant;
  accentColor?: string;
  buttonClass?: string;
  coverClass?: string;
  featuredFirst?: boolean;
}) {
  const items = profile.work.items;
  if (!items.length) return null;
  const accent = accentColor ?? profile.theme.accentColor;
  return (
    <div class={cls ?? "grid gap-6 sm:grid-cols-2"}>
      {items.map((item, i) => {
        const thumb = formatSafeHttpsUrl(item.thumbnailUrl);
        const url = formatSafeHttpsUrl(item.url);
        const title = (
          <>
            {numbered && (
              <span class="mr-3 font-mono text-sm opacity-50">
                {String(i + 1).padStart(2, "0")}
              </span>
            )}
            {item.title}
          </>
        );
        return (
          <article
            key={item.id}
            data-work-card
            data-tags={item.tag?.trim() ?? ""}
            data-filtered-out="false"
            data-project-title={item.title}
            data-project-subtitle={[item.subtitle, item.tag].filter(Boolean).join(" · ")}
            data-project-tag={item.tag?.trim() ?? ""}
            data-project-description={item.description}
            data-project-url={url ?? ""}
            data-reveal
            class={`group${featuredFirst && i === 0 ? " sm:col-span-2" : ""}`}
            style={{ "--reveal-delay": `${Math.min(i, 6) * 70}ms` } as never}
          >
            <div
              data-card-cover
              class={coverClass ?? "mb-4 aspect-[16/10] w-full overflow-hidden rounded-xl"}
            >
              {thumb ? (
                <img
                  src={thumb}
                  alt=""
                  width="640"
                  height="400"
                  loading="lazy"
                  decoding="async"
                  class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <CoverArt variant={coverVariant} index={i} accentColor={accent} class="h-full w-full transition-transform duration-500 group-hover:scale-105" />
              )}
            </div>
            <h3 class="font-semibold" data-card-title>
              {url ? (
                <SafeLink href={url} class="inline-flex items-center gap-1 hover:underline">
                  {title}
                  <ThemeIcon name="arrow-up-right" size={14} />
                </SafeLink>
              ) : (
                title
              )}
            </h3>
            {(item.subtitle || item.tag) && (
              <p class="mt-1 text-sm opacity-70">
                {[item.subtitle, item.tag].filter(Boolean).join(" · ")}
              </p>
            )}
            {item.tag && (
              <span data-card-tag class="mt-2 inline-flex rounded-full border border-current/15 px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase opacity-80">
                {item.tag}
              </span>
            )}
            {item.description && <p class="mt-2 text-sm leading-relaxed">{item.description}</p>}
            <button
              type="button"
              data-project-open
              class={buttonClass ?? "mt-4 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"}
            >
              Explore case study <ThemeIcon name="arrow-up-right" size={14} />
            </button>
          </article>
        );
      })}
    </div>
  );
}

export function ServiceItems({
  profile,
  class: cls,
}: { profile: P; class?: string }) {
  const items = profile.services.items;
  if (!items.length) return null;
  return (
    <ul class={cls ?? "grid gap-4 sm:grid-cols-2"}>
      {items.map((item) => (
        <li key={item.id} class="rounded-lg border border-current/10 p-4">
          <h3 class="font-semibold">{item.name}</h3>
          {item.description && <p class="mt-1 text-sm leading-relaxed">{item.description}</p>}
          {item.meta && <p class="mt-2 text-xs font-medium tracking-wide uppercase opacity-70">{item.meta}</p>}
        </li>
      ))}
    </ul>
  );
}

export function CredentialItems({
  profile,
  numbered = false,
  class: cls,
}: { profile: P; numbered?: boolean; class?: string }) {
  const items = profile.credentials.items;
  if (!items.length) return null;
  return (
    <ul class={cls ?? "divide-y divide-current/10"}>
      {items.map((item, i) => (
        <li key={item.id} class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
          <span>
            {numbered && (
              <span class="mr-3 font-mono text-sm opacity-50">{String(i + 1).padStart(2, "0")}</span>
            )}
            <span class="font-semibold">{item.title}</span>
            <span class="opacity-70"> — {item.organization}</span>
          </span>
          {item.period && <span class="font-mono text-sm whitespace-nowrap opacity-70">{item.period}</span>}
        </li>
      ))}
    </ul>
  );
}

export function ContactBlock({
  profile,
  primaryClass,
  primaryStyle,
  linksClass,
  linkClass,
  hideLinks = false,
  showCopy = true,
  copyClass,
}: {
  profile: P;
  primaryClass?: string;
  primaryStyle?: SafeLinkProps["style"];
  linksClass?: string;
  linkClass?: string;
  hideLinks?: boolean;
  showCopy?: boolean;
  copyClass?: string;
}) {
  const action = profile.contact.primaryAction;
  const href = formatPrimaryActionHref(action);
  const copyText = action.value?.trim() ?? "";
  return (
    <div>
      <span class="inline-flex flex-wrap items-center gap-3">
        <SafeLink
          href={href}
          class={
            primaryClass ??
            "inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-3 font-semibold text-white hover:opacity-90"
          }
          style={primaryStyle}
          ariaLabel={action.label}
        >
          <ThemeIcon name={action.type} size={18} />
          {action.label}
        </SafeLink>
        {showCopy && copyText && (
          <button
            type="button"
            data-copy-text={copyText}
            aria-label="Copy contact details"
            class={copyClass ?? "inline-flex items-center gap-1.5 rounded-full border border-current/25 px-4 py-2 text-sm font-semibold hover:opacity-80"}
          >
            Copy email / link
          </button>
        )}
      </span>
      {!hideLinks && profile.contact.links.length > 0 && (
        <ul class={linksClass ?? "mt-6 flex flex-wrap gap-3"}>
          {profile.contact.links.map((link) => (
            <li key={link.id} class="inline-flex items-center gap-1.5">
              <SafeLink
                href={link.url}
                class={
                  linkClass ??
                  "inline-flex items-center gap-2 rounded-full border border-current/20 px-4 py-2 text-sm font-medium hover:underline"
                }
                ariaLabel={link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}
              >
                <ThemeIcon name={link.platform} size={16} />
                {link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform}
              </SafeLink>
              {showCopy && (
                <button
                  type="button"
                  data-copy-text={link.url}
                  aria-label={`Copy ${link.label ?? PLATFORM_LABELS[link.platform] ?? link.platform} link`}
                  class={copyClass ?? "inline-flex items-center rounded-full border border-current/20 px-2.5 py-1.5 text-xs font-semibold opacity-70 hover:opacity-100"}
                >
                  Copy
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Identity header shared shape; themes wrap it in their own layout. */
export function IdentityHeader({
  profile,
  avatarSize = 96,
  nameClass,
  headlineClass,
  metaClass,
  previewAvatarDataUrl,
}: {
  profile: P;
  avatarSize?: number;
  nameClass?: string;
  headlineClass?: string;
  metaClass?: string;
  previewAvatarDataUrl?: string;
}) {
  const { identity } = profile;
  return (
    <header>
      <MonogramAvatar
        avatar={identity.avatar}
        fullName={identity.fullName}
        size={avatarSize}
        previewAvatarDataUrl={previewAvatarDataUrl}
      />
      <h1 class={nameClass ?? "mt-6 text-4xl font-extrabold tracking-tight"}>{identity.fullName}</h1>
      <p class={headlineClass ?? "mt-2 text-lg opacity-80"}>{identity.headline}</p>
      {identity.location && (
        <p class={(metaClass ?? "mt-3 flex items-center gap-1.5 text-sm opacity-70")}>
          <ThemeIcon name="map-pin" size={15} />
          {identity.location}
        </p>
      )}
    </header>
  );
}
