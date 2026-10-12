# Economy / day / QA slice progress — 2026-10-12 (branch claude/customer-service)

Pure-domain only; engine-independent (ADR-001 #15 still pending). No module registry `status` was changed.
Nothing here is wired into `GameState` (`src/core` was left to the parallel Codex work).

| Module | Files | Evidence |
|---|---|---|
| CUSTOMER01 | `src/systems/economy/customer-service.ts` | `tests/unit/customer-service.test.ts` |
| ECO01 / DAY01 | `economy/shop-simulation.ts`, `day/*` | `shop-simulation`, `game-calendar`, `day-cycle` tests |
| ECO02 | `economy/contest-judge.ts` | `contest-judge.test.ts` (thresholds/weights are caller-supplied drafts) |
| BALSIM01 | `balance/simulator.ts`, `data/balance/simulation-config.json`, `tools/balance-sim/run.mjs` | `balance/simulator.test.ts` — see open finding |
| AUDIO01 | `src/systems/audio/*` | `audio-*.test.ts`; silent by default, no asset approved |
| QA01/03/04 (headless) | `src/systems/qa/*` | `qa-*.test.ts`; QA02: shop slice + UI skin screens (see below) |
| Minigames | `src/systems/minigames/domain.ts` | `minigame-*.test.ts`; independent of cooking |
| SAVE01 (economy/day) | `src/systems/save/economy-save.ts` | `economy-save.test.ts` |

Run: `npx tsc --noEmit && npx vitest run --exclude "dist/**"` (`dist/` holds stale build copies).

## Added after the first slice (all engine-independent unless noted)

| Module | Files | Evidence |
|---|---|---|
| CORE02 / CORE03 | `src/core/navigation/*`, `src/core/timing/*` | `core-navigation-*`, `core-timing-*` tests |
| DATA01/02, ASSET01/02 | `src/core/data/*`, `src/core/assets/*` | `core-data-*`, `core-assets-*` tests; real manifest read-only check |
| UI02, DIA02, RENDER02 | `src/ui/input`, `src/ui/dialogue/portraits`, `src/ui/layout` | `ui-input-*`, `dialogue-portrait-*`, `ui-layout-*` tests |
| UI01 | `src/ui/shared/*` | `ui-shared-*` SSR tests, `shared-ui-locale-keys` |
| BOOT01 | `src/core/bootstrap/*` | `core-bootstrap-app.test.ts` (not yet wired to a real DataPort/UI) |
| BUILD01, ASSET03 | `tools/build-release/*`, `tools/assets-pipeline/*` | `build-release-check`, `assets-pipeline-check`; current ledger correctly reports **blocked** |
| SCREEN01 (shop / day result) | `src/ui/screens/*`, `src/ui/shop/*`, `shop-preview.html` | VM/SSR tests + a real-browser run of one full day (2026-10-12) |
| GameState wiring | `COMMIT_SERVICE_DAY`, `ADVANCE_PHASE`, `CLOSE_DAY` in `src/core/state` | `service-day-command`, `day-phase-command`, `day-close-command` tests |
| QA02 (shop slice) / E2E | `tests/e2e/*.e2e.ts`, `playwright.config.ts` | `npm run test:e2e`: 2 flow tests + 12 pixel baselines (1280x720, 1920x1080, 1024x576 x ja/en x shop/result) + 375px overflow check; baselines are **win32-only** (regenerate per OS with `--update-snapshots`); not in CI yet |
| QA02 (UI skin) | `tests/e2e/visual-skin.e2e.ts` | `PW_PORT=5197 npx playwright test visual-skin`: cooking/title/map/story x ja/en, 8 pixel baselines at 1280x720 (win32-only) + no-missing-art check at 1920x1080 + mouse-state test; not in CI yet |
| Saves | `economy-save.ts` (schema 2, no money copy), `local-storage-game-save.ts` | `economy-save`, `local-storage-game-save` tests |

No registry `status` was changed: none of these has independent review, an integrated UI, or a browser E2E yet.

## Decisions waiting on the owner

1. **Decided (owner, 2026-10-12): safety-first — keep as is.** `TitleMenuService.newGame` fails when `SavePort.listSlots()` throws, even with `confirmedOverwrite: true`. An existing test
   pins this as deliberate (protects slot-1) but it conflicts with "never soft-lock". The owner chose safety-first: an unreadable slot list never lets a new game overwrite a possible save. The existing test stays
   as the specification; the player-facing message for this case should be a clear, retryable storage error.
2. A minimal Playwright E2E needs a new dev dependency and a browser download; not added without approval.
3. Wiring the shop/result screens into `PlayableApp.tsx` is **not a plain wiring job**. `PlayableApp` runs on
   `PrototypeCookingSession` (gram inventory, prototype save). The shop, `COMMIT_SERVICE_DAY`, `CLOSE_DAY` and the
   economy save run on the count-based `GameSession`/`GameState` inventory. `docs/implementation/technology.md` forbids
   silently mixing the two. Needs an owner decision: (a) convert the shop to gram stock (portion-based requirements are
   already ceil-rounded in `shop-bootstrap.ts`), (b) convert the prototype session to the count-based inventory, or
   (c) keep the shop as the separate `shop-preview.html` page until one inventory model is chosen.
   `AppBootstrap` is also not wired to `index.html`/`main.tsx` (no concrete DataPort/createCatalog yet).

## Resolved / open findings

1. **BALSIM01 0/100 clamping — resolved by decision (2026-10-12).** Taste is now linear up to a total penalty of 60 and
   decays smoothly beyond it (`tasteSoftFloor`, `cooking-prototype-0.2.0`). The three golden recipes keep 68/77/87.
   The simulator's saturation share is now under the draft 20% threshold without changing the threshold.
   Draft values (`startDistance` 60, `decayDistance` 40) need BAL01 review.
2. **`cooking-domain.test.ts`** expected 97; the unchanged formula and the test's own fixtures give 61 (and the
   test's diagnostics contradict 97). Expectation corrected to 61.
3. QA01 warnings: EFX005 `depends_on` CH005 is used on CH004 expressions in 12 lines; several events depend on other regions' events.
4. Audio cue→asset mapping (e.g. `alert`→SFX012) is a guess to confirm. Shop/result copy in `locales/*/shop.json` is draft.
5. Not done: RENDER01/FX/DIA rendering hookups, remaining plating render (parallel Codex work).
