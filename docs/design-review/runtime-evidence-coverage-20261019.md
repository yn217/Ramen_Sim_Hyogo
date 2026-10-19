# Runtime visual evidence coverage (2026-10-19)

This inventory separates screenshots captured from the playable browser route from preview-only skin pages. A file existing in a screenshot directory is not, by itself, evidence of a production route.

| Area | Evidence | Classification | Current confidence | Remaining check |
|---|---|---|---|---|
| Title / mode selection | [`title-settled-1600x900.png`](screenshots/title-runtime/title-settled-1600x900.png), `docs/ui-skin/screenshots/screenshots/title-*.png` | playable browser capture + skin preview reference | runtime capture verified | add 1280×720 / 1920×1080 if needed for final comparison |
| Free Cooking layout | `docs/ui-skin/screenshots/integration/free-start-*`, `docs/ui-skin/screenshots/cooking-layout/*` | browser integration/E2E evidence | verified for listed test paths | refresh 1280/1600/1920 after final visual changes |
| BWL004 + NSC014 | `docs/design-review/screenshots/bwl004-review/bwl004-nsc014-1600x900.png` | DEV-only runtime review | verified | normal resolver adoption remains pending review |
| BWL017 + NSC013 | [`nsc013-runtime-audit-1600x900.png`](../ui-skin/screenshots/cooking-layout/nsc013-runtime-audit-1600x900.png), [`nsc013/tasting-result-1600x900.png`](screenshots/ns013/tasting-result-1600x900.png) | runtime review evidence | review evidence exists | recheck against current branch at 1280×720 and 1920×1080 before any resolver promotion |
| Free Cooking settled responsive check | [`free-cooking-settled-1280x720.png`](screenshots/cooking-runtime/free-cooking-settled-1280x720.png), [`free-cooking-settled-1600x900.png`](screenshots/save-runtime/free-cooking-settled-1600x900.png) | playable browser capture | 1280×720 and 1600×900 verified | compare 1920×1080 after final art/layout changes |
| Bowl selector | [`bowl-selector-1600x900.png`](screenshots/cooking-runtime/bowl-selector-1600x900.png) | playable browser capture | runtime verified | select each supported bowl and compare its integrated noodle/soup/foreground contract |
| Bowl switch representative shapes | [`bowl-白磁ラーメン鉢-1600x900.png`](screenshots/cooking-runtime/bowl-白磁ラーメン鉢-1600x900.png), [`bowl-フレンチ風浅皿-1600x900.png`](screenshots/cooking-runtime/bowl-フレンチ風浅皿-1600x900.png) | playable browser capture; `data-dish-assets-loaded=true` | two shapes verified; tsukemen remains disabled as image-adjusting | finish and verify the disabled tsukemen asset contract |
| BWL007 hero draft | [`bwl007-tsukemen-set-hero-draft-v1.png`](food-heroes/bwl007-tsukemen-set-hero-draft-v1.png) | generated concept reference, not runtime | draft only | match to registered BWL007 base/rim/masks, split surfaces, then request visual/rights review |
| Shop / daily results | [`shop-preview-1280x720-ja.png`](screenshots/shop-runtime/shop-preview-1280x720-ja.png); `button[data-id="shop"]` is disabled in Free Cooking | preview-only runtime + playable route inspection | preview data flow verified; product route not reachable | resolve inventory/session ownership, implement/enable a product route, then compare against the shop target mockup |
| Cooking step | [`cook-step-1600x900.png`](screenshots/cooking-runtime/cook-step-1600x900.png) | playable browser capture | step tab reachable; technique interaction panel not visually verified | verify single-press technique flow and prepared-state feedback |
| Tasting result | `docs/design-review/screenshots/tasting-runtime/tasting-result-final-1600x900.png` | real browser result state | verified | capture 1280×720 and 1920×1080 without overwriting existing user files |
| SSS reaction draft | `docs/design-review/screenshots/s-rank-transparent-draft-1600x900.png` | DEV-only review fixture | verified asset load; not production | replace layout rough and complete rights review |
| Story map | [`story-map-1600x900.png`](screenshots/story-runtime/story-map-1600x900.png), [`hyogo-map-reference-selected-v2-settled-1920x1080.png`](screenshots/map-reference/hyogo-map-reference-selected-v2-settled-1920x1080.png) | playable browser capture with dialogue panel + DEV/reference preview | selected map reference verified; production route still separate | capture a fully dismissed dialogue state if the final comparison requires it |
| Story dialogue / kitchen | `docs/ui-skin/screenshots/story-journey/*`, `docs/ui-skin/screenshots/integration/story-kitchen-*` | mixed preview and integration evidence | route-specific | classify each capture by command and URL before approval |
| Shop / daily results | [`shop-preview-1280x720-ja.png`](screenshots/shop-runtime/shop-preview-1280x720-ja.png), existing `visual-shop`/`shop-day` E2E artifacts | preview-only runtime + integration evidence | partial | save a dedicated 1600×900 product-route screenshot after integration and compare against target |
| Settings / save dialogs | [`settings-1600x900.png`](screenshots/settings-runtime/settings-1600x900.png), [`save-notice-1600x900.png`](screenshots/save-runtime/save-notice-1600x900.png), [`free-cooking-settled-1600x900.png`](screenshots/save-runtime/free-cooking-settled-1600x900.png) plus existing E2E assertions | playable browser capture + interaction evidence | settings runtime verified; save persistence verified by E2E; save notice visual timing remains partial | capture a stable save confirmation state if the UI exposes one |

## Rules

- `ui-preview.html` and skin previews are design evidence, not proof that the playable route reaches the screen.
- DEV-only query fixtures (`mapRef`, `reviewComposite`, `reviewRank`, `sRankFx`) are never production approval.
- Existing modified or untracked screenshots are not overwritten during follow-up capture.
- Draft generated character art remains separate from approved runtime assets.
