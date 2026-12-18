# Monogram — Production Launch Runbook

End-to-end provisioning for `monogram.cv`: Cloudflare (D1, KV, R2,
Cloudflare for SaaS), our D1-backed auth, and Polar billing. Run top to bottom;
replace every placeholder ID in `wrangler.jsonc` before deploying.

## 0. Prerequisites

- Cloudflare account owning the `monogram.cv` zone, with Wrangler
  authenticated (`pnpm wrangler login` or `CLOUDFLARE_API_TOKEN`).
- No external auth or database provider is required. Accounts, sessions, and
  portfolios live in Cloudflare D1; do not provision Supabase or Clerk.
- Polar.sh organisation with a payout-connected account and a Pro
  product.
- Local checks green: `pnpm check && pnpm test`.

## 1. D1 database + remote migrations

```bash
pnpm wrangler d1 create monogram-db
# Copy the returned database_id into wrangler.jsonc (d1_databases[0].database_id).
pnpm wrangler d1 migrations apply monogram-db --remote
```

## 2. Workers KV namespace

```bash
pnpm wrangler kv namespace create KV
# Copy the returned id into wrangler.jsonc (kv_namespaces[0].id).
```

KV is the edge read-through cache for tenant hosts
(`host:<hostname>` keys). No public access needed.

## 3. R2 bucket + `assets.monogram.cv` + CORS

```bash
pnpm wrangler r2 bucket create monogram-assets
```

1. In the Cloudflare dashboard → R2 → `monogram-assets` → Settings →
   **Custom Domains**: connect `assets.monogram.cv` (public bucket
   domain) so avatar/thumbnail URLs are served from
   `https://assets.monogram.cv/users/<userId>/...`.
