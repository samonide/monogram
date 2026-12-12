import { describe, expect, it } from "vitest";
import {
  buildTenantBaseUrl,
  classifyHost,
  normalizeHost,
} from "../src/lib/routing/host";

const APP = "monogram.cv";

describe("classifyHost — app hosts", () => {
  it("apex app host is app with no redirect", () => {
    const r = classifyHost("monogram.cv", APP);
    expect(r.kind).toBe("app");
    expect(r.type).toBe("app");
    expect(r.canonicalRedirect).toBeUndefined();
  });

  it("www redirects canonically to https://monogram.cv", () => {
    const r = classifyHost("www.monogram.cv", APP);
    expect(r.kind).toBe("app");
    expect(r.canonicalRedirect).toBe("https://monogram.cv");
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
    expect(normalizeHost("Monogram.CV:443")).toBe("monogram.cv");
    expect(normalizeHost(" example.com. ")).toBe("example.com");
    expect(classifyHost("WWW.MONOGRAM.CV", APP).canonicalRedirect).toBe("https://monogram.cv");
    expect(classifyHost("jane.monogram.cv:443", APP).kind).toBe("subdomain");
  });
});

describe("classifyHost — subdomains", () => {
  it("single-label subdomains of the app host are tenant subdomains", () => {
    const r = classifyHost("dr-rahman.monogram.cv", APP);
    expect(r.kind).toBe("subdomain");
    expect(r.slug).toBe("dr-rahman");
    expect(classifyHost("ab.monogram.cv", APP).slug).toBe("ab");
    expect(classifyHost("a.monogram.cv", APP).slug).toBe("a");
  });

  it("multi-level or malformed subdomains are invalid", () => {
    expect(classifyHost("foo.bar.monogram.cv", APP).kind).toBe("invalid");
    expect(classifyHost("-bad.monogram.cv", APP).kind).toBe("invalid");
    expect(classifyHost("bad-.monogram.cv", APP).kind).toBe("invalid");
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
    expect(classifyHost("monogram.cv.evil.com", APP).kind).toBe("custom_domain");
    expect(classifyHost("fakemonogram.cv", APP).kind).toBe("custom_domain");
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
    expect(classifyHost("jane.monogram.cv", "example.com").kind).toBe("custom_domain");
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
    expect(buildTenantBaseUrl("dr-rahman.monogram.cv")).toBe("https://dr-rahman.monogram.cv");
    expect(buildTenantBaseUrl("dr-rahman.localhost", "4321")).toBe("http://dr-rahman.localhost:4321");
    expect(buildTenantBaseUrl("dr-rahman.localhost")).toBe("http://dr-rahman.localhost");
  });
});
