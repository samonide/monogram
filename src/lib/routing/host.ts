/**
 * Host classification — the FIRST thing middleware does (DESIGN.md §3).
 * Tenant hosts short-circuit before any auth SDK is touched.
 */

/** Canonical Cloudflare Pages app host; portfolios are served at /p/<slug>. */
export const DEFAULT_APP_HOST = "monogram-cv.pages.dev";

export type HostKind = "app" | "subdomain" | "custom_domain" | "invalid";

export interface HostClassification {
  kind: HostKind;
  /** Alias of `kind` for callers that expect a `type` field. */
  type: HostKind;
  /** Normalized hostname (lowercase, no port, no trailing dot). */
  host: string;
  /** Tenant slug when kind === "subdomain". */
  slug?: string;
  /** Absolute https URL to 301 to when kind === "app" via www. */
  canonicalRedirect?: string;
  reason?: string;
}

/** Lowercase, strip port / trailing dot / IPv6 brackets. */
export function normalizeHost(rawHost: string | null | undefined): string {
  if (!rawHost) return "";
  let host = rawHost.trim().toLowerCase();
  if (host.startsWith("[")) {
    const end = host.indexOf("]");
    host = end === -1 ? host.slice(1) : host.slice(1, end);
    return host;
  }
  // Strip :port (single colon hosts); bare IPv6 without brackets keeps
  // its colons and is rejected downstream as invalid.
  const firstColon = host.indexOf(":");
  if (firstColon !== -1 && host.indexOf(":", firstColon + 1) === -1) {
    host = host.slice(0, firstColon);
  }
  if (host.endsWith(".")) host = host.slice(0, -1);
  return host;
}

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

export function isIpv4Host(host: string): boolean {
  if (!IPV4_RE.test(host)) return false;
  return host.split(".").every((part) => Number(part) <= 255 && String(Number(part)) === part.replace(/^0+(?=\d)/, ""));
}

const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

function isValidLabel(label: string): boolean {
  return label.length >= 1 && label.length <= 63 && LABEL_RE.test(label);
}

function isValidHostname(host: string): boolean {
  if (host.length === 0 || host.length > 253) return false;
  return host.split(".").every(isValidLabel);
}

/** External FQDN: dotted, valid labels, alphabetic TLD of length ≥ 2. */
function isValidExternalFqdn(host: string): boolean {
  if (!isValidHostname(host)) return false;
  const labels = host.split(".");
  if (labels.length < 2) return false;
  const tld = labels[labels.length - 1];
  return /^[a-z]{2,}$/.test(tld);
}

export function isLocalDevHost(host: string): boolean {
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.endsWith(".workers.dev")
  );
}

/**
 * Build a clickable origin URL for a tenant host (`https://` in production,
 * `http://` with optional dev port for `localhost` / `*.localhost`).
 */
export function buildTenantBaseUrl(hostname: string, port?: string): string {
  const host = normalizeHost(hostname) || hostname;
  const local = isLocalDevHost(host);
  const scheme = local ? "http" : "https";
  const cleanPort = port?.trim().replace(/^:/, "");
  const portSuffix = local && cleanPort ? `:${cleanPort}` : "";
  return `${scheme}://${host}${portSuffix}`;
}

/** Canonical path-based portfolio path on the single app host: `/p/<slug>`. */
export function buildPortfolioPath(slug: string): string {
  return `/p/${encodeURIComponent(slug)}`;
}

