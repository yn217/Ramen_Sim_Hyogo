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
| QA01/03/04 (headless) | `src/systems/qa/*` | `qa-*.test.ts`; QA02 not implemented |
| Minigames | `src/systems/minigames/domain.ts` | `minigame-*.test.ts`; independent of cooking |
| SAVE01 (economy/day) | `src/systems/save/economy-save.ts` | `economy-save.test.ts` |

Run: `npx tsc --noEmit && npx vitest run --exclude "dist/**"` (`dist/` holds stale build copies).

## Resolved / open findings

1. **BALSIM01 0/100 clamping — resolved by decision (2026-10-12).** Taste is now linear up to a total penalty of 60 and
   decays smoothly beyond it (`tasteSoftFloor`, `cooking-prototype-0.2.0`). The three golden recipes keep 68/77/87.
   The simulator's saturation share is now under the draft 20% threshold without changing the threshold.
   Draft values (`startDistance` 60, `decayDistance` 40) need BAL01 review.
2. **`cooking-domain.test.ts`** expected 97; the unchanged formula and the test's own fixtures give 61 (and the
   test's diagnostics contradict 97). Expectation corrected to 61.
3. QA01 warnings: EFX005 `depends_on` CH005 is used on CH004 expressions in 12 lines; several events depend on other regions' events.
4. Audio cue→asset mapping (e.g. `alert`→SFX012) is a guess to confirm. Shop/result copy in `locales/*/shop.json` is draft.
5. Not done: browser/disk save adapter, QA02 visual regression, E2E, UI, remaining plating render (parallel Codex work).
