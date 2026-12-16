import { describe, expect, it } from "vitest";
import {
  submitInquiry,
  readInquiryFormState,
  type InquiryDraftStore,
  type InquiryRateLimiter,
  type InquiryServiceDeps,
} from "../src/lib/api/inquiry-service";
import { MemoryInquiryRateLimiter } from "../src/lib/api/kv-inquiry-store";
import type { InquiryRecord, PortfolioRecord } from "../src/lib/db/schema";
import { makeValidProfile } from "./fixtures";

function makePortfolio(overrides: { inquiry?: unknown; isPublished?: boolean } = {}): PortfolioRecord {
  const base = makeValidProfile();
  const profile = {
    ...base,
    inquiry: {
      enabled: true,
      heading: "Start a conversation",
      topics: ["Consulting", "Speaking"],
      allowOrganisation: true,
      allowPhone: true,
      ...(overrides.inquiry as object),
    },
  };
  const now = new Date();
  return {
    id: "p1",
    userId: "u1",
    slug: "jane-doe",
    themeId: "precision-index",
    draftJson: profile,
    publishedJson: profile,
    isPublished: overrides.isPublished ?? true,
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
  } as PortfolioRecord;
}

function makeDeps(portfolio: PortfolioRecord, opts: {
  limiter?: InquiryRateLimiter;
  draftStore?: InquiryDraftStore;
  domainHosts?: string[];
  appHost?: string;
  isLocalHost?: boolean;
} = {}) {
  const stored: InquiryRecord[] = [];
  const deps: InquiryServiceDeps = {
    portfolioRepo: {
      getById: async (id: string) => (id === portfolio.id ? portfolio : null),
      getBySlug: async (slug: string) => (slug === portfolio.slug ? portfolio : null),
    } as never,
    inquiryRepo: {
      createInquiry: async (input) => {
        const row = { ...input, status: "unread", createdAt: new Date(), updatedAt: new Date() } as InquiryRecord;
        stored.push(row);
        return row;
      },
      listByPortfolioId: async () => stored,
      updateStatusForPortfolio: async () => null,
      deleteForPortfolio: async () => true,
    },
    rateLimiter: opts.limiter ?? new MemoryInquiryRateLimiter(100, 600),
    draftStore: opts.draftStore,
    appHost: opts.appHost ?? "monogram-cv.pages.dev",
    isLocalHost: opts.isLocalHost,
    domainHostsForPortfolio: async () => opts.domainHosts ?? [],
    createId: () => "abcdef123456",
    now: () => 100000,
  };
  return { deps, stored };
}

function formRequest(fields: Record<string, string>, headers: Record<string, string> = {}): Request {
  const body = new URLSearchParams(fields).toString();
  return new Request("https://monogram-cv.pages.dev/api/inquiries", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      origin: "https://jane-doe.monogram-cv.pages.dev",
      "cf-connecting-ip": "203.0.113.5",
      ...headers,
    },
    body,
  });
}

const validFields = {
  portfolioId: "p1",
  portfolioSlug: "jane-doe",
  name: "Alex Person",
  email: "alex@example.org",
  message: "I would like to discuss a consulting engagement.",
  topic: "Consulting",
  organisation: "Example Co",
  consent: "on",
  website: "",
  startedAt: "90000",
};

