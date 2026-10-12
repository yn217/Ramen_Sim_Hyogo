# UI skin system (UI001–UI022 → React components)

Branch `claude/ui-skin-system`. Every visual is an image part sliced from the registered sheets; text is React (JA/EN).
No asset is approved by this work (all UI001–UI022 manifest entries remain `draft`).

## Launch the preview
```bash
npx vite --port 5197
# http://localhost:5197/ui-preview.html                    cooking screen (mockup composition)
# http://localhost:5197/ui-preview.html?screen=title       title / two equal mode cards
# add &lang=en for English, &save=1 for the "has save" title state
node tools/ui-skin/shoot.mjs   # screenshots -> docs/ui-skin/screenshots (1280x720, 1920x1080, ja/en)
```
Reference mockup: `docs/ui-skin/reference/original-mockup-1672x941.png`.

## Pipeline
`tools/ui-skin/slice_sheets.py` (sheet → `assets/ui-parts/**`, `data/ui-skin/parts.json`) → `tools/ui-skin/build_skin.py`
(roles, 9-slice insets, label rects, gauge splits → `data/ui-skin/skin.json`). Runtime: `src/ui/skin/skin-data.ts`
(`getRole`, `partUrl`, `statePart`), primitives `SpriteButton` (normal/hover/pressed/disabled/selected) and `NineSliceFrame`
(CSS `border-image … fill`; never stretches a whole image). Missing image → labelled placeholder (`data-missing-part`).
Scale: design space 1920×1080, CSS `--u = min(100vw/1920, 100vh/1080)`; define `--u` on `:root` (see `preview/cooking-preview.css`).

## Components
cooking: `IngredientCard`, `ToppingSlotGrid12` (exactly 12), `CookingTabs`, `TechniqueButton` (single press), `ActionBar`, `TastingResultPanel`.
title: `TitleScreen`, `ModeCard` (story / ramen-making, equal size), `DialogFrame`, `ConfirmDialog`, `SettingsDialog`.
hud: `Hud`, `StatusGauge`, `DialogueBox`, `Tooltip`, `TopMenuTabs` (icon tab art + React text label underneath). Composition example: `preview/CookingScreenPreview.tsx`.

## Missing / insufficient art (not invented)
Title logo; mode-card illustrations; "ラーメン開発" sign (name plate + React text used); category chips (すべて/タレ/香味油/麺/具材);
dialogue choice-button frame; UI021 medal contents and bowl (baked fake checkerboard); label art on UI006 tabs; technique-specific
button art; UI012 (`RegionInfoPanel`) and UI018 (`EventBanner`) are wired in `src/ui/skin/map/FixedPanels.tsx` (preview: `?screen=map`). Journal (JournalService, locked entries masked): `?screen=journal`. Quest log (QuestService over the 36 story events, locked text hidden): `?screen=quests`. Dialogue/story composition: `?screen=story` (DialogueBox accepts `height`). The original chat-generated title/cooking UI sheets are not on GitHub — originals needed.
Koharu portrait (`assets/characters/portraits/ch001`) is only in Codex's working tree; the preview draws nothing if absent.
Ingredient names in the preview are guessed from the art (ING004–005, 012+ unnamed) — preview copy only.

## Integrating into `PlayableApp.tsx` (Codex)
Import components from `src/ui/skin/**`; feed them view-models (no domain imports inside). Keep the Pixi canvas in the centre box;
overlays use `pointer-events: none` except their controls. Technique/taste buttons call the existing single-press commands.

## Mapping onto Codex's `src/ui/cooking/CookingScreenParts.tsx` (class-based, no skin art)
Same names exist in both; the skin versions are image-backed. Suggested swap, component by component (props differ — adapt in the caller):

| Codex part | Skin replacement |
| --- | --- |
| `TopGameNav` | `hud/TopMenuTabs` (+ `hud/Hud` for date/money plates) |
| `CookingStepTabs`, `GameTab` | `cooking/CookingTabs` |
| `IngredientCard`, `IngredientPalettePanel` | `cooking/IngredientCard` inside `NineSliceFrame role="window.dialogue"` |
| `StatBar` / `TasteStatList` | `hud/StatusGauge` |
| `UsedIngredientGrid` | `cooking/ToppingSlotGrid12` (exactly 12) |
| `TasteButton`, `SaveButton`, `RegisterForSaleButton`, `PrimaryActionBar` | `cooking/ActionBar` / `SpriteButton role="button.action"` |
| `AutoPlatingButton`, `ResetPlatingButton` | `SpriteButton role="button.preview"` (`sparkle`, `refresh`) |
| `DialogueBubble`, `CharacterPanel` | `hud/DialogueBox` |
| `DecorativePanelFrame`, `RecipeSummaryPanel`, `BowlInfoPanel`, `FlavorMemoPanel` | `NineSliceFrame` (`window.dialogue` / `window.namePlate`) |
| `RamenPreviewStage` | keep (Pixi canvas, Codex-owned) |
Reference composition: `src/ui/skin/preview/CookingScreenPreview.tsx`. Swapping is intentionally left to Codex to avoid conflicts in `PlayableApp.tsx`.

## Stand-ins (explicitly provisional, `data-standin` attribute)
- `cooking/CategoryChips` (`data-standin="category-chip"`): UI002 name-plate 9-slice + React text; replace with the real chip art.
- `DialogueBox` choices (`data-standin="choice-frame"`): UI002 name-plate 9-slice + React text; replace with the real choice-button frame.
- Title logo / "ラーメン開発" sign: name-plate + React text. Mode-card art: "art coming soon" placeholder. All swap in via `logoPartId` / `*CardArtPartId` when originals exist.

## Five-province story map (`?screen=fivemap`)
Files: `src/ui/screens/five-region-map-view-model.ts` (pure projection, tested), `src/ui/skin/map/FiveRegionMap.tsx` (MAP002 polygons as clickable SVG + UI013 markers, `pointer-events:none` overlays),
`src/ui/skin/map/FiveRegionMapScreen.tsx` (harbour background, Koharu comment left, map centre, UI012 region panel + event list right, shared nav top). Parts: `assets/ui-parts/ui013/` (sliced markers), `data/ui-skin/markers.json`.
Rules kept: all five regions selectable in any order (no soft-lock); visit goes through `ExplorationService.visit` (idempotent by visit id); locked event/ingredient text is masked; the sea is not clickable.
Dialogue: pressing the event button plays its dialogue through `DialogueRunner` in `StoryDialogueOverlay` (skin `DialogueBox`); the event is recorded only when the conversation reaches its end, closing early leaves it unplayed. Progress: `src/ui/screens/story-map-session.ts` (ExplorationService visits + EventEngine completion, idempotent, persisted to a story-only localStorage key `ramen-sim.story-map.v1`, corrupt saves fall back to fresh). Not yet wired: the game-wide SavePort / Codex app shell, region scenery art for UI012's left window; per-region seasonal ingredients (MAP02 data). Browser test: `tests/e2e/visual-skin.e2e.ts` ("five-region map").
Launch: `npx vite --port 5197` then `http://localhost:5197/ui-preview.html?screen=fivemap` (`&lang=en`).


Story map integration (port, save rules, seasons, commands): see `docs/ui-skin/story-map-integration.md`. Journey tests: `tests/e2e/story-map.e2e.ts`; screenshots: `docs/ui-skin/screenshots/story-journey/`.
