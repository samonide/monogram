/**
 * Idempotent local D1 demo seed.
 *
 * Run with plain Node >= 22.6 (strip-types, no dependencies to install):
 *   node scripts/seed-local.ts
 *   pnpm db:seed:local -- --clerk-user-id=user_... [--claim-email=you@example.com]
 *   pnpm db:seed:local -- --claim-email=you@example.com [--slug=prof-nadia|--pro]
 *
 * Seeds two published demo portfolios into the LOCAL D1 database
 * (monogram-db) via `wrangler d1 execute --local`:
 *   - dr-rahman   (free, demo_user_free, compact-showcase)
 *   - prof-nadia  (pro,  demo_user_pro,  editorial-serif, badge hidden)
 *
 * With claim flags, the chosen demo portfolio is additionally attached to
 * your local Clerk user so /dashboard opens the pre-filled demo directly.
 * Safe to re-run: every write is an upsert / targeted update.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { PortfolioSchemaV1 } from "../src/lib/schema/portfolio.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DB_NAME = "monogram-db"; // must match wrangler.jsonc d1_databases[].database_name
const SQL_FILE = path.join(ROOT, ".wrangler", "tmp", "seed-local.sql");
const DAY_SECONDS = 24 * 60 * 60;

// ---------------------------------------------------------------------------
// Demo payloads (validated with PortfolioSchemaV1.parse before seeding)
// ---------------------------------------------------------------------------

const freePayload = {
  schemaVersion: 1,
  identity: {
    fullName: "Dr. Arif Rahman",
    headline: "Cardiologist & Clinical Educator",
    location: "Dhaka, Bangladesh",
    preset: "doctor",
    avatar: { mode: "monogram", initials: "AR", accentColor: "#0F766E" },
  },
  about: {
    enabled: true,
    bio: "Board-certified cardiologist with 12 years of experience in interventional cardiology, preventive heart care and clinical teaching. I help patients understand their heart health with clear, evidence-based guidance — in person in Dhaka and via follow-up consultations online.",
  },
  highlights: {
    enabled: true,
    items: [
      { id: "hl-years", label: "Years in practice", value: "12+" },
      { id: "hl-patients", label: "Patients cared for", value: "8,000+" },
      { id: "hl-teaching", label: "Clinical teaching", value: "6 yrs" },
    ],
  },
  work: {
    enabled: true,
    items: [
      {
        id: "work-icvd",
        title: "Senior Consultant Cardiologist",
        subtitle: "National Institute of Cardiovascular Diseases",
        description:
          "Leading the interventional cardiology team and running a weekly preventive heart-health clinic for walk-in patients.",
        tag: "Clinical Program",
      },
      {
        id: "work-teaching",
        title: "Clinical Educator, Cardiology",
        subtitle: "Bangladesh College of Physicians & Surgeons",
        description:
          "Designing case-based workshops and bedside teaching sessions for postgraduate cardiology trainees.",
        tag: "Medical Education",
      },
      {
        id: "work-screening",
        title: "Community Heart Screening Camps",
        subtitle: "Dhaka community clinics",
        description:
          "Free blood-pressure and ECG screening camps with individual counselling for high-risk patients.",
        tag: "Preventive Care",
      },
    ],
  },
  services: {
    enabled: true,
    items: [
      {
        id: "svc-consult",
        name: "Cardiology consultation",
        description:
          "A 30-minute in-person or video consultation covering symptoms, reports and a clear treatment plan.",
        meta: "30 min · Dhaka clinic",
      },
      {
        id: "svc-echo",
        name: "Echocardiography review",
        description:
          "Review of your echocardiogram and ECG reports with a plain-language explanation of findings.",
        meta: "Reports reviewed in 48h",
      },
      {
        id: "svc-preventive",
        name: "Preventive heart screening",
        description:
          "Blood pressure, lipid profile and lifestyle risk assessment with a personalised prevention plan.",
        meta: "Half-day program",
      },
    ],
  },
  credentials: {
    enabled: true,
    items: [
      {
        id: "cred-mbbs",
        title: "MBBS",
        organization: "Dhaka Medical College",
        period: "2008 — 2013",
      },
      {
        id: "cred-fcps",
        title: "FCPS in Cardiology",
        organization: "Bangladesh College of Physicians & Surgeons",
        period: "2015 — 2019",
      },
      {
        id: "cred-fellow",
        title: "Fellowship in Interventional Cardiology",
        organization: "National Institute of Cardiovascular Diseases",
        period: "2020 — 2021",
      },
    ],
  },
  contact: {
    ctaHeading: "Book a consultation",
    // Contract: whatsapp values must be E.164 (see ContactPrimaryActionSchema).
    primaryAction: {
      type: "whatsapp",
      label: "Chat on WhatsApp",
      value: "+8801711000000",
    },
    links: [
      {
        id: "link-linkedin",
        platform: "linkedin",
        label: "LinkedIn",
        url: "https://www.linkedin.com/in/dr-arif-rahman",
      },
      {
        id: "link-website",
        platform: "website",
        label: "Clinic website",
        url: "https://drrahman.example.com",
      },
    ],
  },
  sectionOrder: ["work", "highlights", "about", "services", "credentials", "contact"],
  theme: { id: "compact-showcase", accentColor: "#0F766E", hideFooterBadge: false },
  seo: {
    title: "Dr. Arif Rahman — Cardiologist & Clinical Educator",
    description:
      "Cardiology consultations, echocardiography reviews and preventive heart screening in Dhaka, with online follow-ups.",
  },
};

const proPayload = {
  schemaVersion: 1,
  identity: {
    fullName: "Prof. Nadia Islam",
    headline: "Agricultural & Climate Researcher",
    location: "Dhaka, Bangladesh",
    preset: "researcher",
    avatar: { mode: "monogram", initials: "NI", accentColor: "#166534" },
  },
  about: {
    enabled: true,
    bio: "Professor of Agronomy researching climate-resilient rice and soil-health systems for flood-prone delta farming. I lead field trials with farming communities across Bangladesh and publish open data so extension workers can adapt recommendations district by district.",
  },
  highlights: {
    enabled: true,
    items: [
      { id: "hl-papers", label: "Peer-reviewed papers", value: "40+" },
      { id: "hl-trials", label: "Field trial sites", value: "18" },
      { id: "hl-grants", label: "Active grants", value: "5" },
    ],
  },
  work: {
    enabled: true,
    items: [
      {
        id: "work-salinity",
        title: "Flood-tolerant rice varieties under saline intrusion",
        subtitle: "Field Crops Research · 2024",
        description:
          "Three seasons of on-farm trials showing stress-tolerant varieties holding yield where plots flood with brackish water.",
        url: "https://doi.org/10.1000/monogram.demo.1",
        tag: "Field Trial",
      },
      {
        id: "work-soil-carbon",
        title: "Soil organic carbon in delta paddy systems",
        subtitle: "European Journal of Agronomy · 2023",
        description:
          "Multi-season measurements showing residue retention raising soil carbon and cutting synthetic fertiliser need by a fifth.",
        url: "https://doi.org/10.1000/monogram.demo.2",
        tag: "Climate Policy",
      },
      {
        id: "work-grant",
        title: "Climate-resilient cropping systems grant",
        subtitle: "National Agricultural Research Council · 2024 — 2027",
        description:
          "Three-year grant funding on-farm trials of stress-tolerant varieties with 400 smallholder households.",
        tag: "Genomics Grant",
      },
      {
        id: "work-dataset",
        title: "Open dataset: district variety recommendations",
        subtitle: "Open-access data release · 2025",
        description:
          "Season-by-season variety and planting-window recommendations for 64 districts, published as open data.",
        url: "https://example.com/monogram-demo-dataset",
        tag: "Open Dataset",
      },
    ],
  },
  services: {
    enabled: true,
    titleOverride: "Research collaborations",
    items: [
      {
        id: "svc-trials",
        name: "Field trial partnerships",
        description:
          "Site selection, trial design and measurement support for varieties tested under real farm conditions.",
        meta: "District-level trials",
      },
      {
        id: "svc-soil",
        name: "Soil health diagnostics",
        description:
          "Soil organic carbon, salinity and nutrient testing interpreted for agronomy teams and NGOs.",
        meta: "Lab + field reports",
      },
      {
        id: "svc-supervision",
        name: "Research supervision",
        description:
          "Co-supervision and methods review for MSc and PhD researchers in agronomy and climate adaptation.",
        meta: "By application",
      },
    ],
  },
  credentials: {
    enabled: true,
    titleOverride: "Academic appointments",
    items: [
      {
        id: "cred-professor",
        title: "Professor of Agronomy",
        organization: "Bangladesh Agricultural University",
        period: "2021 — present",
      },
      {
        id: "cred-phd",
        title: "PhD in Crop Science",
        organization: "University of Reading",
        period: "2012 — 2016",
      },
      {
        id: "cred-lab-head",
        title: "Head, Climate Adaptation Lab",
        organization: "Bangladesh Agricultural University",
        period: "2019 — present",
      },
    ],
  },
  contact: {
    ctaHeading: "Collaborate with Nadia",
    primaryAction: {
      type: "email",
      label: "Email Nadia",
      value: "prof-nadia+clerk_test@example.com",
    },
    links: [
      {
        id: "link-scholar",
        platform: "scholar",
        label: "Google Scholar",
        url: "https://scholar.google.com/citations?user=monogram-demo",
      },
      {
        id: "link-orcid",
        platform: "orcid",
        label: "ORCID",
        url: "https://orcid.org/0009-0000-0000-0001",
      },
      {
        id: "link-linkedin",
        platform: "linkedin",
        label: "LinkedIn",
        url: "https://www.linkedin.com/in/prof-nadia-islam",
      },
    ],
  },
  sectionOrder: ["work", "highlights", "about", "services", "credentials", "contact"],
  theme: { id: "editorial-serif", accentColor: "#166534", hideFooterBadge: true },
  seo: {
    title: "Prof. Nadia Islam — Agricultural & Climate Researcher",
    description:
      "Climate-resilient rice research, soil-health diagnostics and field-trial partnerships across Bangladesh.",
  },
};

// Validate before touching the database; stored JSON is the parsed output.
const freePortfolio = PortfolioSchemaV1.parse(freePayload);
const proPortfolio = PortfolioSchemaV1.parse(proPayload);

interface DemoSpec {
  slug: string;
  portfolioId: string;
  themeId: string;
  userId: string;
  email: string;
  plan: string;
  billingProvider: string | null;
  externalCustomerId: string | null;
  subscriptionStatus: string;
  /** Days from now until current_period_end, or null for no period. */
  periodEndInDays: number | null;
  portfolio: unknown;
}

