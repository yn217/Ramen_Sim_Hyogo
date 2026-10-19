# 試食結果画面：現状とSランク目標の比較

ステータス: **設計レビュー / 未承認 / 実装未反映**

## 比較対象

| 種類 | 画像 |
|---|---|
| 現状・settled 1600×900 | [`tasting-result-settled-1600x900.png`](screenshots/live/tasting-result-settled-1600x900.png) |
| 現状・settled 1280×720 | [`tasting-result-settled-1280x720.png`](screenshots/live/tasting-result-settled-1280x720.png) |
| 本番プレビュー実画面 1600×900 | [`tasting-production-preview-1600x900.png`](screenshots/live/tasting-production-preview-1600x900.png) |
| 本番プレビュー実画面 1280×720 | [`tasting-production-preview-1280x720.png`](screenshots/live/tasting-production-preview-1280x720.png) |
| Sランク目標モックアップ | [`tasting-result-s-rank-target-v1-draft.png`](mockups/tasting-result-s-rank-target-v1-draft.png) |
| 生成条件 | [`tasting-result-s-rank-target-v1-draft.md`](../assets/prompts/tasting-result-s-rank-target-v1-draft.md) |

## 評価設定の境界

`data/balance/tasting-rank.json` は現在 `status: pending_bal01` で、`axisWeights` と `thresholds` は `null` である。したがって、本番プレビューの結果画面に総合ランクが表示されない状態は、評価計算の未接続ではなく、BAL01の正式な重み・閾値が未承認であることによる仕様上の保留である。Sランクのエンブレム、色、段階演出は開発専用レビュー経路に限定し、正式設定と承認なしに本番へ有効化しない。

関連検証: `tests/unit/tasting-rank.test.ts` と `tests/unit/tasting-rank-ui.test.tsx`（10 tests passed）。

## 差分

| 観点 | 現状 | 目標 | 優先度 |
|---|---|---|---:|
| 料理の主役性 | 中央に料理はあるが、結果情報の達成感が弱い | 料理を大きく見せ、湯気・光・器の質感で完成を強調 | P0 |
| ランク | BAL01未確定のため通常結果では総合ランクなし | S〜Fを独立エンブレムで表示 | P0 / BAL01依存 |
| 評価情報 | 6項目のバーとコメントが右側に表示される | 評価パネルを整理し、総合ランクとの階層を明確化 | P1 |
| 小春 | settled結果では立ち絵が結果画面から外れる | 結果専用の表情・ポーズで料理への反応を残す | P1 / 権利確認依存 |
| 操作 | 「もう一度見る」「編集に戻る」は下部にある | 再試食と編集戻りを色・アイコンで明確に分離 | P1 |
| 画面サイズ | 1280×720で右パネルと料理の余白が縮む | 1280×720でも料理、ランク、操作の最小領域を保証 | P0 |

## 実装へ渡す境界

- 目標画像は背景として使用しない。
- ランク、点数、コメントは評価ドメインとローカライズキーから描画する。
- ランクエンブレム、評価バー、ボタン、エフェクト、小春の表情は独立レイヤーに分ける。
- 料理は既存の器×スープ×麺の一体画像ルールを維持し、モックアップの料理画像へ置換しない。
- `status: pending_bal01` のランク設定を、視覚改善の都合だけで変更しない。

## 採用前の確認項目

- [ ] BAL01がS〜Fの閾値と重みを決定する
- [ ] 小春の結果画面用表情・ポーズの権利と採用状態を確認する
- [ ] 1280×720で4項目以上の重要情報が欠けないレイアウトを実装案で確認する
- [ ] ランク未設定状態でも現状の数値結果画面が壊れない
- [ ] 目標モックアップと実装用レイヤーを混同しない
