import { z } from "zod";
import { E164_RE, isHttpsUrl, safeParsePortfolio, type PortfolioSchemaV1 } from "../schema/portfolio";
import type { InquiryRecord, InquiryStatus, PortfolioRecord } from "../db/schema";
import type { PortfolioRepo } from "../repos/types";
import { buildPortfolioPath, buildPortfolioUrl, DEFAULT_APP_HOST, normalizeHost as normalizeHostname } from "../routing/host";

export const INQUIRY_BODY_LIMIT_BYTES = 16_000;
export const INQUIRY_HARD_BODY_LIMIT_BYTES = 256_000;
export const INQUIRY_MIN_FILL_MS = 1_500;
export const INQUIRY_RATE_LIMIT = 5;
export const INQUIRY_RATE_WINDOW_SECONDS = 600;
export const INQUIRY_DRAFT_TTL_SECONDS = 600;

export interface InquiryServiceDeps {
  portfolioRepo: PortfolioRepo;
  inquiryRepo: InquiryRepo;
  rateLimiter: InquiryRateLimiter;
  draftStore?: InquiryDraftStore;
  appHost: string;
  isLocalHost?: boolean;
  domainHostsForPortfolio?: (portfolioId: string) => Promise<string[]>;
  createId?: () => string;
  now?: () => number;
}

export interface InquiryRepo {
  createInquiry(input: {
    id: string;
    portfolioId: string;
    portfolioSlug: string;
    name: string;
    email: string;
    organisation?: string;
    phone?: string;
    topic?: string;
    message: string;
  }): Promise<InquiryRecord>;
  listByPortfolioId(portfolioId: string): Promise<InquiryRecord[]>;
  updateStatusForPortfolio(portfolioId: string, id: string, status: InquiryStatus): Promise<InquiryRecord | null>;
  deleteForPortfolio(portfolioId: string, id: string): Promise<boolean>;
}

export interface InquiryRateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
}

export interface InquiryRateLimiter {
  hit(key: string): Promise<InquiryRateLimitResult>;
}

export interface InquiryDraft {
  name: string;
  email: string;
  organisation: string;
  phone: string;
  topic: string;
  message: string;
}

export interface InquiryDraftStore {
  put(token: string, draft: { values: InquiryDraft; field: string | null; message: string }): Promise<void>;
  take(token: string): Promise<{ values: InquiryDraft; field: string | null; message: string } | null>;
}

export interface InquiryFormState {
  status: "idle" | "success" | "error" | "rate_limited";
  field?: string | null;
  message?: string;
  values?: Partial<InquiryDraft>;
  reference?: string;
  retryAfterSeconds?: number;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inquiryInputSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be 2–80 characters").max(80, "Name must be 2–80 characters"),
    email: z
      .string()
      .trim()
      .max(254, "Email is too long")
      .refine((v) => EMAIL_RE.test(v), "Enter a valid email address"),
    message: z
      .string()
      .trim()
      .min(10, "Message must be 10–2000 characters")
      .max(2000, "Message must be 10–2000 characters"),
    organisation: z.string().trim().max(120, "Organisation is too long").optional(),
    phone: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || E164_RE.test(v), "Enter a phone number in international format (e.g. +447700900000)"),
    topic: z.string().trim().max(60).optional(),
  })
  .strict();

export interface InquiryOutcome {
  status: number;
  redirect?: string;
  json?: Record<string, unknown>;
}

function appHostOf(deps: InquiryServiceDeps): string {
  const raw = deps.appHost
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .replace(/\.$/, "");
  return raw || DEFAULT_APP_HOST;
}

function hostnameWithoutPort(host: string): string {
  const colon = host.indexOf(":");
  if (colon !== -1 && host.indexOf(":", colon + 1) === -1) return host.slice(0, colon);
  return host;
}

function isLocalHostname(host: string): boolean {
  const hostname = hostnameWithoutPort(host.trim().toLowerCase().replace(/\.$/, ""));
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost");
}

function isLocalAppHost(appHost: string): boolean {
  return isLocalHostname(appHost);
}

function expectedTenantHosts(portfolio: PortfolioRecord, deps: InquiryServiceDeps, extra: string[]): string[] {
  const appHost = appHostOf(deps);
  return [`${portfolio.slug}.${appHost}`, appHost, ...extra.map(normalizeHostname)];
}