describe("inquiry submission", () => {
  it("stores a valid submission and redirects 303 back to the tenant with a reference", async () => {
    const portfolio = makePortfolio();
    const { deps, stored } = makeDeps(portfolio);
    const outcome = await submitInquiry(deps, formRequest(validFields));
    expect(outcome.status).toBe(303);
    expect(outcome.redirect).toContain("https://jane-doe.monogram-cv.pages.dev/p/jane-doe?");
    expect(outcome.redirect).toContain("inquiry=sent");
    expect(outcome.redirect).toContain("ref=ABCDEF12");
    expect(stored).toHaveLength(1);
    expect(stored[0].email).toBe("alex@example.org");
  });

  it("rejects wrong origin and disabled inquiry forms", async () => {
    const portfolio = makePortfolio();
    const { deps } = makeDeps(portfolio);
    const evil = await submitInquiry(deps, formRequest(validFields, { origin: "https://evil.example" }));
    expect(evil.status).toBe(403);
    const disabledPortfolio = makePortfolio({ inquiry: { enabled: false } });
    const disabled = await submitInquiry(makeDeps(disabledPortfolio).deps, formRequest(validFields));
    expect(disabled.status).toBe(403);
  });

  it("allows an active custom domain as origin", async () => {
    const portfolio = makePortfolio();
    const { deps } = makeDeps(portfolio, { domainHosts: ["janedoe.com"] });
    const outcome = await submitInquiry(
      deps,
      formRequest(validFields, { origin: "https://janedoe.com" }),
    );
    expect(outcome.status).toBe(303);
    expect(outcome.redirect).toContain("https://janedoe.com/?");
  });

  it("redirects an app-host origin back to the path-based portfolio URL", async () => {
    const portfolio = makePortfolio();
    const { deps } = makeDeps(portfolio);
    const outcome = await submitInquiry(
      deps,
      formRequest(validFields, { origin: "https://monogram-cv.pages.dev" }),
    );
    expect(outcome.status).toBe(303);
    expect(outcome.redirect).toContain("https://monogram-cv.pages.dev/p/jane-doe?");
    expect(outcome.redirect).toContain("inquiry=sent");
  });

  it("accepts Pages preview origins and redirects back to the path-based portfolio URL", async () => {
    const portfolio = makePortfolio();
    const { deps, stored } = makeDeps(portfolio);
    const previewOrigin = "https://feature-pages-dev-migration.monogram-cv.pages.dev";
    const outcome = await submitInquiry(
      deps,
      formRequest(validFields, { origin: previewOrigin }),
    );
    expect(outcome.status).toBe(303);
    expect(outcome.redirect).toBe(
      `${previewOrigin}/p/jane-doe?inquiry=sent&ref=ABCDEF12#inquiry`,
    );
    expect(stored).toHaveLength(1);
  });

  it("rejects another project's pages.dev origin (no open redirect)", async () => {
    const portfolio = makePortfolio();
    const { deps, stored } = makeDeps(portfolio);
    const outcome = await submitInquiry(
      deps,
      formRequest(validFields, { origin: "https://evil-project.pages.dev" }),
    );
    expect(outcome.status).toBe(403);
    expect(outcome.json?.code).toBe("ORIGIN_NOT_ALLOWED");
    expect(stored).toHaveLength(0);
  });

  it("does not allow Pages preview origins when APP_HOST is not on pages.dev", async () => {
    const portfolio = makePortfolio();
    const { deps } = makeDeps(portfolio, { appHost: "example.com" });
    const outcome = await submitInquiry(
      deps,
      formRequest(validFields, { origin: "https://feature-pages-dev-migration.monogram-cv.pages.dev" }),
    );
    expect(outcome.status).toBe(403);
    expect(outcome.json?.code).toBe("ORIGIN_NOT_ALLOWED");
  });

  it("accepts local dev http origins on localhost/127 with a port and redirects to the path URL", async () => {
    const portfolio = makePortfolio();
    for (const { appHost, origin } of [
      { appHost: "localhost", origin: "http://localhost:4321" },
      { appHost: "127.0.0.1", origin: "http://127.0.0.1:4321" },
    ]) {
      const { deps } = makeDeps(portfolio, { appHost, isLocalHost: true });
      const outcome = await submitInquiry(
        deps,
        formRequest(validFields, { origin }),
      );
      expect(outcome.status, origin).toBe(303);
      expect(outcome.redirect, origin).toContain(`${origin}/p/jane-doe?`);
      expect(outcome.redirect, origin).toContain("inquiry=sent");
    }
  });

  it("falls back to the app-host path URL when origin headers are absent in local dev", async () => {
    const portfolio = makePortfolio();
    const { deps } = makeDeps(portfolio, { appHost: "localhost:4321", isLocalHost: true });
    const body = new URLSearchParams(validFields).toString();
    const request = new Request("http://localhost:4321/api/inquiries", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "cf-connecting-ip": "203.0.113.5",
      },
      body,
    });
    const outcome = await submitInquiry(deps, request);
    expect(outcome.status).toBe(303);
    expect(outcome.redirect).toContain("http://localhost:4321/p/jane-doe?");
  });

  it("honeypot submissions get a neutral redirect and are not stored", async () => {
    const { deps, stored } = makeDeps(makePortfolio());
    const outcome = await submitInquiry(deps, formRequest({ ...validFields, website: "spam" }));
    expect(outcome.status).toBe(303);
    expect(outcome.redirect).toContain("inquiry=error");
    expect(stored).toHaveLength(0);
  });

  it("rejects too-fast submissions", async () => {
    const { deps, stored } = makeDeps(makePortfolio());
    const outcome = await submitInquiry(deps, formRequest({ ...validFields, startedAt: "99999" }));
    expect(outcome.redirect).toContain("inquiry=error");
    expect(stored).toHaveLength(0);
  });

  it("validates email, message, phone, topic and unknown fields with field-specific errors", async () => {
    const portfolio = makePortfolio();
    const { deps, stored } = makeDeps(portfolio);
    const cases: Array<[Record<string, string>, string]> = [
      [{ email: "not-an-email" }, "inquiry=error&field=email"],
      [{ message: "short" }, "inquiry=error&field=message"],
      [{ phone: "12345" }, "inquiry=error&field=phone"],
      [{ topic: "Unknown topic" }, "inquiry=error&field=topic"],
    ];
    for (const [patch, expected] of cases) {
      const outcome = await submitInquiry(deps, formRequest({ ...validFields, ...patch }));
      expect(outcome.redirect).toContain(expected);
    }
    const unknown = await submitInquiry(deps, formRequest({ ...validFields, ["" + "hacker"]: "x" }) && new Request("https://monogram-cv.pages.dev/api/inquiries", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://jane-doe.monogram-cv.pages.dev" },
      body: new URLSearchParams({ ...validFields, extraField: "x" }).toString(),
    }));
    expect(unknown.status).toBe(400);
    expect(stored).toHaveLength(0);
  });

  it("rejects phone and organisation when the owner disabled those fields", async () => {
    const noPhone = makePortfolio({ inquiry: { allowPhone: false, allowOrganisation: true } });
    const phoneOutcome = await submitInquiry(
      makeDeps(noPhone).deps,
      formRequest({ ...validFields, phone: "+447700900000" }),
    );
    expect(phoneOutcome.redirect).toContain("inquiry=error&field=phone");

    const noOrg = makePortfolio({ inquiry: { allowPhone: true, allowOrganisation: false } });
    const orgOutcome = await submitInquiry(
      makeDeps(noOrg).deps,
      formRequest({ ...validFields, organisation: "Example Co" }),
    );
    expect(orgOutcome.redirect).toContain("inquiry=error&field=organisation");
  });

  it("rate limits submissions with an honest retry redirect", async () => {
    const { deps, stored } = makeDeps(makePortfolio(), { limiter: new MemoryInquiryRateLimiter(1, 600) });
    const first = await submitInquiry(deps, formRequest(validFields));
    expect(first.redirect).toContain("inquiry=sent");
    const second = await submitInquiry(deps, formRequest(validFields));
    expect(second.redirect).toContain("inquiry=rate");
    expect(second.redirect).toContain("retry=");
    expect(stored).toHaveLength(1);
  });

  it("preserves submitted values through a draft token on validation error", async () => {
    const store = new Map<string, { values: never; field: string | null; message: string }>();
    const draftStore: InquiryDraftStore = {
      put: async (token, draft) => { store.set(token, draft as never); },
      take: async (token) => store.get(token) ?? null,
    };
    const { deps } = makeDeps(makePortfolio(), { draftStore });
    const outcome = await submitInquiry(deps, formRequest({ ...validFields, email: "bad" }));
    expect(outcome.redirect).toContain("token=abcdef123456");
    const params = new URL(outcome.redirect!).searchParams;
    const state = await readInquiryFormState(params, draftStore);
    expect(state.status).toBe("error");
    expect(state.field).toBe("email");
    expect(state.values?.name).toBe("Alex Person");
  });

  it("rejects a 100-char name with field=name instead of truncating it", async () => {
    const store = new Map<string, { values: never; field: string | null; message: string }>();
    const draftStore: InquiryDraftStore = {
      put: async (token, draft) => { store.set(token, draft as never); },
      take: async (token) => store.get(token) ?? null,
    };
    const { deps, stored } = makeDeps(makePortfolio(), { draftStore });
    const longName = "A".repeat(100);
    const outcome = await submitInquiry(deps, formRequest({ ...validFields, name: longName }));
    expect(outcome.status).toBe(303);
    expect(outcome.redirect).toContain("inquiry=error&field=name");
    expect(stored).toHaveLength(0);
    const state = await readInquiryFormState(new URL(outcome.redirect!).searchParams, draftStore);
    expect(state.field).toBe("name");
    expect(state.values?.name).toBe(longName);
  });

  it("rejects a 2500-char message with field=message and preserves it in the draft", async () => {
    const store = new Map<string, { values: never; field: string | null; message: string }>();
    const draftStore: InquiryDraftStore = {
      put: async (token, draft) => { store.set(token, draft as never); },
      take: async (token) => store.get(token) ?? null,
    };
    const { deps, stored } = makeDeps(makePortfolio(), { draftStore });
    const longMessage = "M".repeat(2500);
    const outcome = await submitInquiry(deps, formRequest({ ...validFields, message: longMessage }));
    expect(outcome.status).toBe(303);
    expect(outcome.redirect).toContain("inquiry=error&field=message");
    expect(stored).toHaveLength(0);
    const state = await readInquiryFormState(new URL(outcome.redirect!).searchParams, draftStore);
    expect(state.field).toBe("message");
    expect(state.values?.message).toBe(longMessage);
  });

  it("redirects oversized bodies over 16000 bytes with a draft token instead of JSON 413", async () => {
    const store = new Map<string, { values: never; field: string | null; message: string }>();
    const draftStore: InquiryDraftStore = {
      put: async (token, draft) => { store.set(token, draft as never); },
      take: async (token) => store.get(token) ?? null,
    };
    const { deps, stored } = makeDeps(makePortfolio(), { draftStore });
    const hugeMessage = "X".repeat(17_000);
    const outcome = await submitInquiry(
      deps,
      formRequest({ ...validFields, message: hugeMessage }),
    );
    expect(outcome.status).toBe(303);
    expect(outcome.redirect).toContain("inquiry=error");
    expect(outcome.redirect).toContain("field=message");
    expect(outcome.redirect).toContain("token=abcdef123456");
    expect(stored).toHaveLength(0);
    const state = await readInquiryFormState(new URL(outcome.redirect!).searchParams, draftStore);
    expect(state.status).toBe("error");
    expect(state.field).toBe("message");
    expect(state.values?.message).toBe(hugeMessage);
    expect(state.values?.email).toBe("alex@example.org");
    expect(state.values?.organisation).toBe("Example Co");
  });

  it("redirects percent-encoded padding over 16000 bytes with field=form and a draft token", async () => {
    const store = new Map<string, { values: never; field: string | null; message: string }>();
    const draftStore: InquiryDraftStore = {
      put: async (token, draft) => { store.set(token, draft as never); },
      take: async (token) => store.get(token) ?? null,
    };
    const { deps, stored } = makeDeps(makePortfolio(), { draftStore });
    const paddedMessage = "€".repeat(2000);
    const outcome = await submitInquiry(
      deps,
      formRequest({ ...validFields, message: paddedMessage }),
    );
    expect(outcome.status).toBe(303);
    expect(outcome.redirect).toContain("inquiry=error&field=form");
    expect(outcome.redirect).toContain("token=abcdef123456");
    expect(stored).toHaveLength(0);
    const state = await readInquiryFormState(new URL(outcome.redirect!).searchParams, draftStore);
    expect(state.values?.message).toBe(paddedMessage);
  });

  it("returns 413 JSON only beyond the absolute body hard cap", async () => {
    const { deps, stored } = makeDeps(makePortfolio());
    const outcome = await submitInquiry(
      deps,
      formRequest({ ...validFields, message: "Z".repeat(260_000) }),
    );
    expect(outcome.status).toBe(413);
    expect(outcome.json).toMatchObject({ code: "BODY_TOO_LARGE" });
    expect(stored).toHaveLength(0);
  });
});
