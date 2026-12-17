# `monogram.cv` — V1 Architecture & Product Design Specification

**Status:** Approved for Implementation Planning  
**Positioning:** Zero-AI, guided-form personal portfolio website generator for non-technical professionals (`username.monogram.cv` + custom domains).  
**Primary Stack:** Astro + Preact (Cloudflare Workers), owned email/password auth with D1 sessions, Cloudflare D1 (Drizzle ORM), Workers KV, Cloudflare R2, Cloudflare for SaaS.

## Market

Profile B — international / general. Audience is price-sensitive: keep claims factual, never invent prices, testimonials, or customer outcomes, and make the free tier genuinely try-able before signup.

## Database & Auth Decision (2026-12)

- **No Supabase.** Cloudflare D1 is already the managed SQL database in this project (SQLite via Drizzle) and remains the source of truth. Cloudflare does not offer a native managed Postgres; using Postgres would mean Hyperdrive plus an external provider. That adds cost and operational surface without a current need.
- **Clerk is removed.** Accounts are our own email/password flow: PBKDF2-SHA256 password hashes, opaque sessions stored in D1 (`sessions.token_hash` = SHA-256 of the cookie token), and an HttpOnly, SameSite=Lax `monogram_session` cookie. Middleware resolves the session only on protected app routes.

---

## 1. Product Positioning & V1 Boundaries

### Core Value Proposition
Non-technical professionals (doctors, researchers, consultants, freelancers, educators) outgrow basic bio-link pages (Linktree) yet hit choice paralysis with drag-and-drop tools (Framer). `monogram.cv` delivers a credible, multi-section personal portfolio website live in under 3 minutes through a deterministic, role-adaptive guided wizard—with **zero LLM/AI API costs** and **zero layout controls**.

### Strict V1 Scope & Anti-Goals
| In Scope (V1) | Strictly Out of Scope (Anti-Goals) |
| :--- | :--- |
| Marketing landing page (`monogram.cv`) + "build & preview before signup" funnel | Any AI / LLM integrations or prompt-based generation |
| Role-adaptive guided wizard (6 profession presets) + stepped deterministic reveal | Drag-and-drop canvas builder or freeform positioning |
| Typographic monogram badge fallback + client-compressed WebP avatars & project thumbnails (R2) | Custom CSS, custom HTML, or arbitrary script injection |
| 4 pure, stateless portfolio themes consuming a single unified JSON schema | Multi-page CMS / blog engine / PDF resume parser |
| Direct contact action links (`mailto:`, WhatsApp, phone, booking URL) | Built-in contact form / outbound email infrastructure |
| Instant `username.monogram.cv` + paid custom domain (`CNAME` + Cloudflare for SaaS TLS) | Visitor analytics dashboard or tracking scripts |
| Client-side SVG QR code generator in Console | Server-side image/PDF rendering (`sharp`, `canvas`, `puppeteer`) |
| Provider-agnostic `BillingEntitlements` layer (Polar.sh or Lenden wired last) | Hardcoded single-gateway billing logic |

### Free vs. Paid Tier Entitlements (V1)
| Capability | Free Tier | Paid Tier (`Pro`) |
| :--- | :--- | :--- |
| Portfolio Count | 1 portfolio | 1 portfolio (V1) |
| Hosting & HTTPS | `username.monogram.cv` | `username.monogram.cv` + 1 Custom Domain (`CNAME`) |
| Portfolio Themes | 2 starter themes (`Clean Swiss`, `Compact Showcase`) | All 4 themes (`+ Editorial Serif`, `Warm Minimal`) |
| Media Uploads (R2) | Avatar + up to 4 project thumbnails | Avatar + up to 8 project thumbnails |
| QR Code Download | Included (SVG + PNG) | Included (SVG + PNG) |
| Footer Attribution | `"Built with monogram.cv"` shown | Option to hide footer attribution |

---

## 2. System Topology & Cloudflare Free-Tier Budget

