# Koharu tasting delight S-rank reaction draft v1

- Status: `draft / review-only / not-runtime`
- Source: ImageGen generation on 2026-10-18, using the supplied Koharu tasting references
- Output: [`koharu-tasting-delight-s-rank-draft-v1.png`](../../design-review/reaction-drafts/koharu-tasting-delight-s-rank-draft-v1.png)
- Transparent regeneration: [`koharu-tasting-delight-s-rank-draft-v2-transparent.png`](../../design-review/reaction-drafts/koharu-tasting-delight-s-rank-draft-v2-transparent.png)
- Intended use: composition and pose reference for Issue #72 / #76 tasting reaction art
- Runtime approval: `false`
- Rights approval: `pending`

## Prompt

Create a high-quality game asset for Ramen Sim Hyogo: the official protagonist Koharu, preserving the exact established character identity from the provided references (short lilac-silver hair with twin buns, purple eyes, white blouse, dark navy apron dress, pink ribbon). A joyful tasting reaction for the highest S-rank result: eyes closed in delight, warm blush, open happy smile, one hand lifted near her cheek and the other presenting an empty gesture of celebration, dynamic but clean full-body three-quarter pose. Soft polished Japanese anime game illustration, elegant warm gold and rose rim light, subtle sparkle accents around her. Transparent background only, isolated character, no ramen bowl, no food, no background, no UI, no text, no rank letters, no logo, no watermark. Keep the complete silhouette and hands/feet visible, production-ready clean edges, suitable as a separate overlay asset. 1024x1536 portrait composition.

## Review findings

- Character identity and pose are useful for reference.
- The generated PNG retains a dark/black background instead of clean alpha transparency.
- It must not be placed in the game, marked approved, or used as the final S-rank reaction until a clean transparent regeneration and rights review are complete.
- Final implementation must keep the rank label and UI text in DOM/CSS, not baked into the image.

## v2 alpha verification

- The v2 regeneration has PNG alpha at the corners (`alpha=0`) and opaque character pixels at the center; it is a transparent draft file.
- It remains `draft / review-only / not-runtime` because the generated likeness and art quality still require project review and rights confirmation.
