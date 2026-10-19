# Free Cooking ビジュアル改善アセット一覧 v2

この一覧は、[`free-cooking-target-v2-koharu-draft.png`](mockups/free-cooking-target-v2-koharu-draft.png) を実装候補へ分解したもの。すべての新規画像は `draft` から開始し、ユーザー確認・権利確認・実ブラウザ検収前に `approved` や `integrated` へ進めない。

## 優先アセット

| ID | 区分 | 使用画面 | 既存/新規 | 仕様 | 状態 | 完了条件 |
|---|---|---|---|---|---|---|
| `MOCK-FREE-COOKING-V2-KOHA-001` | UI/構成 | 自由制作 | 新規モックアップ | 1672×941、比較資料のみ | draft | 画面構成の採用判断を得る |
| `CH001-BASE` | キャラクター | 全画面 | 既存 | 正式小春立ち絵を維持 | existing / rights review | 顔・髪・衣装の一貫性を確認 |
| `CH001-TASTE-DELIGHT-V1` | キャラクター | 試食結果 | 新規 | 透過RGBA、1024×1536、正式立ち絵を参照 | draft | 表情・ポーズをユーザー確認 |
| `NSC013-BWL017-BRO001-NDL015` | 料理 | 自由制作/試食 | 既存候補 | BWL017×BRO001×NDL015の麺＋スープ一体PNG | draft/runtime review | 器内の水位・接地・前縁遮蔽を実画面で確認 |
| `BWL017-PACK` | 器 | 自由制作 | 既存候補 | `vessel_back`、`liquid_geometry`、一体画像、`vessel_front`、mask | draft | 同一カメラ/水位を維持し、器選択時にセット切替 |
| `TOPPING-RGBA-SET` | 具材 | 自由制作 | 既存候補/追加 | 斜め俯瞰RGBA、12スロット、接地影・アンカー付き | draft | ドラッグ、Undo/Redo、保存復元、試食で一致 |
| `UI-FRAME-WASHI-BRASS-V2` | UI | 全画面 | 新規候補 | 和紙・木・真鍮の共通フレーム/状態差分 | planned | 既存UIを壊さず、採用範囲を決定 |
| `FX-TASTING-RANK-V1` | 演出 | 試食結果 | 新規候補 | S〜Fの色・光・粒子をDOM/Pixiレイヤーで分離 | draft | 文字・評価値を画像に焼き込まず、ランク変化が読める |
| `MOCK-TASTING-RESULT-S-V1` | UI/構成 | 試食結果 | 新規モックアップ | 16:9、料理を中央の主役、右に評価パネル、Sエンブレム、下部に再試食/編集戻り | draft | 実画面・1280×720で情報階層と操作領域をレビュー |
| `CH001-TASTING-RESULT-V1` | キャラクター | 試食結果 | 新規候補 | 小春の正式設定を維持した結果画面用表情/ポーズ、透過RGBA | planned | 権利・表情・画面内占有率を確認 |
| `UI-TASTING-EVALUATION-PANEL-V1` | UI | 試食結果 | 新規候補 | 和紙・真鍮フレーム、評価バー、ランクエンブレムを分離。文言・値はコード描画 | planned | 日英、文字拡大、1280×720で可読性を確認 |
| `MOCK-TUTORIAL-OVERLAY-V2-KOHA` | UI/構成 | 自由制作チュートリアル | 新規モックアップ | 対象領域だけを暗くし、料理・評価・操作を常時可視化 | draft | 1600×900実画面と比較し、本文切れと遮蔽を解消する仕様を確定 |
| `MOCK-TASTING-RESULT-S-V2-KOHA` | UI/構成 | 試食結果 | 新規モックアップ | 小春の遮蔽を抑え、料理を主役にしたS/92点結果画面 | draft | BAL01確定後、実評価値との整合と1280×720可読性を確認 |
| `MOCK-SHOP-DAY-RESULT-V1-KOHA` | UI/構成 | 店舗・営業結果 | 新規モックアップ | 売上・来客数・評判・注文・次操作を整理 | draft | 店舗導線実装後に本番画面と比較 |

### BWL004 hero master

- 完成形ドラフト: [`bwl004-shallow-plate-shoyu-hero-master-draft-v1.png`](food-heroes/bwl004-shallow-plate-shoyu-hero-master-draft-v1.png)
- 生成条件: [`bwl004-shallow-plate-shoyu-hero-master-draft-v1.md`](../assets/prompts/bwl004-shallow-plate-shoyu-hero-master-draft-v1.md)
- 状態: draft / 分離・実ブラウザ検収前

### NSC014 noodle+soup composite draft