### Infrastructure Layout (Target: First 100+ Customers at ~$0 Infra Cost)
```text
                         ┌──────────────────────────────────────────┐
                         │           Cloudflare Edge / DNS          │
                         └────────────────────┬─────────────────────┘
                                              │
          ┌───────────────────────────────────┼──────────────────────────────────┐
          ▼                                   ▼                                  ▼
   monogram.cv                       *.monogram.cv                     customdomain.com
(App + Auth + API)                 (Wildcard Tenant)                (CNAME -> fallback.monogram.cv
          │                                   │                      via Cloudflare for SaaS)
          └───────────────────┬───────────────┘                                  │
                              ▼                                                  │
                ┌─────────────────────────────┐                                  │
                │  Single Astro + Preact      │◄─────────────────────────────────┘
                │  Cloudflare Worker          │
                │                             │
                │  1. Host Router (FIRST)     │
                │     ├─ Tenant? ─► KV ─► D1  │──► Zero-JS HTML + CSS (<3ms CPU)
                │     └─ App?    ─► Session   │──► Static/Island Pages + API
                └──────┬──────────────┬───────┘
                       │              │
                       ▼              ▼
             ┌──────────────┐  ┌─────────────┐         ┌────────────────────────┐
             │ Cloudflare   │  │ Cloudflare  │         │ Cloudflare R2          │
             │ Workers KV   │  │ D1 (SQLite) │         │ assets.monogram.cv     │
             │ (Edge Cache) │  │ (Source DB) │         │ (Direct Public Media)  │
             └──────────────┘  └─────────────┘         └────────────────────────┘
```

### Cloudflare Free-Tier Constraints & Mitigations
1. **Worker Bundle Limit (3 MB compressed) & CPU Limit (10 ms/request):**
   - **Host-header routing executes first** in `src/middleware.ts`, before session auth. Public requests (`*.monogram.cv` and custom domains) **never load session auth code**, keeping tenant TTFB and CPU minimal (~2–3 ms).
   - **Public portfolio routes emit zero-framework HTML/CSS** (Astro SSR wrapping pure stateless Preact components with zero `client:*` directives) plus one allowlisted progressive-enhancement micro-script: a ~3 KB dependency-free vanilla IIFE (`src/themes/tenant-interactive.ts`, inlined only as `<script is:inline data-tenant-interactive>` with no `src=`) driving scroll reveals, work filters, the project modal, count-ups, tabs, copy buttons, and the pointer spotlight. Themes stay fully readable with JS disabled, and middleware strips every other script from tenant HTML — zero auth/framework bloat on tenant routes.
   - **Auth UI** is small Preact islands on `/sign-in`, `/sign-up`, `/wizard`, and `/dashboard/*`; tenant routes load none of it.
   - **No heavy server dependencies:** No `aws-sdk` (use `aws4fetch` ~4 KB for R2 presigning), no server QR/image libraries (`uqr` ~3 KB client-side for SVG QR, browser Canvas/OffscreenCanvas for WebP resizing).
2. **Custom Domain Routing (`Cloudflare for SaaS`):**
   - Free tier includes **100 Custom Hostnames** with automated DCV + Let's Encrypt/Google Trust Services SSL—aligning directly with the threshold for later migrating to a VPS + Caddy.
   - A proxied hostname **`fallback.monogram.cv`** acts as the SaaS Fallback Origin bound to the Worker.
   - Paid users create a `CNAME` (`@` or `www` → `fallback.monogram.cv`). Once Cloudflare reports `status: active` and `ssl.status: active`, the Worker routes that `Host` via KV/D1 seamlessly.
3. **Direct R2 Media Delivery (`assets.monogram.cv`):**
   - Public R2 bucket attached to custom domain `assets.monogram.cv` with aggressive immutable caching (`Cache-Control: public, max-age=31536000, immutable`).
   - Console uploads request a 60-second presigned `PUT` URL from `POST /api/media/upload-url` and upload client-compressed WebP directly from browser → R2. Zero binary bytes flow through the Worker.

