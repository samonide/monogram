# Customer Dashboard + Native Git Deploy — Design

Date: 2026-12-15
Surface: `/dashboard` (app plane, authenticated), project `monogram-cv` on Cloudflare Pages

## Intent and audience

Give a signed-in customer a first screen after sign-in/sign-up where they manage their one portfolio page: live status, subdomain handle, custom domain, subscription, and account. Editing stays in the existing console editor (moved off the landing dashboard). Push to `main` on GitHub must auto-deploy to `https://monogram-cv.pages.dev`.

## Goals

- `/dashboard` is a management overview, not the section editor or studio.
- Customer can see their page URL (`<slug>.<appHost>`), published/draft status, and jump to editing.
- Customer can manage their subdomain handle, custom domain, subscription, and Clerk account from the dashboard.
- Keep the existing editor reachable at `/dashboard/editor`.
- Native GitHub-to-Cloudflare Pages integration for `samonide/monogram` branch `main`.
- Every change from now on is committed to git.

## Non-goals and anti-goals

- No multi-page portfolios; customers have exactly one page (current DB schema stays).
- No Studio changes (Studio is separate and out of scope).
- No new dashboard API routes or schema migrations; reuse `/api/portfolio`, `/api/domains`, `/api/billing/*`.
- No new dependencies.
- No changes to tenant zero-JS rendering or host routing.

## Approaches considered

1. **Single `/dashboard` shell with sidebar tabs (chosen).** One Preact island renders Overview, Page, Domains, Subscription, and Account tabs at `/dashboard`; existing `ConsoleApp` editor moves to `/dashboard/editor`. Reuses `BillingSettings`, `DomainSettings`, `QrModal`, and existing APIs. Smallest new code, quickest to ship.
2. Separate Astro routes per tab. Cleaner deep links, more page files and shared shell work; rejected as more code than needed for one management hub.
3. Keep editor at `/dashboard` and add panels above it. Rejected: keeps the editor as the landing screen, which the user explicitly did not want.

For deployment: native Cloudflare Pages Git integration (chosen) vs GitHub Actions workflow. Native integration avoids storing a Cloudflare API token in GitHub and uses Pages build settings already partially configured (`pnpm build`, `dist`). GitHub Actions is fallback only if native connection cannot be completed.

## Approved direction and constraints

- `/dashboard` remains server-protected by Clerk middleware; unauthenticated visitors redirect to `/sign-in?redirect_url=%2Fdashboard`.
- `/dashboard/editor` must also be protected (it is under `/dashboard/*` already).
- Dashboard loads `GET /api/portfolio` for `{ user, portfolio, domain }`; onboarding claim (pre-signup wizard draft) happens on the dashboard exactly as before so a new sign-up lands with their claimed page.
- Layout: persistent left sidebar (Overview, Page, Domains, Subscription, Account), mobile top/select navigation fallback; top bar with brand link to `/`, “Open site”, and Clerk `<UserButton />`.
- Overview tab: page summary card (URL, Live/Draft pill, View live, Edit page, Copy URL, QR button), plan/subscription summary, custom domain summary, and quick links.
- Page tab: subdomain handle rename (existing `PATCH /api/portfolio`), publish/unpublish, QR modal, and link to editor. No section editing here.
- Domains tab: `DomainSettings` component with `appHost`, plan, current domain, publish state, and checkout upgrade callback.
- Subscription tab: `BillingSettings` component with current plan, status, renewal date, checkout/portal callbacks; handles `?billing=success`.
- Account tab: Clerk `<UserProfile />` (when Clerk configured) plus email/plan summary; fallback text if Clerk unavailable.
- Editor at `/dashboard/editor` preserves all existing ConsoleApp behavior (onboarding claim, section editor, live preview, publish, QR, billing, domain) so nothing regresses.
- Copy/labels stay plain and factual; no fabricated metrics or pricing.
- Existing tests must keep passing; add SSR tests for the new dashboard shell and route/editor split.

## Git deployment

- Connect `samonide/monogram` (branch `main`) to Cloudflare Pages project `monogram-cv`. Build command `pnpm build`, output `dist`, root `/`, framework Astro. Production branch `main`.
- Cloudflare Pages env vars already exist on production/preview (`APP_HOST`, `ASSETS_BASE_URL`, `BILLING_PROVIDER`, `PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`); verify they remain after connecting.
- If native GitHub connection requires browser authorization, stop and ask the user to complete the Cloudflare dashboard connection; do not switch to Actions unasked.

## Repository rule

Add to the project rule file (new `/home/samonide/DEV/Monogram/AGENTS.md`): “Every change must be committed to git; do not leave edits uncommitted after a task.”
