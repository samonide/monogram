# Marketing Homepage Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Recompose `src/pages/index.astro` into a conversion-focused, mobile-ready marketing page with an interactive product sample in its first viewport.

**Architecture:** Preserve Astro SSR and Preact `ThemeShowcase` as the actual product demonstration. Keep styling and animation scoped to the marketing page; add no runtime or dependency.

**Tech Stack:** Astro 5, Preact, Tailwind CSS, local Plus Jakarta Sans and Newsreader, CSS transitions.

**Spec:** `docs/superpowers/specs/2026-12-12-marketing-homepage-design.md`

## Global Constraints

- Homepage and confirmed market context only; leave tenant, auth, wizard, billing, and theme behavior untouched.
- No dependency, fabricated price, quote, customer, or outcome claim.
- Keep preview-before-signup, six profession presets, four theme controls, `#themes`, `#how-it-works`, `#pricing`, `/sign-in`, `/wizard`, public sample link, and all six Free/Pro capabilities.
- Semantic actions, visible keyboard focus, mobile reflow, reduced-motion support.

## Review Focus

- Source-contract drift: tests assert route anchors, entitlements, presets, and showcase.
- Example misread as customer endorsement: mark illustrative sample near the preview.
- Controls crowd out content on narrow viewports: test 320px and 390px reflow.
- JS/motion hides SSR content: preserve visible default and reduced-motion behavior.
- Marketing CSS leaks into actual portfolio themes: scope rules under `.marketing-home`.

---

### Task 1: Pin market and homepage contract

**Files:**
- Modify: `DESIGN.md` (add confirmed `## Market`)
- Modify: `tests/wizard.test.tsx` homepage contract assertions

- [ ] Add the confirmed general / international, price-sensitive market profile to `DESIGN.md`; preserve existing product facts.
- [ ] Update homepage assertions to cover anchors, presets, themes, plan rows, preview-before-signup, and the example-site label.
- [ ] Run `pnpm test -- tests/wizard.test.tsx` and confirm the contract is clear.

### Task 2: Build the product-led homepage

**Files:**
- Modify: `src/pages/index.astro`
- Modify: `src/components/marketing/ThemeShowcase.tsx`
- Create: `src/styles/marketing.css`
- Test: `tests/wizard.test.tsx`

- [ ] Put the actual `ThemeShowcase` in the asymmetric first viewport; mark its sample as illustrative and retain all four themes and profession switches.
- [ ] Recompose the Free/Pro comparison as readable plan groups, preserving all six exact entitlements and no amounts.
- [ ] Apply page-scoped responsive styles using installed fonts, restrained motion, visible SSR fallback, focus states, and `prefers-reduced-motion` handling.
- [ ] Keep `client:visible` unless inspection demonstrates it delays the initially visible interaction.

### Task 3: Verify

**Files:**
- Read: final changed-file diff

- [ ] Run `pnpm check` and `pnpm test`.
- [ ] Inspect homepage at 1440px and 390px, plus 320px reflow, preview/controls, focus, reduced-motion, and console if browser tools permit.
- [ ] Run installed homepage detector once, read the final diff, and list any unverified visual or accessibility gaps.
