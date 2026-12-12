import type { BillingGateway } from "./types";

/**
 * Stub BillingGateway for pre-Phase-6 development (DESIGN.md §7).
 * Checkout/portal URLs point at a local stub page; webhooks parse to
 * `null` (ignored) until a real provider (Polar.sh or Lenden) is wired.
 * Devs flip plans manually via `UserRepo.updateEntitlements`.
 */
export class StubBillingGateway implements BillingGateway {
  constructor(
    private readonly options: {
      checkoutPath?: string;
      portalPath?: string;
    } = {},
  ) {}

  async createCheckoutUrl(input: {
    userId: string;
    email: string;
    returnUrl: string;
  }): Promise<string> {
    const base = this.options.checkoutPath ?? "/billing/stub-checkout";
    const params = new URLSearchParams({
      userId: input.userId,
      email: input.email,
      returnUrl: input.returnUrl,
    });
    return `${base}?${params.toString()}`;
  }

  async createPortalUrl(input: {
    externalCustomerId: string;
    returnUrl: string;
  }): Promise<string> {
    const base = this.options.portalPath ?? "/billing/stub-portal";
    const params = new URLSearchParams({
      externalCustomerId: input.externalCustomerId,
      returnUrl: input.returnUrl,
    });
    return `${base}?${params.toString()}`;
  }

  async parseWebhook(_request: Request): Promise<null> {
    void _request;
    return null;
  }
}

export function createStubBillingGateway(
  options?: ConstructorParameters<typeof StubBillingGateway>[0],
): StubBillingGateway {
  return new StubBillingGateway(options);
}