const DEMOS: DemoSpec[] = [
  {
    slug: "dr-rahman",
    portfolioId: "demo_portfolio_free",
    themeId: "compact-showcase",
    userId: "demo_user_free",
    email: "dr-rahman+clerk_test@example.com",
    plan: "free",
    billingProvider: null,
    externalCustomerId: null,
    subscriptionStatus: "none",
    periodEndInDays: null,
    portfolio: freePortfolio,
  },
  {
    slug: "prof-nadia",
    portfolioId: "demo_portfolio_pro",
    themeId: "editorial-serif",
    userId: "demo_user_pro",
    email: "prof-nadia+clerk_test@example.com",
    plan: "pro",
    // Local-dev stub billing (see .env.example); production uses "polar".
    billingProvider: "stub",
    externalCustomerId: "cus_demo_pro",
    subscriptionStatus: "active",
    periodEndInDays: 30,
    portfolio: proPortfolio,
  },
];

// ---------------------------------------------------------------------------
// CLI flags
// ---------------------------------------------------------------------------

interface Flags {
  clerkUserId: string;
  claimEmail: string;
  slug: string;
  pro: boolean;
}

const USAGE = [
  "Usage: node scripts/seed-local.ts [options]",
  "  --clerk-user-id=<user_...>   Attach the chosen demo to this Clerk user id",
  "  --claim-email=<email>        Attach to the local user with this email",
  "                               (sign in at /dashboard once first if unknown)",
  "  --slug=dr-rahman|prof-nadia  Demo to claim (default: dr-rahman)",
  "  --pro                        Shorthand for --slug=prof-nadia",
].join("\n");

