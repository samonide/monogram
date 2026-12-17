/// <reference types="astro/client" />
import type { TenantResolution } from "./lib/cache/tenant-resolver";
import type { AuthUser } from "./lib/auth/auth-service";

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
    MEDIA_SIGNING_SECRET?: string;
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
       * Session user resolved by src/middleware.ts on protected app routes.
       * Null/undefined on public and tenant requests.
       */
      user?: AuthUser | null;
    }
  }
}

export {};
