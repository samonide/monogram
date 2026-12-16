import { describe, expect, it } from "vitest";
import {
  buildPortfolioPath,
  buildPortfolioUrl,
  buildTenantBaseUrl,
  classifyHost,
  DEFAULT_APP_HOST,
  inquiryActionHost,
  normalizeHost,
} from "../src/lib/routing/host";

const APP = "monogram-cv.pages.dev";

describe("classifyHost — app hosts", () => {
  it("apex app host is app with no redirect", () => {
    const r = classifyHost("monogram-cv.pages.dev", APP);
    expect(r.kind).toBe("app");
    expect(r.type).toBe("app");
    expect(r.canonicalRedirect).toBeUndefined();
  });

  it("www redirects canonically to https://monogram-cv.pages.dev", () => {
    const r = classifyHost("www.monogram-cv.pages.dev", APP);
    expect(r.kind).toBe("app");
    expect(r.canonicalRedirect).toBe("https://monogram-cv.pages.dev");
  });

  it("local dev and preview hosts are app", () => {
    for (const host of [
      "localhost",
      "127.0.0.1",
      "foo.workers.dev",
      "monogram-cv.someone.workers.dev",
      "ais-dev-example.asia-east1.run.app",
    ]) {
      expect(classifyHost(host, APP).kind, host).toBe("app");
    }
    expect(classifyHost("localhost:4321", APP).kind).toBe("app");
    expect(classifyHost("127.0.0.1:8787", APP).kind).toBe("app");
  });

  it("normalizes case, port and trailing dot", () => {
    expect(normalizeHost("Monogram-CV.Pages.Dev:443")).toBe("monogram-cv.pages.dev");
    expect(normalizeHost(" example.com. ")).toBe("example.com");
    expect(classifyHost("WWW.MONOGRAM-CV.PAGES.DEV", APP).canonicalRedirect).toBe("https://monogram-cv.pages.dev");
    expect(classifyHost("jane.monogram-cv.pages.dev:443", APP).kind).toBe("app");
  });
});

describe("classifyHost — Pages hosts stay on the app plane", () => {
  it("classifies branch preview and tenant-shaped *.pages.dev hosts as app", () => {
    for (const host of [
      "feature-pages-dev-migration.monogram-cv.pages.dev",
      "dr-rahman.monogram-cv.pages.dev",
      "ab.monogram-cv.pages.dev",
      "a.monogram-cv.pages.dev",
      "foo.bar.monogram-cv.pages.dev",
    ]) {
      const r = classifyHost(host, APP);
      expect(r.kind, host).toBe("app");
      expect(r.slug, host).toBeUndefined();
      expect(r.canonicalRedirect, host).toBeUndefined();
    }
  });

  it("rejects malformed *.pages.dev hostnames", () => {
    expect(classifyHost("-bad.monogram-cv.pages.dev", APP).kind).toBe("invalid");
    expect(classifyHost("bad-.monogram-cv.pages.dev", APP).kind).toBe("invalid");
    expect(classifyHost("bad..monogram-cv.pages.dev", APP).kind).toBe("invalid");
    expect(classifyHost(".monogram-cv.pages.dev", APP).kind).toBe("invalid");
  });
});

describe("classifyHost — subdomains on non-Pages app hosts", () => {
  it("single-label subdomains of a custom app host remain tenant subdomains", () => {
    const r = classifyHost("dr-rahman.example.com", "example.com");
    expect(r.kind).toBe("subdomain");
    expect(r.slug).toBe("dr-rahman");
    expect(classifyHost("ab.example.com", "example.com").slug).toBe("ab");
    expect(classifyHost("a.example.com", "example.com").slug).toBe("a");
  });

  it("multi-level or malformed subdomains of a custom app host are invalid", () => {
    expect(classifyHost("foo.bar.example.com", "example.com").kind).toBe("invalid");
    expect(classifyHost("-bad.example.com", "example.com").kind).toBe("invalid");
    expect(classifyHost("bad-.example.com", "example.com").kind).toBe("invalid");
  });
});

describe("classifyHost — custom domains", () => {
  it("valid external FQDNs are custom_domain", () => {
    for (const host of ["drrahman.com", "www.janedoe.co.uk", "portfolio.example.org", "a.io"]) {
      const r = classifyHost(host, APP);
      expect(r.kind, host).toBe("custom_domain");
      expect(r.slug).toBeUndefined();
    }
  });

  it("lookalike hosts under other domains are NOT subdomains", () => {
    expect(classifyHost("monogram-cv.pages.dev.evil.com", APP).kind).toBe("custom_domain");
    expect(classifyHost("fakemonogram-cv.com", APP).kind).toBe("custom_domain");
  });
});

