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
import {
  resolvePostAuthRedirect,
  sanitizeAuthRedirectUrl,
} from "../src/lib/auth/auth-flow";

const legacyDomain = "monogram" + ".cv";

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
    expect(ok.message).toContain("monogram-cv.pages.dev/p/dr-maya-chen is available");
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

  it("sanitizes post-auth redirect_url values and resolves handle signups to the wizard", () => {
    expect(sanitizeAuthRedirectUrl("/dashboard?onboarding=claim")).toBe(
      "/dashboard?onboarding=claim",
    );
    expect(
      sanitizeAuthRedirectUrl(
        "https://monogram-cv.pages.dev/dashboard?tab=editor",
        "https://monogram-cv.pages.dev",
      ),
    ).toBe("/dashboard?tab=editor");
    for (const bad of [
      "https://evil.example/steal",
      "//evil.example/steal",
      "/\\evil.example",
      "javascript:alert(1)",
      "dashboard",
      "/bad\npath",
    ]) {
      expect(sanitizeAuthRedirectUrl(bad, "https://monogram-cv.pages.dev"), bad).toBeNull();
    }

    expect(
      resolvePostAuthRedirect("?redirect_url=%2Fdashboard%3Fonboarding%3Dclaim"),
    ).toBe("/dashboard?onboarding=claim");
    expect(resolvePostAuthRedirect("?handle=dr-maya-chen")).toBe(
      "/dashboard?onboarding=1&handle=dr-maya-chen",
    );
    expect(
      resolvePostAuthRedirect("?redirect_url=%2Fdashboard%3Fonboarding%3Dclaim&handle=dr-maya-chen"),
    ).toBe("/dashboard?onboarding=claim");
    expect(resolvePostAuthRedirect("?handle=admin")).toBe("/dashboard");
    expect(
      resolvePostAuthRedirect("?redirect_url=https%3A%2F%2Fevil.example&handle=dr-maya-chen"),
    ).toBe("/dashboard?onboarding=1&handle=dr-maya-chen");
    expect(resolvePostAuthRedirect("")).toBe("/dashboard");
  });

  it("auth pages use the safe next URL and preserve query on cross-links", () => {
    for (const rel of [
      "../src/pages/sign-in/[...slug].astro",
      "../src/pages/sign-up/[...slug].astro",
    ]) {
      const source = read(rel);
      expect(source).toContain("resolvePostAuthRedirect(");
      expect(source).toContain("sanitizeAuthRedirectUrl(");
      expect(source).toContain("authQuery");
      expect(source).not.toContain("@clerk");
      expect(source).toContain("nextUrl={nextUrl}");
    }
    const dashboardSrc = read("../src/pages/dashboard/index.astro");
    expect(dashboardSrc).toContain("Astro.locals.user");
    const wizardSrc = read("../src/components/wizard/WizardFlow.tsx");
    expect(wizardSrc).toContain('params?.get("handle")');
    expect(wizardSrc).toContain("validateSlug(urlHandleRaw)");
    expect(read("../src/pages/sign-in/[...slug].astro")).toContain('mode="sign-in"');
    expect(read("../src/pages/sign-up/[...slug].astro")).toContain('mode="sign-up"');
    const astroConfigSrc = read("../astro.config.mjs");
    expect(astroConfigSrc).not.toContain("@clerk");
  });

  it("removes the inline signup form from index.astro and routes to /sign-up and /sign-in", () => {
    const indexSrc = read("../src/pages/index.astro");
    expect(indexSrc).not.toContain("SignupCard");
    expect(indexSrc).not.toContain('id="signup"');
    expect(indexSrc).toContain('href="/sign-up"');
    expect(indexSrc).toContain('href="/sign-in"');

    const signUpSrc = read("../src/pages/sign-up/[...slug].astro");
    const signInSrc = read("../src/pages/sign-in/[...slug].astro");
    expect(signUpSrc).toContain("<AuthPage");
    expect(signInSrc).toContain("<AuthPage");
    expect(signUpSrc).not.toContain("@clerk");
    expect(signInSrc).not.toContain("@clerk");
  });

  it("landing copy uses only the real theme names and no fake prices, proof or Studio links", () => {
    const indexSrc = read("../src/pages/index.astro");
    const pricingSrc = read("../src/components/marketing/PricingAndFaq.tsx");
    const dataSrc = read("../src/components/marketing/marketing-data.ts");

    for (const themeName of [
      "Aurelia",
      "Meridian",
      "Monograph",
      "Nocturne",
      "Folio",
      "Salon",
      "Dossier",
      "Kinetic",
      "Signal",
    ]) {
      expect(pricingSrc).toContain(themeName);
      expect(dataSrc).toContain(themeName);
    }
    expect(indexSrc).toContain("HeroMiniEditor");
    expect(indexSrc).toContain("LandingThemeGallery");
    expect(indexSrc).toContain('id="themes"');
    expect(indexSrc).not.toContain("<ThemeShowcase");
    expect(indexSrc).not.toContain("PricingSection");
    expect(indexSrc).not.toContain('id="pricing"');
    expect(indexSrc).not.toContain("LuxuryShowcase");
    expect(indexSrc).not.toContain("/" + "studio");
    expect(indexSrc).not.toContain("/admin");
    expect(indexSrc).not.toContain("CUSTOMER_TESTIMONIALS");
    expect(indexSrc).toContain("Build a preview");

    expect(pricingSrc).toContain("Up to 4 work items");
    expect(pricingSrc).toContain("Up to 8 work items");
    expect(pricingSrc).toContain("Custom domain via CNAME");
    expect(pricingSrc).toContain("Hide the Monogram footer badge");
    expect(pricingSrc).toContain("Paid plans are coming soon.");
    expect(pricingSrc).not.toContain("Start Pro Account");
    expect(pricingSrc).not.toContain(legacyDomain);
    expect(pricingSrc).not.toContain("Team");
    expect(pricingSrc).not.toMatch(/\$\d/);

    expect(dataSrc).not.toContain("CUSTOMER_TESTIMONIALS");
    expect(dataSrc).not.toContain("getProPricingDisplay");
    expect(dataSrc).not.toContain("buildStudioCustomizeHref");
  });

  it("auth pages use the branded form with labels and real states, not environment details", () => {
    const signInPage = read("../src/pages/sign-in/[...slug].astro");
    const signUpPage = read("../src/pages/sign-up/[...slug].astro");
    const authPage = read("../src/components/auth/AuthPage.astro");
    const authForm = read("../src/components/auth/AuthForm.tsx");
    for (const source of [signInPage, signUpPage, authPage]) {
      expect(source).not.toContain("@clerk");
      expect(source).not.toContain(".env.example");
    }
    expect(authPage).toContain("<AuthForm");
    expect(authPage).toContain("client:load");
    expect(authPage).toContain("Sample portfolio");
    expect(authForm).toContain("Full name");
    expect(authForm).toContain("Email address");
    expect(authForm).toContain("Password");
    expect(authForm).toContain("Create free account");
    expect(authForm).toContain("Sign in");
    expect(authForm).toContain("/api/auth/sign-up");
    expect(authForm).toContain("/api/auth/sign-in");
    expect(authForm).toContain("aria-invalid");
    expect(authForm).toContain("role=\"alert\"");
    expect(authForm).toContain("disabled={submitting}");
  });

  it("reflects open-access free launch in marketing copy with zero Pro paywalls", () => {
    const indexSrc = read("../src/pages/index.astro");
    const dataSrc = read("../src/components/marketing/marketing-data.ts");
    expect(indexSrc).toContain("FreeLaunchFeaturesSection");
    expect(indexSrc).not.toContain("Paid plans and custom domains are coming soon.");
    expect(indexSrc).toContain("{DEFAULT_APP_HOST}/p/your-name");
    expect(indexSrc).toContain("DEFAULT_APP_HOST");
    expect(dataSrc).not.toContain("Custom domains on Pro are coming soon");
    expect(dataSrc).toContain("monogram-cv.pages.dev/p/sample-clinician");
  });

  it("marketing, auth, wizard and admin source files contain no legacy domain references", () => {
    const sources = [
      "../src/pages/index.astro",
      "../src/pages/wizard.astro",
      "../src/pages/preview.astro",
      "../src/pages/admin.astro",
      "../src/pages/sign-in/[...slug].astro",
      "../src/pages/sign-up/[...slug].astro",
      "../src/pages/billing/stub-checkout.astro",
      "../src/pages/billing/stub-portal.astro",
      "../src/layouts/BaseLayout.astro",
      "../src/pages/dashboard/index.astro",
      "../src/styles/admin.css",
      "../src/components/marketing/HeroHandleClaim.tsx",
      "../src/components/marketing/PricingAndFaq.tsx",
      "../src/components/marketing/ThemeShowcase.tsx",
      "../src/components/marketing/WhySwitchInteractive.tsx",
      "../src/components/marketing/marketing-data.ts",
      "../src/components/wizard/PreSignupPreview.tsx",
      "../src/components/wizard/WizardFlow.tsx",
      "../src/components/admin/AdminConsoleApp.tsx",
      "../src/components/admin/AdminOverview.tsx",
      "../src/components/admin/AdminClients.tsx",
      "../src/components/admin/AdminOrders.tsx",
      "../src/components/admin/AdminAnalytics.tsx",
      "../src/components/admin/AdminOperations.tsx",
      "../src/components/admin/AdminInquiries.tsx",
      "../src/components/admin/AdminClientDrawer.tsx",
      "../src/components/admin/AdminAccountCard.tsx",
      "../src/components/admin/AdminSectionNav.tsx",
      "../src/components/admin/AdminMobileNav.tsx",
      "../src/lib/admin/dashboard.ts",
    ];
    for (const rel of sources) {
      expect(read(rel), rel).not.toContain(legacyDomain);
    }
    expect(read("../src/components/marketing/WhySwitchInteractive.tsx")).toContain(
      "/p/sample-clinician",
    );
    expect(read("../src/pages/billing/stub-checkout.astro")).toContain(
      "Paid plans are coming soon",
    );
    expect(read("../src/pages/billing/stub-portal.astro")).toContain(
      "Paid plans are coming soon",
    );
    expect(read("../src/pages/billing/stub-checkout.astro")).not.toContain("Stub checkout");
    expect(read("../src/pages/billing/stub-portal.astro")).not.toContain("Stub billing");
  });
});
