import { describe, expect, it } from "vitest";

describe("ci red proof", () => {
  it("intentionally fails to verify GitHub Actions catches test failures", () => {
    expect(true).toBe(false);
  });
});