function parseFlags(argv: string[]): Flags {
  // `pnpm db:seed:local -- --flag` forwards a literal `--` separator.
  for (let i = argv.length - 1; i >= 0; i--) {
    if (argv[i] === "--") argv.splice(i, 1);
  }
  const flags: Flags = { clerkUserId: "", claimEmail: "", slug: "", pro: false };
  const takesValue = (name: string): string => {
    const i = argv.indexOf(name);
    const value = argv[i + 1];
    if (i === -1 || !value || value.startsWith("--")) {
      throw new Error(`Flag ${name} requires a value.\n${USAGE}`);
    }
    argv.splice(i, 2);
    return value;
  };
  const takeEq = (prefix: string): string => {
    const hit = argv.find((a) => a.startsWith(prefix));
    if (!hit) return "";
    argv.splice(argv.indexOf(hit), 1);
    return hit.slice(prefix.length);
  };

  flags.pro = argv.includes("--pro");
  if (flags.pro) argv.splice(argv.indexOf("--pro"), 1);
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(USAGE);
    process.exit(0);
  }
  flags.clerkUserId = takeEq("--clerk-user-id=") || (argv.includes("--clerk-user-id") ? takesValue("--clerk-user-id") : "");
  flags.claimEmail = takeEq("--claim-email=") || (argv.includes("--claim-email") ? takesValue("--claim-email") : "");
  flags.slug = takeEq("--slug=") || (argv.includes("--slug") ? takesValue("--slug") : "");
  const unknown = argv.find((a) => a.startsWith("--"));
  if (unknown) throw new Error(`Unknown flag: ${unknown}\n${USAGE}`);
  return flags;
}

