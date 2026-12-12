import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";
import clerk from "@clerk/astro";

// output: "server" + Cloudflare adapter with passthrough images so `sharp`
// is never pulled into the Worker bundle. Host-first routing lives in
// src/middleware.ts; tenant pages render zero client JS.
export default defineConfig({
  output: "server",
  // Keep Astro's built-in CSRF origin checks enabled (default checkOrigin: true).
  // Cross-origin tenant POSTs fail with 403 before middleware; same-origin
  // tenant POSTs hit middleware and return 405; Phase 4 Clerk cookie POSTs
  // remain CSRF-protected.
  adapter: cloudflare({
    imageService: "passthrough",
  }),
  // clerk() only injects the client-side ClerkJS loader + UI component
  // runtime; server auth is applied in src/middleware.ts strictly on
  // the app plane (host-first), never on tenant hosts. Keys are
  // optional env-schema fields so builds/dry-runs without Clerk
  // configured still succeed.
  integrations: [preact(), clerk()],
  vite: {
    plugins: [tailwindcss()],
  },
});
