import type { BillingEntitlementUpdate, BillingGateway } from "./types";

/**
 * Polar.sh BillingGateway (Phase 6) — zero SDK deps.
 *
 * Uses native `fetch` for Checkout / Customer Session creation and Web
 * Crypto (`crypto.subtle` HMAC-SHA256) for Standard Webhooks
 * verification, keeping the Worker bundle minimal.
 */

export class WebhookVerificationError extends Error {
  readonly status = 401;
  readonly statusCode = 401;

  constructor(message = "Webhook verification failed") {
    super(message);
    this.name = "WebhookVerificationError";
  }
}

export type PolarFetchFn = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface PolarBillingGatewayOptions {
  accessToken?: string;
  polarAccessToken?: string;
  token?: string;
  productId?: string;
  polarProductId?: string;
  proProductId?: string;
  webhookSecret?: string;
  polarWebhookSecret?: string;
  secret?: string;
  signingSecret?: string;
  apiBaseUrl?: string;
  baseUrl?: string;
  apiBase?: string;
  fetchFn?: PolarFetchFn;
  fetch?: PolarFetchFn;
  fetchImpl?: PolarFetchFn;
  /** Fixed unix-seconds "now" (or a function) for deterministic tests. */
  nowSeconds?: number | (() => number);
  /** Replay tolerance in seconds; defaults to 300 (5 minutes). */
  toleranceSeconds?: number;
  webhookToleranceSeconds?: number;
  replayToleranceSeconds?: number;
  tolerance?: number;
}

export interface ParseWebhookOptions {
  nowSeconds?: number | (() => number);
  toleranceSeconds?: number;
}

const DEFAULT_API_BASE_URL = "https://api.polar.sh/v1";
export const DEFAULT_WEBHOOK_TOLERANCE_SECONDS = 300;

// ---------------------------------------------------------------------------
// Byte / base64 helpers (portable Workers + Node, no Buffer dependency)
// ---------------------------------------------------------------------------

const B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function encodeBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64_ALPHABET[b0 >> 2];
    out += B64_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)];
    out += i + 1 < bytes.length ? B64_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)] : "=";
    out += i + 2 < bytes.length ? B64_ALPHABET[b2 & 0x3f] : "=";
  }
  return out;
}

function decodeBase64(value: string): Uint8Array {
  const cleaned = value.replace(/-/g, "+").replace(/_/g, "/").replace(/\s+/g, "");
  const padded = cleaned + "=".repeat((4 - (cleaned.length % 4)) % 4);
  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 4) {
    const c0 = B64_ALPHABET.indexOf(padded[i]);
    const c1 = B64_ALPHABET.indexOf(padded[i + 1]);
    const c2 = padded[i + 2] === "=" ? 0 : B64_ALPHABET.indexOf(padded[i + 2]);
    const c3 = padded[i + 3] === "=" ? 0 : B64_ALPHABET.indexOf(padded[i + 3]);
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) throw new Error("Invalid base64");
    bytes.push((c0 << 2) | (c1 >> 4));
    if (padded[i + 2] !== "=") bytes.push(((c1 & 0x0f) << 4) | (c2 >> 2));
    if (padded[i + 3] !== "=") bytes.push(((c2 & 0x03) << 6) | c3);
  }
  return new Uint8Array(bytes);
}

