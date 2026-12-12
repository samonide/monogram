/// <reference types="astro/client" />
import type { AuthFn, User } from "@clerk/astro/server";
import type { TenantResolution } from "./lib/cache/tenant-resolver";

declare global {
  interface Env {
    DB: D1Database;
    KV: KVNamespace;
    R2: R2Bucket;
    ASSETS: Fetcher;
    APP_HOST: string;
    ASSETS_BASE_URL: string;
    // Secrets (see .env.example) — optional so local builds without
    // them still type-check; endpoints validate presence at runtime.
    CLERK_SECRET_KEY?: string;
    PUBLIC_CLERK_PUBLISHABLE_KEY?: string;
    CF_API_TOKEN?: string;
    CF_ZONE_ID?: string;
    R2_ACCOUNT_ID?: string;
    R2_ACCESS_KEY_ID?: string;
    R2_SECRET_ACCESS_KEY?: string;
    R2_BUCKET_NAME?: string;
    BILLING_PROVIDER?: "polar" | "stub";
    POLAR_ACCESS_TOKEN?: string;
    POLAR_PRO_PRODUCT_ID?: string;
    POLAR_WEBHOOK_SECRET?: string;
    POLAR_API_BASE_URL?: string;
  }

  namespace App {
    interface Locals {
      /** Set by src/middleware.ts on tenant hosts (see tenant-resolver). */
      tenant?: TenantResolution;
      /**
       * Clerk server auth (set by Clerk middleware, applied only on the
       * app plane — see src/middleware.ts). Declared to match
       * `@clerk/astro/env` exactly so interface merging stays compatible;
       * both keys remain optional in `Env` above, so unconfigured local
       * builds/public routes still work (protected routes fail closed).
       */
      auth: AuthFn;
      currentUser: () => Promise<User | null>;
      authToken: string | null;
      authStatus: string;
      authMessage: string | null;
      authReason: string | null;
    }
  }
}

export {};