- 一体画像: [`nsc014-bwl004-bro001-ndl015-shoyu-draft-v1.png`](../../assets/food/noodle-soup-composites/nsc014-bwl004-bro001-ndl015-shoyu-draft-v1.png)
- メタデータ: [`nsc014-bwl004-bro001-ndl015-shoyu-draft-v1.json`](../../assets/food/noodle-soup-composites/nsc014-bwl004-bro001-ndl015-shoyu-draft-v1.json)
- 生成条件: [`nsc014-bwl004-bro001-ndl015-shoyu-draft-v1.md`](../assets/prompts/nsc014-bwl004-bro001-ndl015-shoyu-draft-v1.md)
- 状態: draft / runtime disabled / alpha・Pixi配置検証前

### NSC014 noodle+soup composite draft v2

- 一体画像: [`nsc014-bwl004-bro001-ndl015-shoyu-draft-v2.png`](../../assets/food/noodle-soup-composites/nsc014-bwl004-bro001-ndl015-shoyu-draft-v2.png)
- メタデータ: [`nsc014-bwl004-bro001-ndl015-shoyu-draft-v2.json`](../../assets/food/noodle-soup-composites/nsc014-bwl004-bro001-ndl015-shoyu-draft-v2.json)
- 生成条件: [`nsc014-bwl004-bro001-ndl015-shoyu-draft-v2.md`](../assets/prompts/nsc014-bwl004-ndl015-shoyu-draft-v2.md)
- 状態: draft / runtime disabled / 自然な不規則束の比較用。通常resolver未登録・本番未統合

### NSC013 noodle+soup composite draft v3

- 一体画像: `assets/food/noodle-soup-composites/nsc013-bwl017-bro001-ndl015-natural-bundle-v3-draft.png`
- メタデータ: `assets/food/noodle-soup-composites/nsc013-bwl017-bro001-ndl015-natural-bundle-v3-draft.json`
- 生成条件: [`nsc013-bwl017-bro001-ndl015-natural-bundle-v3-draft.md`](../assets/prompts/nsc013-bwl017-bro001-ndl015-natural-bundle-v3-draft.md)
- 状態: draft / review-only / runtimeUse=false。v2より束感は改善したが、線幅・液面境界・権利は未検収。

## 試食結果 Sランク目標モックアップ

- 目標画像: [`tasting-result-s-rank-target-v1-draft.png`](mockups/tasting-result-s-rank-target-v1-draft.png)
- 生成条件: [`tasting-result-s-rank-target-v1-draft.md`](../assets/prompts/tasting-result-s-rank-target-v1-draft.md)
- 状態: draft / デザインレビュー用 / ゲーム未統合
- 注意: 画像内のランク、数値、文言は参考構図のみ。実装では評価ロジック、ローカライズキー、DOM/Pixiレイヤーで描画する。

### Sランクエンブレム ドラフト

- 候補アセット: [`rank-s-emblem-draft-v1.png`](../../assets/ui/effects/tasting/rank-s-emblem-draft-v1.png)
- 生成条件: [`rank-s-emblem-draft-v1.md`](../assets/prompts/rank-s-emblem-draft-v1.md)
- 状態: draft / 未承認 / ゲーム未統合。透過RGBA、1271×1238。

## 代表3器の制作順

器ワークフローに従い、形状の異なる次の3例を先に検証する。BWL007はつけ麺の例外であり、通常の麺＋スープ分離ルールには流用しない。

1. `BWL001 / vessel.indigo_bowl` — 深い丸丼。通常ラーメンの基準。
2. `BWL004 / vessel.french_soup_plate` — 浅い広口器。液面と前縁遮蔽の差を検証。
3. `BWL007 / vessel.tsukemen_set` — つけ麺セット。surfaceRegionごとの例外を検証。

各器で、代表スープ×代表麺の完成形を先に作り、その後に器背面、麺＋スープ一体画像、独立具材、器前縁へ分ける。麺とスープを別PNGとして重ねる実装は採用しない。

## 生成・保存仕様

- 生成プロンプト: [`free-cooking-target-v2-koharu-draft.md`](../assets/prompts/free-cooking-target-v2-koharu-draft.md)
- 料理ルール: [`ramen-vessel-asset-workflow.md`](../assets/ramen-vessel-asset-workflow.md)
- manifest: [`data/assets/asset-manifest.json`](../../data/assets/asset-manifest.json)
- 参照画像とゲーム用素材は別ディレクトリで管理する。
- 生成モデル、参照画像、seed（取得可能な場合）、サイズ、透過、権利、statusを各アセットの仕様書に残す。
