import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";

// output: "server" + Cloudflare adapter with passthrough images so `sharp`
// is never pulled into the Worker bundle.
// Host-first routing lives in src/middleware.ts; tenant pages render zero client JS.
export default defineConfig({
  output: "server",
  adapter: cloudflare({
    // Keep Astro's sharp/libheif image optimizer (GHSA-26w7-cxv4-gfx2) out of reach.
    imageService: "passthrough",
  }),
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
  },
  devToolbar: {
    enabled: false,
  },
  integrations: [preact()],
  vite: {
    plugins: [
      tailwindcss(),
      {
        // Cloudflare Workers with nodejs_compat exposes a Node-like `process`
        // (`[object process]`), which tricks Astro 5's `isNode` check into
        // returning an AsyncIterable instead of a Web ReadableStream.
        name: "cloudflare-force-web-streams",
        apply: "build",
        transform(code, id) {
          if (id.includes("astro/dist/runtime/server/render/util.js")) {
            return code.replace(
              'Object.prototype.toString.call(process) === "[object process]"',
              "false",
            );
          }
        },
      },
    ],
    optimizeDeps: {
      include: ["uqr", "preact", "preact/hooks", "preact/jsx-runtime"],
    },
    server: {
      allowedHosts: true,
      hmr: process.env.DISABLE_HMR !== "true",
    },
    build: {
      rollupOptions: {
        external: ["cloudflare:workers"],
      },
    },
  },
});
