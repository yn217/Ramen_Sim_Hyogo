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