/** Pages branch previews share the same project subdomain: <branch>.<appHost>. */
function isPreviewAppHost(host: string, appHost: string): boolean {
  const app = normalizeHostname(appHost);
  const h = normalizeHostname(host);
  return app.endsWith(".pages.dev") && (h === app || h.endsWith(`.${app}`));
}

/** Validate the Origin/Referer against the app host and this portfolio's tenant hosts. */
export function isAllowedInquiryOrigin(input: {
  originHeader: string | null;
  refererHeader: string | null;
  portfolio: PortfolioRecord;
  deps: InquiryServiceDeps;
  domainHosts?: string[];
}): { ok: boolean; origin: string | null } {
  const appHost = appHostOf(input.deps);
  const localDev = Boolean(input.deps.isLocalHost) || isLocalAppHost(appHost);
  const raw = input.originHeader ?? input.refererHeader;
  if (!raw) {
    return { ok: localDev, origin: null };
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, origin: null };
  }
  if (url.protocol !== "https:" && !(localDev && url.protocol === "http:")) {
    return { ok: false, origin: null };
  }
  const host = normalizeHostname(url.host);
  const allowed = expectedTenantHosts(input.portfolio, input.deps, input.domainHosts ?? []).map(
    normalizeHostname,
  );
  const localOrigin = localDev && isLocalHostname(host);
  const previewOrigin = isPreviewAppHost(host, appHost);
  if (!allowed.includes(host) && !localOrigin && !previewOrigin) {
    return { ok: false, origin: null };
  }
  return { ok: true, origin: url.origin };
}

function redirectBaseForOrigin(origin: string, slug: string, appHost: string): string {
  try {
    const url = new URL(origin);
    const app = normalizeHostname(appHost);
    const host = normalizeHostname(url.host);
    if (host === app || isPreviewAppHost(host, app) || isLocalHostname(host)) {
      return `${url.origin}${buildPortfolioPath(slug)}`;
    }
  } catch {
    // Malformed origins never reach here (already allowlisted); fall back to root.
  }
  return `${origin}/`;
}

function redirectFor(baseUrl: string, params: Record<string, string>): string {
  const qs = new URLSearchParams(params).toString();
  return `${baseUrl}?${qs}#inquiry`;
}

function defaultId(): string {
  return Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
}

function allowedTopics(profile: PortfolioSchemaV1): string[] {
  return (profile.inquiry?.topics ?? []).map((t) => t.trim()).filter(Boolean);
}

/** Choose the most relevant field error when the raw form body is oversized. */
function oversizedFormError(values: InquiryDraft): { field: string; message: string } {
  if (values.message.length > 2000) {
    return { field: "message", message: "Message must be 10–2000 characters" };
  }
  if (values.name.length > 80) {
    return { field: "name", message: "Name must be 2–80 characters" };
  }
  if (values.email.length > 254) {
    return { field: "email", message: "Email is too long" };
  }
  if (values.organisation.length > 120) {
    return { field: "organisation", message: "Organisation is too long" };
  }
  if (values.phone.length > 30) {
    return { field: "phone", message: "Phone number is too long" };
  }
  if (values.topic.length > 60) {
    return { field: "topic", message: "Topic is too long" };
  }
  return { field: "form", message: "Message body is too large." };
}

async function readBodyText(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string; bytes: number } | { ok: false }> {
  if (!request.body) return { ok: true, text: "", bytes: 0 };
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return { ok: true, text, bytes: total };
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  }
}

function parseBody(rawText: string): { ok: true; data: Record<string, string> } | { ok: false; message: string } {
  const params = new URLSearchParams(rawText);
  const out: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    if (key in out && out[key] !== value) {
      return { ok: false, message: "Duplicate form fields are not accepted." };
    }
    out[key] = value;
  }
  return { ok: true, data: out };
}

const ALLOWED_FORM_KEYS = new Set([
  "name",
  "email",
  "message",
  "organisation",
  "phone",
  "topic",
  "consent",
  "website",
  "portfolioId",
  "portfolioSlug",
  "startedAt",
]);