---

## 3. Request Routing & KV + D1 Read-Through Caching

### Middleware Host Classification Order (`src/middleware.ts`)
1. Normalize `host = request.headers.get('host')?.toLowerCase().split(':')[0]`.
2. **Check App Host:** Is `host` equal to `APP_HOST` (`monogram.cv`, `www.monogram.cv`, or local dev host)?
   - **Yes → App Plane:**
     - Redirect `www.monogram.cv` → `https://monogram.cv` (301).
     - Public marketing/wizard routes (`/`, `/wizard`, `/preview`, `/themes`, `/pricing`) bypass forced auth checks.
     - Protected routes (`/dashboard/*`, `/api/portfolio/*`, `/api/domains/*`, `/api/media/*`, `/api/billing/*`) resolve the session cookie and verify `locals.user.id`.
   - **No → Tenant Plane (`*.monogram.cv` or Custom Domain):**
     - **Immediately short-circuit before session auth.**
     - Reject non-`GET`/`HEAD` requests (`405`) and non-root paths except `/robots.txt` (`404`).
     - Resolve portfolio via **Read-Through Cache** and render theme HTML + the allowlisted `data-tenant-interactive` vanilla micro-script (middleware preserves only JSON-LD and that inline, `src=`-free script; everything else is stripped).

### KV + D1 Read-Through Resolution Flow
```text
Request (host = "dr-rahman.monogram.cv" or "drrahman.com")
  │
  ▼
1. KV.get("host:" + host, "json")
  ├─ HIT (record.status === "published") ─► Render pure Preact/Astro theme (~2-3ms CPU)
  ├─ HIT (record.status === "tombstone") ─► Return branded 404 page
  └─ MISS
       │
       ▼
2. Query D1:
   - If host ends with ".monogram.cv": lookup by portfolios.slug
   - Else: lookup by domains.hostname (WHERE status = 'active') JOIN portfolios
       │
       ├─ FOUND & is_published = 1:
       │    Build PublishedSitePayload
       │    ctx.waitUntil(KV.put("host:" + host, JSON.stringify(payload)))
       │    Render theme immediately (zero broken first-visit!)
       │
       └─ NOT FOUND / Unpublished:
            ctx.waitUntil(KV.put("host:" + host, tombstone, { expirationTtl: 60 }))
            Return branded 404 page
```

### Publish & Unpublish Cache Synchronization
- **Draft vs. Published Isolation:** Editing in the console updates `portfolios.draft_json` only. Live sites serve `portfolios.published_json`.
- **On Publish (`POST /api/portfolio/publish`):**
  1. Validate `draft_json` against Zod schema & tier limits (theme entitlement, thumbnail count, footer badge).
  2. Copy `draft_json` → `published_json`, set `is_published = 1`, `published_at = now`.
  3. Write `KV.put("host:<slug>.monogram.cv", payload)` and, if an active custom domain exists, `KV.put("host:<customHostname>", payload)` synchronously before returning `200 OK`.
- **On Theme Template Code Deploy:** Since KV stores structured JSON (`PublishedSitePayload`), **not** pre-baked HTML, deploying updated Astro/Preact theme templates updates all live sites instantaneously with zero re-publishing.
- **Public Response Headers:** `Cache-Control: public, max-age=60, stale-while-revalidate=300` + `X-Robots-Tag` configurable (`index, follow` when published).

---

## 4. Unified Portfolio JSON Schema (`v1`)

Every theme is a pure, stateless Preact component accepting `(props: { profile: PortfolioSchemaV1, showBadge: boolean })`. Adding new themes or wizard presets never requires database migrations.

