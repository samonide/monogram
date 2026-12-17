# `monogram.cv` — V1 Architecture & Product Design Specification

**Status:** Approved for Implementation Planning  
**Positioning:** Zero-AI, guided-form personal portfolio website generator for non-technical professionals (`username.monogram.cv` + custom domains).  
**Primary Stack:** Astro + Preact (Cloudflare Workers), owned email/password auth with D1 sessions, Cloudflare D1 (Drizzle ORM), Workers KV, Cloudflare R2, Cloudflare for SaaS.

## Market

Profile B — international / general. Audience is price-sensitive: keep claims factual, never invent prices, testimonials, or customer outcomes, and make the free tier genuinely try-able before signup.

## Database & Auth Decision (2026-12)

- **No Supabase.** Cloudflare D1 is already the managed SQL database in this project (SQLite via Drizzle) and remains the source of truth. Cloudflare does not offer a native managed Postgres; using Postgres would mean Hyperdrive plus an external provider. That adds cost and operational surface without a current need.
- **Clerk is removed.** Accounts are our own email/password flow: PBKDF2-SHA256 password hashes, opaque sessions stored in D1 (`sessions.token_hash` = SHA-256 of the cookie token), and an HttpOnly, SameSite=Lax `monogram_session` cookie. Middleware resolves the session only on protected app routes.

## Design Tokens & Visual System (2026-12)

**Direction:** warm editorial, quiet authority. Warm paper neutrals carry the layout, one oxblood red accent marks action and state, Newsreader carries display type, Plus Jakarta Sans handles UI/body copy, and mono is reserved for addresses, labels, and numbers.

**Brand accent rule:** the primary accent is oxblood red `#9F1D2C`. Do not use green, purple/violet/indigo, or orange as a brand accent (orange was explicitly rejected). Semantic success/warning/danger colors are allowed only for state, never decoration. Do not add decorative grid overlays, glow gradients, glassy chrome, or additional accent hues.

**Source of truth:** `src/styles/marketing.css` (`.mk-page` token block), `src/styles/global.css` (`@theme` font stacks), and `src/themes/registry.ts` (portfolio theme accents). Reuse the tokens below; do not re-declare the same hex values on new surfaces.

### Color tokens

| Token | Value | Use |
| :--- | :--- | :--- |
| `--mk-paper` | `#FBFAF7` | Default page surface for marketing and auth |
| `--mk-surface-dark` | `#171310` | Final CTA band, featured plan card, auth aside |
| `--mk-ink` | `#1A1714` | Headings and primary text |
| `--mk-body` | `#57534E` | Body copy on light surfaces |
| `--mk-muted` | `#6F665D` | Meta, captions, secondary labels |
| `--mk-line` | `#E7E1D8` | Hairlines, dividers, card rings |
| `--mk-wash` | `#F6F2EC` | Quiet alternating section wash |
| `--mk-accent` | `#9F1D2C` | Primary CTA, active nav, links, focus, brand mark |
| `--mk-accent-strong` | `#7F1522` | Accent text, hover/pressed CTA, selected labels |
| `--mk-accent-soft` | `#FBF1F2` | Selected/soft accent surfaces, chips, callouts |
| On-accent | `#FFFFFF` | Text on accent and dark surfaces |

**Warm slate ramp.** `.mk-page` remaps Tailwind's slate variables so existing `text-slate-*` / `border-slate-*` utilities warm up on marketing surfaces:

| Step | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Hex | `#FAF8F5` | `#F3EFE9` | `#E7E1D8` | `#D6CEC2` | `#A8A095` | `#6F665D` | `#57534E` | `#3F3933` | `#2A2420` | `#1A1714` | `#110F0D` |

**Accent ramp (legacy blue alias).** `.mk-page` also remaps Tailwind's `blue-*` variables to the oxblood ramp so older marketing markup resolves to the current accent. New work should prefer the semantic `--mk-accent*` tokens.

| Step | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Hex | `#FBF1F2` | `#F8E1E4` | `#F0C2C8` | `#E09AA4` | `#CB6473` | `#B33A4A` | `#9F1D2C` | `#7F1522` | `#65101B` | `#4E0C15` | `#2F060B` |

Semantic state colors stay outside the brand accent: success `#10B981` dot / `#047857` text, warning `#F59E0B` / `#B45309`, danger `#EF4444` / `#DC2626`. Keep them to validation, availability, and destructive actions.

