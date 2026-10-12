# Story day, story kitchen and event results — integration contract for `PlayableApp.tsx`

Stacked on PR #25 (`GameSessionStoryProgressPort`). Nothing here edits `PlayableApp.tsx`, the cooking UI or PixiJS.

## 1. Game day and season (`src/ui/screens/story-day.ts`)

- The only day counter is `GameState.gameDay` of the story `GameSession`. `port.gameDay` reads it; the map keeps no counter.
- `describeStoryDay(calendar, gameDay)` → `{ gameDay, season, year, dayOfSeason, seasonLengthDays }` using the provisional
  calendar in `data/map/region-seasonal-ingredients.json` (spring first, 30 days a season, 120 a year). Display only.
- **End the day:** `port.advanceDay(expectedDay)` (added to `GameSessionStoryProgressPort`, additive). It runs the existing
  `ADVANCE_PHASE` chain and `CLOSE_DAY` on a trial copy of the session, writes the save, and only then adopts the copy.
  A failed write or a stale `expectedDay` (`wrong_day`) leaves the day unchanged. Command ids are derived from the day, so a
  repeated press can never close two days.
- No shop service exists in story mode yet, so `CLOSE_DAY` records the day as `serviceStatus: "none"` (nothing sold, money and
  stock unchanged). When a real service is connected, `COMMIT_SERVICE_DAY` must run in the `service` phase before the close.
- Wire-up for Codex: `gameDay={storyPort.gameDay}` on `StoryMapController`, re-read after `advanceDay`, plus an
  "end day" button that calls `advanceDay(storyPort.gameDay)` and shows the returned error through the existing save-error toast.

## 2. Story kitchen (`src/ui/screens/story-cooking-session.ts`)

`StoryCookingSession.open({ port, catalogue, rules, startingRecipe, completedEventIds })` wraps the shared
`PrototypeCookingSession` (same maths, plating and scoring as free cooking).

- Own slot `story-cooking-slot-1`; the free-cooking slot is never read or written.
- Unlocks come from the story's completed events (`completedEventIds()` is read on every operation).
- `edit(op)` / `confirmTasting(txId)` / `submitContestEntry(contestId, submissionId)` apply to a trial copy, save, then adopt;
  a failed save changes nothing.
- `preview()` is read-only.
- `objectiveFacts()` is **derived from the saved tasting history** (no second store):
  - `recipe_experiment`: a technique present in a recipe that was tasted (`confirmTasting`). Editing a draft or previewing
    never counts.
  - `contest_entry`: a tasting whose transaction id is `contest:<contestId>:<submissionId>` (reserved prefix; ordinary
    `confirmTasting` refuses it).
- `contestResult(definition, submissionId)` recomputes the contest result from the saved entry's real evaluation
  (`scoreContestEntry`; taste ← `scores.taste`, the other axes map one to one). The `ContestDefinition` (weights, tiers) must
  be supplied by balance data; none exists for `contest.five_land` yet and no dummy was invented.
- Pass `() => kitchen.objectiveFacts()` as `objectiveFacts` to `StoryMapSession` / `StoryMapController`. The map already
  refuses to complete COOK/FIN events without the fact, applies rewards once, and does not mark an event done if saving fails.

## 3. Boundaries that need a decision (not guessed)

1. **Grams vs pieces.** `PrototypeCookingSession` counts grams, the story `GameSession` inventory counts pieces and there is no
   conversion spec. The story kitchen runs with the `"unlimited"` policy (same as free mode) and does not draw down story
   stock (`STORY_COOKING_INVENTORY_BOUNDARY`). Tasting is idempotent per transaction id.
2. **When the kitchen can open.** The first example recipe (`recipe.prototype.clear_chicken`) needs only PRO001 and PRO002, so the
   story kitchen opens and tastes it once the prologue events are complete (verified in `story-cooking-session.test.ts`).
   Before that, `StoryCookingSession.open` returns `ingredient_locked:*`; the shell should not offer the kitchen yet.
3. **Contest definition data** (weights, tiers, rules version) for `contest.five_land`.
4. **Entry screens.** Opening the kitchen from `onRequestObjective` and returning to the map, and the "end day" button, live in
   `PlayableApp.tsx` (Codex).
