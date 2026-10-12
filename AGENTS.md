# Repository agent guidance

This repository is a **design-first game project**. Its gameplay engine and UI framework have **not yet been selected**.

## Read first
- `docs/implementation/codex-handoff.md`
- `docs/implementation/gaps/README.md`
- `docs/implementation/interface-contracts.md`
- `data/implementation/module-registry.json`
- `docs/implementation/technology.md` (ADR-001)
- Feature-specific docs; `docs/story/story-bible.md` for Koharu's personality.

## Implementation rules
- Respect the 12 topping slots; soup, noodles, tare, oils, and vessel are separate.
- Pure domain rules must not depend on the renderer, animation timing, or UI widgets.
- Purchases, tasting consumption, shop-day commits, and event rewards must be atomic and idempotent.
- Koharu is cheerful and optimistic, with occasional harmless clumsy moments; she learns from mistakes.
- Five regions can be completed in any order; story and game unlocks must not soft-lock.
- Use asset IDs and localization keys. No baked-in JA/EN UI text in images.
- Transparent overlays must not steal pointer interaction; animation cancellation must not change game state.
- Do not declare any asset `approved` or module `complete` without actual evidence.

## Workflow
1. Determine if ADR-001 is resolved; do not silently choose an engine. Domain/data work may begin regardless.
2. Work on one vertical feature per PR, linking the relevant issue and docs.
3. Add focused unit/contract tests plus a small independent user-operation test where relevant.
4. Report exact changed files, test commands and results, untested paths, performance measurements, and follow-on issues.
5. Do not weaken the specification, alter test conditions, or mark untested work as complete to make CI green.
6. Confirm licenses and the right to distribute character art and other assets before shipping.

Specification completeness is not implementation completeness.

## Confirmed cooking UX boundary
- Ordinary cooking techniques are **single-press actions**. Selecting onion and pressing the **Roast** button once commits its deterministic roasted state, flavor changes, and prepared asset. No heat/timer/timing mini-game or additional Start/Stop step.
- Cooking animation is only visual; skipping it must not alter results. Prevent duplicate applies from rapid clicks.
- Mini-games are a separate, optional future system, not a mode inside `applyTechnique`, not a prerequisite for cooking, tasting, shop, quests, or story. See `docs/game-design/minigames.md`.