### Typography

| Role | Family / token | Current usage |
| :--- | :--- | :--- |
| Display | `Newsreader` (self-hosted; 400/600/italic) via `.mk-display` | Hero 42/54/60px, tracking `-0.038em`; section H2 34/44px, tracking `-0.03em`; card H3 21–28px; `font-weight: 600`, `font-synthesis: none` |
| Body / UI | `Plus Jakarta Sans` (self-hosted 400/600/700/800) | Body 15–17px, line-height 1.5–1.65; labels 13px; meta 12–13.5px |
| Mono | `JetBrains Mono` → `IBM Plex Mono` fallback (`font-mono`) | Addresses, badges, step numbers, tabular figures at 11–12.5px |

Use at most two families per screen (display + sans; mono only for technical labels). Body copy is at least 16px on marketing surfaces, long prose line-height 1.65, and measure capped near 65ch. Prefer 45–75 characters per prose line.

### Spacing, layout, radius, depth

- **Spacing scale:** 4px base — `4 / 8 / 12 / 16 / 24 / 32 / 48 / 64`. Keep to at most six values per screen; section padding is currently 72px mobile / 96px desktop (`py-18` / `py-24`), page gutters 16px / 24px, content max width 1200px.
- **Radii tokens:** `--mk-radius-sm: 8px` (marks/chips), `--mk-radius-md: 12px` (inputs/controls), `--mk-radius-lg: 16px` (panels), `--mk-radius-card: 22px` (cards), `--mk-radius-band: 28px` (CTA band), `--mk-radius-pill: 999px` (buttons, badges). Do not introduce a new radius set.
- **Depth:** flat by default. Ring `0 0 0 1px rgb(26 23 20 / 0.08)` plus `0 1px 2px rgb(26 23 20 / 0.04)` for cards; `0 24px 48px -28px rgb(26 23 20 / 0.3)` for lifted cards; `0 28px 60px -36px rgb(26 23 20 / 0.6)` for dark panels. No colored glow shadows.
- **Focus:** 2px solid `--mk-accent` with 3px offset on links/buttons/inputs (inputs also get an accent focus ring). Every interactive element must show a visible keyboard focus state.
- **Layout/breakpoints:** Tailwind defaults (`sm 640`, `md 768`, `lg 1024`, `xl 1280`); design mobile-first at 320/360px and verify no horizontal scroll.

### Motion

`--mk-ease: cubic-bezier(0.22, 1, 0.36, 1)` for entrances and lifts; `--mk-ease-out: cubic-bezier(0.16, 1, 0.3, 1)` for reveals. Micro-interactions 150–200ms, transitions up to 300ms, hero entrance 760ms, scroll reveals up to 900ms. Hover lift ≤3px; active press scales to 0.97. Never loop decorative motion; honor `prefers-reduced-motion` everywhere.

### Surface rules and primitives

- Put `.mk-page` on the `<body>` of marketing/auth surfaces to receive the token scope and Tailwind color remaps. Dashboard/wizard surfaces that adopt these tokens should do the same (or promote the tokens to `:root`) instead of copying hex values.
- One primary filled accent action above the fold per screen; secondary actions are quieter (secondary/ghost). Header auth actions stay secondary so the hero claim input owns the primary action.
- Cards group by proximity; removing a border must not break grouping. No gray text on accent-soft backgrounds. No placeholder-only labels.
- Reuse `.mk-btn` (primary/secondary/ghost/light/outline-light; sm/md/lg), `.mk-card`, `.mk-input`, `.mk-seg`, `.mk-badge`, and `.mk-eyebrow` rather than drawing new primitives.
- **Portfolio theme accents are separate from the app accent.** Keep `profile.theme.accentColor` and the registry defaults below; do not overwrite a user's theme accent with the brand accent:

