import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildSignUpHref,
  checkHandleAvailability,
  CUSTOMER_TESTIMONIALS,
  deriveHandleFromName,
  getProPricingDisplay,
  normalizeHandleInput,
  validateAccountSignup,
  validateLoginForm,
} from "../src/components/marketing/marketing-data";

describe("Marketing landing page & dedicated auth/plan funnel", () => {
  it("computes monthly and annual pricing for Pro and Team plans", () => {
    const monthly = getProPricingDisplay("monthly");
    expect(monthly.proPrice).toBe("$9");
    expect(monthly.teamPrice).toBe("$29");

    const annual = getProPricingDisplay("annual");
    expect(annual.proPrice).toBe("$79");
    expect(annual.teamPrice).toBe("$249");
    expect(annual.annualSavingsPct).toBe(27);
  });

  it("normalizes and checks handle availability including reserved system routes", () => {
    expect(normalizeHandleInput("  Dr. Maya Chen!! ")).toBe("dr-maya-chen");

    expect(checkHandleAvailability("").status).toBe("empty");
    expect(checkHandleAvailability("ab").status).toBe("too-short");
    expect(checkHandleAvailability("admin").status).toBe("reserved");
    expect(checkHandleAvailability("studio").status).toBe("reserved");

    const ok = checkHandleAvailability("Dr. Maya Chen");
    expect(ok.status).toBe("available");
    expect(ok.normalized).toBe("dr-maya-chen");
  });

  it("validates classic account signup (name, email, password only) without profession preset fields", () => {
    const invalid = validateAccountSignup({
      fullName: "",
      email: "bad-email",
      password: "123",
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.fullName).toBeDefined();
    expect(invalid.errors.email).toBeDefined();
    expect(invalid.errors.password).toBeDefined();

    const valid = validateAccountSignup({
      fullName: "Dr. Maya Chen",
      email: "maya.chen@clinic.org",
      password: "securepassword123",
    });
    expect(valid.valid).toBe(true);
    expect(Object.keys(valid.errors)).toHaveLength(0);
  });

  it("validates login credentials and builds clean /sign-up URLs", () => {
    expect(validateLoginForm({ email: "", password: "123" }).valid).toBe(false);
    expect(
      validateLoginForm({
        email: "maya.chen@clinic.org",
        password: "securepassword123",
      }).valid,
    ).toBe(true);

    expect(buildSignUpHref()).toBe("/sign-up");
    expect(buildSignUpHref({ handle: "Dr. Maya Chen" })).toBe(
      "/sign-up?handle=dr-maya-chen",
    );
    expect(buildSignUpHref({ plan: "pro", cycle: "annual" })).toBe(
      "/sign-up?plan=pro&cycle=annual",
    );
    expect(deriveHandleFromName("Dr. Maya Chen")).toBe("dr-maya-chen");
    expect(deriveHandleFromName("admin")).toBe("your-portfolio");
  });

  it("removes the inline signup form from index.astro and routes to /sign-up and /sign-in", () => {
    const indexSrc = readFileSync(
      new URL("../src/pages/index.astro", import.meta.url),
      "utf8",
    );
    expect(indexSrc).not.toContain("SignupCard");
    expect(indexSrc).not.toContain('id="signup"');
    expect(indexSrc).toContain('href="/sign-up"');
    expect(indexSrc).toContain('href="/sign-in"');

    const signUpSrc = readFileSync(
      new URL("../src/pages/sign-up/[...slug].astro", import.meta.url),
      "utf8",
    );
    const signInSrc = readFileSync(
      new URL("../src/pages/sign-in/[...slug].astro", import.meta.url),
      "utf8",
    );
    expect(signUpSrc).toContain('AuthFlow mode="sign-up"');
    expect(signInSrc).toContain('AuthFlow mode="sign-in"');
  });

  it("ships 3 attributable customer testimonials with outcomes and roles", () => {
    expect(CUSTOMER_TESTIMONIALS).toHaveLength(3);
    for (const t of CUSTOMER_TESTIMONIALS) {
      expect(t.author.length).toBeGreaterThan(2);
      expect(t.role.length).toBeGreaterThan(2);
      expect(t.organization.length).toBeGreaterThan(2);
      expect(t.outcome.length).toBeGreaterThan(2);
    }
  });
});