```ts
export type ProfessionPreset =
  | "doctor"
  | "researcher"
  | "consultant"
  | "freelancer"
  | "educator"
  | "general";

export type ThemeId =
  | "clean-swiss"      // Free
  | "compact-showcase" // Free
  | "editorial-serif"  // Pro
  | "warm-minimal";    // Pro

export type SectionKey =
  | "about"
  | "highlights"
  | "work"
  | "services"
  | "credentials"
  | "contact";

export interface PortfolioSchemaV1 {
  schemaVersion: 1;
  identity: {
    fullName: string;          // 2..80 chars
    headline: string;          // 4..120 chars (e.g. "Cardiologist & Clinical Educator")
    location?: string;         // 0..80 chars (e.g. "Dhaka, Bangladesh" or "Remote / Boston")
    preset: ProfessionPreset;
    avatar: {
      mode: "monogram" | "image";
      initials: string;        // 1..3 uppercase chars, deterministic default from fullName
      accentColor: string;     // Curated hex token (e.g. "#0F172A", "#14532D", "#7C2D12")
      imageUrl?: string;       // R2 URL (https://assets.monogram.cv/...) when mode === "image"
    };
  };
  about: {
    enabled: boolean;
    titleOverride?: string;
    bio: string;               // Plain text, max 1200 chars, paragraphs via \n\n
  };
  highlights: {
    enabled: boolean;
    titleOverride?: string;
    items: Array<{
      id: string;
      label: string;           // e.g. "Years in Practice"
      value: string;           // e.g. "12+"
    }>;                        // Max 4 items
  };
  work: {
    enabled: boolean;
    titleOverride?: string;
    items: Array<{
      id: string;
      title: string;           // Max 100 chars
      subtitle?: string;       // Role, journal, client, or year (max 80 chars)
      description: string;     // Max 320 chars
      url?: string;            // Optional https:// link
      tag?: string;            // e.g. "Case Study", "Peer-Reviewed", "2025"
      thumbnailUrl?: string;   // Optional R2 WebP URL
    }>;                        // Max 4 (Free) / 8 (Pro)
  };
  services: {
    enabled: boolean;
    titleOverride?: string;
    items: Array<{
      id: string;
      name: string;            // Max 80 chars
      description?: string;    // Max 200 chars
      meta?: string;           // e.g. "In-person & Telehealth" or "Retainer"
    }>;                        // Max 6 items
  };
  credentials: {
    enabled: boolean;
    titleOverride?: string;
    items: Array<{
      id: string;
      title: string;           // Degree, board certification, or award
      organization: string;    // Institution / body
      period?: string;         // e.g. "2018 – Present"
    }>;                        // Max 6 items
  };
  contact: {
    ctaHeading?: string;       // e.g. "Book a Consultation"
    primaryAction: {
      type: "email" | "whatsapp" | "phone" | "booking" | "url";
      label: string;           // e.g. "Schedule Appointment"
      value: string;           // Email, E.164 phone, or https:// URL
    };
    links: Array<{
      id: string;
      platform:
        | "linkedin"
        | "scholar"
        | "orcid"
        | "github"
        | "x"
        | "youtube"
        | "instagram"
        | "website";
      label?: string;
      url: string;
    }>;                        // Max 6 links
  };
  sectionOrder: SectionKey[];
  theme: {
    id: ThemeId;
    accentColor: string;       // From curated theme palette tokens
    hideFooterBadge: boolean;  // Enforced false unless plan === "pro"
  };
  seo?: {
    title?: string;
    description?: string;
  };
}
```

### Curated V1 Theme System
All 4 themes are pure Preact components sharing semantic layout primitives (`Container`, `MonogramAvatar`, `SectionHeader`, `SafeLink`), differing via CSS tokens, typography pairings (system/self-hosted `@fontsource` WOFF2 bundled as static assets), and grid arrangement:
1. **`clean-swiss` (Free):** Crisp sans-serif (`Inter` / `Plus Jakarta Sans`), structured grid, high-contrast neutral surfaces—great default for consultants & freelancers.
2. **`compact-showcase` (Free):** Dense, scannable two-column desktop / card-first mobile layout—ideal for clinicians and independent specialists.
3. **`editorial-serif` (Pro):** Classic editorial serif headings (`Instrument Serif` / `Newsreader`) paired with clean sans body, generous whitespace—tailored for academics, authors, and doctors.
4. **`warm-minimal` (Pro):** Warm off-white paper canvas (`#FAF8F5`), muted terracotta/sage accents, quiet luxury pacing—tailored for coaches, therapists, and creatives.

