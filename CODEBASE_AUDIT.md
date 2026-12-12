# Monogram Codebase & Architecture Audit

> **Audit Mode:** Read-only inspection. Zero application files modified.  
> **Repo Health Baseline:** `git status` clean (`0fe7e3a`), `pnpm check` passes (`0 errors, 0 warnings, 0 hints` across 88 files), `pnpm test` passes (`14 files / 388 tests` in 350ms).  
> **Note:** `astro check` warns that `@astrojs/cloudflare` enables sessions on a `SESSION` KV binding that does **not** exist in `wrangler.jsonc` (only `KV` is bound).

---

## 1. Architecture Verdict: **`ADAPT & SIMPLIFY`**

The backend plumbing (D1/KV/R2 repos, Clerk fail-closed auth, Cloudflare for SaaS, Polar/Stub billing, and 388 passing tests) is genuinely clean and should **not** be thrown away just to re-implement CRUD and tenant caching from scratch. However, the **theme layer and two middleware rules are actively handcuffing creativity and velocity**: `stripTenantScriptTags()` silently deletes client JS/islands on published sites, `PortfolioSchemaV1` forces every theme into the same 6 rigid boxes, and `classifyHost()` 404s every unknown preview hostname (including Google AI Studio Build).

**Exact cuts to make:**
1. **Cut the zero-JS HTML stripper & duplicate inline runtime** — remove `stripTenantScriptTags()` in `src/middleware.ts` and delete the 454-line hand-minified `TENANT_INTERACTIVE_SCRIPT` hack in `src/themes/tenant-interactive.ts`. Allow selective per-theme Astro islands / Vite modules / motion libraries.
2. **Cut shared visual theme primitives** — stop forcing all themes through `SectionBlocks.tsx`, `CoverArt.tsx`, and the hardcoded `ProjectModal`. Keep only safe-data utilities (`SafeLink.tsx`, `MonogramAvatar.tsx` contrast logic, `seo.ts`) shared.
3. **Loosen `PortfolioSchemaV1`** — keep a minimal required identity/contact core and add optional creative blocks (media galleries, video/embed covers, rich editorial copy, custom typography/font pairings, and a per-theme `themeOptions` bag).
4. **Decouple AI Studio iteration from Cloudflare SSR** — add a preview-host allowlist/fallback in `src/lib/routing/host.ts` and a local mock-data mode so themes render cleanly outside `wrangler` and Clerk.

---

## 2. Theme Creativity Ceiling Analysis

### A. Middleware actively kills bespoke interactivity & motion
- `src/middleware.ts:231-254` (`stripTenantScriptTags`) regex-strips **every** `<script>` tag and `<link as="script">` preload from tenant HTML unless it is `application/ld+json` or an inline `<script data-tenant-interactive>` with **no `src=`**.
- **Impact:** Any theme using Astro `client:load`/`client:visible`, GSAP, Lenis, Motion, Three.js, Canvas/WebGL shaders, or even a normal Vite module script is silently neutered at runtime.
- **Workaround smell:** `src/themes/tenant-interactive.ts` maintains **two separate implementations** of the same DOM behavior: `initPortfolioInteractive()` (lines 37–430, used in previews) and a hand-minified `TENANT_INTERACTIVE_SCRIPT` string (lines 437–454, inlined into `src/pages/_tenant.astro:90`). Every new micro-interaction has to be written twice and kept in sync manually.

### B. `PortfolioSchemaV1` locks themes into 6 resume boxes
In `src/lib/schema/portfolio.ts`, every theme consumes the exact same flat contract:
- Fixed `SectionKeySchema`: `about`, `highlights` (max 4), `work` (max 4 Free / 8 Pro), `services` (max 6), `credentials` (max 6), `contact` (max 6 links).
- Tight content ceilings: `bio` max 1,200 chars (plain text, no markdown/rich blocks), `work.description` max 320 chars, **1** optional `thumbnailUrl` per project (no gallery, aspect ratio, video, or interactive embed).
- **Missing creative primitives:** no testimonials, press/awards, interactive timelines, FAQ, custom sections, multi-image case studies, font-pairing selection, hero layout mode, or `themeOptions` record.
- `ThemeIdSchema` is a hardcoded enum of 4 strings (`clean-swiss`, `compact-showcase`, `editorial-serif`, `warm-minimal`), so adding themes touches schema, registry, entitlements, and tests.

