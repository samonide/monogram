import { defineConfig } from "astro/config";
import node from "@astrojs/node";
import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";
import clerk from "@clerk/astro";

// output: "server" + Node standalone adapter for AI Studio runtime on port 3000.
// Host-first routing lives in src/middleware.ts; tenant pages render zero client JS.
export default defineConfig({
  output: "server",
  adapter: node({
    mode: "standalone",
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
    ...(process.env.PUBLIC_CLERK_PUBLISHABLE_KEY ? [clerk()] : []),
  ],
  vite: {
    plugins: [tailwindcss()],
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