---

## 5. Role-Adaptive Guided Wizard & Pre-Signup Funnel

### Zero-AI Conversational Flow (5 Steps + Reveal)
1. **Step 1 — Profession Preset:** User selects 1 of 6 role cards (`Doctor`, `Researcher`, `Consultant`, `Freelancer`, `Educator`, `General`). Selecting a preset hydrates default section headings, section ordering, recommended theme, and contextual placeholders.
2. **Step 2 — Identity & Visual Badge:** Name, headline, location, optional headshot upload (stored in browser `localStorage` as compressed WebP Data URL pre-signup), or instant **Monogram Badge** preview (auto-derived initials + curated accent color picker).
3. **Step 3 — About & Key Highlights:** Role-adapted bio prompt + up to 3 quick metric/highlight chips (e.g., `"10+ Years Practice"`, `"MD, FACP"`).
4. **Step 4 — Featured Work & Services (Dynamic Labels):** Guided repeatable cards (1–3 starter items, optional skip) adapting labels/placeholders per preset.
5. **Step 5 — Contact & Claim Handle:** Primary CTA (`Email`, `WhatsApp`, `Booking URL`, `Phone`) + social/academic links + live availability check for `username.monogram.cv`.
6. **Stepped Deterministic Reveal (~1.5s):** Animated checklist (*"Structuring profile → Generating monogram identity → Applying theme → Rendering live preview"*) leading directly into the interactive **Pre-Signup Preview** with live theme switcher.

### Pre-Signup Persistence & Sign-Up Handoff
- While unauthenticated on `/wizard` and `/preview`, the entire `PortfolioSchemaV1` draft + desired `slug` + any compressed temporary avatar Data URL lives in `localStorage` (`monogram_wizard_draft_v1`).
- Clicking **"Publish & Claim `username.monogram.cv`"** redirects to `/sign-up`.
- On first authenticated redirect to `/dashboard?onboarding=claim`:
  1. Console reads `monogram_wizard_draft_v1`.
  2. If `avatar.imageUrl` is a temporary `data:image/webp` string, console requests a presigned R2 URL, uploads the WebP blob, and replaces `imageUrl` with `https://assets.monogram.cv/...`.
  3. Console calls `POST /api/portfolio` (creates user row if missing, claims `slug`, saves `draft_json` + optionally auto-publishes) and clears `localStorage`.

### Role-Adaptive Field Map (6 V1 Presets)
| Preset | Default Theme | Default `sectionOrder` | `work` Section Label & Placeholder | `services` Section Label & Placeholder | `credentials` Label |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`doctor`** | `compact-showcase` | `about, highlights, services, credentials, work, contact` | **Clinical Focus & Case Notes** — *"Minimally Invasive Knee Protocol"* | **Consultation & Procedures** — *"Outpatient Cardiology Review"* | **Medical Board & Affiliations** |
| **`researcher`** | `editorial-serif` | `about, highlights, work, credentials, services, contact` | **Selected Publications & Grants** — *"Soil Microbiome Resilience (Nature, 2025)"* | **Research Collaborations & Speaking** — *"Keynote Lectures / Peer Review"* | **Academic Appointments & Degrees** |
| **`consultant`** | `clean-swiss` | `about, highlights, services, work, credentials, contact` | **Featured Case Studies** — *"Supply Chain Turnaround for Retail Group"* | **Advisory & Engagements** — *"90-Day GTM Strategy Sprint"* | **Certifications & Past Roles** |
| **`freelancer`** | `clean-swiss` | `about, work, services, highlights, credentials, contact` | **Selected Projects** — *"Fintech Onboarding Redesign"* | **Services & Packages** — *"Design System Audit"* | **Tools & Recognition** |
| **`educator`** | `warm-minimal` | `about, highlights, services, work, credentials, contact` | **Courses, Talks & Books** — *"Applied Biostatistics Workshop"* | **Teaching & Mentoring** — *"1-on-1 Thesis Coaching"* | **Academic Background** |
| **`general`** | `clean-swiss` | `about, work, services, highlights, credentials, contact` | **Featured Work** — *"Annual Sustainability Report"* | **What I Do** — *"Strategic Planning & Workshops"* | **Experience & Education** |