function decodeWebhookSecret(secret: string): Uint8Array {
  if (secret.startsWith("whsec_")) {
    try {
      return decodeBase64(secret.slice("whsec_".length));
    } catch {
      throw new WebhookVerificationError("Invalid webhook secret encoding");
    }
  }
  return new TextEncoder().encode(secret);
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function resolveNowSeconds(value: number | (() => number) | undefined): number {
  if (typeof value === "function") return value();
  if (typeof value === "number") return value;
  return Math.floor(Date.now() / 1000);
}

// ---------------------------------------------------------------------------
// Gateway
// ---------------------------------------------------------------------------

export class PolarBillingGateway implements BillingGateway {
  private readonly accessToken: string;
  private readonly productId: string;
  private readonly webhookSecret: string;
  private readonly apiBaseUrl: string;
  private readonly fetchFn: PolarFetchFn;
  private readonly nowSecondsOption?: number | (() => number);
  private readonly toleranceSeconds: number;

  constructor(
    optionsOrAccessToken: PolarBillingGatewayOptions | string = {},
    productIdArg?: string,
    webhookSecretArg?: string,
    extraOptions: PolarBillingGatewayOptions = {},
  ) {
    const positional: PolarBillingGatewayOptions =
      typeof optionsOrAccessToken === "string"
        ? { accessToken: optionsOrAccessToken, productId: productIdArg, webhookSecret: webhookSecretArg }
        : optionsOrAccessToken;
    const options: PolarBillingGatewayOptions = { ...positional, ...extraOptions };

    this.accessToken =
      options.accessToken ?? options.polarAccessToken ?? options.token ?? "";
    this.productId =
      options.productId ?? options.polarProductId ?? options.proProductId ?? "";
    this.webhookSecret =
      options.webhookSecret ?? options.polarWebhookSecret ?? options.secret ?? options.signingSecret ?? "";
    this.apiBaseUrl = (
      options.apiBaseUrl ?? options.baseUrl ?? options.apiBase ?? DEFAULT_API_BASE_URL
    ).replace(/\/+$/, "");
    this.fetchFn =
      options.fetchFn ?? options.fetch ?? options.fetchImpl ?? ((input, init) => fetch(input, init));
    this.nowSecondsOption = options.nowSeconds;
    this.toleranceSeconds =
      options.toleranceSeconds ??
      options.webhookToleranceSeconds ??
      options.replayToleranceSeconds ??
      options.tolerance ??
      DEFAULT_WEBHOOK_TOLERANCE_SECONDS;
  }

  private async polarPost(path: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!this.accessToken) {
      throw new Error("Polar access token is not configured");
    }
    const response = await this.fetchFn(`${this.apiBaseUrl}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const detail = isRecord(payload) && typeof payload.detail === "string" ? payload.detail : null;
      const error = new Error(
        detail ?? `Polar API request failed (HTTP ${response.status})`,
      ) as Error & { status?: number };
      error.status = response.status;
      throw error;
    }
    return isRecord(payload) ? payload : {};
  }

  async createCheckoutUrl(input: {
    userId: string;
    email: string;
    returnUrl: string;
  }): Promise<string> {
    if (!this.productId) {
      throw new Error("Polar product ID is not configured");
    }
    const data = await this.polarPost("/checkouts/", {
      products: [this.productId],
      external_customer_id: input.userId,
      customer_email: input.email,
      metadata: { user_id: input.userId },
      success_url: input.returnUrl,
    });
    const url = str(data.url);
    if (!url) throw new Error("Polar checkout response did not include a url");
    return url;
  }

  async createPortalUrl(input: {
    externalCustomerId: string;
    returnUrl: string;
  }): Promise<string> {
    const data = await this.polarPost("/customer-sessions/", {
      customer_id: input.externalCustomerId,
      return_url: input.returnUrl,
    });
    const url = str(data.customer_portal_url) ?? str(data.url);
    if (!url) throw new Error("Polar customer session response did not include a portal url");
    return url;
  }

  async parseWebhook(
    request: Request,
    options: ParseWebhookOptions = {},
  ): Promise<BillingEntitlementUpdate | null> {
    if (!this.webhookSecret) {
      throw new WebhookVerificationError("Webhook secret is not configured");
    }

    const webhookId = request.headers.get("webhook-id");
    const webhookTimestamp = request.headers.get("webhook-timestamp");
    const webhookSignature = request.headers.get("webhook-signature");
    if (!webhookId || !webhookTimestamp || !webhookSignature) {
      throw new WebhookVerificationError("Missing required webhook headers");
    }

    const timestampSeconds = Number(webhookTimestamp);
    if (!Number.isFinite(timestampSeconds)) {
      throw new WebhookVerificationError("Invalid webhook timestamp");
    }
    const tolerance = options.toleranceSeconds ?? this.toleranceSeconds;
    const nowSeconds = resolveNowSeconds(options.nowSeconds ?? this.nowSecondsOption);
    if (Math.abs(nowSeconds - timestampSeconds) > tolerance) {
      throw new WebhookVerificationError("Webhook timestamp is outside the tolerance window");
    }

    const rawBody = await request.text();

    const secretBytes = decodeWebhookSecret(this.webhookSecret);
    const signedContent = `${webhookId}.${webhookTimestamp}.${rawBody}`;
    let expectedMac: Uint8Array;
    try {
      const key = await crypto.subtle.importKey(
        "raw",
        secretBytes as BufferSource,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      );
      expectedMac = new Uint8Array(
        await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signedContent) as BufferSource),
      );
    } catch (error) {
      if (error instanceof WebhookVerificationError) throw error;
      throw new WebhookVerificationError("Failed to verify webhook signature");
    }

    const candidates = webhookSignature
      .split(/\s+/)
      .map((token) => token.trim())
      .filter(Boolean)
      .map((token) => {
        // Tokens are `v1,<base64>`; accept a bare base64 token too.
        const comma = token.indexOf(",");
        return comma >= 0 ? token.slice(comma + 1) : token;
      })
      .filter(Boolean);

    let verified = false;
    for (const candidate of candidates) {
      let candidateBytes: Uint8Array;
      try {
        candidateBytes = decodeBase64(candidate);
      } catch {
        continue;
      }
      if (constantTimeEqual(candidateBytes, expectedMac)) {
        verified = true;
        break;
      }
    }
    if (!verified) {
      throw new WebhookVerificationError("Invalid webhook signature");
    }

    let payload: unknown;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      throw new WebhookVerificationError("Invalid webhook JSON body");
    }
    if (!isRecord(payload)) return null;

    const eventType = str(payload.type) ?? str(payload.event) ?? "";
    const data: Record<string, unknown> = isRecord(payload.data)
      ? payload.data
      : isRecord(payload.subscription)
        ? payload.subscription
        : payload;

    let plan: BillingEntitlementUpdate["plan"] | null = null;
    let status: BillingEntitlementUpdate["status"] | null = null;

    switch (eventType) {
      case "subscription.active":
      case "subscription.uncanceled":
        plan = "pro";
        status = "active";
        break;
      case "subscription.updated": {
        const dataStatus = str(data.status);
        if (dataStatus === "revoked" || dataStatus === "canceled") {
          plan = "free";
          status = "canceled";
        } else if (dataStatus === "past_due") {
          plan = "pro";
          status = "past_due";
        } else {
          plan = "pro";
          status = "active";
        }
        break;
      }
      case "subscription.canceled":
      case "subscription.revoked":
        plan = "free";
        status = "canceled";
        break;
      default:
        return null;
    }

    const metadata = isRecord(data.metadata) ? data.metadata : {};
    const customer = isRecord(data.customer) ? data.customer : {};
    const userId = str(metadata.user_id) ?? str(customer.external_id);
    if (!userId) return null;

    const externalCustomerId =
      str(data.customer_id) ?? str(customer.id) ?? "";
    const externalSubscriptionId = str(data.id);

    let currentPeriodEnd: number | undefined;
    const rawPeriodEnd = data.current_period_end;
    if (typeof rawPeriodEnd === "number" && Number.isFinite(rawPeriodEnd)) {
      currentPeriodEnd = rawPeriodEnd;
    } else if (typeof rawPeriodEnd === "string" && rawPeriodEnd.trim()) {
      const parsed = Date.parse(rawPeriodEnd);
      if (Number.isFinite(parsed)) currentPeriodEnd = Math.floor(parsed / 1000);
    }

    return {
      userId,
      plan,
      provider: "polar",
      externalCustomerId,
      ...(externalSubscriptionId ? { externalSubscriptionId } : {}),
      status,
      ...(currentPeriodEnd !== undefined ? { currentPeriodEnd } : {}),
    };
  }
}

export function createPolarBillingGateway(
  options: PolarBillingGatewayOptions = {},
): PolarBillingGateway {
  return new PolarBillingGateway(options);
}
