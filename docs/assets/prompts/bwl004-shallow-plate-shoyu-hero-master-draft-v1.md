# BWL004 shoyu hero master draft v1

- Asset ID: `HERO-BWL004-BRO001-NDL015-V1`
- Vessel: `BWL004` / `vessel.french_soup_plate`
- Soup: `BRO001` shoyu
- Noodle: `NDL015` thin noodle
- Status: draft / reference only / not runtime-integrated
- Source vessel reference: `assets/food/bowls/bwl004/bwl004-oblique-v2.png`
- Output: `docs/design-review/food-heroes/bwl004-shallow-plate-shoyu-hero-master-draft-v1.png` (1562×1007)
- Generation: built-in `image_gen`; seed unavailable
- Rights: generated draft; distribution and final approval pending

## Prompt

```text
Use case: stylized-concept
Asset type: draft hero master for a ramen vessel asset workflow, reference-only game art
Input images: Image 1 is the exact existing BWL004 shallow wide ivory soup plate; preserve its scalloped rim, gold trim, shallow depth, oblique three-quarter camera, proportions, and warm ivory ceramic material.
Scene/backdrop: neutral warm parchment studio background with soft Japanese restaurant lighting; no UI, no character, no logo, no text.
Subject: the BWL004 plate filled with an appetizing clear amber shoyu ramen. The broth must visibly sit inside the inner liquid boundary of the plate and follow the shallow wide ellipse. Include naturally irregular thin noodles integrated into the broth, glossy chashu slices, half-boiled egg, menma, scallions, and a small sheet of nori. The ingredients must touch and partly sink into the broth naturally; the bowl/plate must not appear empty or floating.
Style/medium: high-end hand-painted Japanese game food asset, richly appetizing but consistent with the reference plate, clean edges, realistic food materials with a gentle anime-game finish.
Composition/framing: centered isolated hero dish, same canvas proportions as the reference, enough clean margin around the plate for later segmentation. Keep the plate fully visible, including the front edge and inner wall.
Lighting/mood: warm soft key light from upper left, controlled highlights on broth and egg yolk, subtle contact shadows inside the plate, no dramatic bloom that obscures geometry.
Color palette: ivory and gold plate, clear amber-brown broth, warm golden noodles, green scallion, pink-brown chashu, black-green nori.
Materials/textures: glossy broth with fine oil glints, irregular handmade noodle strands, translucent yolk, seared chashu edges, ceramic and gold trim matching the reference.
Constraints: preserve the exact plate camera and rim silhouette from Image 1; this is a hero master for later segmentation, not a runtime screenshot and not a complete UI background. Noodles and broth must be one visually continuous food surface; do not create a separate floating noodle layer. No text, watermark, logo, chopsticks, character, or extra dish.
Avoid: deep ramen bowl, circular top-down view, altered rim, perfect parallel noodle comb, empty plate, soup outside the inner boundary, ingredients hovering above the liquid, photoreal restaurant photo, UI panels, typography.
```

## Required next step

Do not copy this hero master directly into runtime. After review, derive `vessel_back`, `noodle_soup_composite`, independent toppings, masks, and `vessel_front` while preserving the BWL004 liquid geometry and camera contract.
