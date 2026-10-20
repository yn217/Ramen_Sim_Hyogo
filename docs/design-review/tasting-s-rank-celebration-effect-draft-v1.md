# Sランク実食演出エフェクト案 v1

## 状態

- **用途:** ラーメン製作モードの実食後、Sランク時に表示する参考・候補素材
- **状態:** draft / 未承認
- **実装接続:** なし
- **正式アセット置換:** なし
- **権利確認:** pending

## 素材

- PNG: [`assets/ui/effects/tasting/s-rank-celebration-effect-draft-v1.png`](../../assets/ui/effects/tasting/s-rank-celebration-effect-draft-v1.png)
- サイズ: 1672×941
- 内容: 透明背景の金・紅の漆風ブラシ、星のきらめき、湯気を想起させる光の外周エフェクト
- 中央部: DOMテキストや評価UIのために空ける

## 生成条件

```text
Transparent PNG overlay asset for a Japanese ramen game S-rank tasting celebration:
gold and crimson lacquer brush strokes around edges, subtle sparkles and steam glow,
empty transparent center, no text, no character, no bowl, no food, no background,
no watermark, wide 16:9.
```

## 採用判断待ち

この素材はSランク演出の候補であり、ゲーム画面への接続・表示条件・アニメーション・承認済みアセット化は未実施です。既存の実食評価ロジック、正式な小春素材、麺＋スープ一体画像ルールを変更しません。

## レビュー試着結果

- 検証URL: `?sRankFx=draft&reviewRank=SSS`
- 実画面: [`s-rank-draft-fx-1600x900.png`](screenshots/s-rank-draft-fx-1600x900.png)
- 結果: 透過エフェクトの表示、中央の透明領域、ポインター入力を奪わない構成を確認。
- 未達: 現在のStage-2には「構図ラフ（仮）」のシルエットが残る。正式な小春の実食ポーズ・表情CGを制作してから置き換える必要がある。