### C. Shared rendering & CSS kill visual divergence
- **Same skeleton, swapped skins:** All 4 themes (`CleanSwiss.tsx`, `CompactShowcase.tsx`, `EditorialSerif.tsx`, `WarmMinimal.tsx`) delegate rendering to `WorkItems`, `ServiceItems`, `CredentialItems`, `HighlightItems`, `ContactBlock` (`src/themes/components/SectionBlocks.tsx`), plus `SiteNav`, `WorkFilterPills`, and `ProjectModal` (`src/themes/components/CoverArt.tsx`).
- **Generic modal & copy leakage:** `ProjectModal` (`CoverArt.tsx:356-394`) is a single hardcoded glass/white dialog dropped identically into all 4 themes. All themes repeat identical `"Copy email / link"` and `"Explore case study"` strings and 4 simplistic inline SVG `CoverArt` placeholders.
- **Typography ceiling:** `src/styles/global.css` self-hosts only **3** Latin-subset fonts (`Plus Jakarta Sans`, `Newsreader`, `IBM Plex Mono`). Wildly different typographic voices (display grotesks, kinetic variable fonts, high-contrast editorial serifs, brutalist condensed faces) aren't wired up.
- **Global CSS coupling:** `src/styles/global.css:252-267` embeds theme-specific selector overrides (`.theme-compact-showcase`, `.theme-warm-minimal`, `[data-tab-btn]`, `[data-reveal]`) in the shared global stylesheet.

---

## 3. Architecture Map & Keep / Refactor / Drop Table

