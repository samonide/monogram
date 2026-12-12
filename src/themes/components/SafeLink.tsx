import type { ComponentChildren, CSSProperties } from "preact";
import { E164_RE, type ContactPrimaryAction } from "../../lib/schema/portfolio";

/**
 * Strict https URL gate for everything themes render (DESIGN.md §4/§8):
 * https only, no userinfo, no IP-literal / localhost / single-label hosts.
 */
export function formatSafeHttpsUrl(
  url: string | null | undefined,
): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return null;
  if (!host.includes(".")) return null; // single-label / intranet host
  if (isIpLiteral(host)) return null;
  return parsed.href;
}

function isIpLiteral(host: string): boolean {
  if (host.includes(":")) return true; // IPv6 literal
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4) return false;
  return ipv4.slice(1).every((octet) => Number(octet) <= 255);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOMAIN_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

/** Safe mailto: local part is percent-encoded so `?subject=` smuggling
 *  (e.g. `a?subject=x@y.com`) is neutralized, domain is label-validated. */
export function formatSafeMailto(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!EMAIL_RE.test(trimmed) || /\s/.test(trimmed)) return null;
  const at = trimmed.lastIndexOf("@");
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1).toLowerCase();
  if (!local || local.length > 64) return null;
  if (!domain.includes(".") || domain.length > 253) return null;
  if (!domain.split(".").every((label) => DOMAIN_LABEL_RE.test(label))) return null;
  if (isIpLiteral(domain)) return null;
  return `mailto:${encodeURIComponent(local)}@${domain}`;
}

export function formatPrimaryActionHref(
  action: Pick<ContactPrimaryAction, "type" | "value"> | null | undefined,
): string | null {
  if (!action || !action.value) return null;
  const value = action.value.trim();
  switch (action.type) {
    case "email":
      return formatSafeMailto(value);
    case "whatsapp": {
      const digits = value.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) return null;
      return `https://wa.me/${digits}`;
    }
    case "phone": {
      const e164 = value.replace(/[\s()-]/g, "");
      return E164_RE.test(e164) ? `tel:${e164}` : null;
    }
    case "booking":
    case "url":
      return formatSafeHttpsUrl(value);
    default:
      return null;
  }
}

export interface SafeLinkProps {
  href?: string | null;
  children: ComponentChildren;
  class?: string;
  className?: string;
  ariaLabel?: string;
  title?: string;
  style?: CSSProperties;
}

/** Anchors https externally (new tab, opener-safe); mailto/tel stay in-tab.
 *  Invalid hrefs degrade to a non-clickable span — never a raw anchor. */
export function SafeLink({ href, children, class: cls, className, ariaLabel, title, style }: SafeLinkProps) {
  const classes = cls ?? className;
  // Re-validate at render so callers passing pre-formatted hrefs are safe too.
  const safe =
    href && (href.startsWith("mailto:") || href.startsWith("tel:"))
      ? href
      : formatSafeHttpsUrl(href);
  if (!safe) {
    return (
      <span class={classes} style={style} aria-disabled="true" title={title}>
        {children}
      </span>
    );
  }
  const external = safe.startsWith("https:");
  return (
    <a
      href={safe}
      class={classes}
      style={style}
      aria-label={ariaLabel}
      title={title}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  );
}