/** Full public portfolio URL on the app host (http only for local dev). */
export function buildPortfolioUrl(
  slug: string,
  appHost = DEFAULT_APP_HOST,
  devPort?: string,
): string {
  const authority = appHost
    .trim()
    .replace(/^https?:\/\//i, "")
    .split("/")[0];
  const colon = authority.indexOf(":");
  const hasSingleColon = colon !== -1 && authority.indexOf(":", colon + 1) === -1;
  const embeddedPort = hasSingleColon ? authority.slice(colon + 1) : "";
  const hostname = hasSingleColon && /^\d+$/.test(embeddedPort) ? authority.slice(0, colon) : authority;
  const port = devPort?.trim() || (hasSingleColon && /^\d+$/.test(embeddedPort) ? embeddedPort : undefined);
  return `${buildTenantBaseUrl(hostname, port)}${buildPortfolioPath(slug)}`;
}

/**
 * Host used for inquiry form actions. App-plane hosts (including Pages
 * branch previews and local dev, with port preserved) post same-origin so
 * preview deployments never send an Origin production rejects. Tenant
 * hosts (custom domains / subdomains) post cross-origin to the app host.
 */
export function inquiryActionHost(
  rawHost: string | null | undefined,
  appHost = DEFAULT_APP_HOST,
): string {
  const configured =
    (appHost ?? "").trim().replace(/^https?:\/\//i, "").split("/")[0].replace(/\.$/, "") ||
    DEFAULT_APP_HOST;
  const requestHost = (rawHost ?? "").trim().replace(/\.$/, "");
  if (!requestHost) return configured;
  return classifyHost(requestHost, configured).kind === "app" ? requestHost : configured;
}

function make(kind: HostKind, host: string, extra: Partial<HostClassification> = {}): HostClassification {
  return { kind, type: kind, host, ...extra };
}

// ---------------------------------------------------------------------------
// External custom-domain validation (Cloudflare for SaaS, Phase 5)
// ---------------------------------------------------------------------------

export interface ExternalDomainValidation {
  ok: boolean;
  /** Normalized hostname (lowercased, trimmed, trailing dot stripped). */
  hostname: string;
  error?: string;
}

const BLOCKED_DOMAIN_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".arpa",
  ".lan",
] as const;

/**
 * Strict FQDN validation for user-supplied custom domains.
 *
 * Normalizes (trim, lowercase, strip one trailing dot) then rejects:
 * empty/whitespace-bearing values, >253 chars, IPv4/IPv6 literals,
 * `localhost` and `.localhost`/`.local`/`.internal`/`.arpa`/`.lan`
 * names, the app host itself (`<appHost>`, `www.<appHost>`, any
 * `*.<appHost>` / tenant subdomain), hosts with fewer than 2 labels,
 * malformed DNS labels, and TLDs that are neither ≥2 alpha chars nor
 * `xn--` punycode.
 */
export function isValidExternalDomain(
  hostnameInput: string,
  appHost = DEFAULT_APP_HOST,
): ExternalDomainValidation {
  const fail = (hostname: string, error: string): ExternalDomainValidation => ({
    ok: false,
    hostname,
    error,
  });

  if (typeof hostnameInput !== "string") {
    return fail("", "Domain must be a string");
  }

  let hostname = hostnameInput.trim().toLowerCase();
  if (hostname.endsWith(".")) hostname = hostname.slice(0, -1);

  const app = (appHost?.trim().toLowerCase().replace(/\.$/, "") || DEFAULT_APP_HOST) as string;

  if (!hostname) return fail(hostname, "Domain is required");
  if (/\s/.test(hostname)) return fail(hostname, "Domain must not contain whitespace");
  if (hostname.length > 253) return fail(hostname, "Domain must be at most 253 characters");

  // IP literals (v4 dotted-quad, or anything colon/bracket-bearing = v6).
  if (isIpv4Host(hostname) || hostname.includes(":") || hostname.includes("[") || hostname.includes("]")) {
    return fail(hostname, "IP addresses cannot be used as a custom domain");
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)) {
    return fail(hostname, "IP addresses cannot be used as a custom domain");
  }

  if (
    hostname === "localhost" ||
    BLOCKED_DOMAIN_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    return fail(hostname, "Local or internal domains cannot be used as a custom domain");
  }

  if (
    hostname === app ||
    hostname === `www.${app}` ||
    hostname.endsWith(`.${app}`) ||
    hostname === `*.${app}` ||
    hostname.startsWith("*.")
  ) {
    return fail(hostname, `Your ${app} address cannot be used as a custom domain`);
  }

  const labels = hostname.split(".");
  if (labels.length < 2) return fail(hostname, "Domain must include a top-level domain (e.g. yourdomain.com)");
  if (!labels.every(isValidLabel)) return fail(hostname, "Domain contains an invalid label");

  const tld = labels[labels.length - 1];
  const isAlphaTld = /^[a-z]{2,}$/.test(tld);
  const isPunycodeTld = /^xn--[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(tld) && tld.length >= 6;
  if (!isAlphaTld && !isPunycodeTld) {
    return fail(hostname, "Domain must end with a valid top-level domain");
  }

  return { ok: true, hostname };
}

/**
 * Classify an incoming Host header against the app host.
 *
 * - `app`: the configured app host (default `monogram-cv.pages.dev`),
 *   `www.<appHost>` (with `canonicalRedirect` to `https://<appHost>`),
 *   local dev/preview hosts (`localhost`, `127.0.0.1`, `*.workers.dev`),
 *   and — when the app host is on `pages.dev` — every `*.pages.dev` host.
 *   Cloudflare Pages branch previews use `<branch>.<project>.pages.dev`,
 *   which has the same shape as a tenant subdomain, so the path-based
 *   Pages host keeps the whole `pages.dev` space on the app plane.
 * - `subdomain`: `<slug>.<appHost>` — optional legacy/custom-host
 *   routing under a non-Pages app host.
 * - `custom_domain`: any other valid external FQDN (Cloudflare for SaaS).
 * - `invalid`: malformed hosts and raw IPs on tenant routes.
 */
export function classifyHost(
  rawHost: string | null | undefined,
  appHost = DEFAULT_APP_HOST,
): HostClassification {
  const host = normalizeHost(rawHost);
  const app = normalizeHost(appHost) || DEFAULT_APP_HOST;

  if (!host) return make("invalid", host, { reason: "Missing Host header" });

  // Raw IPs (other than loopback 127.0.0.1 / ::1) are never tenant hosts.
  if (host !== "127.0.0.1" && host !== "::1" && (isIpv4Host(host) || host.includes(":") || host.includes("_"))) {
    return make("invalid", host, { reason: "IP or malformed hosts are not tenant hosts" });
  }

  if (host === app) return make("app", host);

  if (host === `www.${app}`) {
    return isLocalDevHost(app)
      ? make("app", host)
      : make("app", host, { canonicalRedirect: `https://${app}` });
  }

  // Pages branch previews share the <branch>.<project>.pages.dev shape with
  // tenant subdomains. Portfolios on the Pages host are path-based (/p/<slug>),
  // so *.pages.dev must classify as app-plane before the subdomain branch.
  if (app.endsWith(".pages.dev") && host.endsWith(".pages.dev")) {
    return isValidHostname(host)
      ? make("app", host)
      : make("invalid", host, { reason: "Malformed hostname" });
  }

  if (host.endsWith(`.${app}`)) {
    if (!isValidHostname(host)) {
      return make("invalid", host, { reason: "Malformed hostname" });
    }
    const slug = host.slice(0, -(app.length + 1));
    if (!slug || slug.includes(".") || !isValidLabel(slug)) {
      return make("invalid", host, { reason: "Invalid tenant subdomain" });
    }
    return make("subdomain", host, { slug });
  }

  // Remaining local development, Cloud Run, and Pages preview hosts serve the app plane.
  if (
    isLocalDevHost(host) ||
    host.endsWith(".run.app") ||
    host.endsWith(".pages.dev")
  ) {
    return make("app", host);
  }

  if (!isValidHostname(host)) {
    return make("invalid", host, { reason: "Malformed hostname" });
  }

  if (isValidExternalFqdn(host)) return make("custom_domain", host);

  return make("invalid", host, { reason: "Not a valid app, tenant, or custom-domain host" });
}