export async function submitInquiry(
  deps: InquiryServiceDeps,
  request: Request,
  portfolioLookup?: { getBySlug(slug: string): Promise<PortfolioRecord | null>; getById(id: string): Promise<PortfolioRecord | null> },
): Promise<InquiryOutcome> {
  const contentType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/x-www-form-urlencoded") {
    return { status: 415, json: { error: "Unsupported content type", code: "UNSUPPORTED_CONTENT_TYPE" } };
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > INQUIRY_HARD_BODY_LIMIT_BYTES) {
    return { status: 413, json: { error: "Message body is too large.", code: "BODY_TOO_LARGE" } };
  }
  let bodyRead: { ok: true; text: string; bytes: number } | { ok: false };
  try {
    bodyRead = await readBodyText(request, INQUIRY_HARD_BODY_LIMIT_BYTES);
  } catch {
    return { status: 400, json: { error: "Could not read form body", code: "INVALID_BODY" } };
  }
  if (!bodyRead.ok) {
    return { status: 413, json: { error: "Message body is too large.", code: "BODY_TOO_LARGE" } };
  }
  const rawText = bodyRead.text;
  const oversizedBody = bodyRead.bytes > INQUIRY_BODY_LIMIT_BYTES;
  const parsedBody = parseBody(rawText);
  if (!parsedBody.ok) return { status: 400, json: { error: parsedBody.message, code: "INVALID_BODY" } };
  const form = parsedBody.data;
  for (const key of Object.keys(form)) {
    if (!ALLOWED_FORM_KEYS.has(key)) {
      return { status: 400, json: { error: "Unknown form field", code: "UNKNOWN_FIELD" } };
    }
  }

  const now = (deps.now ?? Date.now)();
  const lookup = portfolioLookup ?? deps.portfolioRepo;
  const slugRaw = (form.portfolioSlug ?? "").trim().toLowerCase();
  let portfolio = slugRaw ? await lookup.getBySlug(slugRaw) : null;
  if (!portfolio && form.portfolioId) portfolio = await lookup.getById(form.portfolioId.trim());
  if (!portfolio) return { status: 404, json: { error: "Portfolio not found", code: "NOT_FOUND" } };

  if (!portfolio.isPublished || !portfolio.publishedJson) {
    return { status: 404, json: { error: "Portfolio is not published", code: "NOT_PUBLISHED" } };
  }
  const profileParsed = safeParsePortfolio(portfolio.publishedJson);
  if (!profileParsed.success) {
    return { status: 500, json: { error: "Portfolio configuration is invalid", code: "INVALID_PORTFOLIO" } };
  }
  const profile = profileParsed.data;

  const domainHosts = deps.domainHostsForPortfolio
    ? await deps.domainHostsForPortfolio(portfolio.id)
    : [];
  const originCheck = isAllowedInquiryOrigin({
    originHeader: request.headers.get("origin"),
    refererHeader: request.headers.get("referer"),
    portfolio,
    deps,
    domainHosts,
  });
  if (!originCheck.ok) {
    return { status: 403, json: { error: "Origin not allowed", code: "ORIGIN_NOT_ALLOWED" } };
  }
  const appHost = appHostOf(deps);
  const redirectBase = originCheck.origin
    ? redirectBaseForOrigin(originCheck.origin, portfolio.slug, appHost)
    : buildPortfolioUrl(portfolio.slug, appHost);

  if (profile.inquiry?.enabled !== true) {
    return { status: 403, json: { error: "Inquiry form is not enabled for this portfolio", code: "INQUIRY_DISABLED" } };
  }

  // Honeypot: bots fill every field. Return a neutral redirect so they learn nothing.
  if ((form.website ?? "").trim() !== "") {
    return { status: 303, redirect: redirectFor(redirectBase, { inquiry: "error", field: "form" }) };
  }
  const startedAt = Number(form.startedAt ?? "");
  if (!Number.isFinite(startedAt) || startedAt <= 0 || now - startedAt < INQUIRY_MIN_FILL_MS) {
    return { status: 303, redirect: redirectFor(redirectBase, { inquiry: "error", field: "form" }) };
  }

  const consent = (form.consent ?? "").trim().toLowerCase();
  const baseValues: InquiryDraft = {
    name: (form.name ?? "").trim(),
    email: (form.email ?? "").trim(),
    organisation: (form.organisation ?? "").trim(),
    phone: (form.phone ?? "").trim(),
    topic: (form.topic ?? "").trim(),
    message: (form.message ?? "").trim(),
  };

  const failValidation = async (field: string, message: string): Promise<InquiryOutcome> => {
    if (deps.draftStore) {
      const token = (deps.createId ?? defaultId)();
      await deps.draftStore.put(token, { values: baseValues, field, message });
      return {
        status: 303,
        redirect: redirectFor(redirectBase, { inquiry: "error", field, token }),
      };
    }
    return { status: 303, redirect: redirectFor(redirectBase, { inquiry: "error", field }) };
  };

  if (consent !== "on" && consent !== "yes" && consent !== "true" && consent !== "1") {
    return failValidation("consent", "Please confirm you consent to your message being stored.");
  }

  if (oversizedBody) {
    const oversized = oversizedFormError(baseValues);
    return failValidation(oversized.field, oversized.message);
  }

  const parsed = inquiryInputSchema.safeParse({
    name: baseValues.name,
    email: baseValues.email,
    message: baseValues.message,
    organisation: baseValues.organisation || undefined,
    phone: baseValues.phone || undefined,
    topic: baseValues.topic || undefined,
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = typeof issue?.path[0] === "string" ? issue.path[0] : "form";
    return failValidation(field, issue?.message ?? "Please check the form.");
  }
  const input = parsed.data;

  if (input.phone && profile.inquiry?.allowPhone !== true) {
    return failValidation("phone", "Phone number is not enabled for this form.");
  }
  if (input.organisation && profile.inquiry?.allowOrganisation !== true) {
    return failValidation("organisation", "Organisation is not enabled for this form.");
  }

  const topics = allowedTopics(profile);
  if (input.topic && !topics.includes(input.topic)) {
    return failValidation("topic", "Choose one of the listed topics.");
  }

  const ip = (request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? "unknown")
    .split(",")[0]
    .trim();
  const rate = await deps.rateLimiter.hit(`${portfolio.id}:${ip}`);
  if (!rate.allowed) {
    return {
      status: 303,
      redirect: redirectFor(redirectBase, {
        inquiry: "rate",
        ...(rate.retryAfterSeconds ? { retry: String(rate.retryAfterSeconds) } : {}),
      }),
    };
  }

  const id = (deps.createId ?? defaultId)();
  await deps.inquiryRepo.createInquiry({
    id,
    portfolioId: portfolio.id,
    portfolioSlug: portfolio.slug,
    name: input.name,
    email: input.email,
    organisation: input.organisation || undefined,
    phone: input.phone || undefined,
    topic: input.topic || undefined,
    message: input.message,
  });
  const reference = id.slice(0, 8).toUpperCase();
  return { status: 303, redirect: redirectFor(redirectBase, { inquiry: "sent", ref: reference }) };
}