// ---------------------------------------------------------------------------
// Wrangler helpers
// ---------------------------------------------------------------------------

const WRANGLER = existsSync(path.join(ROOT, "node_modules", ".bin", "wrangler"))
  ? path.join(ROOT, "node_modules", ".bin", "wrangler")
  : "wrangler";

interface RunResult {
  status: number;
  stdout: string;
  stderr: string;
}

function runWrangler(args: string[]): RunResult {
  const res = spawnSync(WRANGLER, args, { cwd: ROOT, encoding: "utf8" });
  if (res.error) throw res.error;
  return { status: res.status ?? 1, stdout: res.stdout ?? "", stderr: res.stderr ?? "" };
}

function executeSqlFile(statements: string[]): void {
  mkdirSync(path.dirname(SQL_FILE), { recursive: true });
  writeFileSync(SQL_FILE, statements.join(";\n") + ";\n", "utf8");
  const res = runWrangler(["d1", "execute", DB_NAME, "--local", `--file=${SQL_FILE}`]);
  if (res.status !== 0) {
    throw new Error(
      `wrangler d1 execute failed (exit ${res.status}):\n${res.stdout}\n${res.stderr}`,
    );
  }
}

function executeSqlJson(sql: string): unknown {
  const res = runWrangler(["d1", "execute", DB_NAME, "--local", "--json", "--command", sql]);
  if (res.status !== 0) {
    throw new Error(
      `wrangler d1 execute failed (exit ${res.status}):\n${res.stdout}\n${res.stderr}`,
    );
  }
  return JSON.parse(res.stdout);
}

// ---------------------------------------------------------------------------
// SQL builders (timestamps are unix-seconds integers, per db/schema.ts)
// ---------------------------------------------------------------------------

