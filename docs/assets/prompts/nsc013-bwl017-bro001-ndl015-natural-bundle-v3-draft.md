# NSC013 BWL017 自然な細麺束 v3 ドラフト

## 用途

BWL017（藍色ラーメン鉢）用の麺＋スープ一体画像の比較候補。v2で残った機械的な反復感を減らすための生成試行であり、通常resolver・本番カタログには登録しない。

## 生成条件

- 生成モデル: Codex ImageGen
- 参照: `assets/food/noodle-soup-composites/nsc013-bwl017-bro001-ndl015-natural-bundle-v2.png`
- 出力: 1280×1280 PNG、透過背景指定
- 保存先: `assets/food/noodle-soup-composites/nsc013-bwl017-bro001-ndl015-natural-bundle-v3-draft.png`
- 生成日: 2026-10-20
- seed: 生成サービス側の自動値（固定seedなし）

## 指示要約

既存NSC013の透明キャンバス、BWL017の液面輪郭、BRO001の琥珀色スープ、カメラ、水位、細麺のスケールを維持する。機械的な全面平行列を、中央にまとまった自然な細麺束へ置き換え、周辺に少数の緩い細麺を残す。器・具材・文字・背景は含めない。

## 検収結果

目視ではv2より束のまとまりと不規則性は改善したが、既存ゲームの細麺表現との線幅・液面境界は未検収。`draft`、`runtimeUse=false`、`releaseAllowed=false` とし、通常導線へは使用しない。
