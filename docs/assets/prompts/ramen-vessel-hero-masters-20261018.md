# Vessel hero-master concepts — 2026-10-18

Status: `draft` look-development references only. These flattened concepts are not runtime assets, are not approved, and have not been accepted by the user. Do not derive or ship production layers until the user selects/approves a direction. The built-in image generation tool did not expose a reproducible seed; record it as unavailable rather than inventing one.

**Revision note:** CMP003–CMP005 were first-pass shape studies generated without the actual vessel images. They do not preserve the game's vessel identities and are superseded as production-direction candidates by the reference-based CMP006–CMP008 below. Keep them only as history; do not derive production layers from them.

## CMP003 — deep ivory bowl (BWL019)

Output: `assets/food/lookdev/vessel-hero-masters-20261018/cmp003-deep-ivory-bowl.png`

Prompt: “Use case: stylized-concept. Asset type: game art direction hero master reference, not a production layer. Create completed ramen in a deep white porcelain bowl for a Japanese ramen crafting game. One deep ivory-white ceramic ramen bowl with restrained blue rim motif; moderate clear amber soy broth below the rim; thin noodles gathered in a natural nest inside the liquid; two chashu slices, half egg, chopped scallion and a small nori sheet resting partly in the broth. Isolated full bowl on neutral warm gray background, no UI. Polished painterly 2D game illustration. Centered landscape composition, oblique three-quarter camera, visible inner wall, recessed cavity and substantial front rim. Broth boundary is perspective-matched and dictated by the cavity, not a separate perfect disk. Food shares the camera and lighting and sits in contact with liquid. Soft warm light and coherent contact shadows. Keep visible inner wall between broth and far rim; front rim naturally hides lower liquid/food edges; moderate soup volume. Avoid top-down view, soup crossing the rim, floating toppings, pasted flat oval, exaggerated fill, text, watermark.”

## CMP004 — shallow ivory soup bowl (BWL023)

Output: `assets/food/lookdev/vessel-hero-masters-20261018/cmp004-shallow-soup-bowl.png`

Prompt: “Use case: stylized-concept. Asset type: game art direction hero master reference, not a production layer. Create completed ramen in a broad shallow ivory ceramic soup bowl, reading as food inside a shallow recessed vessel. Wide shallow glazed porcelain bowl with a clear central depression and gently raised broad rim; modest amber broth only in the central well; thin aligned noodles folded naturally inside; one chashu slice, half egg, scallion and a small nori sheet partly in the broth. Isolated complete vessel on neutral warm gray background, no UI. Polished painterly 2D game illustration. Centered landscape composition, oblique three-quarter view; visible inner well, shallow sidewall and near rim; one consistent perspective and lighting. Liquid boundary follows the recessed well and sits below the rim. Warm soft light and coherent contact shadows. Keep the shallow form distinct from a deep bowl; liquid modest and inside the depression; foreground rim occludes the lower liquid boundary. Avoid top-down view, flat dinner plate, floating oval puddle, broth covering the rim, extreme fill, text, watermark.”

## CMP005 — dual-vessel tsukemen set (BWL007)

Output: `assets/food/lookdev/vessel-hero-masters-20261018/cmp005-tsukemen-set.png`

Prompt: “Use case: stylized-concept. Asset type: game art direction hero master reference, not a production layer. Create a coherent completed tsukemen meal around two distinct vessels. A large shallow indigo-glazed ceramic bowl holds a compact nest of thin noodles with a little scallion and nori; beside it, a separate small deep matching dipping bowl contains a low level of rich amber-brown broth with scallion. Noodles only in the large bowl, broth only in the small bowl. Isolated paired vessels on neutral warm gray background, no UI. Polished painterly 2D game illustration with original ceramic patterns. Show both complete vessels from an oblique three-quarter camera, landscape; consistent scale, perspective, warm light; visible cavity depth and front-rim occlusion on both. Contact shadows establish a shared surface. Keep the two bowls separate; broth follows only the small bowl’s cavity; noodles lie within the large bowl. Avoid top-down view, shared liquid plane, soup in noodle bowl, noodles in dipping bowl, text, watermark.”

## Generation record

