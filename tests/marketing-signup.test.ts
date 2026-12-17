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
  isClerkConfigured,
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

  it("requires both Clerk keys before treating accounts as available", () => {
    expect(
      isClerkConfigured(
        {
          runtime: {
            env: {
              PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_fake",
              CLERK_SECRET_KEY: "sk_test_fake",
            },
          },
        },
        {},
      ),
    ).toBe(true);
    expect(
      isClerkConfigured(
        { runtime: { env: { PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_fake" } } },
        {},
      ),
    ).toBe(false);
    expect(
      isClerkConfigured(
        { runtime: { env: { CLERK_SECRET_KEY: "sk_test_fake" } } },
        {},
      ),
    ).toBe(false);
    expect(isClerkConfigured({ runtime: { env: {} } }, {})).toBe(false);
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
      "/wizard?handle=dr-maya-chen",
    );
    expect(
      resolvePostAuthRedirect("?redirect_url=%2Fdashboard%3Fonboarding%3Dclaim&handle=dr-maya-chen"),
    ).toBe("/dashboard?onboarding=claim");
    expect(resolvePostAuthRedirect("?handle=admin")).toBe("/dashboard");
    expect(
      resolvePostAuthRedirect("?redirect_url=https%3A%2F%2Fevil.example&handle=dr-maya-chen"),
    ).toBe("/wizard?handle=dr-maya-chen");
    expect(resolvePostAuthRedirect("")).toBe("/dashboard");
  });

  it("auth pages use the safe next URL, preserve query on cross-links, and gate on both keys", () => {
    for (const rel of [
      "../src/pages/sign-in/[...slug].astro",
      "../src/pages/sign-up/[...slug].astro",
    ]) {
      const source = read(rel);
      expect(source).toContain("resolvePostAuthRedirect(");
      expect(source).toContain("sanitizeAuthRedirectUrl(");
      expect(source).toContain("isClerkConfigured(");
      expect(source).toContain("fallbackRedirectUrl={nextUrl}");
      expect(source).toContain("authQuery");
      expect(source).not.toContain('fallbackRedirectUrl="/dashboard"');
    }
    const dashboardSrc = read("../src/pages/dashboard/index.astro");
    expect(dashboardSrc).toContain("isClerkConfigured(");
    const wizardSrc = read("../src/components/wizard/WizardFlow.tsx");
    expect(wizardSrc).toContain('params?.get("handle")');
    expect(wizardSrc).toContain("validateSlug(urlHandleRaw)");
    expect(read("../src/pages/sign-in/[...slug].astro")).toContain(
      "signUpUrl={`/sign-up${authQuery}`}",
    );
    expect(read("../src/pages/sign-up/[...slug].astro")).toContain(
      "signInUrl={`/sign-in${authQuery}`}",
    );
    const astroConfigSrc = read("../astro.config.mjs");
    expect(astroConfigSrc).toContain(".dev.vars");
    expect(astroConfigSrc).toContain("clerkPublishableKey");
    expect(astroConfigSrc).toContain("clerk({ publishableKey: clerkPublishableKey })");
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
    expect(indexSrc).toContain('href="/themes"');
    expect(indexSrc).not.toContain("ThemeShowcase");
    expect(indexSrc).not.toContain("LuxuryShowcase");
    expect(indexSrc).not.toContain("/" + "studio");
    expect(indexSrc).not.toContain("/admin");
    expect(indexSrc).not.toContain("CUSTOMER_TESTIMONIALS");
    expect(indexSrc).toContain("Build a preview");
    expect(indexSrc).toContain("Up to 4 work items");
    expect(indexSrc).toContain("Up to 8 work items");
    expect(indexSrc).toContain("Custom domain via CNAME");
    expect(indexSrc).toContain("Hide the Monogram footer badge");
    expect(indexSrc).toContain("coming soon");
    expect(pricingSrc).toContain("Up to 4 work items");
    expect(pricingSrc).not.toContain("Start Pro Account");
    expect(pricingSrc).not.toContain(legacyDomain);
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
    const unavailableSrc = read("../src/components/auth/AuthUnavailable.tsx");
    expect(unavailableSrc).toContain("Accounts are temporarily unavailable.");
    expect(unavailableSrc).toContain("Build a preview");
    expect(unavailableSrc).toContain("Try again");
    expect(unavailableSrc).toContain("Back to homepage");
    expect(unavailableSrc).not.toContain("PUBLIC_CLERK_PUBLISHABLE_KEY");
    expect(unavailableSrc).not.toContain("CLERK_SECRET_KEY");
    for (const source of [signInSrc, signUpSrc]) {
      expect(source).toContain("AuthUnavailable");
      expect(source).not.toContain("<code>PUBLIC_CLERK_PUBLISHABLE_KEY</code>");
      expect(source).not.toContain("<code>CLERK_SECRET_KEY</code>");
      expect(source).not.toContain(".env.example");
      expect(source).not.toContain("Set <code>");
    }
    expect(signUpSrc).toContain("Sample page");
    expect(signUpSrc).not.toContain("dr-rahman.ch");
    expect(signUpSrc).not.toContain("4,800+");
  });

  it("marks paid plans and custom domains as coming soon in marketing copy", () => {
    const indexSrc = read("../src/pages/index.astro");
    const dataSrc = read("../src/components/marketing/marketing-data.ts");
    expect(indexSrc).toContain("Paid plans are coming soon.");
    expect(indexSrc).toContain("Pricing to be announced.");
    expect(indexSrc).toContain("/p/your-name");
    expect(indexSrc).toContain("DEFAULT_APP_HOST");
    expect(dataSrc).toContain("Custom domains on Pro are coming soon");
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
      "../src/components/marketing/HeroHandleClaim.tsx",
      "../src/components/marketing/PricingAndFaq.tsx",
      "../src/components/marketing/WhySwitchInteractive.tsx",
      "../src/components/marketing/marketing-data.ts",
      "../src/components/wizard/PreSignupPreview.tsx",
      "../src/components/wizard/WizardFlow.tsx",
      "../src/components/admin/AdminConsoleApp.tsx",
      "../src/data/adminStore.ts",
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

  it("wires sign-up intent into Clerk, the local draft, and the dashboard claim", () => {
    const signUpSrc = read("../src/pages/sign-up/[...slug].astro");
    expect(signUpSrc).toContain("initialValues={initialValues}");
    expect(signUpSrc).toContain("unsafeMetadata={unsafeMetadata}");
    expect(signUpSrc).toContain("redirectUrl={nextUrl}");
    const extrasSrc = read("../src/components/auth/SignUpExtras.tsx");
    expect(extrasSrc).toContain("A preview is saved in this browser");
    expect(extrasSrc).toContain("That address is taken. Choose another.");
    expect(extrasSrc).toContain("createInitialWizardForm");
    const dashboardSrc = read("../src/components/dashboard/DashboardApp.tsx");
    expect(dashboardSrc).toContain("applySignupIntent()");
    expect(dashboardSrc).toContain("monogram:signup-intent");
    expect(dashboardSrc).toContain("SELECTED_THEME_STORAGE_KEY");
  });

  it("starts OAuth through the sign-in/sign-up resources, not the client", () => {
    const src = read("../src/components/auth/OAuthButtons.tsx");
    expect(src).toContain("clerk?.client?.signIn");
    expect(src).toContain("clerk?.client?.signUp");
    expect(src).not.toContain("client?.authenticateWithRedirect");
  });

  it("uses the shared MarketingNav and marks theme previews inert", () => {
    expect(read("../src/pages/index.astro")).toContain("<MarketingNav />");
    const themesSrc = read("../src/pages/themes.astro");
    expect(themesSrc).toContain('<MarketingNav active="themes" />');
    expect(themesSrc).toContain('aria-hidden="true" inert');
    expect(themesSrc).toContain("role\", \"presentation\"");
  });

  it("demo pages keep the toolbar contract, closing panel and exact SEO copy", () => {
    const demoSrc = read("../src/pages/themes/[id].astro");
    expect(demoSrc).toContain('role="navigation" aria-label="Sample portfolio controls"');
    expect(demoSrc).toContain("Like this reading experience?");
    expect(demoSrc).toContain("See the other themes");
    expect(demoSrc).toContain("theme sample - Monogram");
    expect(demoSrc).toContain("A complete sample portfolio, not a screenshot.");
    expect(demoSrc).toContain("This is a sample portfolio. The form does not send.");
  });

  it("guards the 375px layout against horizontal overflow", () => {
    // Real scrollWidth checks need a browser; these are the CSS contracts
    // that keep / and /sign-up from widening past the viewport.
    const css = read("../src/styles/redesign.css");
    expect(css).toContain(".hero__grid > * { min-width: 0; }");
    expect(css).toContain(".cta > * { min-width: 0; }");
    expect(css).toContain(".specimen__url { flex: 1; min-width: 0;");
    expect(css).toContain(".cta .actions { flex-wrap: wrap; }");
    expect(css).toMatch(/@media \(max-width: 480px\) \{[\s\S]*?\.specimen__tag \{ display: none; \}/);
    const pageCss = read("../src/styles/redesign-pages.css");
    expect(pageCss).toContain(".auth__col { width:min(520px,100%); min-width:0; }");
    expect(pageCss).toContain(".auth__top { display:flex; flex-wrap:wrap;");
    // Clerk's mounted card floors at 280px, so the auth track and mobile
    // frame must leave it room instead of letting it widen the page.
    expect(pageCss).toContain(".auth__main { padding:32px 24px 56px; display:flex; justify-content:center; min-width:0; }");
    expect(pageCss).toMatch(/@media \(max-width:480px\)\{[\s\S]*?\.auth__card \{ padding:20px 6px; \}/);
  });

  it("preserves Bricolage Grotesque, the clay tokens, dark tokens and the pricing CTA", () => {
    expect(read("../src/layouts/BaseLayout.astro")).toContain("Bricolage+Grotesque");
    const css = read("../src/styles/redesign.css");
    for (const token of ["--accent-clay:", "--accent-clay-text:", "--surface-2:", "[data-theme=\"dark\"]"]) {
      expect(css).toContain(token);
    }
    const indexSrc = read("../src/pages/index.astro");
    expect(indexSrc).toContain('href="/sign-up">Get started free');
    expect(indexSrc).not.toContain('href="#claim">Get started free');
  });
});
