<div align="center">

# monogram.cv

## Your name deserves more than a CV.

**A guided, zero-AI portfolio website generator for doctors, researchers, consultants, freelancers, educators — and anyone whose work deserves better than a PDF.**

Answer a few role-adapted questions. See your finished site *before* you sign up.<br>
Publish to `yourname.monogram.cv` — or bring your own domain.

![Astro](https://img.shields.io/badge/Astro-5-FF5D01?logo=astro&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)
![Preact](https://img.shields.io/badge/Preact-10-673AB8?logo=preact&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white)
![Tests](https://img.shields.io/badge/tests-388_passing-brightgreen)

<br>

<img src="docs/assets/homepage-hero.png" alt="monogram.cv homepage — guided preview with live theme switcher" width="100%">

<sub><i>Preview first. Sign up only when it feels right.</i></sub>

</div>

---

## The problem with personal websites

A bio-link page is too thin for your real work. A drag-and-drop builder gives you a blank canvas and a hundred decisions. An AI prompt gives you… a prompt to babysit.

**monogram.cv takes the third path: deterministic craft.**

Pick your profession. The wizard already knows the right headings, the right section order, and the right theme for a doctor vs. a researcher vs. a consultant. You bring the substance — name, headline, work, credentials, a way to reach you. Monogram brings the typography, the layout, and the server.

No blank canvas. No layout maze. No AI. Just your work, well set.

## ✨ Features

- **🎯 Preview before signup** — build the whole thing in the guided wizard, switch themes live, *then* claim your handle. Your draft waits in `localStorage` until you publish.
- **🧑‍⚕️ Six profession presets** — Doctor, Researcher, Consultant, Freelancer, Educator, General. Each one reshapes labels, placeholders, section order, and the recommended theme.
- **🎨 Four themes, one form** — Clean Swiss and Compact Showcase are free; Editorial Serif and Warm Minimal are Pro. Every theme renders the same unified schema.
- **🅰️ The monogram badge** — no headshot? No problem. Your initials, set in a curated accent color, become an instant typographic identity.
- **⚡ Zero-JS tenant pages** — published portfolios serve pure HTML/CSS from the edge (plus one tiny allowlisted enhancement script). No framework bloat, no Clerk on tenant hosts, readable with JS disabled.
- **🖼️ Browser-to-R2 media** — avatars and thumbnails are compressed to WebP *in the browser*, then uploaded straight to R2 via presigned URLs. Zero image bytes flow through the Worker.
- **🌐 Your own domain (Pro)** — one `CNAME` to `fallback.monogram.cv`, and Cloudflare for SaaS handles DNS validation and HTTPS automatically.
- **▦ QR codes, client-side** — generate a scannable QR of your portfolio (SVG + PNG) right in the console. No server rendering.
- **💳 Billing behind an interface** — Polar (production) or a local stub (dev), swapped behind one `BillingGateway`. Webhooks sync entitlements and enforce Free-tier downgrades automatically.
- **🔒 Host-first routing** — `*.monogram.cv` and custom domains short-circuit before auth ever loads. Tenant traffic never touches the Clerk SDK.

## How it works

| Step | What happens |
| :--- | :--- |
| **1 — Guided prompts** | Answer role-adapted questions. Your profession preset sets the headings, placeholders, and order. |
| **2 — Deterministic craft** | A stepped reveal structures your profile, generates your monogram identity, and applies a theme. Preview it live — before signup. |
| **3 — Publish** | Claim `yourname.monogram.cv` in seconds. On Pro, point your own domain at us with one `CNAME`. |

## 🎨 Themes

| Theme | Tier | Vibe |
| :--- | :--- | :--- |
| **Clean Swiss** | Free | Crisp grid, hairline rules, confident sans type. |
| **Compact Showcase** | Free | Sticky profile rail beside a scannable content column. |
| **Editorial Serif** | Pro | Serif display type and an indexed, bibliographic pace. |
| **Warm Minimal** | Pro | Warm paper, soft cards, calm spacing. |

## Free vs. Pro

| Capability | Free | Pro |
| :--- | :--- | :--- |
| Portfolio | 1 portfolio | 1 portfolio (V1) |
| Hosting & HTTPS | `username.monogram.cv` | `username.monogram.cv` **+ 1 custom domain** |
| Themes | 2 starter themes | All 4 themes |
| Media uploads | Avatar + up to 4 thumbnails | Avatar + up to 8 thumbnails |
| QR code (SVG + PNG) | ✅ Included | ✅ Included |
| Footer attribution | “Built with monogram.cv” | Optional to hide |

## 🛠️ Tech stack

| Layer | Choice |
| :--- | :--- |
| Framework | [Astro 5](https://astro.build) (SSR) + [Preact](https://preactjs.com) islands |
| Runtime | Cloudflare Workers (single Worker, app plane + tenant plane) |
| Styling | Tailwind CSS 4, self-hosted `@fontsource` WOFF2 |
| Auth | [Clerk](https://clerk.com) — app host only, never on tenant hosts |
| Database | Cloudflare D1 (SQLite) via [Drizzle ORM](https://orm.drizzle.team) |
| Edge cache | Workers KV — host → published payload, read-through with tombstones |
| Media | Cloudflare R2 (`assets.monogram.cv`), presigned `PUT` via `aws4fetch` |
| Custom domains | Cloudflare for SaaS (`fallback.monogram.cv`) |
| Billing | [Polar](https://polar.sh) behind `BillingGateway` (stub for local dev) |
| Validation | Zod — one `PortfolioSchemaV1` contract every theme consumes |
| Tests | Vitest — 388 tests |

### Architecture

```mermaid
flowchart TB
    Visitor["Visitor<br/>yourname.monogram.cv / custom domain"] --> Worker["Single Cloudflare Worker<br/>host router FIRST"]
    User["Signed-in user<br/>monogram.cv/dashboard"] --> Worker
    Worker -->|"tenant host → KV → D1"| Tenant["Zero-JS theme HTML<br/>published_json only"]
    Worker -->|"app host → Clerk"| Console["Wizard · Preview · Console · API"]
    Console --> D1[("D1<br/>draft_json / published_json")]
    Console -->|"presigned PUT (browser direct)"| R2[("R2<br/>assets.monogram.cv")]
    Console --> SaaS["Cloudflare for SaaS<br/>fallback.monogram.cv"]
    Polar["Polar webhooks<br/>HMAC-verified"] --> Worker
    Worker -->|"entitlement sync + KV invalidation"| KV[("Workers KV<br/>host:&lt;hostname&gt;")]
```

The elegant bit: **KV stores structured JSON, not baked HTML.** Deploy a theme tweak and every live site picks it up instantly — no re-publishing. Drafts and published snapshots stay strictly separate, so editing never leaks to production until you hit publish.

## 🚀 Quick start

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

Then open:

- **App:** http://localhost:4321 — marketing home, `/wizard`, `/preview`
- **Demo tenants:** `http://dr-rahman.localhost:4321` · `http://prof-nadia.localhost:4321`

Want a demo in *your* console? Sign in once at `/dashboard`, then claim one:

```bash
pnpm db:seed:local -- --claim-email=you@example.com --slug=prof-nadia
# or: pnpm db:seed:local -- --clerk-user-id=user_... --pro
```

> Auth/media/billing need real keys in `.env` (see [Configuration](#configuration)). Everything else — wizard, preview, seeded tenants — runs without them.

### Scripts

| Command | What it does |
| :--- | :--- |
| `pnpm dev` | Astro dev server |
| `pnpm build` | Production build |
| `pnpm preview` | Preview the production build |
| `pnpm check` | `astro check` + `tsc --noEmit` |
| `pnpm test` | Vitest suite |
| `pnpm db:generate` | Generate Drizzle migrations |
| `pnpm db:migrate:local` | Apply migrations to local D1 |
| `pnpm db:seed:local` | Seed demo portfolios (idempotent) |
| `pnpm dry-run` | Build + `wrangler deploy --dry-run` (bundle-size check) |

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
├── themes/                  # 4 pure, stateless Preact themes + shared primitives
├── components/              # Wizard & console Preact islands
└── pages/                   # Marketing · wizard · dashboard · _tenant · api/
```

Deeper reading: [`DESIGN.md`](DESIGN.md) (architecture & product spec) · [`LAUNCH.md`](LAUNCH.md) (production runbook) · [`docs/superpowers/`](docs/superpowers/) (plans & specs).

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
