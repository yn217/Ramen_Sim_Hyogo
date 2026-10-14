# Cooking UI: decided specs (palette, HUD, zoom, reset, bowl panel, step tabs)

**2026-10-14改定：** [最新モックアップによる現行仕様](../game-design/cooking-mockup-2026-10-14.md)を優先。自由入力メモ廃止／具材はマウスドラッグのみ／調味料は使用回数／小春は上半身の料理案内ポーズ／器・具材は共通の斜め視点。以下の既存実装メモはそのまま完成仕様とみなさない。

Branch `claude/cooking-ui-spec2`. Screenshots (real browser, Playwright, 1920x1080 / 1600x900 / 1280x720, no page scroll):
`docs/ui-skin/screenshots/cooking-ui2/`. Tests: `tests/e2e/cooking-{palette,memo,hud,zoom,reset,bowl-panel,step-tabs}.e2e.ts`.

| # | Feature | Where | Notes |
| --- | --- | --- | --- |
| 2 | Category chips + 3x3 paging | `palette-view-model.ts`, `IngredientPalette.tsx`, `CategoryChips.tsx` | Classified by catalogue `category` only. Aroma oil chip is "準備中" and disabled (no cooking data). Soup/noodle cards edit the base, never a topping slot. |
| 3 | Free-form taste memo | removed | **No free-text player memo**. The recipe evaluation-derived cooking hint remains display-only. Old saves must be readable without recreating the memo field. |
| 4 | Mode HUD | `kitchen-hud-view-model.ts` | Free: "自由制作" / "食材無制限", no coin art, never a date or "0 G". Story variant reads `GameSession.gameDay` + `money` (+ calendar season); it is unit-tested and ready, Now wired: the story map opens the shared cooking screen (`PlayableApp` `openStoryKitchen`). Edits commit through the story port (never the free-cooking slot), tasting consumes packs once, and the nav "shop" button opens the pack / contest / end-day panel. |
| 5 | Zoom | `BowlZoomModal.tsx` | 100/125/150 %, view-only. Reuses `PlatingCanvas` (no-op edit handlers, canvas `pointer-events: none`). `PlatingCanvas` does not resize its Pixi canvas when only the host element changes, so the modal remounts it with `key={zoomLevel}`; if Codex adds host-resize handling that `key` can go. |
| 6 | Reset to initial arrangement | `systems/cooking/prototype/initial-arrangement.ts` | Not auto-arrange: no scoring. Each unlocked topping returns to the recipe's own placement for that slot (same ingredient) or the add-order spiral; locked toppings untouched; one `setRecipe` = one Undo; confirm dialog first. Button disabled when nothing would move. |
| 7 | Bowl panel | `bowl-registry.ts`, `BowlSelectPanel.tsx` | BWL001-BWL010 with names/previews. Selectable only when `vesselId` maps to a vessel in `vessels.prototype.json` (today BWL001). Others: "画像調整中", disabled, recipe untouched. |
| 8 | Flat step tabs | `StepTabs.tsx` | One row, provisional flat SVG plates (selected/normal), labels レシピ/調理/盛り付け/試食, arrows/Home/End. Swap art by editing `STEP_TAB_IMAGE`. **Provisional, not approved as final.** |

## Hand-off to Codex (Pixi / images)

- Per-bowl render support: add the bowl's `vesselId` to `BOWL_REGISTRY` and a vessel (mask, liquid surface) to `data/dishes/vessels.prototype.json`; the panel enables it automatically. Pixi must pick the base/rim/mask layers from `recipe.vesselId` (today `PlatingCanvas` always draws `bwl001/bowl-oblique-v6.png`).
- Bowl change Undo/Redo and save/restore already work through `setRecipe` (vesselId is part of the recipe).
- The enlarged canvas clips the bowl's left/right edges at some sizes (bowl art wider than the square canvas); that is the Pixi fit in PR #30's area (`PlatingCanvas.tsx`, `plating-canvas-geometry.ts`), which this branch does not touch.
- Flat tab art, bowl previews at the oblique angle for BWL002-BWL010 (panel currently shows their top-down `*-base.png`), aroma-oil category data.

## Assets that still differ from the mockup

Remade as provisional, code-drawn or script-generated art (none approved as final): step tab plates, parchment panel / plate / dark pill frames (`assets/ui-parts/frames/`, `scripts/generate_mockup_frames.py`), category chips (flat CSS pills), top nav (dark pill bar with text buttons; icons are emoji glyphs), money / free-cooking plate, zoom and bowl-select modal frames.

Also remade (CSS / inline SVG in `MockControls.tsx`): round preview buttons, taste / save / sale buttons, status gauges (flat bars).

Ingredient cards (`MockIngredientCard`) and the 12 slot tiles are now flat CSS-drawn too. The cooking screen no longer uses the old skin frame/button sprites; what remains as bitmap art is the background, Koharu's portrait, the ingredient photos and the bowl images. All remade UI art is provisional and not approved as final.

## 2026-10-14 pending implementation

- **Claude / UI:** remove any remaining grams/ml edit fields (keep internal units); add count-based seasoning control with versioned dose mapping; remove any nudge pad or keyboard position-move binding; change Koharu to a correctly posed and cropped half-body image once available.
- **Codex / assets & Pixi:** align all cooking bowl/broth/noodle/topping sprites to one shared oblique camera, start from an approved-looking composite reference and then split it into registered parts; retain overhead images as legacy references; avoid excess broth covering bowl interior.
- Do not mark PNG/SVG mocks `approved` without visual, interaction and licensing review.
