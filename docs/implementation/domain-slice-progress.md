# Domain implementation slice — 2026-10-12

Related issues: #2, #5, #6, #8, #9, #16. ADR-001 (#15) remains pending.

Implemented code includes command-driven purchase/tasting, persisted tasting history,
recipe editor Undo/Redo restoration, atomic event rewards and persisted occurrence keys,
and quest progress derived from accepted facts. Money has one owner in inventory;
story progress stores no duplicate wallet.

The separate prototype cooking evaluator reads the new main-branch numeric catalogs.
All six score axes, flavor values, cost and diagnostic match the three supplied fixtures.
`specialToppingCount` is interpreted as the catalog's `regional` topping tag (onion
and octopus); the catalog has no separate special tag. This interpretation needs review.

The prototype cooking session now supports broth/seasoning/topping techniques, event-based
unlock checks, non-mutating previews, gram-based stock validation and idempotent atomic
tasting consumption. This remains a separate prototype contract; it does not convert
the older count-based GameSession inventory. Animation and UI timing are not inputs.

The prototype session can also save and restore its full draft, gram inventory, tasting
result, revision and applied transaction IDs through an injected save port. The current
memory adapter proves the contract only; browser/disk persistence and migrations remain
unimplemented. Saves with a different cooking rules version are rejected rather than
silently re-evaluated.

Prototype techniques now explicitly declare the agreed `single_press` interaction mode.
Applying the same technique to the same target again leaves the recipe and revision
unchanged, so a repeated press cannot commit a duplicate domain change. No timing,
manual heat input, minigame mode, or animation state enters the evaluator/session API.

Confirmed tastings now append immutable recipe-history revisions with automatically
derived component/slot/technique change IDs and the optional player's improvement-reason
localization key. A focused operation test purchases ingredients, tastes, edits, retastes,
compares scores and deltas, saves, then restores the comparison and reason key.

Run from repository root:

```sh
npm ci
npm run typecheck
npm run data:check
npm run test:integration
npx vitest run tests/unit/prototype-cooking.test.ts tests/unit/recipe-history.test.ts
npx vitest run tests/unit/prototype-cooking-session.test.ts tests/unit/prototype-inventory.test.ts tests/unit/prototype-cooking.test.ts
npx vitest run tests/unit/prototype-data-validation.test.ts
npx vitest run tests/unit/recipe-diff.test.ts tests/unit/recipe-history.test.ts tests/unit/game-session.test.ts tests/unit/command-replay.test.ts
npm run typecheck
npm run demo:cooking
```

Observed demo results: clear chicken 68 / 45 coin; roasted onion 77 / 50 coin;
sea breeze 87 / 84 coin. Data check: 23 JSON files, 4 locale pairs, 54 module dependencies.
The data checker checks JSON syntax, locale key parity, module dependency existence and
prototype recipe/catalog references against event and asset IDs (asset status remains
unchanged). This is focused contract validation, not complete JSON Schema validation.
Focused cooking/history verification: 4 test files, 12 tests passed; TypeScript typecheck passed.

Known limitations:

- Prototype mass-based recipes/evaluator are not yet wired to the older count-based
  GameSession recipe and inventory. Do not silently convert grams to units.
- Legacy cooking-domain test expects 97 but its legacy formula returns 61; this failed
  check is retained, not skipped or rewritten. The new prototype fixtures pass.
- Save adapter is memory-only; disk/browser persistence, migrations and validation remain.
- Improvement history integration is implemented for the existing count-based GameSession;
  gram-based PrototypeCookingSession still has no research-history journal.
- Event context is supplied by the caller; full dialogue/objective orchestration and
  calendar-authoritative seasonal availability remain to implement.
- GUI, renderer, actual dragging, visual tests and performance measurement are pending.
- Button behavior is contract-tested at the domain/session level only; pointer/touch/Enter,
  disabled-reason presentation, animation skip/cancel and concurrent UI input need a GUI.
- Review is deferred at the user's request. No modules or assets are marked complete.
- Existing local artwork is excluded from this code change.