- Method: built-in `image_gen` tool.
- Reference inputs: none; concepts are original directions, not exact replicas of existing vessel artwork.
- Seed: unavailable from the tool response.
- Review: generated concept only. Bowl design, composition, visual consistency and rights/usage review remain pending.
- Next step: user reviews the reference-based hero masters; after direction approval, preserve the noodle+soup as one composite image and separate only the vessel back/front and interactive toppings/anchors. Do not use these flattened masters directly in Pixi.

## Reference-based revision

These candidates were generated with the existing vessel artwork as the explicit visual reference. Their purpose is to preserve each vessel's shape, decoration, camera and relative layout while adding a sample serving. They remain flattened concept images, not runtime assets. Per the current v2 rule, future runtime derivatives must keep noodles and broth together in one vessel×soup×noodle composite; only the vessel back/front and interactive toppings/anchors are separated. The outputs must still be reviewed against their input artwork; generated content may alter pixels or alpha edges.

### CMP006 — BWL019 deep ivory bowl

Input: `assets/food/bowls/bwl002/bwl002-oblique-v1.png`

Output: `assets/food/lookdev/vessel-hero-masters-20261018/cmp006-bwl019-reference-based.png`

Prompt: “Use case: precise-object-edit. Asset type: vessel-specific ramen hero-master concept for a game, flattened reference only. Input image: Image 1 is the exact existing BWL019 oblique white porcelain bowl; preserve this bowl as the visual source of truth. Add coherent ramen inside the existing bowl while retaining its exact silhouette, camera, proportions, white glaze and shading. Add a modest pool of clear amber soy broth inside the cavity, boundary following the inner well below the rim; thin straight noodles gathered neatly, partly submerged and following the same perspective; restrained chashu, scallion, half egg and nori resting naturally in broth. Same centered oblique three-quarter bowl and same canvas bounds/angle. Visible inner wall above liquid; foreground rim naturally occludes lower liquid/food edges. Match the input's semi-realistic painterly game-asset rendering and light direction. Preserve bowl shape, rim, glaze and camera; add only food/liquid. Flattened look-development master, not a production layer or runtime. No UI/text/logo/watermark. Avoid bowl redesign, decorations absent from input, top-down view, pasted flat oval, liquid crossing rim, floating food or excess broth.”

### CMP007 — BWL023 shallow scalloped soup plate

Input: `assets/food/bowls/bwl004/bwl004-oblique-v2.png`

Output: `assets/food/lookdev/vessel-hero-masters-20261018/cmp007-bwl023-reference-based.png`

Prompt: “Use case: precise-object-edit. Asset type: vessel-specific ramen hero-master concept for a game, flattened reference only. Input image: Image 1 is the exact existing BWL023 scalloped ivory shallow soup plate with gold trim; preserve outline, scallops, gold details, camera and proportions as visual source of truth. Add a modest ramen serving only inside the recessed central well: shallow amber broth below the inner-well boundary, thin aligned noodles partly immersed, one small chashu slice, half egg and scallion. Keep the broad decorative rim clean. Same centered oblique three-quarter view and vessel proportions. Let near edge of inner well/rim occlude lower broth and ingredients; show plate depth rather than placing food on decorative rim. Match input semi-realistic painterly rendering and lighting. Preserve exact design; add contents only within central depression. Flattened look-development master only, not runtime/approved. No UI, text, logo or watermark. Avoid redesign, changed scallops/gold trim, top-down view, broth over rim, pasted oval, excess liquid or floating ingredients.”

### CMP008 — BWL007 dual-vessel tsukemen set

Input: `assets/food/bowls/bwl007/bwl007-base.png`

Output: `assets/food/lookdev/vessel-hero-masters-20261018/cmp008-bwl007-reference-based.png`

Prompt: “Use case: precise-object-edit. Asset type: vessel-specific tsukemen hero-master concept for a game, flattened reference only. Input image: Image 1 is the exact BWL007 composition containing two matching empty ivory bowls with gold rims. Preserve silhouettes, arrangement, relative scale, camera and glaze as visual source of truth. Fill only the large left bowl with a neat compact nest of straight thin noodles, lightly dressed with scallion and nori. Fill only the small right bowl with a low level of concentrated amber dipping broth and a little scallion. Keep bowls distinct; preserve visible inner walls and near-rim occlusion. Retain exact paired layout and oblique three-quarter perspective. Noodles inside large bowl; dipping broth inside small bowl below rim. Consistent contact shadows and lighting. Match input semi-realistic painterly game asset. Preserve vessels/layout/camera; add contents only. Flattened look-development master only, not runtime/approved. No UI/text/logo/watermark. Avoid merging bowls, changing shape, shared liquid plane, ingredients in the wrong bowl, top-down view, or food floating above the rims.”

