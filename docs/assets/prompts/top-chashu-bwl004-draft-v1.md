# Chashu topping candidate for BWL004 — draft v1

- **Asset:** independent topping candidate for free placement
- **Status:** `draft` / unapproved / rights review pending / not in ingredient catalog
- **File:** `assets/food/toppings/top-chashu-bwl004-draft-v1.png`
- **Format:** 1536×1024 PNG RGBA with transparent pixels around the topping
- **Use:** review-only candidate derived from the BWL004 complete-dish direction; it is not a production replacement for any existing TOP asset.

## Prompt

```text
Use case: stylized-concept
Asset type: game topping sprite, draft only
Primary request: one small group of three thin seared chashu pork slices for a Japanese ramen game, viewed from the same slightly oblique overhead camera as a shallow wide ramen plate. The slices should overlap naturally in a gentle fan, each slice visibly tender with pale pink-brown meat, a caramelized edge, subtle marbling, and a soft moist highlight. Keep the group compact and fully isolated for free placement on a ramen surface.
Style/medium: polished semi-realistic Japanese anime game food art with clean cutout edges, tactile appetizing texture.
Composition/framing: single topping group centered, no bowl, no plate, no chopsticks, no hands, no other ingredients; transparent background with generous padding.
Lighting/mood: warm top-left soft light, subtle contact shadow integrated only under the pork group.
Constraints: actual transparent background; exactly one chashu topping group; preserve natural overlap and irregularity; draft/reference only, not approved.
Avoid: text, labels, logos, watermark, white or colored backdrop, soup, noodles, egg, scallions, bamboo shoots, nori, multiple unrelated food items, perfectly identical slices, hard black outline.
```

## Acceptance gate

- Verify alpha-boundary and trim quality against the existing topping scale.
- Verify the group can be placed without covering the vessel front incorrectly.
- Assign an official topping ID and add it to the catalog only after visual and rights review.
- Until then, keep `releaseAllowed=false` and do not connect it to the production resolver.
