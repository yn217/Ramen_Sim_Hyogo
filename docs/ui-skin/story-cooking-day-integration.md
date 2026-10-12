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

## 2. Story kitchen (`story-cooking-session.ts`, `story-pack-inventory.ts`)

`StoryCookingSession.open({ host, catalogue, rules, startingRecipe, completedEventIds })`; `host` is the
`GameSessionStoryProgressPort` itself (`readKitchen()`, `stock()`, `commitKitchen()`). It wraps the shared
`PrototypeCookingSession` (same maths, plating and scoring as free cooking). `startingRecipe` is the existing
`recipe.prototype.clear_chicken`; the kitchen opens once PRO002 is complete (`isStoryKitchenUnlocked`), otherwise
`open` returns `story_kitchen_locked`.

**Stock (provisional, `STORY_PACK_RULE_ID = story-pack-v0-no-carry-over`):** 1 story inventory piece = 1 pack of
`referenceQuantityGrams`; the grams of one ingredient are summed over broth/noodles/seasonings/toppings and rounded up to whole
packs; leftovers are not carried over. A tasting without enough packs is refused (`insufficient_inventory:<id>`) and changes
nothing. The conversion lives only in `story-pack-inventory.ts`, so real leftover tracking can replace it. Show the rule with
`STORY_PACK_RULE_TEXT` (ja/en) and `packStatus()` (required / missing).

**One save transaction:** the kitchen has no slot of its own. `GameSession.commitStoryKitchen` writes the cooking snapshot
(`GameState.storyCooking`), the reduced `inventory.quantities` and the transaction id (`storyKitchenApplied`) in a single
`SavePort` write, adopting the new state in memory only after that write succeeded. A repeated transaction id is
`already_applied` and consumes nothing. Edits that are not tastings consume nothing. Free cooking uses its own slot and is never
touched. Migration: `storyCooking` / `storyKitchenApplied` are optional fields, so existing story saves load unchanged and start
with an empty kitchen; the earlier standalone kitchen slot was never released, so there is nothing to migrate.

- `preview()` is read-only; `edit(op)` applies a draft change atomically.
- `objectiveFacts()` is **derived from the committed tasting history** (no second store):
  - `recipe_experiment`: a technique present in a recipe that was tasted. Editing a draft or previewing never counts.
  - `contest_entry`: a tasting whose transaction id is `contest:<contestId>:<submissionId>` (reserved prefix; ordinary
    `confirmTasting` refuses it). Entering is separate from scoring.
- `contestResult(definition, submissionId)` scores an existing entry with the shared `ContestJudge` from its stored evaluation
  (taste = `scores.taste`, other axes one to one) and returns `null` if the dish was never entered.
- Contest rules are data: `data/contests/contests.json` (`contest.five_land`, rules `contest-five-land-0.1.0`; weights taste 40,
  visual 20, novelty 15, regional 20, cost 5; finalist >= 70, champion >= 85, otherwise encouragement; no tier blocks the story;
  retry allowed), loaded with `loadContestDefinitions`.
- Pass `() => kitchen.objectiveFacts()` as `objectiveFacts` to `StoryMapSession` / `StoryMapController`. The map already
  refuses to complete COOK/FIN events without the fact, applies rewards once, and does not mark an event done if saving fails.

## 3. Getting packs (`story-pantry.ts`, on `GameSessionStoryProgressPort`)

Uses only the existing commands, each on a trial copy that is saved before it counts:
- `port.buyPacks(catalogue, { ingredientId, quantity, transactionId })`: `BUY_INGREDIENTS` against offers generated from the
  numeric catalogue (price per pack = `costCoinsPerReference`, unlimited shop stock, only ingredients whose catalogue unlock event is completed; no vendor
  prices were invented, `buildStoryOffers` is the single place to replace with real vendor data). Same transaction id twice =
  one charge; locked / too expensive / failed save = nothing changes.
- `port.rescuePacks(catalogue, packsRequired(startingRecipe, catalogue))`: `BASIC_STOCK_RESTOCK`, once per game day, untradeable,
  only when the starter recipe is actually short, so a player with no money and no packs can still cook.

## 4. Still open

1. **Entry screens (Codex, `PlayableApp.tsx`):** open the kitchen from `onRequestObjective`, return to the map, the "end day"
   button, `gameDay={storyPort.gameDay}`, a pantry/shop screen (buy / rescue buttons), show the pack rule and shortages.
2. Real vendor data (names, hours, prices) to replace the catalogue-derived offers.

## 5. Operation flow for the shell

1. Story mode -> map (`StoryMapController`, `objectiveFacts={() => kitchen?.objectiveFacts()}`).
2. A cooking/contest event calls `onRequestObjective(event)` -> if `isStoryKitchenUnlocked(completed)` open the story kitchen
   (`StoryCookingSession.open`), else show `STORY_KITCHEN_NOTICE.locked`.
3. Edit with `kitchen.edit(...)`; taste with `kitchen.confirmTasting(newId)` (show `packStatus()` first); contest entries with
   `kitchen.submitContestEntry(contestId, newSubmissionId)` and the score from `contestResult(contests[contestId], id)`.
4. Back on the map the event can be played; the map completes it only if the fact exists and the save succeeded.
5. "End day": `storyPort.advanceDay(storyPort.gameDay)`.