Generation metadata: built-in `image_gen`; reference images are the listed repository assets; seed unavailable from tool response. User review, rights review and pixel-level comparison remain pending.

### CMP009 — BWL019 deep ivory bowl (reference-based revision v2)

Input references:

- `assets/food/bowls/bwl002/bwl002-oblique-v1.png` — exact bowl silhouette, camera, glaze and lighting source of truth.
- `assets/food/broths/bro001-oblique-v5.png` — clear chicken broth appearance.
- `assets/food/noodles/ndl001-oblique-v10.png` — fine noodle appearance.
- `assets/food/toppings/top008-oblique-v5.png` — scallion appearance.
- `assets/food/toppings/top006-oblique-v5.png` — inspected as octopus appearance; explicitly excluded from this chicken ramen.

Output: `assets/food/lookdev/vessel-hero-masters-20261018/cmp009-bwl019-reference-based-v2.png` (1562×1007 RGBA, 2,036,829 bytes; SHA-256 `aace466250e4967527ec5070e157e03790157d1886499bbb66aa0f8f313c9811`).

Prompt: “Use case: stylized-concept. Asset type: vessel-specific completed ramen hero master for game art direction; draft reference image only, not runtime art. Image 1 is the exact empty white porcelain bowl asset BWL002/BWL019 and is the geometry, camera, silhouette, glaze, and lighting source of truth. Image 2 is the clear golden chicken broth appearance reference. Image 3 is the fine noodle appearance reference. Image 4 is sliced green onion appearance reference. Image 5 is octopus appearance reference; do not use the octopus in this chicken ramen. Create a completed ramen hero image by filling the exact empty bowl from Image 1 with a coherent serving of clear golden chicken broth and orderly fine noodles, then add only a few classic ramen toppings: two thin slices of braised pork, a small piece of nori, and a restrained mound of sliced green onion. Isolated transparent canvas, bowl centered, no tabletop or environment. Preserve Image 1 bowl's exact three-quarter oblique angle, perspective, aspect ratio, position and entire silhouette. Soup surface is a moderately generous, shallow oblique ellipse below the far rim, following the bowl's recessed inner basin; the near rim naturally occludes the front of the soup. Fine noodles run in aligned parallel strands, partly immersed and visibly contacting the broth, not a dry floating nest. Place pork, nori and green onion on the noodles, all within the inner rim. Preserve warm soft highlights and direction of Image 1; food lighting must match the bowl. Keep exact bowl identity, camera and silhouette; show believable depth, contact and partial submersion. Transparent background. Avoid changing bowl shape or camera, top-down view, floating ingredients, soup outside or above the rim, huge flat liquid disk, tangled noodle mound, extra ingredients, octopus, utensils, table, text, logo, or watermark.”

Cleanup edit: “Remove only tiny stray opaque white pixels/specks outside the bowl silhouette, especially near the top edge and lower-left canvas edge; make those pixels transparent. Keep all bowl and food pixels unchanged: exact white bowl, golden broth, orderly noodles, pork slices, nori, scallion, camera, scale, light, color and composition. Preserve transparent background and object edges. Change only stray background pixels outside the bowl. Do not repaint, crop, resize, change transparency within the bowl, or alter food.”

Generation metadata: built-in `image_gen`; exact repository references listed above; seed unavailable. Output reviewed visually; small residual edge specks remain, so this is draft-only. The output is a flattened completed-dish master and must never be used directly as a runtime layer. Next derive the single inseparable noodle+soup composite and separate only interactive toppings plus vessel back/front/masks, using this master as the visual reference. User direction and rights review remain pending.

### CMP010 — BWL019 with straight centered noodles (reference-based revision)

Inputs: `assets/food/bowls/bwl002/bwl002-oblique-v1.png` is the exact bowl source; `assets/food/broths/bro001-oblique-v5.png` is the clear chicken-broth appearance source; the user-provided ramen photograph is used only for the noodle arrangement.

Output: `assets/food/lookdev/vessel-hero-masters-20261018/cmp010-bwl019-straight-noodle-reference.png` (1562×1007 RGBA, 2,041,526 bytes; SHA-256 `ee676bcc3b317cec88c5789513b9a36f1835bde04f5a967fbf89fa1f4fc9937d`).