---

## 6. Database Schema (Cloudflare D1 / SQLite via Drizzle ORM)

All D1/KV/R2 interactions sit behind thin repository interfaces (`src/lib/repos/*`) so a future VPS migration only swaps the adapter (`D1` → `better-sqlite3`/`Postgres`, `KV` → `Redis`/LRU, `R2` → S3/local disk).

```sql
-- 1. Users & Provider-Agnostic Billing Entitlements
CREATE TABLE users (
  id TEXT PRIMARY KEY,                         -- nanoid / UUID
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL DEFAULT '',      -- PBKDF2-SHA256 (src/lib/auth/password.ts)
  plan TEXT NOT NULL DEFAULT 'free',           -- 'free' | 'pro'
  billing_provider TEXT,                       -- 'polar' | 'lenden' | NULL
  external_customer_id TEXT,
  external_subscription_id TEXT,
  subscription_status TEXT NOT NULL DEFAULT 'none', -- 'none' | 'active' | 'past_due' | 'canceled'
  current_period_end INTEGER,                  -- Unix epoch seconds
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,                 -- SHA-256 of the cookie token
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user_id ON sessions(user_id);

-- 2. Portfolios (Unified JSON Schema)
CREATE TABLE portfolios (
  id TEXT PRIMARY KEY,                         -- nanoid
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,                   -- lowercase ^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$
  theme_id TEXT NOT NULL DEFAULT 'clean-swiss',
  draft_json TEXT NOT NULL,                    -- PortfolioSchemaV1 JSON
  published_json TEXT,                         -- Frozen snapshot served publicly
  is_published INTEGER NOT NULL DEFAULT 0,     -- 0 | 1
  published_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_portfolios_slug ON portfolios(slug);

-- 3. Custom Domains (Cloudflare for SaaS)
CREATE TABLE domains (
  id TEXT PRIMARY KEY,                         -- nanoid
  portfolio_id TEXT NOT NULL UNIQUE REFERENCES portfolios(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hostname TEXT NOT NULL UNIQUE,               -- lowercase FQDN e.g. "drrahman.com"
  cf_custom_hostname_id TEXT,                  -- Cloudflare Custom Hostname UUID
  status TEXT NOT NULL DEFAULT 'pending',      -- 'pending' | 'verifying' | 'active' | 'error'
  ssl_status TEXT NOT NULL DEFAULT 'pending',  -- 'pending' | 'active' | 'error'
  last_error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_domains_hostname ON domains(hostname);
```

### Reserved Slugs (Static In-Code Set)
`www`, `app`, `api`, `assets`, `fallback`, `admin`, `mail`, `smtp`, `status`, `blog`, `docs`, `cdn`, `support`, `help`, `billing`, `auth`, `login`, `signup`, `dashboard`, `wizard`, `preview`, `monogram`.

---

## 7. Custom Domain & Billing Abstractions