| Module / Path | Verdict | One-Line Reason |
|---|---|---|
| `src/lib/db/schema.ts`, `drizzle/` | **KEEP** | Clean 3-table D1 SQLite schema (`users`, `portfolios`, `domains`) with JSON columns; adding optional theme fields needs zero migrations. |
| `src/lib/repos/*` (except `r2-media-store.ts` minor env reqs) | **KEEP** | Solid repository interfaces with D1, KV, Polar, and Stub implementations already covered by unit tests. |
| `src/lib/cache/tenant-resolver.ts` | **KEEP** | Reliable KV+D1 read-through resolver with 60s tombstones, Zod re-validation, and server-owned plan/badge enforcement. |
| `src/lib/api/*` (`portfolio`, `domain`, `media`, `billing`, `runtime`) | **KEEP** | Clean service layer cleanly separated from Astro endpoints; `runtime.ts` already degrades cleanly when optional creds are absent. |
| `src/lib/cloudflare/saas.ts`, `src/pages/api/domains/*` | **KEEP** | Working Cloudflare for SaaS custom-hostname integration; leave untouched while focusing on themes. |
| `src/pages/api/billing/*`, `src/pages/api/webhooks/billing.ts` | **KEEP** | Complete Polar + local Stub billing flow with signature verification outside Clerk middleware. |
| `src/lib/presets/roles.ts`, `src/lib/wizard/*` | **REFACTOR** | Role preset concept is useful, but copy/structure assumes rigid 6-section CV data and needs looser optional blocks. |
| `src/lib/schema/portfolio.ts` | **REFACTOR** | Keep slug/URL/E.164 validators and entitlement helpers; expand schema with optional rich blocks, media galleries, and `themeOptions`. |
| `src/lib/routing/host.ts` | **REFACTOR** | `classifyHost()` treats every unknown host as `custom_domain`, breaking cloud preview proxies; add explicit preview-host handling. |
| `src/middleware.ts` | **REFACTOR** | Keep host-first Clerk isolation and security headers; remove `stripTenantScriptTags()` so themes can opt into real client JS/islands. |
| `src/pages/_tenant.astro` | **REFACTOR** | Good SEO/JSON-LD/cache-header shell; replace `TENANT_INTERACTIVE_SCRIPT` injection with per-theme opt-in islands/assets. |
| `src/themes/tenant-interactive.ts` | **DROP** | Dual-implementation anti-pattern (430-line TS function + 454-line hand-minified IIFE string); replace with real bundled theme scripts/islands. |
| `src/themes/components/SectionBlocks.tsx` & `CoverArt.tsx` | **DROP** | Enforces homogeneous layouts, generic `ProjectModal`, and simplistic geometric SVG fallbacks across every theme. |
| `src/themes/CleanSwiss.tsx`, `CompactShowcase.tsx`, `EditorialSerif.tsx`, `WarmMinimal.tsx` | **DROP** (or archive) | Functional v1 templates, not jaw-dropping creative themes; `CompactShowcase` doesn't even match its own registry metadata. |
| `src/themes/components/SafeLink.tsx`, `MonogramAvatar.tsx`, `ThemeIcons.tsx`, `src/themes/seo.ts` | **KEEP** | Useful security/contrast/SEO utilities (`https://`-only links, WCAG luminance contrast, JSON-LD escaping). |
| `src/components/wizard/WizardFlow.tsx` (1,061 lines) | **REFACTOR** | Monolithic form component; hard to iterate on and visually dated. Split into modular steps tied to live theme canvas. |
| `src/components/console/SectionEditor.tsx` (966 lines) | **REFACTOR** | Oversized form editor tightly coupled to the 6 rigid v1 sections. |
| `src/components/console/ConsoleApp.tsx` (609 lines) | **REFACTOR** | Solid onboarding-claim/API orchestration; needs a cleaner split-pane design-first studio UI. |
| `src/components/console/QrModal.tsx` | **KEEP** | Compact, clean, dependency-light (`uqr`) client-side SVG/PNG QR generator. |
| `src/styles/global.css` | **REFACTOR** | Move theme-specific rules (`data-tab-btn`, `.theme-*`) out of global CSS and support per-theme font loading. |
| `src/styles/marketing.css` (717 lines) & `src/pages/index.astro` | **REFACTOR** | Scoped cleanly under `.marketing-home`, but visually safe/generic SaaS template that undersells creative portfolios. |
| `wrangler.jsonc` | **REFACTOR** | Add `SESSION` KV binding (or disable Astro sessions in `astro.config.mjs`) to eliminate the build/check warning. |
| `scripts/seed-local.ts` | **KEEP** | Well-written idempotent local D1 demo seeder (`dr-rahman`, `prof-nadia`). |
| `tests/*` (14 files, 388 tests) | **KEEP** | Fast (350ms), high-signal unit test suite; update theme/middleware assertions as you unlock client JS. |

---

## 4. Top Design & UX Flaws (Ranked by Visual Impact)