2. Set the bucket CORS policy so the browser can `PUT` presigned
   uploads from the app origin (and nothing else):

   ```json
   [
     {
       "AllowedOrigins": ["https://monogram.cv"],
       "AllowedMethods": ["PUT", "GET", "HEAD"],
       "AllowedHeaders": ["Content-Type", "Cache-Control"],
       "ExposeHeaders": [],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

   Apply with `wrangler r2 bucket cors put monogram-assets --file cors.json`
   (or the dashboard equivalent). Presigned URLs are signed with the
   R2 S3 credentials below; the browser never sees them.

## 4. Cloudflare for SaaS (`fallback.monogram.cv`)

1. Zone `monogram.cv` → SSL/TLS → **Custom Hostnames**: enable
   Cloudflare for SaaS with the fallback origin
   `fallback.monogram.cv` (a proxied DNS record on the zone pointing
   at the Worker; automatic HTTPS / DCV).
2. Create a zone-scoped API token with **Zone → Cloudflare for SaaS →
   Edit** (plus DNS read if the dashboard asks) — this is
   `CF_API_TOKEN`. Note the zone ID (`CF_ZONE_ID`, zone overview page).
3. Each Pro user's custom domain is registered as a Custom Hostname
   with automatic DCV + DV TLS; DNS instructions shown to the user
   point their CNAME at `fallback.monogram.cv`.

## 5. Auth and secrets

1. No Clerk or Supabase setup is needed. Migration `0002_auth.sql` (applied in
   step 1) creates `sessions` and adds `name` / `password_hash` to `users`.
2. Generate a long random `MEDIA_SIGNING_SECRET` and store it as a Worker
   secret. It signs the short-lived KV media upload tokens (previously this
   reused the Clerk secret):

   ```bash
   pnpm wrangler secret put MEDIA_SIGNING_SECRET
   ```

3. Passwords are hashed with PBKDF2-SHA256 in Web Crypto. Sessions are opaque
   tokens stored in D1 and sent as an HttpOnly, SameSite=Lax cookie.
   Protected routes (`/dashboard`, `/admin`, `/api/admin`, `/api/portfolio`,
   `/api/media`, `/api/domains`, `/api/billing`) resolve that session in middleware;
   tenant hosts never load auth code.
4. Existing Clerk users have empty `password_hash` rows and cannot sign in
   until a password-reset/re-onboarding flow is added. Clear old Clerk vars
   and secrets from the Cloudflare project.
5. Sign-in and sign-up use KV-backed fixed-window rate limits: 10 sign-in
   attempts per IP + email and 50 per IP per 15 minutes, and 10 sign-ups per
   IP per hour. The `KV` binding is required for enforcement to be shared
   across isolates; without it the app falls back to per-isolate memory.

### Owner console access

The `/admin` console is role-gated by `users.role`. Migration `0003` adds the
column. After an admin account exists, grant or revoke access from the repo:

```bash
pnpm admin:grant -- you@example.com            # production D1
pnpm admin:grant -- you@example.com --revoke
pnpm admin:grant -- you@example.com --local    # local D1
```

Unauthenticated visitors are redirected to sign-in. Middleware redirects
signed-in non-admins to `/dashboard` and returns `403 FORBIDDEN` JSON for
`/api/admin/*`; the page keeps its own 403 fallback too. Client emails and
billing references never render outside the role-gated route, and the old
client-side demo console has been removed.

## 6. Polar billing

1. Polar dashboard → Products: create the **Pro** product and copy
   its product ID (`POLAR_PRO_PRODUCT_ID`). Configure the checkout
   success redirect to `https://monogram.cv/dashboard?billing=success`
   (the app also sends `success_url` itself).
2. **Settings → API**: create an access token
   (`POLAR_ACCESS_TOKEN`) scoped to checkouts/customer sessions.
3. **Settings → Webhooks**: add endpoint
   `https://monogram.cv/api/webhooks/billing`, subscribed to
   `subscription.active`, `subscription.canceled`,
   `subscription.revoked`, `subscription.updated`,
   `subscription.uncanceled`. Copy the signing secret
   (`whsec_...`, `POLAR_WEBHOOK_SECRET`). The endpoint is *not*
   behind session auth — authenticity is Standard Webhooks HMAC-SHA256
   verification in `src/lib/repos/polar-billing-gateway.ts`.
4. Store secrets as Worker secrets (never commit them):

   ```bash
   pnpm wrangler secret put POLAR_ACCESS_TOKEN
   pnpm wrangler secret put POLAR_PRO_PRODUCT_ID
   pnpm wrangler secret put POLAR_WEBHOOK_SECRET
   pnpm wrangler secret put MEDIA_SIGNING_SECRET
   pnpm wrangler secret put CF_API_TOKEN
   pnpm wrangler secret put CF_ZONE_ID
   pnpm wrangler secret put R2_ACCOUNT_ID
   pnpm wrangler secret put R2_ACCESS_KEY_ID
   pnpm wrangler secret put R2_SECRET_ACCESS_KEY
   ```

   Non-secret vars live in `wrangler.jsonc`:
   `APP_HOST`, `ASSETS_BASE_URL`, `BILLING_PROVIDER=polar`,
   and optional `POLAR_API_BASE_URL`
   override (defaults to `https://api.polar.sh/v1`).

## 7. `wrangler.jsonc` IDs checklist

- `d1_databases[0].database_id` — from step 1 (no more
  `00000000-...` placeholder).
- `kv_namespaces[0].id` — from step 2 (no more `0000...` placeholder).
- `r2_buckets[0].bucket_name` — `monogram-assets`.
- `vars.APP_HOST` — `monogram.cv`; `vars.ASSETS_BASE_URL` —
  `https://assets.monogram.cv`; `vars.BILLING_PROVIDER` — `polar`.

## 8. Bundle check + deploy

```bash
pnpm dry-run   # build + `wrangler deploy --dry-run`
```

Confirm the reported Worker bundle is **< 3 MB** (Cloudflare free-tier
limit headroom), then:

```bash
pnpm wrangler deploy
```

## 9. Post-deploy smoke tests

1. `https://monogram.cv/` loads; `https://www.monogram.cv/` 301s to apex.
2. Sign up → wizard → claim `<slug>.monogram.cv` → publish; tenant
   page is zero-JS with `X-Content-Type-Options: nosniff` and
   `Referrer-Policy: strict-origin-when-cross-origin`.
3. Upgrade via **Upgrade to Pro** (Polar checkout) → return with
   `?billing=success` → console shows Pro; publish a Pro theme /
   hide the badge.
4. Connect a custom domain (Pro) → CNAME to `fallback.monogram.cv`
   → **Verify DNS & SSL** → site live on the custom domain.
5. Cancel in the Polar customer portal → webhook downgrades to Free:
   published profile is clamped (Free theme, badge shown, ≤4 work
   items), custom domain shows **Suspended (Free plan)**.
6. Re-upgrade → **Verify DNS & SSL** reactivates the suspended domain.
7. `POST /api/webhooks/billing` without a valid signature → `401`;
   with a valid Polar signature → `200`.