### Custom Domain Lifecycle (`Cloudflare for SaaS`)
1. **Connect (`POST /api/domains`):** Requires `plan === 'pro'`. Validates hostname (rejects IPs, `*.monogram.cv`, and reserved hosts). Calls `POST /zones/{zoneId}/custom_hostnames` with `{ hostname, ssl: { method: "http", type: "dv", settings: { min_tls_version: "1.2" } } }` and persists `cf_custom_hostname_id`.
2. **DNS Instructions:** Console instructs user to point `CNAME` (`@` or `www` → `fallback.monogram.cv`).
3. **Verify (`POST /api/domains/verify`):** Polls Cloudflare Custom Hostnames API (`GET /zones/{zoneId}/custom_hostnames/{id}`). When `status === 'active'` and `ssl.status === 'active'`, updates D1 `domains.status = 'active'` and writes `KV.put("host:" + hostname, publishedPayload)`.
4. **Disconnect / Downgrade (`DELETE /api/domains`):** Deletes KV key `host:<hostname>`, deletes Cloudflare Custom Hostname via API, and removes the `domains` row.

### Provider-Agnostic Billing Boundary (Wired Last)
```ts
export interface BillingEntitlementUpdate {
  userId: string;
  plan: "free" | "pro";
  provider: "polar" | "lenden";
  externalCustomerId: string;
  externalSubscriptionId?: string;
  status: "active" | "past_due" | "canceled";
  currentPeriodEnd?: number;
}

export interface BillingGateway {
  createCheckoutUrl(input: { userId: string; email: string; returnUrl: string }): Promise<string>;
  createPortalUrl(input: { externalCustomerId: string; returnUrl: string }): Promise<string>;
  parseWebhook(request: Request): Promise<BillingEntitlementUpdate | null>;
}
```
- Until the final billing milestone, `BillingGateway` runs a stub/manual toggle in dev; later, `PolarGateway` or `LendenGateway` implements this interface and triggers `syncUserEntitlements()` (which updates `users.plan` and automatically enforces Free-tier theme/badge/custom-domain downgrades in KV if a subscription lapses).

---

## 8. API Surface & Project Structure

### Core API Endpoints (`src/pages/api/*`)
| Endpoint | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Health check for uptime/monitoring |
| `GET /api/slugs/check?slug=...` | Public | Validate format, reserved list, and D1 availability |
| `GET /api/portfolio` | Session | Fetch authenticated user's portfolio draft, publish state, and entitlements |
| `POST /api/portfolio` | Session | Initial claim from onboarding wizard (creates user + portfolio) |
| `PATCH /api/portfolio` | Session | Save `draft_json` or change `slug` (updates KV if slug changed while published) |
| `POST /api/portfolio/publish` | Session | Freeze `draft_json` → `published_json` and write KV edge cache |
| `POST /api/portfolio/unpublish` | Session | Set `is_published = 0` and purge KV keys |
| `POST /api/media/upload-url` | Session | Validate MIME/size and return 60s presigned R2 `PUT` URL |
| `POST /api/domains` | Session (Pro) | Register custom domain in D1 + Cloudflare for SaaS |
| `POST /api/domains/verify` | Session (Pro) | Poll Cloudflare DCV/TLS status and activate KV routing |
| `DELETE /api/domains` | Session | Remove custom domain from Cloudflare, KV, and D1 |
| `POST /api/billing/checkout` | Session | Delegate to active `BillingGateway` (Final Milestone) |
| `POST /api/webhooks/billing` | Signature | Verify Polar/Lenden webhook and update `users` entitlements |

