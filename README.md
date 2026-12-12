<div align="center">

# monogram.cv

## Your name deserves more than a CV.

**A guided, zero-AI portfolio studio for doctors, researchers, consultants, freelancers, educators — and anyone whose work deserves better than a PDF.**

Answer a few role-adapted questions. Watch your site set itself in six gallery-grade themes.<br>
Preview everything *before* you sign up. Publish to `yourname.monogram.cv` — or bring your own domain.

![Astro](https://img.shields.io/badge/Astro-5-FF5D01?logo=astro&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-standalone-339933?logo=nodedotjs&logoColor=white)
![Preact](https://img.shields.io/badge/Preact-10-673AB8?logo=preact&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white)
![Tests](https://img.shields.io/badge/tests-405_passing-brightgreen)

<br>

<img src="docs/assets/monogram-v2-banner.png" alt="monogram.cv — six themes: Monograph, Obsidian, Atelier, Broadsheet, Galleria, Archival" width="100%">

<sub><i>Six themes. One form. Preview before you sign up.</i></sub>

</div>

---

## The problem with personal websites

A bio-link page is too thin for your real work. A drag-and-drop builder gives you a blank canvas and a hundred decisions. An AI prompt gives you… a prompt to babysit.

**monogram.cv takes the third path: deterministic craft.**

Name, headline, work, credentials, a way to reach you — you bring the substance. Pick a profession and the wizard already knows the right headings and section order. Pick a theme and the typography, pacing, and finish do the rest.

No blank canvas. No layout maze. No AI. Just your work, well set — in a theme with a point of view.

## 🎨 Six themes, one form

| Theme | Tier | Vibe |
| :--- | :--- | :--- |
| **Monograph** | Free | Swiss Architectural Ledger — gallery white, razor-sharp 1px rules, slide-over dossier drawer. |
| **Obsidian** | Free | Dark Hardware Studio — matte obsidian bento surfaces, monospace telemetry, frosted lightbox. |
| **Atelier** | Pro | Aman × Hermès Quiet Luxury — warm travertine, museum whitespace, full-bleed reading sheet. |
| **Broadsheet** | Pro | New Yorker × Kinfolk — oversized serif masthead, drop-cap biography, pull quotes, multi-column spread. |
| **Galleria** | Pro | Curated horizontal exhibition — wheel-to-pan gallery room, minimap scrubber, variable-ratio plates. |
| **Archival** | Pro | Embossed stationery & dossier — cotton-paper grain, stamped monogram seal, folder-tab navigation. |

### The surfaces

| Surface | What it is |
| :--- | :--- |
| **`/` — Landing** | Anti-slop marketing: hero + sticky nav, an *interactive live 6-theme stage*, selling points & comparison, custom-domain card, pricing with annual toggle, FAQ accordion, closing conversion band. Zero SaaS purple. Every theme deep-links straight into the Studio. |
| **`/studio` — Customer Studio** | Your creative workspace: Content inspector, Material Finish selector, **Monogram & QR** calling card, Plan & Usage, undo/redo, and a workspace switcher. Switch personas and themes by deep link — e.g. `/studio?theme=archival&persona=elena-vance`. |
| **`/admin` — Owner Console** | The platform from the other side: overview & MRR, tenant directory, Custom Domains & DNS queue, theme & platform controls — and one-click *impersonate* to open any tenant's Studio exactly as they see it. |

### Why it's different

- **🎯 Preview before signup** — build the whole thing, switch all six themes live, *then* claim your handle. Your draft waits in `localStorage` until you publish.
- **🧑‍⚕️ Six profession presets** — Doctor, Researcher, Consultant, Freelancer, Educator, General. Each reshapes labels, placeholders, section order, and the recommended theme.
- **🅰️ The monogram badge** — no headshot? No problem. Your initials, set in a curated accent, become an instant typographic identity — seal, calling card, and all.
- **⚡ Edge-fast tenant pages** — published portfolios serve from the frozen `published_json` snapshot, never touching Clerk. Host-first routing keeps the app plane and the tenant plane strictly apart.
- **🖼️ Browser-to-R2 media** — avatars and thumbnails compressed to WebP *in the browser*, uploaded straight to R2 via presigned URLs. Zero image bytes flow through the server.
- **🌐 Your own domain (Pro)** — one `CNAME` to `fallback.monogram.cv`, and Cloudflare for SaaS handles validation and HTTPS automatically. Verified, queued, and monitored from the owner console.
- **▦ QR codes, client-side** — a scannable QR of your portfolio (SVG + PNG) generated in the browser. No server rendering.
- **💳 Billing behind an interface** — Polar (production) or a local stub (dev), swapped behind one `BillingGateway`. Webhooks sync entitlements and enforce Free-tier downgrades automatically.

## How it works

| Step | What happens |
| :--- | :--- |
| **1 — Guided prompts** | Answer role-adapted questions. Your profession preset sets the headings, placeholders, and order. |
| **2 — Pick a theme, watch it set** | Monograph to Archival, live on your content — with material finishes, demo personas, and a QR calling card in the Studio. |
| **3 — Publish** | Claim `yourname.monogram.cv` in seconds. On Pro, point your own domain at us with one `CNAME`. |

## 💎 Pricing

| | Free | Pro | Team |
| :--- | :--- | :--- | :--- |
| **Price** | $0 — preview & publish to prove it | **$9/mo** or **$79/yr** (save 27%) | **$29/mo** or **$249/yr** (save 27%) |
| Portfolio | 1 portfolio | 1 portfolio | Up to 10 portfolios / seats |
| Hosting & HTTPS | `username.monogram.cv` | `username.monogram.cv` **+ 1 custom domain** | Custom domains per portfolio |
| Themes | Monograph · Obsidian | All 6 themes | All 6 themes |
| QR code (SVG + PNG) | ✅ Included | ✅ Included | ✅ Included |
| Footer attribution | “Built with monogram.cv” | Optional to hide | Optional to hide |

## 🛠️ Under the hood

| Layer | Choice |
| :--- | :--- |
| Framework | [Astro 5](https://astro.build) (SSR) + [Preact](https://preactjs.com) islands |
| Runtime | Node.js standalone adapter (port 3000) — app plane + tenant plane in one server |
| Styling | Tailwind CSS 4, self-hosted `@fontsource` WOFF2 |
| Auth | [Clerk](https://clerk.com) — registered only when a publishable key is present; app host only, never on tenant hosts |
| Database | Cloudflare D1 (SQLite) via [Drizzle ORM](https://orm.drizzle.team), behind repository interfaces |
| Edge cache | Workers KV — host → published payload, read-through with tombstones |
| Media | Cloudflare R2 (`assets.monogram.cv`), presigned `PUT` via `aws4fetch` |
| Custom domains | Cloudflare for SaaS (`fallback.monogram.cv`) |
| Billing | [Polar](https://polar.sh) behind `BillingGateway` (stub for local dev) |
| Validation | Zod — `PortfolioSchemaV1` (tenant) + studio/admin schemas |
| Tests | Vitest — 405 passing |

### Architecture

```mermaid
flowchart TB
    Visitor["Visitor<br/>yourname.monogram.cv / custom domain"] --> Worker["Single Astro server<br/>Node standalone · host router FIRST"]
    User["Signed-in user<br/>monogram.cv/dashboard"] --> Worker
    Worker -->|"tenant host → KV → D1"| Tenant["Theme HTML<br/>served from published_json"]
    Worker -->|"app host → Clerk (when configured)"| Console["Landing · Studio · Admin · Wizard · API"]
    Console --> D1[("D1<br/>draft_json / published_json")]
    Console -->|"presigned PUT (browser direct)"| R2[("R2<br/>assets.monogram.cv")]
    Console --> SaaS["Cloudflare for SaaS<br/>fallback.monogram.cv"]
    Polar["Polar webhooks<br/>HMAC-verified"] --> Worker
    Worker -->|"entitlement sync + KV invalidation"| KV[("Workers KV<br/>host:&lt;hostname&gt;")]
```

The elegant bit: **KV stores structured JSON, not baked HTML.** Deploy a theme tweak and every live site picks it up instantly — no re-publishing. Drafts and published snapshots stay strictly separate, so editing never leaks to production until you hit publish.

## 🚀 Quick start (this repo)

> The V2 interface ships in this repo: the anti-slop **Landing** (`/`), the **Studio** (`/studio`) with demo personas + live theme switching, and the **Owner Console** (`/admin`) — all in [`MONOGRAM_V2_LOG.md`](MONOGRAM_V2_LOG.md). Runtime is now Node standalone on port 3000; D1/KV/R2 sit behind repository interfaces for the production tenant stack (see [`CODEBASE_AUDIT.md`](CODEBASE_AUDIT.md) and [`LAUNCH.md`](LAUNCH.md)). The Studio runs fully client-side (`localStorage` demo persistence) — no Clerk/Cloudflare keys needed to explore it.

**Prerequisites:** Node.js 22+, [pnpm](https://pnpm.io)

```bash
git clone git@github.com:samonide/monogram.git
cd monogram

pnpm install

# Local env — stub billing by default, no Polar needed
cp .env.example .env

# Local D1: migrate + seed two demo portfolios
pnpm db:migrate:local
pnpm db:seed:local        # dr-rahman (Free) + prof-nadia (Pro), both published

pnpm dev
```

Then open (dev server binds `0.0.0.0:3000`):

- **Landing:** http://localhost:3000 — live 6-theme stage, pricing, FAQ
- **Studio:** http://localhost:3000/studio — try `/studio?theme=archival&persona=elena-vance`
- **Owner Console:** http://localhost:3000/admin
- **Demo tenants:** `http://dr-rahman.localhost:3000` · `http://prof-nadia.localhost:3000`

Want a demo in *your* console? Sign in once at `/dashboard`, then claim one:

```bash
pnpm db:seed:local -- --claim-email=you@example.com --slug=prof-nadia
# or: pnpm db:seed:local -- --clerk-user-id=user_... --pro
```

> Auth/media/billing need real keys in `.env` (see [Configuration](#configuration)). Everything else — wizard, preview, seeded tenants — runs without them.

### Scripts

| Command | What it does |
| :--- | :--- |
| `pnpm dev` | Astro dev server (`0.0.0.0:3000`) |
| `pnpm build` | Production build (Node standalone) |
| `pnpm start` | Serve the production build (`node ./dist/server/entry.mjs`) |
| `pnpm preview` | Preview the production build |
| `pnpm check` | `astro check` + `tsc --noEmit` |
| `pnpm test` | Vitest suite |
| `pnpm db:generate` | Generate Drizzle migrations |
| `pnpm db:migrate:local` | Apply migrations to local D1 |
| `pnpm db:seed:local` | Seed demo portfolios (idempotent) |
| `pnpm dry-run` | Build + `wrangler deploy --dry-run` (legacy Cloudflare check) |

## Configuration

Copy [`.env.example`](.env.example) to `.env` and fill in what you need. **Never commit real values** — `.env*` and `.dev.vars*` are gitignored.

| Variable | Used for |
| :--- | :--- |
| `CLERK_SECRET_KEY` · `PUBLIC_CLERK_PUBLISHABLE_KEY` | Auth (sign-in/up, console) |
| `CF_API_TOKEN` · `CF_ZONE_ID` | Cloudflare for SaaS custom hostnames |
| `R2_ACCOUNT_ID` · `R2_ACCESS_KEY_ID` · `R2_SECRET_ACCESS_KEY` | Presigned media uploads |
| `R2_BUCKET_NAME` | Defaults to `monogram-assets` |
| `BILLING_PROVIDER` | `stub` (local) or `polar` (production) |
| `POLAR_ACCESS_TOKEN` · `POLAR_PRO_PRODUCT_ID` · `POLAR_WEBHOOK_SECRET` | Polar billing + webhooks |

For production provisioning — D1/KV/R2 creation, Clerk, Polar, secrets, deploy, and smoke tests — follow the [Launch Runbook](LAUNCH.md). Note the placeholder IDs in [`wrangler.jsonc`](wrangler.jsonc) must be replaced before deploying.

## 🗂️ Project structure

```text
src/
├── middleware.ts            # Host router FIRST → Clerk only on the app host
├── lib/
│   ├── schema/portfolio.ts  # PortfolioSchemaV1 (Zod) — the one data contract
│   ├── presets/roles.ts     # 6 profession presets & role-adaptive defaults
│   ├── cache/               # KV + D1 read-through tenant resolver
│   ├── db/schema.ts         # Drizzle D1 schema (users · portfolios · domains)
│   ├── repos/               # Repository adapters (D1 · KV · R2 · billing)
│   └── cloudflare/saas.ts   # Custom Hostnames API client
├── schema/                  # Studio + admin schemas (themes catalog, personas, tenants)
├── themes/
│   ├── studio/              # 6 V2 themes: Monograph → Archival
│   └── …                    # V1 tenant themes + shared primitives
├── components/              # studio/ · admin/ · marketing/ · wizard/ · console/
├── data/                    # Demo personas & admin store
└── pages/                   # index (landing) · studio · admin · wizard · dashboard · _tenant · api/
```

Deeper reading: [`DESIGN.md`](DESIGN.md) (architecture & product spec) · [`LAUNCH.md`](LAUNCH.md) (production runbook) · [`MONOGRAM_V2_LOG.md`](MONOGRAM_V2_LOG.md) (V2 UI build log) · [`CODEBASE_AUDIT.md`](CODEBASE_AUDIT.md) (audit & port plan) · [`docs/superpowers/`](docs/superpowers/) (plans & specs).

## 🚫 Deliberately not in V1

No AI generation. No drag-and-drop canvas. No custom CSS/HTML injection. No blog/CMS. No contact forms or outbound email. No analytics dashboard. No server-side image rendering.

Every one of those is a choice — the product is the *absence* of decisions you didn't want to make.

## 📄 License

Private project. All rights reserved.

---

<div align="center">

**monogram.cv** — your name, beautifully presented.

<sub>Zero-AI. No drag-and-drop. Just your work, well set.</sub>

</div>