function q(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function qn(value: string | null): string {
  return value === null ? "NULL" : q(value);
}

function periodEnd(demo: DemoSpec, now: number): number | null {
  return demo.periodEndInDays === null ? null : now + demo.periodEndInDays * DAY_SECONDS;
}

function userUpsertSql(user: {
  id: string;
  email: string;
  plan: string;
  billingProvider: string | null;
  externalCustomerId: string | null;
  subscriptionStatus: string;
  currentPeriodEnd: number | null;
}, now: number, preserveEmailUnlessClaimed?: string): string {
  const emailUpdate = preserveEmailUnlessClaimed
    ? `email = CASE WHEN ${q(preserveEmailUnlessClaimed)} <> '' THEN ${q(preserveEmailUnlessClaimed)} ELSE users.email END`
    : "email = excluded.email";
  return [
    "INSERT INTO users (id, email, plan, billing_provider, external_customer_id, external_subscription_id, subscription_status, current_period_end, created_at, updated_at)",
    `VALUES (${q(user.id)}, ${q(user.email)}, ${q(user.plan)}, ${qn(user.billingProvider)}, ${qn(user.externalCustomerId)}, NULL, ${q(user.subscriptionStatus)}, ${user.currentPeriodEnd ?? "NULL"}, ${now}, ${now})`,
    "ON CONFLICT(id) DO UPDATE SET",
    `  ${emailUpdate},`,
    "  plan = excluded.plan,",
    "  billing_provider = excluded.billing_provider,",
    "  external_customer_id = excluded.external_customer_id,",
    "  external_subscription_id = excluded.external_subscription_id,",
    "  subscription_status = excluded.subscription_status,",
    "  current_period_end = excluded.current_period_end,",
    "  updated_at = excluded.updated_at",
  ].join("\n");
}

function portfolioUpsertSql(demo: DemoSpec, now: number): string {
  const json = q(JSON.stringify(demo.portfolio));
  return [
    "INSERT INTO portfolios (id, user_id, slug, theme_id, draft_json, published_json, is_published, published_at, created_at, updated_at)",
    `VALUES (${q(demo.portfolioId)}, ${q(demo.userId)}, ${q(demo.slug)}, ${q(demo.themeId)}, ${json}, ${json}, 1, ${now}, ${now}, ${now})`,
    "ON CONFLICT(id) DO UPDATE SET",
    "  user_id = excluded.user_id,",
    "  slug = excluded.slug,",
    "  theme_id = excluded.theme_id,",
    "  draft_json = excluded.draft_json,",
    "  published_json = excluded.published_json,",
    "  is_published = 1,",
    "  published_at = COALESCE(portfolios.published_at, excluded.published_at),",
    "  updated_at = excluded.updated_at",
  ].join("\n");
}

/** Attach the target demo portfolio to `ownerId`, clearing stale conflicts. */
function claimSql(target: DemoSpec, ownerId: string, now: number): string[] {
  const other = DEMOS.find((d) => d.slug !== target.slug);
  const stmts: string[] = [];
  if (other) {
    // If the claimer currently holds the other demo, hand it back to its
    // placeholder demo user so the unique user_id slots stay consistent.
    stmts.push(
      `UPDATE portfolios SET user_id = ${q(other.userId)}, updated_at = ${now} WHERE slug = ${q(other.slug)} AND user_id = ${q(ownerId)}`,
    );
  }
  // Remove any other (non-demo) portfolio the claimer holds: user_id is
  // unique on portfolios, so it would block the claim UPDATE below.
  stmts.push(
    `DELETE FROM portfolios WHERE user_id = ${q(ownerId)} AND slug <> ${q(target.slug)} AND id NOT IN (${DEMOS.map((d) => q(d.portfolioId)).join(", ")})`,
  );
  stmts.push(
    `UPDATE portfolios SET user_id = ${q(ownerId)}, updated_at = ${now} WHERE slug = ${q(target.slug)}`,
  );
  return stmts;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  const flags = parseFlags(process.argv.slice(2));

  if (flags.slug && !DEMOS.some((d) => d.slug === flags.slug)) {
    throw new Error(`--slug must be dr-rahman or prof-nadia.\n${USAGE}`);
  }
  if (flags.pro && flags.slug && flags.slug !== "prof-nadia") {
    throw new Error(`--pro conflicts with --slug=${flags.slug}.\n${USAGE}`);
  }
  if (flags.clerkUserId && !/^[A-Za-z0-9_-]+$/.test(flags.clerkUserId)) {
    throw new Error("--clerk-user-id must be a Clerk user id like user_2abc...\n" + USAGE);
  }
  if (flags.claimEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(flags.claimEmail)) {
    throw new Error(`--claim-email is not a valid email: ${flags.claimEmail}\n${USAGE}`);
  }

  const targetSlug = flags.slug || (flags.pro ? "prof-nadia" : "dr-rahman");
  const target = DEMOS.find((d) => d.slug === targetSlug) as DemoSpec;
  const now = Math.floor(Date.now() / 1000);
  const demoIds = DEMOS.map((d) => q(d.portfolioId)).join(", ");
  const demoUserIds = DEMOS.map((d) => q(d.userId)).join(", ");
  const demoSlugs = DEMOS.map((d) => q(d.slug)).join(", ");

  // Base seed: upsert both demo users + portfolios. The pre-clean deletes
  // clear stale rows that would violate the unique slug / user_id indexes.
  const base: string[] = [
    `DELETE FROM portfolios WHERE slug IN (${demoSlugs}) AND id NOT IN (${demoIds})`,
    `DELETE FROM portfolios WHERE user_id IN (${demoUserIds}) AND id NOT IN (${demoIds})`,
    ...DEMOS.map((d) =>
      userUpsertSql({
        id: d.userId,
        email: d.email,
        plan: d.plan,
        billingProvider: d.billingProvider,
        externalCustomerId: d.externalCustomerId,
        subscriptionStatus: d.subscriptionStatus,
        currentPeriodEnd: periodEnd(d, now),
      }, now),
    ),
    ...DEMOS.map((d) => portfolioUpsertSql(d, now)),
  ];
  executeSqlFile(base);
  console.log("[seed-local] Seeded demo users demo_user_free (free) and demo_user_pro (pro).");
  console.log("[seed-local] Seeded portfolios dr-rahman (compact-showcase) and prof-nadia (editorial-serif), both published.");

  // Claim: attach chosen demo to a Clerk user / existing local user.
  if (flags.clerkUserId) {
    const email = flags.claimEmail || `${flags.clerkUserId}@example.com`;
    executeSqlFile([
      userUpsertSql({
        id: flags.clerkUserId,
        email,
        plan: target.plan,
        billingProvider: target.billingProvider,
        externalCustomerId: target.externalCustomerId,
        subscriptionStatus: target.subscriptionStatus,
        currentPeriodEnd: periodEnd(target, now),
      }, now, flags.claimEmail),
      ...claimSql(target, flags.clerkUserId, now),
    ]);
    console.log(
      `[seed-local] Attached ${target.slug} to Clerk user ${flags.clerkUserId} (plan ${target.plan}). Sign in and open /dashboard to see it.`,
    );
  } else if (flags.claimEmail) {
    const rows = executeSqlJson(
      `SELECT id, email, plan FROM users WHERE email = ${q(flags.claimEmail)};`,
    ) as Array<{ results?: Array<{ id: string }> }>;
    const found = rows?.[0]?.results?.[0];
    if (!found) {
      console.error(
        `[seed-local] No local user with email ${flags.claimEmail} exists yet.\n` +
          "Sign in once at /dashboard (this creates the local user row), then re-run:\n" +
          `  pnpm db:seed:local -- --claim-email=${flags.claimEmail} --slug=${target.slug}\n` +
          "Or pass your Clerk user id directly:\n" +
          `  pnpm db:seed:local -- --clerk-user-id=user_... --claim-email=${flags.claimEmail} --slug=${target.slug}`,
      );
      process.exitCode = 1;
      return;
    }
    executeSqlFile([
      [
        "UPDATE users SET",
        `  plan = ${q(target.plan)},`,
        `  billing_provider = ${qn(target.billingProvider)},`,
        `  external_customer_id = ${qn(target.externalCustomerId)},`,
        "  external_subscription_id = NULL,",
        `  subscription_status = ${q(target.subscriptionStatus)},`,
        `  current_period_end = ${periodEnd(target, now) ?? "NULL"},`,
        `  updated_at = ${now}`,
        `WHERE id = ${q(found.id)}`,
      ].join("\n"),
      ...claimSql(target, found.id, now),
    ]);
    console.log(
      `[seed-local] Attached ${target.slug} to existing local user ${found.id} <${flags.claimEmail}> (plan ${target.plan}). Open /dashboard to see it.`,
    );
  }

  // Best-effort: clear any tenant tombstones so the seeded slugs resolve.
  for (const demo of DEMOS) {
    const key = `host:${demo.slug}.localhost`;
    const res = runWrangler(["kv", "key", "delete", key, "--binding", "KV", "--local"]);
    if (res.status !== 0) {
      console.warn(`[seed-local] Warning: could not delete local KV key ${key} (continuing).`);
    }
  }

  console.log(`[seed-local] Done. SQL written to ${path.relative(ROOT, SQL_FILE)}`);
}

try {
  main();
} catch (err) {
  console.error(`[seed-local] ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
