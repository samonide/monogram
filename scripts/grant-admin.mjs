#!/usr/bin/env node
/**
 * Grant or revoke owner-console access for an existing account.
 *
 * Usage:
 *   node scripts/grant-admin.mjs you@example.com             # production
 *   node scripts/grant-admin.mjs you@example.com --revoke
 *   node scripts/grant-admin.mjs you@example.com --local     # local D1
 */

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DB_NAME = "monogram-db";

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

const args = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith("--")));
const positional = args.filter((arg) => !arg.startsWith("--"));
const email = positional[0]?.trim().toLowerCase();

if (!email) {
  fail("Usage: node scripts/grant-admin.mjs <email> [--revoke] [--local]");
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  fail(`Not a valid email address: ${email}`);
}
if (!flags.has("--revoke") && !flags.has("--local") && !flags.has("--remote")) {
  // Default is production; keep the check explicit so nobody grants access to
  // the wrong database by accident.
  flags.add("--remote");
}

const role = flags.has("--revoke") ? "user" : "admin";
const escapedEmail = email.replace(/'/g, "''");
const escapedRole = role.replace(/'/g, "''");
const sql = `UPDATE users SET role = '${escapedRole}' WHERE email = '${escapedEmail}' RETURNING id, name, email, role;`;
const location = flags.has("--local") ? "--local" : "--remote";

const result = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["wrangler", "d1", "execute", DB_NAME, location, "--json", "--command", sql],
  {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
  },
);

if (result.status !== 0) {
  process.stderr.write(result.stderr ?? "");
  process.stdout.write(result.stdout ?? "");
  fail(`Wrangler failed with exit code ${result.status ?? "unknown"}.`);
}

let rows;
try {
  const parsed = JSON.parse(result.stdout);
  rows = Array.isArray(parsed)
    ? parsed.flatMap((entry) => entry?.results ?? [])
    : parsed?.results ?? [];
} catch {
  process.stderr.write("Wrangler returned output that was not valid JSON:\n");
  process.stderr.write(result.stdout ?? "");
  fail("Could not verify the role change.");
}

if (rows.length === 0) {
  fail(`No account matched ${email}. Create the account first, then run this again.`);
}

for (const row of rows) {
  process.stdout.write(`${row.email}: ${row.role}\n`);
}
process.stdout.write(`Owner console access ${role === "admin" ? "granted" : "revoked"} on ${location.replace("--", "")}.\n`);
