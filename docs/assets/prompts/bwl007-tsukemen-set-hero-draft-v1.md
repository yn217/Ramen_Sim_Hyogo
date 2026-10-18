# BWL007 つけ麺セット完成見本ドラフト v1

Status: `draft` / `review-only` / `releaseAllowed: false`

## Purpose

BWL007（つけ麺セット）の完成形を検討するための参考画像。麺皿とつけ汁皿を別surfaceとして扱う例外に沿い、器・麺・つけ汁・代表具材・照明の方向を一枚で確認する。ゲーム本番の背景貼り付けや承認済みアセットとして使用しない。

## Generation record

- Model: ImageGen
- Seed: not exposed by the generation service
- Output: `docs/design-review/food-heroes/bwl007-tsukemen-set-hero-draft-v1.png`
- Generated source: `C:\Users\yuuna\.codex\generated_images\01a149f5-388e-7ee0-b1b9-a0064acf07c6\exec-eb331f2b-d164-49fa-95b7-0154801fbe85.png`
- Composition: landscape 16:9, elevated three-quarter view
- Rights: generated draft; rights review pending

## Prompt

> A single high-end Japanese anime game concept-art reference image for a tsukemen set, landscape 16:9. Show one matching ceramic two-bowl set on a warm wooden ramen counter: a large bowl of naturally irregular thick noodles with a small garnish of scallions and nori, beside a smaller deep bowl of glossy amber dipping broth with visible oil sheen. Elevated three-quarter view, both bowls clearly separate but designed as one matching BWL007 tableware set, realistic contact shadows, appetizing steam, coherent warm lantern lighting, premium commercial game art. No character, no UI, no text, no logo, no watermark, no extra dishes, no straight parallel noodle grid, no generic soup ramen bowl.

## Review notes

- Positive: two-surface relationship is immediately readable; noodles have irregular bundle volume; dipping broth has visible oil reflections and contact shadows.
- Pending: generated bowl decoration is not yet proven to match the registered BWL007 base/rim/mask; perspective and pixel registration must be redrawn or edited against the real BWL007 pack.
- Next: derive `vessel_back`, `vessel_front`, `placement-mask`, and surface-specific noodle/soup assets only after the hero composition is accepted. Keep logical BWL007 and surface IDs in the manifest.
