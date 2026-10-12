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

## Open findings (not fixed on purpose)

1. **BALSIM01 acceptance unmet.** ~39–44% of generated recipes score exactly 0 or 100 (draft threshold 20%).
   Cause: flavor axes are summed, not normalized, so 10+ toppings nearly always score 0. The test
   `keeps the share of 0/100 scores under the draft 20% threshold` is intentionally left red.
   Needs a BAL01 decision on the evaluation formula; do not loosen the threshold to pass.
2. **`cooking-domain.test.ts` "applies a technique before deterministic evaluation"** expects total 97, but the
   unchanged formula gives 61 for axes (2,0,5,3), and the test's own diagnostics (improve_umami, improve_salt)
   contradict 97. The expected value looks stale; owner (Codex) should confirm.
3. QA01 warnings: EFX005 `depends_on` CH005 is used on CH004 expressions in 12 lines; several events depend on other regions' events.
4. Audio cue→asset mapping (e.g. `alert`→SFX012) is a guess to confirm.
5. Not done: GameState integration, browser/disk save adapter, QA02 visual regression, E2E, UI.