1. **Identity drift & misleading theme positioning (`src/themes/registry.ts:46-53` vs `CompactShowcase.tsx`):** `THEME_REGISTRY` describes *Compact Showcase* as *"Sticky profile rail beside a scannable content column"* with green accent `#14532D`, while the actual component renders a **dark obsidian glassmorphism bento page** (`#070B14`) with neon radial glows and grain. Users picking a theme get something completely different from what the copy promises.
2. **All 4 themes look like the same form wearing different CSS (`SectionBlocks.tsx`, `CoverArt.tsx`):** Identical section order feel, identical filter pill + `aspect-[16/10]` card grid, identical `"Copy email / link"` and `"Explore case study"` labels, and the **exact same generic `ProjectModal`** regardless of whether the theme is Swiss editorial or dark obsidian.
3. **Weak visual placeholders (`CoverArt.tsx:34-118`):** When a creator has no project thumbnail, every theme drops in basic SVG circles/lines/rectangles. In a creative portfolio product, these immediately read as wireframe placeholders rather than finished craft.
4. **Hardcoded SaaS marketing page aesthetic (`src/pages/index.astro`, `src/styles/marketing.css`):** White background + `#6d28d9` purple accent + pill buttons + browser-frame mockup (`ThemeShowcase.tsx`). It looks like a generic utility SaaS instead of a gallery for jaw-dropping design-forward portfolios.
5. **Constrained, repetitive typography (`src/styles/global.css`):** Only `Plus Jakarta Sans`, `Newsreader`, and `IBM Plex Mono` exist across the entire app, wizard, console, and all 4 themes.
6. **Heavy form-first onboarding (`WizardFlow.tsx`, 1,061 lines) & editor (`SectionEditor.tsx`, 966 lines):** Users answer a long wall of rigid inputs before experiencing creative visual expression, and the console (`ConsoleApp.tsx`) feels like an admin settings panel rather than a creative studio.
7. **QR modal lacks visual polish & theme cohesion (`QrModal.tsx:10-12`):** Always renders black `#0F172A` on white `#FFFFFF` with no accent color match, monogram center mark, or printable card export.
8. **Missing dark/brand styling in `PreSignupPreview.tsx` and `LivePreview.tsx`:** Theme switcher controls are plain `bg-slate-100` pills stacked above a cramped container where scroll-linked/full-bleed creative layouts can't breathe naturally.

---

## 5. Google AI Studio Build Blockers & Path Forward

### What breaks immediately on GitHub import into AI Studio Build
1. **Wildcard host routing 404s everything (`src/lib/routing/host.ts:197-240`):** `classifyHost()` only treats `monogram.cv`, `www.monogram.cv`, `localhost`, `127.0.0.1`, `::1`, and `*.workers.dev` as `app`. Any AI Studio Build / Cloud Run / WebContainer preview URL is classified as `custom_domain`, causing middleware to rewrite `/` to `/tenant` and return **404 Not Found**.
2. **Cloudflare SSR runtime bindings (`astro.config.mjs`, `src/lib/api/runtime.ts`):** `@astrojs/cloudflare` assumes Cloudflare Worker `locals.runtime.env` (`DB`, `KV`, `R2`). Outside `wrangler`/Miniflare, `buildPortfolioServiceDeps()` returns `null` and every API endpoint fails with `500 DB_NOT_CONFIGURED`.
3. **Clerk fail-closed auth (`src/middleware.ts:154-159, 284-305`):** Without `PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`, `/dashboard` redirects to `/sign-in` (which won't render Clerk UI without keys) and all `/api/*` mutations return `401 Unauthorized`.
4. **Missing `SESSION` binding warning (`astro.config.mjs` / `wrangler.jsonc`):** Astro 5 + Cloudflare adapter auto-enables KV sessions on `SESSION`, which isn't declared in `wrangler.jsonc`.
5. **Monolithic files hurt AI iteration speed:** `WizardFlow.tsx` (1,061 lines) and `SectionEditor.tsx` (966 lines) are bulky targets for rapid prompt-driven visual iteration.

### Cleanest Path Forward for AI Studio Build
- **Option A (Recommended — fast & zero friction):** Keep this repo as the production Monogram platform, and add **two tiny switches**:
  1. In `src/lib/routing/host.ts`: allow `DEV_APP_MODE=true` (or an env-configured preview host pattern) to force `kind: "app"` so `/` and `/themes-lab` always render on any preview domain.
  2. Create a standalone **`/themes-lab` route** (or a decoupled Vite + Preact/React theme sandbox package) seeded with rich mock data from `buildDefaultPreviewProfile()` — **zero D1, zero KV, zero R2, zero Clerk**. Iterate on wildly creative themes at full viewport in AI Studio Build, then plug the finished theme components directly back into `THEME_REGISTRY`.
- **Option B (Minimal repo fix to run full app in AI Studio):** Add `APP_MODE=preview`, bypass Clerk on `/dashboard` behind an explicit dev-only flag, add an in-memory mock `PortfolioRepo` fallback in `src/lib/api/runtime.ts`, and disable unused Astro sessions in `astro.config.mjs`. Only do this if you specifically want to redesign the wizard/console with live state inside AI Studio.
