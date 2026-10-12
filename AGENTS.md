# Repository agent guidance

This repository is a **design-first game project**. **ADR-001 is accepted**: the first playable game targets PC browsers with Vite + TypeScript + React (DOM interface) + PixiJS (2D rendering). This choice is not proof the GUI is implemented.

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
1. ADR-001 is resolved; prioritize a runnable browser cooking preview (#19), using the existing PR #17 TypeScript domain logic. Do not delay GUI work to compare engines again.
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

## NPC casting and third-party voice/character rights
- NPC cast is **Tohoku Zunko, Tohoku Kiritan, ONE, Yuzuki Yukari, Kizuna Akari**. Koharu remains the protagonist; narration is not a character. Source: `data/dialogues/story-characters.json`, `data/voices/casting.json`.
- Old nine story NPC IDs have been migrated; do not recreate old roles as extra speaker characters. See `docs/story/cast-migration.md`.
- All third-party character portraits, voices, logos, or AI-derived likenesses are RIGHTS-PENDING, NOT APPROVED for distribution. Owning synthesis software is not permission to redistribute its characters. See `docs/assets/voice-cast-licensing.md`.
- Preserve 36 event IDs, branching, rewards, gameplay scoring, and 5-province free order. Never bake synthesized speech into the English locale without actual approved recordings.

## First-playable browser priority
- Use Vite+React+PixiJS as specified in `docs/implementation/technology.md`. Keep domains engine-independent.
- Do not reimplement scoring/inventory in React/Pixi. React handles UI; Pixi owns sprites, with explicit event/coordinate boundary.
- Deliver `npm run dev` and a human-operable: title -> add/drag topping -> roast single press -> taste/feedback -> retry -> save/load. Simple neutral placeholder shapes are acceptable.
- Prioritize actual manual browser operation over additional unit test volume; retain minimum build/type safety and tests for state corruption and double consumption.

## Title mode selection (confirmed)
- The title screen MUST present two equally prominent choices: **Story Mode** and **Ramen Creation Mode**, per `docs/game-design/title-and-game-modes.md`.
- Story starts PRO001 with progression, money, and unlock-limited inventory. Free Cooking enters the shared cooking GUI immediately, with all currently implemented ingredients/techniques unlocked and no resource costs. Keep the same COOK/PLATE/evaluation logic.
- Isolate story progress/save from the free ramen draft and saved recipes. Settings can be shared. Free Mode must never change story flags, money, reputation, or inventory.
- On #19, prioritize the playable Free Cooking entry and kitchen before fleshing out all story scenes. Never present placeholder story scenes as completed features.
