import { describe, expect, it } from "vitest";
import { render } from "preact-render-to-string";
import { DashboardApp } from "../src/components/dashboard/DashboardApp";

describe("DashboardApp SSR", () => {
  it("renders the five management tabs and no portfolio editor controls", () => {
    const html = render(<DashboardApp appHost="monogram-cv.pages.dev" hasClerk={true} />);

    for (const label of ["Overview", "Page", "Domains", "Subscription", "Account"]) {
      expect(html).toContain(label);
    }
    expect(html).not.toContain("Section order");
    expect(html).not.toContain("LivePreview");
  });
});
