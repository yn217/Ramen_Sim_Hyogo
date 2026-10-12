# Ramen Sim Hyogo — アセット制作台帳

## 収録状況

- 登録アセット: **239 件**（P0: 118、P1: 103、P2: 18）
- 実ファイル納品済み: **0 件**。すべて `planned`（未制作）。
- **マニフェスト:** [data/assets/asset-manifest.json](../../data/assets/asset-manifest.json)
- **制作仕様と権利確認:** [production-spec.md](production-spec.md)
- **制作チェックリスト:** [checklist.md](checklist.md)
- **生成品質の検収条件:** [acceptance.md](acceptance.md)

## 優先度

P0 = 最初の試遊版のための素材。P1 = 地域探索・イベント拡張。P2 = 演出と終盤コンテンツ。
各項目のプロンプトは**英語で記載**（画像/音声生成向け）し、ID・タイトル・保存先・レビュー項目を日本語で管理する。専門的な地理マスクは画像生成ではなくベクター制作作業の手順を記載している。

## 種別別プロンプト

- [キャラクター・表情・ポーズ](prompts/characters.md) — 24 件
- [小春の愛嬌ある表情・仕草](prompts/koharu-playful.md) — 24 件（[仕様](koharu-playful-spec.md)、[専用JSON](../../data/assets/koharu-playful-manifest.json)）
- [背景・ロケーション](prompts/backgrounds.md) — 15 件
- [世界地図・地域・ロケーションマーカー](prompts/world-map.md) — 16 件
- [食材の基本素材](prompts/ingredients.md) — 30 件
- [調理後の食材・具材差分](prompts/prepared-food.md) — 24 件
- [スープ・麺・油・ソース](prompts/broths-noodles-oils.md) — 18 件
- [器・盛り付けジオメトリ](prompts/tableware.md) — 10 件
- [UI・操作部品](prompts/ui.md) — 22 件
- [エフェクト・アニメーション](prompts/effects.md) — 8 件
- [キャラクター感情エフェクト](prompts/expression-effects.md) — 24 件（[仕様](expression-effects-spec.md) / [専用JSON](../../data/assets/expression-effects-manifest.json)）
- [BGM・効果音](prompts/audio.md) — 18 件
- [イベント用一枚絵](prompts/events.md) — 6 件

## 使い方

1. `checklist.md` からP0素材を選び、IDを控える。
2. 同じIDの [プロンプト](prompts/) を使う。小春素材は元PSDの人物同一性を保持する。図形情報が正確である必要のあるマップは先にベクター作業を行う。
3. レンダリング用成果物と、必要な元データ・マスクを指定パスに保存。
4. `asset-manifest.json` のstatusを `draft` に変更し、検収後に `approved` / `integrated` とする。
5. チェックリストの確認欄を更新する。

このディレクトリに**ゲーム画面全体を1枚で描いたモックアップは置かない**。背景・立ち絵・料理・UIを別々のアセットに分割すること。

## アセットを利用するコード

[実装モジュール一覧](../implementation/modules.md) と [会話EFX再生仕様](../implementation/dialogue-effects.md) を参照。素材の制作進行とコードの実装進行は別台帳で管理する。

## 5人の合成音声キャラクター（制作待ち）

小春以外は東北ずん子、東北きりたん、ONE、結月ゆかり、紲星あかりへ変更。基準立ち絵CH015/17/18/19/20、表情差分CH016/45/46/47/48を計画。ユーザーは合成音声ソフトを所持しているが、[キャラクター・音源・配布権の確認](voice-cast-licensing.md)が終わるまで制作承認・ゲーム組込・商用配布はできない。これらはすべて`planned`かつ`releaseAllowed:false`。画像・音声は未生成。