| Theme ID | Name | Tier | Default accent |
| :--- | :--- | :--- | :--- |
| `aurelia` | Aurelia | Free | `#8C3B2E` |
| `meridian` | Meridian | Free | `#1F5AA6` |
| `monograph` | Monograph | Free | `#6B2D2D` |
| `nocturne` | Nocturne | Pro | `#C8754B` |
| `folio` | Folio | Pro | `#8A6A1F` |
| `salon` | Salon | Pro | `#B8553C` |
| `dossier` | Dossier | Pro | `#0B4A6F` |
| `kinetic` | Kinetic | Pro | `#E2B93B` |
| `signal` | Signal | Pro | `#E03131` |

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
| Portfolio Themes | 3 starter themes (`Aurelia`, `Meridian`, `Monograph`) | All 9 themes (`+ Nocturne, Folio, Salon, Dossier, Kinetic, Signal`) |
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
  | "aurelia"           // Free
  | "meridian"          // Free
  | "monograph"         // Free
  | "nocturne"          // Pro
  | "folio"             // Pro
  | "salon"             // Pro
  | "dossier"           // Pro
  | "kinetic"           // Pro
  | "signal";           // Pro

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

### Curated Theme System (9 themes, 3 Free / 6 Pro)
All 9 themes are pure Preact components exposing the same `ThemeProps` contract and consuming the same unified profile. They share media, link-safety, inquiry, SEO and motion primitives but own their layout and CSS; each imports its scoped CSS from `src/styles/themes-v2.css`.
1. **`aurelia` (Free, accent `#8C3B2E`):** Warm editorial portrait. Cormorant Garamond + Newsreader; paper `#F7F1E8`, ink `#241F1A`; large top-right portrait, drop-cap biography, numbered sections.
2. **`meridian` (Free, accent `#1F5AA6`):** Swiss index grid. Syne + Plus Jakarta Sans; paper `#F2F3F0`, ink `#0D1B2A`; sticky index rail, numbered sections, dense work matrix and credentials ledger.
3. **`monograph` (Free, accent `#6B2D2D`):** Academic long-form. Newsreader + IBM Plex Mono; paper `#FBF8F0`, ink `#1C1A17`; narrow reading column, abstract-style bio, two-column essay text, footnoted publications.
4. **`nocturne` (Pro, accent `#C8754B`):** Dark editorial. Instrument Serif + Newsreader; surface `#0E0D0C`, ink `#F2ECE2`; oversized name, dark portrait panel, large image-led work cards.
5. **`folio` (Pro, accent `#8A6A1F`):** Quiet CV dossier. Syne + Plus Jakarta Sans + IBM Plex Mono; paper `#FDFCFA`, ink `#111111`; compact two-column chronology, square corners, precise tables.
6. **`salon` (Pro, accent `#B8553C`):** Image-led gallery. Cormorant Garamond + Plus Jakarta Sans; paper `#EFE9E1`, ink `#161412`; asymmetric image mosaic, overlapping captions, wipe reveals.
7. **`dossier` (Pro, accent `#0B4A6F`):** Strategy and evidence. Syne + Plus Jakarta Sans + IBM Plex Mono; paper `#E9EEF2`, ink `#13212B`; sticky summary card, metrics band, case-study matrix.
8. **`kinetic` (Pro, accent `#E2B93B`):** Oversized typographic. Syne + Plus Jakarta Sans + JetBrains Mono; paper `#F3EBDD`, ink `#0A0A0A`; viewport-spanning name, black accent blocks, oversized section numerals.
9. **`signal` (Pro, accent `#E03131`):** Structured timeline. Instrument Serif + Plus Jakarta Sans + JetBrains Mono; paper `#F7F7F9`, ink `#0B0F14`; vertical accent spine, date-led chronology, clean metrics.

---

## 5. Role-Adaptive Guided Wizard & Pre-Signup Funnel

### Signed-In Dashboard Onboarding (new-user flow)
Sign-up and sign-in land at `/dashboard` (a claimed handle becomes `/dashboard?onboarding=1&handle=<slug>`). A new account with no portfolio gets a 3-step modal over a blurred dashboard:
1. **Profession** — 6 preset cards; selection sets the profile preset, field labels, section order, and recommended free theme.
2. **Theme** — recommended theme is highlighted; all 9 themes are shown with tiers, free themes selectable, Pro locked until upgrade.
3. **Your page** — name, headline, location, bio, contact email, and page handle. Each content input is empty with the preset demo content as its placeholder; leaving it blank (or pressing skip) keeps the demo content. Creating the page calls `POST /api/portfolio` (`normalizeForPlan: true`) and closes the modal into the live dashboard.

The dashboard header always carries the profile image/avatar at top right, the account name, and sign out. The Account tab holds email, plan, page address, publish status, profile image and account actions; the Editor tab edits data live in the chosen theme.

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
