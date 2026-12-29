import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import astroConfig from "../astro.config.mjs";

const packageJson = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as Record<string, Record<string, string> | undefined>;

const NOOP_IMAGE_SERVICE = "astro/assets/services/noop";

describe("image service security guard (GHSA-26w7-cxv4-gfx2)", () => {
  it("keeps Astro configured with the passthrough (noop) image service", async () => {
    expect(astroConfig.adapter?.name).toBe("@astrojs/cloudflare");

    const topLevelService = astroConfig.image?.service?.entrypoint;
    if (topLevelService !== undefined) {
      expect(topLevelService).toBe(NOOP_IMAGE_SERVICE);
    }

    const setup = astroConfig.adapter?.hooks?.["astro:config:setup"];
    expect(setup).toBeTypeOf("function");

    let imageServiceEntrypoint: string | undefined = topLevelService;
    const noop = () => {};
    await setup!({
      config: {
        base: "/",
        image: astroConfig.image ?? {},
        output: astroConfig.output ?? "server",
        root: new URL("../", import.meta.url),
        srcDir: new URL("../src/", import.meta.url),
        outDir: new URL("../dist/", import.meta.url),
        publicDir: new URL("../public/", import.meta.url),
        vite: {},
      },
      command: "build",
      isRestart: false,
      updateConfig(updated: { image?: { service?: { entrypoint?: string } } }) {
        if (updated.image?.service?.entrypoint !== undefined) {
          imageServiceEntrypoint = updated.image.service.entrypoint;
        }
      },
      addMiddleware: noop,
      addRenderer: noop,
      addWatchFile: noop,
      injectRoute: noop,
      injectScript: noop,
      logger: {
        info: noop,
        warn: noop,
        error: noop,
        debug: noop,
        fork() {
          return this;
        },
      },
      createCodegenDir: () => new URL("../.astro/", import.meta.url),
    } as never);

    expect(imageServiceEntrypoint).toBe(NOOP_IMAGE_SERVICE);
  });

  it("does not declare sharp as a direct dependency", () => {
    for (const field of [
      "dependencies",
      "devDependencies",
      "optionalDependencies",
      "peerDependencies",
    ]) {
      expect(packageJson[field] ?? {}, field).not.toHaveProperty("sharp");
    }
  });
});
