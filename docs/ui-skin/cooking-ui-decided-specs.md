# Cooking UI: decided specs (palette, taste memo, HUD, zoom, reset, bowl panel, step tabs)

Branch `claude/cooking-ui-spec2`. Screenshots (real browser, Playwright, 1920x1080 / 1600x900 / 1280x720, no page scroll):
`docs/ui-skin/screenshots/cooking-ui2/`. Tests: `tests/e2e/cooking-{palette,memo,hud,zoom,reset,bowl-panel,step-tabs}.e2e.ts`.

| # | Feature | Where | Notes |
| --- | --- | --- | --- |
| 2 | Category chips + 3x3 paging | `palette-view-model.ts`, `IngredientPalette.tsx`, `CategoryChips.tsx` | Classified by catalogue `category` only. Aroma oil chip is "準備中" and disabled (no cooking data). Soup/noodle cards edit the base, never a topping slot. |
| 3 | Taste memo | `taste-memo-view-model.ts`, `PlayableApp.tsx`, `session-state.ts` (`recipeMemos`) | Auto comment = existing `createTasteFeedback` hint key + score trend vs the previous tasting. Player memo <= 300 chars, per recipe id, stored in the cooking snapshot, written by the Save button, never touches revision/undo/score. Old saves have no `recipeMemos` (empty). Corrupt memo => `invalid_recipe_memo` on load. Story and free cooking use separate snapshots/slots, so memos are separate. |
| 4 | Mode HUD | `kitchen-hud-view-model.ts` | Free: "自由制作" / "食材無制限", no coin art, never a date or "0 G". Story variant reads `GameSession.gameDay` + `money` (+ calendar season); it is unit-tested and ready, but the cooking screen is only entered from free cooking today (the story kitchen is still `StoryKitchenPanel`). Wiring = pass `{ kind: "story", ... }` as `hudSource`. |
| 5 | Zoom | `BowlZoomModal.tsx` | 100/125/150 %, view-only. Reuses `PlatingCanvas` (no-op edit handlers, canvas `pointer-events: none`). `PlatingCanvas` does not resize its Pixi canvas when only the host element changes, so the modal remounts it with `key={zoomLevel}`; if Codex adds host-resize handling that `key` can go. |
| 6 | Reset to initial arrangement | `systems/cooking/prototype/initial-arrangement.ts` | Not auto-arrange: no scoring. Each unlocked topping returns to the recipe's own placement for that slot (same ingredient) or the add-order spiral; locked toppings untouched; one `setRecipe` = one Undo; confirm dialog first. Button disabled when nothing would move. |
| 7 | Bowl panel | `bowl-registry.ts`, `BowlSelectPanel.tsx` | BWL001-BWL010 with names/previews. Selectable only when `vesselId` maps to a vessel in `vessels.prototype.json` (today BWL001). Others: "画像調整中", disabled, recipe untouched. |
| 8 | Flat step tabs | `StepTabs.tsx` | One row, provisional flat SVG plates (selected/normal), labels レシピ/調理/盛り付け/試食, arrows/Home/End. Swap art by editing `STEP_TAB_IMAGE`. **Provisional, not approved as final.** |

## Hand-off to Codex (Pixi / images)

- Per-bowl render support: add the bowl's `vesselId` to `BOWL_REGISTRY` and a vessel (mask, liquid surface) to `data/dishes/vessels.prototype.json`; the panel enables it automatically. Pixi must pick the base/rim/mask layers from `recipe.vesselId` (today `PlatingCanvas` always draws `bwl001/bowl-oblique-v6.png`).
- Bowl change Undo/Redo and save/restore already work through `setRecipe` (vesselId is part of the recipe).
- The enlarged canvas clips the bowl's left/right edges at some sizes (bowl art wider than the square canvas); that is the Pixi fit in PR #30's area (`PlatingCanvas.tsx`, `plating-canvas-geometry.ts`), which this branch does not touch.
- Flat tab art, bowl previews at the oblique angle for BWL002-BWL010 (panel currently shows their top-down `*-base.png`), aroma-oil category data.

## Assets that still differ from the mockup (to be re-made)

These are drawn from existing provisional skin parts, not from the mockup; code only references them by part id, so re-made art drops in through `data/ui-skin/skin.json` without UI changes.

- Step tabs: now provisional flat SVG plates (`assets/ui-parts/step-tabs-flat/`, from `scripts/generate_flat_step_tabs.py`, not approved); the glyphs are placeholders, final art swaps via `STEP_TAB_IMAGE` in `StepTabs.tsx`.
- Panels / frames: remade as provisional generated SVG 9-slice frames in the mockup's style (`assets/ui-parts/frames/`, `scripts/generate_mockup_frames.py`, class `MockFrame`): parchment panel (palette, right panel, speech bubble), parchment plate (date/title/sign), dark pill (money / free-cooking label). Not approved as final. Category-chip frames still use the old skin.
- Category chips / pager buttons / zoom, bowl-change, reset buttons (`button.preview`): stand-in art.
- Top nav (`tab.topMenu`) and money plate (`ui005`): not the mockup's.
- Modal frames (bowl zoom, bowl select) are plain CSS parchment boxes with no art.
