# Customer Dashboard + Native Git Deploy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Make `/dashboard` a single-page customer management hub (overview, page/subdomain, domains, subscription, account), keep the editor at `/dashboard/editor`, connect `samonide/monogram` `main` to Cloudflare Pages `monogram-cv`, and require every change to be committed.

**Architecture:** `/dashboard` mounts a new Preact `DashboardApp` island that loads `GET /api/portfolio`, reconciles a pre-signup wizard draft via the existing `reconcileOnboardingClaim`, and renders sidebar tabs reusing `BillingSettings`, `DomainSettings`, and `QrModal`. The existing `ConsoleApp` moves to `/dashboard/editor`. No new API routes, schema, or dependencies.

**Tech Stack:** Astro 5, Preact, TypeScript, Tailwind CSS, Clerk (`UserButton`, browser `window.Clerk.openUserProfile`), Cloudflare Pages.

**Spec:** `docs/superpowers/specs/2026-12-15-dashboard-and-deploy-design.md`

## Global Constraints

- Single page per customer; do not change D1 schema or add multi-page support.
- Do not touch Studio.
- Reuse existing `/api/portfolio`, `/api/domains`, `/api/billing/*` routes; no new endpoints.
- Preserve Clerk protection on `/dashboard` and `/dashboard/editor` through existing `/dashboard` middleware prefix.
- Keep tenant zero-JS rendering and host routing unchanged.
- Every change must be committed to git; add this rule to repo `AGENTS.md`.
- No new runtime dependency.

## Review Focus

- Existing uncommitted work must be committed before new dashboard work begins.
- New sign-up with a pre-signup wizard draft still claims its page on first dashboard load.
- `/dashboard` must not render `SectionEditor` or `LivePreview`; only `/dashboard/editor` does.
- Unauthenticated `/dashboard` and `/dashboard/editor` still redirect to `/sign-in?redirect_url=...`.
- GitHub native Pages connection may require browser authorization; report exact blocker instead of silently switching to Actions.

---

### Task 1: Commit existing baseline work and add repository rule

**Files:**
- Create: `AGENTS.md`
- Commit existing modified/untracked source files

- [ ] Verify `git status --short` contains only source/config/tests/docs, never `.env` or `.dev.vars`.
- [ ] Commit existing Cloudflare/Clerk/media/login/marketing work in one or more descriptive commits before dashboard edits.
- [ ] Create `AGENTS.md` with the rule: every change must be committed to git before finishing a task.
- [ ] Commit `AGENTS.md`.

### Task 2: Extract shared onboarding client helpers

**Files:**
- Create: `src/components/console/onboarding-client.ts`
- Modify: `src/components/console/ConsoleApp.tsx`
- Test: existing onboarding/media tests must remain green

**Interfaces:**
- Produces: `fetchJson(url, init?): Promise<{ status: number; body: Record<string, unknown> }>`
- Produces: `uploadPendingAvatar(dataUrl): Promise<string | null>`
- Produces: `createOnboardingDeps(): OnboardingClaimDeps`
- Consumes: existing `reconcileOnboardingClaim`, `claimDraftWithSlug`, `loadWizardDraft`, `clearWizardDraft`

- [ ] Move the existing `fetchJson`, `uploadPendingAvatar`, and `onboardingDeps` logic out of `ConsoleApp.tsx` into `onboarding-client.ts`, preserving behavior.
- [ ] Update `ConsoleApp.tsx` imports to use the shared helpers.
- [ ] Run `pnpm test -- tests/portfolio-api.test.ts tests/media-upload.test.ts` and confirm all pass.

### Task 3: Split dashboard and editor routes

**Files:**
- Modify: `src/pages/dashboard/index.astro`
- Create: `src/pages/dashboard/editor.astro`
- Modify: `tests/middleware.test.ts` only if route assertions need coverage (protected prefix already covers `/dashboard/*`)

- [ ] Keep server-side auth check and header in `src/pages/dashboard/editor.astro`; render `<ConsoleApp client:load appHost={appHost} />` with a "Dashboard" back link.
- [ ] Change `src/pages/dashboard/index.astro` to render the new `DashboardApp` island instead of `ConsoleApp`.
- [ ] Confirm `isProtectedAppRoute("/dashboard/editor")` is true via existing segment-aware prefix behavior.
- [ ] Run `pnpm check` after component files exist (Task 4/5 may be required first).

### Task 4: Build DashboardApp management hub

**Files:**
- Create: `src/components/dashboard/DashboardApp.tsx`
- Test: `tests/dashboard.test.tsx`

**Interfaces:**
- `DashboardApp({ appHost, hasClerk }: { appHost: string; hasClerk: boolean })`
- Tabs: `overview | page | domains | subscription | account`
- Loads `GET /api/portfolio`; uses `createOnboardingDeps()` + `reconcileOnboardingClaim` on mount.
- Actions: `PATCH /api/portfolio` (slug rename), `POST /api/portfolio/publish`, `POST /api/portfolio/unpublish`, `/api/billing/checkout`, `/api/billing/portal`.

- [ ] Render a persistent sidebar with tabs Overview, Page, Domains, Subscription, Account and a top bar with brand link, "View site", and editor link.
- [ ] Overview shows page URL `<slug>.<appHost>`, Live/Draft pill, View live, Copy URL, Edit page, QR toggle, plan summary, and custom-domain summary.
- [ ] Page tab allows subdomain handle rename, publish/unpublish, QR modal, and link to `/dashboard/editor`; no section editor or live preview.
- [ ] Domains tab renders `DomainSettings` with `plan`, `appHost`, `domain`, `isPublished`, and upgrade callback.
- [ ] Subscription tab renders `BillingSettings`; handle `?billing=success` banner and refetch.
- [ ] Account tab shows user email, plan, and a "Manage account" button calling `window.Clerk?.openUserProfile?.()` when Clerk is present; show fallback note otherwise.
- [ ] Empty/loading/error/conflict states preserve the existing onboarding claim flow (claim draft, retry slug on 409, CTA to `/wizard` when empty).
- [ ] Add SSR test in `tests/dashboard.test.tsx` asserting the five tab labels and that the dashboard shell renders without "Section order" or "LivePreview" editor controls.
- [ ] Run `pnpm test -- tests/dashboard.test.tsx`.

### Task 5: Verify dashboard behavior

**Files:**
- Read: `src/components/dashboard/DashboardApp.tsx`, `src/pages/dashboard/index.astro`, `src/pages/dashboard/editor.astro`

- [ ] Run `pnpm check`.
- [ ] Run `pnpm test`.
- [ ] Run `pnpm build`.
- [ ] If local dev is available, verify `/dashboard` redirects unauthenticated to `/sign-in?redirect_url=%2Fdashboard` and `/dashboard/editor` redirects similarly.
- [ ] Commit dashboard changes.

### Task 6: Connect native GitHub to Cloudflare Pages

**Files:**
- Cloudflare Pages project `monogram-cv` (account `f3e060907d13227787ba7f7b9a86a8e7`)

- [ ] Inspect Cloudflare Pages API/CLI for GitHub source configuration; do not store tokens in git.
- [ ] If API supports it, connect `samonide/monogram` branch `main` with build command `pnpm build`, output `dist`.
- [ ] If GitHub authorization must happen in browser, report the exact pages and clicks needed and leave project env vars/build config intact.
- [ ] Verify production deployment URL remains `https://monogram-cv.pages.dev`.
- [ ] Commit any supporting docs/config changes.

### Task 7: Final commit check

- [ ] Run `git status --short`; confirm working tree clean.
- [ ] Run `git log --oneline -5` and report latest commit(s).
