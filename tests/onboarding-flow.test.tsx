import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { render } from "preact-render-to-string";
import { OnboardingFlow } from "../src/components/dashboard/OnboardingFlow";

const noop = () => undefined;

describe("dashboard onboarding modal", () => {
  it("renders nothing when closed", () => {
    expect(render(<OnboardingFlow open={false} onClose={noop} onCreated={noop} />)).toBe("");
  });

  it("opens on the profession step with all presets and progress", () => {
    const html = render(
      <OnboardingFlow
        open={true}
        plan="free"
        user={{ name: "Maya Chen", email: "maya@example.com" }}
        initialHandle="maya-chen"
        onClose={noop}
        onCreated={noop}
      />,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain("Step 1 of 3");
    expect(html).toContain("Choose your profession");
    for (const label of ["Doctor", "Researcher", "Consultant", "Freelancer", "Educator", "General"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("Maya Chen");
    expect(html).not.toContain("<script");
  });

  it("blurs the dashboard behind the modal and respects reduced motion", () => {
    const css = readFileSync(new URL("../src/styles/onboarding.css", import.meta.url), "utf8");
    expect(css).toContain("backdrop-filter: blur(");
    expect(css).toContain("prefers-reduced-motion");
    expect(css).toContain(".ob-overlay");
  });
});