Prompt: “Use case: stylized-concept. Asset type: vessel-specific completed ramen hero master, followed by a single inseparable noodle+soup runtime base; draft look-development only. Image 1 is the exact empty BWL019 white porcelain bowl and is the source of truth for bowl silhouette, oblique camera, proportions, glaze and lighting. Image 2 is the clear golden chicken broth visual reference. Image 3 is the user's ramen photo and is the source of truth for noodle arrangement only: the CENTER noodles are very straight, dense, individually visible, and parallel. Any apparent arc at the outer edge comes from the bowl and perspective, not from curved noodle strands. Create a coherent completed ramen serving in the exact bowl from Image 1. The broth and noodles must be generated together as one naturally integrated surface. Center a tightly aligned bed of fine straight parallel noodles in the clear golden broth; strands should stay straight across the central region, with little or no crossing. Let the outer edge of the food surface and near-rim occlusion follow the bowl's own perspective. Add a restrained fan of thin braised pork slices and a small cluster of fresh pea shoots/scallion as reference-only toppings. Centered isolated bowl on true transparent background. Preserve the exact BWL019 bowl identity, full silhouette, canvas aspect, three-quarter oblique camera and lighting. Fill the recessed interior with a moderately generous but clearly inset broth surface below the rim. The central noodle strands are straight and orderly; do not bend them into an oval nest or curved bundle. Let the vessel cavity, liquid boundary and bowl perspective create the overall curved shape at the edges. The near rim naturally hides the front edge of the integrated soup/noodle surface. The food surface is broth and noodles as one inseparable coherent rendering; do not make separate layers. Preserve the exact empty bowl design. Hero-master reference only, not a runtime layer. Avoid curved/tangled center strands, a flat oval pasted on the bowl, soup crossing the rim, floating food, changed bowl design/camera, utensils, table, text, logo or watermark.”

Generation metadata: built-in `image_gen`, using the exact bowl and broth assets plus the user-provided photo as noodle-arrangement reference. Seed unavailable. Reviewed: central strands are straight and parallel, while the bowl creates the rounded outer food boundary. Isolated alpha-edge specks remain; retain `draft`, do not release. Flattened master only.

### CMP011 — BWL006 divided platter with straight center noodles

Input: exact BWL006 divided ivory platter (`assets/food/bowls/bwl006/bwl006-base.png`). The final edit preserved its three compartments and oblique camera. The large left well contains golden broth and straight, dense parallel noodles; the small upper-right well has broth only; the lower-right remains empty. A restrained pork/scallion garnish is reference-only and will be excluded from runtime.

Output: `assets/food/lookdev/vessel-hero-masters-20261018/cmp011-bwl006-straight-noodle-master.png` (1254×1254 RGBA, 1,339,494 bytes; SHA-256 `9ab496d87fd3df1e2b8a9c5332b052a677f796c0192cafe61147708ee0bfa323`). Draft look-development master; detached edge flecks remain and the image is not runtime or release-approved.

Prompt: “Use case: precise-object-edit. Asset type: flattened look-development hero master for a game, later used to derive a single inseparable noodle-and-soup composite for a divided ramen platter. Image 1 is the exact empty BWL006 divided ivory platter and is the edit target. Preserve the existing platter silhouette, all three compartment shapes, elevated oblique camera, scale, proportions, glaze, transparent canvas, lighting, and exact placement. Change only the food inside the cavities. Fill the large left compartment with clear golden chicken broth and a neat dense bed of fine noodles whose center strands are straight, parallel, and individually visible; broth and noodles must read as immersed and physically touching. Fill the small upper-right circular well with a small inset pool of the same broth; do not put noodles there. Keep the small lower-right well empty. Add only modest reference-only toppings in the large left compartment: a few overlapping slices of braised pork near the rear-left edge and one small scallion cluster, naturally touching broth. Maintain visible ivory dividers and rims between all compartments; food must stay inside each recessed basin and below the rim. Style: polished semi-realistic painterly 2D game food asset matching the input illustration. True transparent background outside the exact platter. No camera change, no vessel redesign, no color or material change, no extra plate, no utensil, no tabletop, no background, no text, logo, watermark, extra compartments, floating food, garnish on empty lower-right well, tangled/curved center noodles, or food crossing the dividers.”
