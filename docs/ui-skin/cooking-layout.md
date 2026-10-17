> **2026-10-14更新：** このページはPR #31時点の**実装経緯**を記録した履歴資料であり、現在の仕様の正本ではありません。[最新料理モックアップ仕様](../game-design/cooking-mockup-2026-10-14.md) を参照。特に立ち絵の棒立ち→調理案内ポーズ、g/mlの入力→調味料回数、位置調整UI撤去、真上視点→共通斜め視点を優先します。

# Cooking screen: mockup layout in the real game

Reference (design master): the mockup supplied with the task (1672x941). Implementation: `src/ui/cooking/PlayableApp.tsx`,
`CookingScreenParts.tsx`, `kitchen-stage.css` (the single layout definition).

Run: `npm run dev`, open `/`, choose the free-cooking mode card. Screenshots: `docs/ui-skin/screenshots/cooking-layout/`
(`before-*`, `after-*`, `after-played-1920x1080.png`), produced by `tests/e2e/cooking-layout.e2e.ts`
(`LAYOUT_SHOT=before|after PW_PORT=5197 npx playwright test tests/e2e/cooking-layout.e2e.ts`).

## 1. Why the old screen differed from the mockup (investigation of the code before the change)

1. **DOM / grid.** `.kitchen-screen > header.topbar, GameTopNav, CookingStepTabs, .kitchen-layout`. `.kitchen-layout` was a 4-column
   grid (character | palette | dish | controls) whose cells were *flowing blocks*: the dish column contained the bowl **and**
   the broth/noodle editors, notes and hints, so it grew taller than the viewport.
2. **CSS conflicts.** `.kitchen-layout`, `.control-column`, `.dish-column`, `.character-panel` were each defined three to four times
   in `playable-app.css` (lines ~96, ~321, ~431, plus five `@media` blocks), with `display: contents` on `.control-column`,
   re-grid-ing it later and `!important` row/column resets. Later blocks only patched earlier ones.
3. **Structure vs the preview.** `CookingScreenPreview` is a fixed 1920x1080 stage; the game used page-flow layout with
   `min-height: 100vh`, so nothing was tied to the design canvas.
4. **Unused skin parts.** The step tabs overlaid text on the medallion art (label sat on the icon); `CookingTabs` (label under
   the medallion) was not used; gauges were plain CSS bars instead of `StatusGauge`; actions were CSS buttons instead of the
   `button.action` sprites; the preview buttons were text buttons instead of `button.preview` sprites.
5. **Giant parchment panel.** `.dish-column` was a `GamePanelFrame` (window.dialogue 9-slice) wrapping the bowl, hints, editors
   and notes, hiding the harbour behind one opaque sheet.
6. **Page scroll.** `.kitchen-screen { min-height: 100vh }` + the tall dish column + `position: sticky` panels.
7. **Small art.** The palette was a 2-column grid inside a 215px column, so cards were ~100px wide; Koharu was a `100% x 100%`
   `object-fit: cover` image in a 170px column; fonts were 9-12px absolute sizes.

## 2. What changed

- One stage: `.ks-stage` = 1920x1080 design canvas scaled by `--u`, centred over the harbour background; main layout is a CSS
  Grid with named areas (no absolute coordinates, no z-index stacking). The page cannot scroll.

  ```
  util     date    nav      nav
  portrait sign    tabs     tabs
  portrait palette bowl     right
  portrait palette bowlbar  actions
  ```
- Koharu: a large portrait in her own column (legs clipped by the stage), the speech bubble under her.
- Palette: its own parchment window, 3 columns of `IngredientCard` (real stock/names/images from the game state).
- Bowl: the existing `PlatingCanvas` (PixiJS) directly on the background; no panel. Preview buttons are `button.preview` sprites
  (auto-arrange is wired; bowl change / reset / zoom are disabled with "coming soon" labels); undo/redo sit next to them.
- Right window: recipe select + slot counter, six `StatusGauge` rows from the live evaluation, cost, the 12 slots, selected-slot tools
  (quantity, nudge, technique, remove), bowl / broth / noodle editors, notice, tasting history. It scrolls **inside itself**; the
  four step tabs (`CookingTabs`) scroll it to recipe / tasting / plating / cooking sections.
- Actions (`button.action` sprites): taste, save, list-for-sale (disabled, labelled as coming soon).
- Removed the old kitchen rules from `playable-app.css` (516 -> 163 lines; title/story/settings rules untouched) and the unused
  `CookingStepTabs`, `GameTab` and workbench wrappers.

## 3. Mockup vs real screen (1920x1080)

| Area | Mockup | Now | Difference |
| --- | --- | --- | --- |
| Top left | date plate "春12日目" | name plate "ラーメン制作" | free mode has no calendar; no invented date |
| Top right | nav tabs + money | nav tabs + money plate | match; money shows "—" (no free-mode wallet) |
| Sign + tabs | wooden sign, flat labelled tabs | name-plate sign (React text), icon tabs with label below | tab art is the medallion set (UI006), not flat plates |
| Koharu | large, left, bubble under | large, left, bubble under | pose is the standing portrait (no spoon/expression variant) |
| Palette | 5 category chips, 3x3 cards, pager | 2 category buttons, one row of 3 cards, no pager | the game only has 3 toppings; chips/pager art missing |
| Bowl | large, central, arrows + zoom | large, central, round preview buttons | no bowl-swap / zoom behaviour yet |
| Right panel | name, 5 gauges, 12 slots, bowl, memo | name select, 6 gauges, 12 slots, tools, editors | no memo text; editors are below the fold (scroll) |
| Actions | taste / save / sale | same, sale disabled | |

## 4. Not matching yet

- Category chips (すべて/タレ/香味油/麺/具材) and palette pager: stand-in art only, and the real catalogue has too few items.
- Date plate and money: free cooking has neither; story mode would supply them.
- Flat tab plates, memo field, bowl swap and zoom: no art / behaviour.
- The right window needs inner scrolling to reach the broth/noodle editors (they are step content, not part of the mockup).
