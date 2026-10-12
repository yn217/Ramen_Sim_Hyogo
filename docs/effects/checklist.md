# ラーメン制作エフェクト制作・実装チェックリスト

[24種類の仕様](ramen-cooking-effects.md) / [完全版JSON](../../data/effects/ramen-cooking-effects.json) / [料理実装仕様](../implementation/cooking-plating.md)

**仕様登録のみ完了**。アセット作成・実装・ゲーム内動作試験は未実施。

| 完了 | ID | 名称 | 優先度 | 実装方式 |
|---|---|---|---|---|
| [ ] | CFX001 | 食材ドラッグ | P0 | `programmatic` |
| [ ] | CFX002 | スロット投入 | P0 | `programmatic` |
| [ ] | CFX003 | 配置不可 | P0 | `programmatic` |
| [ ] | CFX004 | 分量調整 | P1 | `ui_animation` |
| [ ] | CFX005 | スープ注ぎ | P0 | `shader_plus_sprite` |
| [ ] | CFX006 | 沸騰・気泡 | P0 | `particle` |
| [ ] | CFX007 | ロースト | P0 | `state_transition` |
| [ ] | CFX008 | コンフィ | P1 | `shader_plus_particle` |
| [ ] | CFX009 | ソテー | P1 | `sprite_plus_state_change` |
| [ ] | CFX010 | 刻む | P1 | `sprite_sequence` |
| [ ] | CFX011 | ピューレ化 | P0 | `mask_morph_plus_state_change` |
| [ ] | CFX012 | 乳化 | P0 | `shader` |
| [ ] | CFX013 | 香味油 | P0 | `shader_plus_overlay` |
| [ ] | CFX014 | 麺を上げる | P1 | `sprite_sequence` |
| [ ] | CFX015 | 配置可能領域 | P0 | `vector_overlay` |
| [ ] | CFX016 | 具材選択輪郭 | P0 | `programmatic` |
| [ ] | CFX017 | 自動盛り付け | P0 | `programmatic` |
| [ ] | CFX018 | 器変更 | P0 | `programmatic` |
| [ ] | CFX019 | Undo/Redo | P1 | `programmatic` |
| [ ] | CFX020 | 試食開始 | P1 | `ui_animation` |
| [ ] | CFX021 | 評価ゲージ | P0 | `ui_animation` |
| [ ] | CFX022 | 味の分析 | P0 | `ui_animation` |
| [ ] | CFX023 | 試食コメント | P0 | `ui_animation` |
| [ ] | CFX024 | レシピ完成 | P0 | `ui_animation` |

## 共通チェック

- [x] エフェクトの責務、起動トリガー、再生対象、優先度、再生時間を設計。
- [x] 既存FX/EFX/調理後食材画像を再利用する方針を明記。
- [ ] CFX実行エンジン・アニメーションキャンセル・描画レイヤーを実装。
- [ ] 調理後差分画像とプレビューの組み合わせを動作検証。
- [ ] シェーダー利用可否に応じた静止画像へのフォールバック。
- [ ] 12スロット編集時のヒット判定、配置ロック、Undo/Redoを実地検証。
- [ ] 味評価とエフェクト結果の一致を検証。
- [ ] 1280×720・1920×1080、英語/日本語、reducedMotionを確認。
- [ ] ブラウザで操作レスポンスを固定条件で計測。
