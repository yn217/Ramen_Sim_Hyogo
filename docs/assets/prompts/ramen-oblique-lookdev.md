# CMP001 — 斜め視点ラーメン完成見本（look-dev）

**Status:** draft; visual reference only. Not an approved distributable asset and not used as a runtime texture.

## Prompt

Recreate the provided indigo-and-cream ceramic bowl as one isolated, complete ramen-bowl look-development composite on true transparent RGBA. Use a consistent elevated three-quarter oblique camera. Fill only the lower recessed basin with a modest amount of clear golden chicken broth, inset from the inner opening so the cream inner wall remains visible. Add a compact nest of fine yellow noodles, partly immersed at the center, and a small scallion garnish. The near/front bowl rim must overlap the lower edge of the food. Keep the full bowl uncropped. No table, background, character, hands, typography, UI, or unrelated toppings. This is a prototype visual target only, not approved production art.

## Inputs

- BWL015: `assets/food/bowls/bwl001/bowl-oblique-v6.png`
- BRO009: `assets/food/broths/bro001-oblique-v5.png`
- NDL006: `assets/food/noodles/ndl001-oblique-v5.png`
- The 2026-10-14 ramen-development mockup supplied in the conversation (art-direction reference; original image is not asserted to be in the repository).

## Limitations

- CMP001 is a flattened composite; its component layers cannot be recovered precisely from this image.
- Rebuild/register the individual bowl, liquid, noodles, topping and occlusion layers independently before runtime use.
- Confirm visual alignment in Pixi and confirm rights before any distribution. Keep `releaseAllowed: false` until reviewed.

---

# CMP002 — BWL017基準・斜め視点ラーメン完成見本 v2（look-dev）

**Status:** draft; visual reference only. Not an approved distributable asset and not used as a runtime texture.

## Prompt

Use Image 1 as the authoritative BWL017 empty bowl silhouette, pattern, framing and three-quarter oblique camera. Image 2 is only a reference for food volume and layer depth from an older different bowl. Preserve the wide shallow 1.55:1 bowl unchanged. Add a modest amount of clear golden chicken broth fully inside the recessed basin and inset from the inner rim, leaving a visible cream inner-wall band. Add one compact small nest of thin fine noodles at center, partly immersed, and only a small pinch of green scallion. Let the near blue rim overlap the near food edge. Preserve true transparency outside the bowl. No other toppings, utensils, table, backdrop, UI, lettering, character, props or watermark.

## Inputs

- BWL017: `assets/food/bowls/bwl001/bowl-oblique-v7.png` (shape/camera authority)
- CMP001: `assets/food/lookdev/ramen-oblique-sample-20261014-v1.png` (food volume/depth reference only)

## Limitations

- CMP002 is a flattened look-development target; its component layers cannot be recovered precisely from this image.
- The generated composite may not preserve source pixels exactly. It must not be used as a runtime dish texture.
- Rebuild/register bowl, liquid, noodles, scallion and occlusion layers independently. Confirm alignment in Pixi and confirm rights before any distribution; keep `releaseAllowed: false`.
