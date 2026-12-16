import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";
import clerk from "@clerk/astro";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function readEnvValueFromFile(file, name) {
  if (!existsSync(file)) return "";
  try {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 0) continue;
      if (trimmed.slice(0, eq).trim() !== name) continue;
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      return value.trim();
    }
  } catch {
    // Ignore unreadable env files; unconfigured mode still works.
  }
  return "";
}

function readClerkPublishableKey() {
  const candidates = ["process", ".dev.vars", ".env.local", ".env"];
  for (const candidate of candidates) {
    const value =
      candidate === "process"
        ? process.env.PUBLIC_CLERK_PUBLISHABLE_KEY
        : readEnvValueFromFile(resolve(process.cwd(), candidate), "PUBLIC_CLERK_PUBLISHABLE_KEY");
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

// Astro 5 config is static (no callback form), so read the key from
// process.env or local env files here. process.env alone is empty during
// local dev/build with .env/.dev.vars, which used to omit clerk() and
// render an unmounted SignIn box.
const clerkPublishableKey = readClerkPublishableKey();

// output: "server" + Cloudflare adapter with passthrough images so `sharp`
// is never pulled into the Worker bundle.
// Host-first routing lives in src/middleware.ts; tenant pages render zero client JS.
export default defineConfig({
  output: "server",
  adapter: cloudflare({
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
  // clerk() only injects the client-side ClerkJS loader + UI component
  // runtime; server auth is applied in src/middleware.ts strictly on
  // the app plane (host-first), never on tenant hosts. Register clerk()
  // only when PUBLIC_CLERK_PUBLISHABLE_KEY is present so unconfigured
  // demo/preview environments run with zero client console errors.
  integrations: [
    preact(),
    ...(clerkPublishableKey ? [clerk({ publishableKey: clerkPublishableKey })] : []),
  ],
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
