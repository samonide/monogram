# Marketing homepage refresh — design

Date: 2026-12-12
Surface: `monogram.cv` marketing homepage only

## Intent and audience

Help general / international professionals, who are price-sensitive and want a credible site without hiring a designer or struggling with a builder, understand the product and start a free guided preview. Show real product quality, rather than promising it in copy.

## Goals

- Put a full, vivid, interactive example portfolio in the first viewport.
- Explain build-before-signup and Free/Pro value without inventing prices, while keeping preview ungated.
- Make setup feel approachable and preserve working navigation, presets, theme choices, and sample links.
- Use restrained, deliberate motion; support mobile, keyboard, and reduced-motion preferences.

## Non-goals and anti-goals

- No tenant, dashboard, wizard, auth, billing API, or theme architecture changes.
- No new UI or animation dependency; no AI, fabricated testimonial, customer, outcome, metric, discount, or price.
- No noisy sales animations, misleading performance claims, or desktop-only pricing table.

## Approaches considered

1. **Product-led interactive sample (chosen).** Move the existing server-rendered, selectable Preact theme showcase beside the first headline. Real product proof with no new widget dependency. Recompose information and implement responsive page-only styling and motion.
2. Cinematic, effect-forward hero. More ambient spectacle, but draws attention away from the portfolio, adds motion, and costs more code.
3. Copy and pricing edits only. Few changes, but makes visitors trust claims rather than see the product.

## Approved direction and constraints

Product-led and polished: retain the current monogram.cv identity and extend its white/slate palette with a clear, distinctive accent; use its self-hosted Plus Jakarta Sans and Newsreader. Asymmetric first viewport; live theme preview is the signature. The single primary CTA starts a free preview. Plans stay factual and price-transparent (no amount until one is given). Mobile layout stacks cleanly. Use one restrained entrance on the real preview with immediate visible fallback and reduced-motion support. Existing Astro, Preact, and Tailwind; no added dependencies, no remote image.

First viewport: compact nav; sharply set left-aligned value headline, concise preview-before-signup description, free-preview CTA, and a reassuring note at left; a spacious browser-framed, scrollable real portfolio with its live profession/theme switchers at right. A low-contrast sample label marks illustrative data.

Then: four-theme showcase anchor; simple three-step process; readable mobile-first Free/Pro comparison; free-preview CTA; quiet footer.

## Builder decisions and verification

Keep actual SSR theme content, showcase controls, and route destinations. Preserve section anchors, all six wizard presets, four real themes, public example link, and all six exact Free/Pro entitlement statements. Add no testimonials, price, or customer results. Scope layout and animation to the marketing page. Verify relevant tests, `pnpm check`, `pnpm test`, page functionality at desktop and 390px, focus, 320px reflow, console, and reduced motion.
