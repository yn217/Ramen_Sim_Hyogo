# Story map: integration guide for the game shell

Status: the five-province story map is playable in the browser (`/ui-preview.html?screen=fivemap`). It is **not** wired into `PlayableApp.tsx` (Codex-owned). This note says exactly what to hand it.

## Mount

```tsx
import { StoryMapController } from "src/ui/skin/map/StoryMapController";

<StoryMapController
  port={storyPort}          // StoryProgressPort over the game's own story save (see below)
  lang="ja"                 // "ja" | "en"
  gameDay={state.gameDay}
  money={state.money}
  backgroundSrc={...}       // optional art URLs
  portraitSrc={...}
  onChange={(story) => ...} // optional: every SAVED change, to mirror into the game state
  onSaveError={(reason) => ...}
  onTopMenu={(id) => ...}   // map | cooking | shop | festival
  objectiveFacts={{ completedRecipeExperiments, completedContestEntries }} // results the game holds (see below)
  onRequestObjective={(event) => ...}  // route to the kitchen / contest screen
/>
```

The controller reads repository data itself (events, regions, dialogues, characters, provisional seasons, ingredient catalog ids); the shell passes no content data.

## One source of truth: `StoryProgressPort`

```ts
interface StoryProgressPort {
  load(): { status: "empty" } | { status: "ok"; state: StoryProgress } | { status: "corrupt"; reason: string };
  save(state: StoryProgress): { ok: true } | { ok: false; reason: string };
  quarantine?(): void; // keep a copy of unreadable data; called only after the player chose "Start fresh"
}
type StoryProgress = EventState; // completedEventIds, unlocked ingredients/techniques, flags, money, occurrenceHistory, visitedRegions, unlock days
```

Implement it over the game's save (GameSession / SavePort story slot). `createLocalStoragePort` in `src/ui/screens/story-map-session.ts` is only the standalone/demo adapter; the shell must **not** run it next to its own save (that would create two sources of truth).

Rules the session enforces:
- A command (visit region, complete event) is applied **only if `save` succeeds**; otherwise it is rolled back, `onSaveError` fires, and the screen shows a notice. Memory and storage never disagree.
- `load()` returning `corrupt` blocks every command and shows a dialog. The data is never overwritten silently; "Start fresh" calls `quarantine()` first, then saves an empty story.
- The saved blob contains story fields only: no ramen-making (free cooking) data, and no map geometry, selection or scroll state.
- If the game changes the story state elsewhere (e.g. loads another slot), call `session.adopt(state)` (or remount with a new `port`).

## Commands and idempotency
- Visit: `ExplorationService.visit`, visit id `visit:<regionId>` (a second press is `already_applied`).
- Event: `EventEngine.complete(event, "once", { completedDialogues: [event.dialogueId] })`, recorded **only when the conversation reaches its end**. Closing the dialogue early leaves the event unplayed; replaying is allowed.
- Prologue (`chapter === "prologue"`): the next available prologue event plays automatically; "read later" skips it for this visit without completing it.
- Free order: all five regions are selectable at any time; only text/ingredient names are masked until earned.

## Events that need cooking or a contest
6 of the 36 events (COOK001-005: `recipe_experiment`, FIN002: `contest_entry`) cannot be completed by their dialogue alone. The map marks them (tag + button "料理で挑戦" / "大会へ"), and pressing the button calls `onRequestObjective(event)` (plus an on-screen hint) instead of playing a dialogue that would record nothing. Once the game reports the fact in `objectiveFacts` (technique id for a recipe experiment, `contest.five_land` for the contest), the same button plays the event's dialogue and `EventEngine` commits it. The map never invents these facts; the cooking / contest systems own them.

## Seasonal events (SEA001-005)
`repeat.mode = "seasonal"` events are listed and playable only while their season runs (`season: "any"` always). Completion is recorded per occurrence: the `{year}` in `occurrenceKey` is resolved from the game day (provisional calendar: 30 days per season, 120 per year), so a previous year's participation never blocks the next one; replaying the same occurrence is `already_applied`. Off-season events are not listed and `playEvent` returns `not_in_season`. This depends on the provisional calendar in `data/map/region-seasonal-ingredients.json`; replace it when `GameCalendar` models seasons.

## MAP02 provisional seasonal ingredients (`data/map/region-seasonal-ingredients.json`)
Display information only: a season never unlocks an ingredient, never removes owned stock, and carries no flavor/price numbers. Cooking use stays limited to ingredients with a numeric catalog entry (`data/ingredients/catalog.prototype.json`); the map flags the others as not cookable. The calendar (30 days per season, spring first) is provisional and lives in the same file; `GameCalendar` does not model seasons yet.

## Not done / needs the owner
- Wiring into `PlayableApp.tsx` and the real save slot (Codex).
- Region scenery now uses the registered BG006/007/009/010/011 drafts via `data/map/region-scenery.json` (no asset is approved). Still missing: title logo and mode-card art (originals not delivered).
- Seasonal values are pre-balance placeholders; new ingredients need numeric catalog entries before they can be cooked.

## Reward notice and "back"

- After an event commits, the controller shows a `[data-role=story.reward]` notice built from `describeStoryRewards(before, after)` (newly unlocked ingredients/techniques and the money change, computed from the states, not from the event definition). Money is only reported: the shell owns real money and must credit `moneyDelta` idempotently from `onChange`.
- `onBack` is called when the player presses "back" on the region panel; the shell decides where that goes (title / mode select).

## Plugging into the game's own save

`createHostSlotPort({ read, write, quarantine? })` turns the game's save slot into a `StoryProgressPort`. The slot value is `{ schemaVersion, state }` (validated like the localStorage port); a throwing `read` counts as corrupt, a throwing `write` rolls the command back and raises `onSaveError`. Free-cooking data must stay in its own slot.

## Result hand-off (shell side)

`story-objective-adapter.ts`: `recordContestResult` / `recordTechniqueUse` turn real cooking/contest results into `objectiveFacts`. Money is not handled here: the story wallet is the GameSession's `inventory.money`, committed atomically with story progress (`GameSession.commitStoryProgress`, PR #25), so there is no second money ledger to reconcile.