### Proposed Repository Layout
```text
src/
├── middleware.ts                 # 1. Host router FIRST -> 2. session auth ONLY on app host
├── env.d.ts                      # Cloudflare bindings (DB, KV, R2, secrets)
├── lib/
│   ├── schema/portfolio.ts       # Zod schemas, PortfolioSchemaV1, slug & URL validators
│   ├── presets/roles.ts          # 6 profession presets & role-adaptive labels/defaults
│   ├── cache/tenant-resolver.ts  # KV + D1 read-through & invalidation
│   ├── db/schema.ts              # Drizzle D1 schema (users, portfolios, domains)
│   ├── repos/                    # Thin repository adapters (portfolio, domain, media, billing)
│   └── cloudflare/saas.ts        # Cloudflare for SaaS Custom Hostnames API client
├── themes/
│   ├── registry.ts               # Theme metadata, free/pro gating, tokens
│   ├── components/               # Shared pure Preact primitives (MonogramAvatar, SafeLink)
│   ├── CleanSwiss.tsx            # Free
│   ├── CompactShowcase.tsx       # Free
│   ├── EditorialSerif.tsx        # Pro
│   └── WarmMinimal.tsx           # Pro
├── components/
│   ├── wizard/                   # Preact islands: WizardFlow, StepperReveal, PreSignupPreview
│   └── console/                  # Preact islands: SectionEditor, LivePreview, QrModal, DomainSettings
└── pages/
    ├── index.astro               # Marketing landing page (zero-JS / minimal island)
    ├── wizard.astro              # Guided wizard island
    ├── preview.astro             # Pre-signup live preview island
    ├── sign-in/[...slug].astro   # own auth
    ├── sign-up/[...slug].astro   # own auth
    ├── dashboard/index.astro     # Authenticated console
    ├── _tenant.astro             # Internal/programmatic zero-JS tenant portfolio shell
    └── api/                      # Typed API endpoints
```

---

## 9. Phased Implementation Milestones & Agent Ownership

Following our agreed thread workflow (**Hydrogen High** for planning, architecture, and code review; **Muse Ember 1.1 Free** `high` for repo exploration and `max` for implementation):

| Phase | Milestone | Key Deliverables | Primary Agent Roles |
| :--- | :--- | :--- | :--- |
| **Phase 1** | **Foundation & Data Contract** | Astro + Preact + `@astrojs/cloudflare` scaffold, Drizzle D1 schema + migrations, `PortfolioSchemaV1` Zod contract, `src/lib/repos/*`, KV+D1 read-through resolver, host-first `middleware.ts` | **Plan/Review:** Hydrogen High<br>**Build:** Muse Ember (`max`) |
| **Phase 2** | **Pure Theme Engine & Tenant Renderer** | Shared `MonogramAvatar` & primitives, all 4 zero-JS Preact/Astro themes (`CleanSwiss`, `CompactShowcase`, `EditorialSerif`, `WarmMinimal`), branded 404, tenant SSR benchmark (<10 ms CPU) | **Plan/Review:** Hydrogen High<br>**Build:** Muse Ember (`max`) |
| **Phase 3** | **Marketing Site & Guided Wizard** | Editorial landing page (`monogram.cv`), 6 profession presets, 5-step wizard Preact island, client WebP compression, stepped reveal, `localStorage` pre-signup preview & theme switcher | **Plan/Review:** Hydrogen High<br>**Build:** Muse Ember (`max`) |
| **Phase 4** | **Auth & User Console** | Own session auth (scoped strictly to app host), onboarding claim flow, structured section editors + reordering, live theme preview, instant Publish/Unpublish, client-side SVG/PNG QR generator | **Plan/Review:** Hydrogen High<br>**Build:** Muse Ember (`max`) |
| **Phase 5** | **R2 Direct Uploads & Custom Domains** | `aws4fetch` presigned R2 uploads (`assets.monogram.cv`), Cloudflare for SaaS Custom Hostnames integration (`fallback.monogram.cv`), DNS instructions & verification polling UI | **Plan/Review:** Hydrogen High<br>**Build:** Muse Ember (`max`) |
| **Phase 6** | **Billing Integration & Launch Hardening** | Implement `PolarGateway` or `LendenGateway` behind `BillingGateway`, webhook sync & downgrade enforcement, bundle-size check (<3 MB), end-to-end tests & production Cloudflare deploy | **Plan/Review:** Hydrogen High<br>**Build:** Muse Ember (`max`) |
