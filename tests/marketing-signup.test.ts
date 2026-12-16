import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildSignUpHref,
  checkHandleAvailability,
  deriveHandleFromName,
  normalizeHandleInput,
  validateAccountSignup,
  validateLoginForm,
} from "../src/components/marketing/marketing-data";

function read(rel: string): string {
  return readFileSync(new URL(rel, import.meta.url), "utf8");
}

describe("Marketing landing page & dedicated auth/plan funnel", () => {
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
    const indexSrc = read("../src/pages/index.astro");
    expect(indexSrc).not.toContain("SignupCard");
    expect(indexSrc).not.toContain('id="signup"');
    expect(indexSrc).toContain('href="/sign-up"');
    expect(indexSrc).toContain('href="/sign-in"');

    const signUpSrc = read("../src/pages/sign-up/[...slug].astro");
    const signInSrc = read("../src/pages/sign-in/[...slug].astro");
    expect(signUpSrc).toContain("<SignUp");
    expect(signInSrc).toContain("<SignIn");
  });

  it("landing copy uses only the four real theme names and no fake prices, proof or Studio links", () => {
    const indexSrc = read("../src/pages/index.astro");
    const pricingSrc = read("../src/components/marketing/PricingAndFaq.tsx");
    const dataSrc = read("../src/components/marketing/marketing-data.ts");

    for (const themeName of [
      "Precision Index",
      "Field Notes",
      "Gallery Room",
      "Editorial Profile",
    ]) {
      expect(indexSrc).toContain(themeName);
      expect(pricingSrc).toContain(themeName);
    }
    expect(indexSrc).toContain("<ThemeShowcase client:load />");
    expect(indexSrc).not.toContain("LuxuryShowcase");
    expect(indexSrc).not.toContain("/" + "studio");
    expect(indexSrc).not.toContain("/admin");
    expect(indexSrc).not.toContain("CUSTOMER_TESTIMONIALS");
    expect(indexSrc).toContain("Build a preview");

    expect(pricingSrc).toContain("Up to 4 work items");
    expect(pricingSrc).toContain("Up to 8 work items");
    expect(pricingSrc).toContain("Custom domain via CNAME");
    expect(pricingSrc).toContain("Hide the monogram.cv footer badge");
    expect(pricingSrc).not.toContain("Team");
    expect(pricingSrc).not.toMatch(/\$\d/);

    expect(dataSrc).not.toContain("CUSTOMER_TESTIMONIALS");
    expect(dataSrc).not.toContain("getProPricingDisplay");
    expect(dataSrc).not.toContain("buildStudioCustomizeHref");
    expect(dataSrc).toContain("Precision Index");
    expect(dataSrc).toContain("Field Notes");
    expect(dataSrc).toContain("Gallery Room");
    expect(dataSrc).toContain("Editorial Profile");
  });

  it("sign-in and sign-up no-account fallbacks keep customer copy free of environment details", () => {
    const signInSrc = read("../src/pages/sign-in/[...slug].astro");
    const signUpSrc = read("../src/pages/sign-up/[...slug].astro");
    for (const source of [signInSrc, signUpSrc]) {
      expect(source).toContain("Accounts are not available right now.");
      expect(source).toContain("Build a preview");
      expect(source).not.toContain("<code>PUBLIC_CLERK_PUBLISHABLE_KEY</code>");
      expect(source).not.toContain("<code>CLERK_SECRET_KEY</code>");
      expect(source).not.toContain(".env.example");
      expect(source).not.toContain("Set <code>");
    }
    expect(signUpSrc).toContain("Sample portfolio");
    expect(signUpSrc).not.toContain("dr-rahman.ch");
    expect(signUpSrc).not.toContain("4,800+");
  });
});
