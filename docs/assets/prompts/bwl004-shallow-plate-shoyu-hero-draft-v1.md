# BWL004 shallow plate shoyu hero — draft v1

- **Asset:** review-only complete-dish reference for BWL004 / `vessel.french_soup_plate`
- **Status:** `draft` / unapproved / rights review pending / not integrated
- **Purpose:** establish the complete visual before separating vessel back, noodle+soup composite, independent toppings, and vessel front.
- **Output:** 1448×1086 PNG, opaque background
- **Reference rule:** the image is a food-design reference, not a game screenshot and must not be used as a baked UI background.

## Prompt

```text
Use case: stylized-concept
Asset type: game food hero reference, draft only
Primary request: A premium Japanese ramen bowl hero image for the Hyogo ramen game, built as one complete visible dish before any asset separation. Use a shallow wide French-style ceramic soup plate with a warm ivory glaze and a restrained blue rim. Fill it with clear amber shoyu broth and fine straight noodles that form a naturally hand-arranged flowing bundle: mostly parallel strands but with subtle organic variation, visible overlap, and realistic contact with the broth; never a perfectly uniform comb. Add three tender seared chashu slices, a halved ajitama egg with glossy orange yolk, bamboo shoots, finely sliced scallions, and one crisp nori sheet. Oblique three-quarter camera from slightly above, full vessel visible, bowl centered, generous clean margins around the dish, restaurant-quality food photography blended with polished Japanese anime game concept art. Warm wood tabletop, soft directional window light, delicate steam, appetizing gloss and depth.
Scene/backdrop: simple warm wooden tabletop, softly blurred, no restaurant signage.
Composition/framing: 4:3 landscape food hero, shallow plate fully visible, no cropping, no UI.
Lighting/mood: warm appetizing afternoon light, controlled highlights, natural shadows under toppings.
Color palette: amber broth, ivory ceramic, muted blue rim, red-brown chashu, green scallions, deep green nori.
Materials/textures: translucent broth, wet noodles, glossy egg, fibrous bamboo shoots, ceramic glaze.
Constraints: no characters, no text, no logos, no watermark, no decorative typography, no separate soup layer, no floating toppings, no impossible geometry, no perfectly parallel noodle grid. Draft/reference only; do not label approved.
```

## Next separation pass

1. Preserve the camera, liquid level, bowl rim, noodle/soup contact, and occlusion geometry.
2. Produce the vessel-back and vessel-front masks from this same hero.
3. Keep the noodles and broth as one `noodle_soup_composite` image; do not create independent soup and noodle layers.
4. Extract chashu, egg, bamboo shoots, scallions, and nori as independent topping candidates only after the complete-dish review.
5. Register any resulting candidate in `data/assets/asset-manifest.json` as `draft` with `releaseAllowed=false` until visual and rights review.

## Generation record

- Built-in image generation tool, generated 2026-10-20.
- Generated source is retained under the Codex generated-images directory; this repository copy is the review artifact.
- No seed was exposed by the generation tool.
- No production resolver or runtime asset was changed.
