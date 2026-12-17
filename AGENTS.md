# Monogram repository rules

- Every change must be committed to git before finishing a task. Do not leave edits uncommitted.

## Design system

- Before building or restyling any UI, read `DESIGN.md` → **Design Tokens & Visual System** and reuse those tokens.
- Brand primary is **oxblood red `#9F1D2C`** on warm paper `#FBFAF7` with ink `#1A1714`. Never use green, purple/violet/indigo, or orange as a brand accent. Status colors are only for state.
- Typography: Newsreader display, Plus Jakarta Sans body/UI, mono only for addresses/labels/numbers. Do not invent new colors, fonts, radii, shadows, or motion tokens.
- One primary filled accent action above the fold per view. No decorative grid/glow backgrounds. Every interactive element needs a visible focus state, and layouts must not scroll horizontally on mobile.
- Tokens live in `src/styles/marketing.css` and are scoped to `body.mk-page`. For new app surfaces, reuse that scope (or promote the tokens to `:root`) instead of copying hex values.

## Stack constraints

- Auth is our own email/password flow with D1 sessions. Do not add Clerk.
- The database is Cloudflare D1 (SQLite via Drizzle). Do not add Supabase.
