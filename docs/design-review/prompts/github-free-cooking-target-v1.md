# GitHub版 Free Cooking 目標モックアップ v1

## 用途

GitHub管理版 `yn217/Ramen_Sim_Hyogo` のFree Cooking改善案を検討するための参考モックアップ。実装画面や本番アセットとして直接使用しない。

## 入力画像

- GitHub版現状: `F:/Cordex_OpenAI/ゲーム製作/ラーメン製作_兵庫/docs/ui-skin/screenshots/cooking-layout/investigation-1600x900.png`
- ローカル版参考: `F:/Cordex_OpenAI/ゲーム製作_兵庫/docs/design-review/screenshots/live/free-1600x900.png`

## 生成条件

- 生成方式: built-in image generation
- 用途分類: `ui-mockup`
- 出力: `docs/design-review/mockups/github-free-cooking-target-v1-draft.png`
- 状態: draft / rights-pending / not-approved
- キャラクター: 小春を前提とした画面構成の参考。生成画像のキャラクターを正式素材として採用しない。

## Prompt

```text
Use case: ui-mockup. Asset type: visual target mockup for a Japanese ramen cooking game Free Cooking screen. Use the supplied current-game screenshots as visual references for Koharu's established appearance, the Pixi cooking stage, and the existing game identity; do not replace Koharu with a generic character. Create a polished commercial-game target screen at 16:9, showing the normal post-tutorial state (no tutorial dark overlay). Layout: Koharu on the left in her established silver-lavender twin-bun hair, violet eyes, white blouse and dark navy apron; a large appetizing ramen bowl centered with a clearly integrated thin noodle and amber shoyu broth image, natural irregular noodle flow, chashu, soft egg, menma, nori, scallions; a readable ingredient selection panel on the left edge, a compact prototype-evaluation panel on the right, a clear Recipe > Cook > Plate > Taste step bar above the bowl, and tactile framed controls below. Warm Hyogo harbor sunset, wood veranda, restrained brass/cream UI frame, strong contrast and generous spacing. This is a reference mockup only: use placeholder UI labels or minimal Japanese text, no implementation screenshots pasted as a background, no logos, no watermark, no extra characters, no malformed text, no duplicated bowls.
```

## 採用判断

- 参考にする: 中央料理の大きさ、通常画面での明るさ、左右パネルの視線誘導、工程バーと主要操作の分離。
- そのまま採用しない: 生成文字、生成小春、生成された器・具材画像、背景一枚絵。
- 実装時に維持する: GitHub版のPixiステージ、正式小春素材、asset manifest、器×麺・スープ一体画像ルール、既存のドメイン状態管理。