/** Extract the server-rendered form state from tenant query params + draft store. */
export async function readInquiryFormState(
  query: URLSearchParams,
  draftStore?: InquiryDraftStore,
): Promise<InquiryFormState> {
  const status = query.get("inquiry");
  if (status === "sent") {
    return { status: "success", reference: query.get("ref") ?? undefined };
  }
  if (status === "rate") {
    const retry = query.get("retry");
    return {
      status: "rate_limited",
      message: "Too many messages. Try again later.",
      retryAfterSeconds: retry ? Number(retry) || undefined : undefined,
    };
  }
  if (status === "error") {
    const field = query.get("field");
    const token = query.get("token");
    if (token && draftStore) {
      const draft = await draftStore.take(token);
      if (draft) {
        return { status: "error", field: draft.field, message: draft.message, values: draft.values };
      }
    }
    return {
      status: "error",
      field,
      message: "Please check the form and try again.",
    };
  }
  return { status: "idle" };
}

export function inquiryConfigOf(profile: PortfolioSchemaV1): NonNullable<PortfolioSchemaV1["inquiry"]> {
  return (
    profile.inquiry ?? {
      enabled: false,
      topics: [],
      allowPhone: false,
      allowOrganisation: false,
    }
  );
}

export function isPublicHttpsUrl(value: string): boolean {
  return isHttpsUrl(value);
}