describe("classifyHost — invalid hosts", () => {
  it("raw IPs (non-loopback), malformed hosts and missing hosts are invalid", () => {
    for (const host of [
      "",
      "   ",
      "192.168.1.1",
      "203.0.113.9",
      "1.2.3.4.5", // numeric TLD → not a valid external FQDN
      "bad_host.com",
      "-bad.com",
      "bad-.com",
      "bad..com",
      "nodot",
      "example.c", // TLD too short
      "exam ple.com",
      ".example.com",
      "example.com-",
    ]) {
      expect(classifyHost(host, APP).kind, JSON.stringify(host)).toBe("invalid");
    }
    expect(classifyHost(null, APP).kind).toBe("invalid");
    expect(classifyHost(undefined, APP).kind).toBe("invalid");
  });
});

describe("classifyHost — respects a custom APP_HOST", () => {
  it("uses the configured app host for apex/www/subdomain", () => {
    expect(classifyHost("example.com", "example.com").kind).toBe("app");
    expect(classifyHost("www.example.com", "example.com").canonicalRedirect).toBe("https://example.com");
    const sub = classifyHost("jane.example.com", "example.com");
    expect(sub.kind).toBe("subdomain");
    expect(sub.slug).toBe("jane");
    expect(classifyHost("jane.other-domain.com", "example.com").kind).toBe("custom_domain");
  });

  it("routes *.localhost to tenant subdomains when APP_HOST is localhost", () => {
    const apex = classifyHost("localhost:4321", "localhost");
    expect(apex.kind).toBe("app");
    expect(apex.host).toBe("localhost");

    const www = classifyHost("www.localhost:4321", "localhost");
    expect(www.kind).toBe("app");
    expect(www.canonicalRedirect).toBeUndefined();

    const sub = classifyHost("dr-rahman.localhost:4321", "localhost");
    expect(sub.kind).toBe("subdomain");
    expect(sub.host).toBe("dr-rahman.localhost");
    expect(sub.slug).toBe("dr-rahman");

    expect(classifyHost("foo.bar.localhost:4321", "localhost").kind).toBe("invalid");
    expect(classifyHost("-bad.localhost:4321", "localhost").kind).toBe("invalid");
  });

  it("builds http URLs (with optional dev port) for local tenant hosts", () => {
    expect(buildTenantBaseUrl("dr-rahman.monogram-cv.pages.dev")).toBe("https://dr-rahman.monogram-cv.pages.dev");
    expect(buildTenantBaseUrl("dr-rahman.localhost", "4321")).toBe("http://dr-rahman.localhost:4321");
    expect(buildTenantBaseUrl("dr-rahman.localhost")).toBe("http://dr-rahman.localhost");
  });
});

describe("inquiryActionHost", () => {
  it("uses the request host on app-plane hosts, including Pages previews and local dev", () => {
    expect(inquiryActionHost("monogram-cv.pages.dev", APP)).toBe("monogram-cv.pages.dev");
    expect(inquiryActionHost("feature-pages-dev-migration.monogram-cv.pages.dev", APP)).toBe(
      "feature-pages-dev-migration.monogram-cv.pages.dev",
    );
    expect(inquiryActionHost("localhost:4321", APP)).toBe("localhost:4321");
    expect(inquiryActionHost("127.0.0.1:8787", APP)).toBe("127.0.0.1:8787");
  });

  it("uses the configured app host for custom domains and tenant subdomains", () => {
    expect(inquiryActionHost("janedoe.com", APP)).toBe(APP);
    expect(inquiryActionHost("jane.example.com", "example.com")).toBe("example.com");
    expect(inquiryActionHost(null, "example.com")).toBe("example.com");
  });
});

describe("path-based portfolio URLs on the Pages host", () => {
  it("uses monogram-cv.pages.dev by default", () => {
    expect(DEFAULT_APP_HOST).toBe("monogram-cv.pages.dev");
    expect(buildPortfolioPath("jane-doe")).toBe("/p/jane-doe");
    expect(buildPortfolioUrl("jane-doe")).toBe("https://monogram-cv.pages.dev/p/jane-doe");
  });

  it("uses http for localhost/127 with optional port and https otherwise", () => {
    expect(buildPortfolioUrl("jane-doe", "localhost", "4321")).toBe("http://localhost:4321/p/jane-doe");
    expect(buildPortfolioUrl("jane-doe", "127.0.0.1:4321")).toBe("http://127.0.0.1:4321/p/jane-doe");
    expect(buildPortfolioUrl("jane-doe", "https://monogram-cv.pages.dev")).toBe(
      "https://monogram-cv.pages.dev/p/jane-doe",
    );
    expect(buildPortfolioUrl("jane-doe", "drjane.com")).toBe("https://drjane.com/p/jane-doe");
  });
});
