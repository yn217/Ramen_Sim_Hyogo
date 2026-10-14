# Codex実装ハンドオフ（ゲーム設計 v1）

> **Codexへ渡すメイン指示書。** ゲームの一部は既にブラウザーで試遊可能。ただし下記の古い初期計画・PR番号を「現在も未実装」と読み替えない。実装済み範囲はmainとIssue/PRで確認する。

## 2026-10-14 最優先の確定差分（Codex／Claude 共通）

[最新料理画面モックアップ仕様](../game-design/cooking-mockup-2026-10-14.md) と [仕様PR #37](https://github.com/yn217/Ramen_Sim_Hyogo/pull/37) が料理画面について最優先。過去のUI配置・画像生成プロンプト・「味メモ」実装記録と矛盾する場合、最新の決定を優先する。

- 具材の位置移動は器上の**マウス／ポインタドラッグのみ**。方向パッド、上下左右ボタン、矢印キーによる移動、座標欄を削除する。Undo/Redo・自動盛り付け・ロックは維持。
- 自由記入の味メモ欄を**廃止**し、評価由来の料理ヒントは表示専用で維持。g/mlの直接入力も画面には出さない。調味料だけは**整数使用回数**を選ばせ、食材別の1回量マスタから既存内部gに換算する。保存旧データを暗黙に丸めない。
- 小春は**上半身〜腰、調理を案内する自然なポーズ**。腕2本・手2つ、二重の手・余剰指を許容しない。
- 器・スープ・麺・具材は**共通の3/4斜め俯瞰**。まず一杯の見本を合成して液面・内壁・前縁を合わせ、同一座標でレイヤーに分割する。従来の真上視点素材は削除しないが合成に混在させない。
- 担当分離：**Codex=アセット・マスク・Pixi描画**、**Claude=React/CSS/UI**。他者の編集ファイルへ無断で競合変更を重ねない。図だけの仕様で完成扱いにせず実ブラウザ操作と実画像で検収する。
- 主な追跡Issue：[#19](https://github.com/yn217/Ramen_Sim_Hyogo/issues/19)、[#7](https://github.com/yn217/Ramen_Sim_Hyogo/issues/7)、[#13](https://github.com/yn217/Ramen_Sim_Hyogo/issues/13)、[#6](https://github.com/yn217/Ramen_Sim_Hyogo/issues/6)。PR #32に存在した味メモUI等、実装履歴と最新仕様の差分を必ず検証する。



## 最初に読む順番

1. **[最新料理モックアップ（優先）](../game-design/cooking-mockup-2026-10-14.md)**、[概要](README.md)、[全体設計監査](coverage-audit.md)、[新しい12システム](gaps/README.md)
2. [54モジュール台帳](../../data/implementation/module-registry.json) / [12不足システム台帳](../../data/implementation/system-gap-registry.json)
3. [横断契約](interface-contracts.md)、[アーキテクチャ](architecture.md)、[技術選定](technology.md)
4. [既存料理設計](cooking-plating.md)、[世界と店舗](world-simulation.md)、[会話EFX](dialogue-effects.md)、[料理CFX](../effects/ramen-cooking-effects.md)
5. [ストーリー](../story/gameplay-hooks.md)、[アセット台帳](../../data/assets/asset-manifest.json)

## 指示（Codex）

- 仕様を勝手に簡略化しない。具材の12枠と、スープ/麺/タレ/器の別管理を維持。
- **ADR-001は採用決定済み：ブラウザ + Vite + TypeScript + React + PixiJS**。もう選定待ちを理由にGUIを延期しない。[詳細](technology.md)。
- 仕様ファイルは真実源。台帳の`status`をテスト・独立レビュー前にcompleteへ更新しない。ユーザーが求めていない仕様の変更は先にIssueにする。
- 1PR = 1機能的な縦スライス。**まずIssue #19の実際に操作できるブラウザ料理画面**を優先し、PR #17のドメインコードを再利用。起動→具材ドラッグ→ロースト1回押下→試食→再編集/保存を最短で通す。
- 毎PRで「変更ファイル」「使った仕様」「ユーザー操作」「実行したfocusedテスト」「未検証項目」「測定条件」「スクリーンショット/録画（必要時）」を簡潔に記録。
- ドメイン結果をアニメの表示タイミングで変化させない。旧画面の非同期返答が新画面へ割り込まないようキャンセルトークン/セッションIDを使う。
- GitHub Actions等のCIで型、データ参照、少数E2Eを検証。CIを通すためにテストデータの意味、測定条件、テスト件数を黙って変更しない。
- 料理・イベント・購入の財務更新は冪等。明るい主人公・失敗の再挑戦・五国順不同・低スコアでもストーリー進行という約束を保つ。
- 動作確認では、人が**実際にクリック/ドラッグ/入力/セーブロード**して成功することを検証。単純に関数内部の処理をなぞるだけのテストで済ませない。
- 出荷時までに元キャラ素材の利用条件と音声/効果音の権利を確認する。

## 推奨するPRの順（ブラウザ技術選定済み）

| スライス | 中心システム | 終了条件 |
|---|---|---|
| A 立上げ | BUILD01, DATA01/02, ASSET03 | ローカル起動・CI・テスト画像・辞書が動く |
| B 料理の一杯 | BAL01, ING01, COOK01-04, PLATE01 | 6食材/3技法、試食までヘッドレス + UI一画面 |
| C ゲーム入口 | SYS01, SCREEN01, SAVE01 | タイトル→新規→試作→保存再開 |
| D 初心者導線 | TUT01, TRADE01 | 購入→調理→試食→改良、在庫ゼロ救済 |
| E 冒険と解放 | MAP01/02, EVT01/02, QUEST01 | 一地域イベントで素材・技法を開放 |
| F 営業と振返り | CUSTOMER01, ECO01, DAY01, JOURNAL01 | 仕入→販売→評判/在庫/日次結果→研究ノート |
| G 仕上げ | AUDIO01, BALSIM01, QA等 | 五国順不同→大会→freeplay、失敗ケースと配布検証 |

この順は厳密な依存トポロジー順ではない。各スライスに必要な基盤モジュールは前提として部分実装すること。**UIだけ先に作って成功としない**。

## Codexに最初に渡すプロンプト例

```text
yn217/Ramen_Sim_Hyogo の docs/implementation/technology.md と docs/implementation/codex-handoff.md、
docs/implementation/gaps/README.md と全体の module-registry.json、
docs/game-design/cooking-mockup-2026-10-14.md を読んでください。
既に試遊可能な機能を維持しながら未完了の画面・アセット・操作を実装する作業です。
ADR-001は決定済みです。Vite + TypeScript + React + PixiJS でWebゲームを作り、
mainに統合済みの料理・ストーリー実装と既存ドメインロジックを再利用しながら
Issue #19のブラウザで実際に触れる料理画面を最優先で作ってください。
段階的な縦スライスで実装し、各PRに対応するIssue・仕様リンクと
独立テスト結果を記録してください。
食材12枠・五国順不同・小春の前向きな性格・購入/販売の冪等性を守ってください。
```

## 引継ぎ状態

- 既存42＋新規12＝**54件**という初期設計規模。現在の各モジュールstatusは台帳とmainのコード・PR証跡を参照し、初期状態の`planned`という記載を現況へ流用しない。
- 仕様/イベント/アセット台帳の登録は完了しているが、実働コード・テスト・正式パラメータ・最終素材は未完了。
- GitHub Issueの親タスクから各12システムへリンクし、実装単位と依存を追跡する。

## GitHub Issueナビゲーション

[実装親Issue #2](https://github.com/yn217/Ramen_Sim_Hyogo/issues/2)、[技術選定のADR-001 #15](https://github.com/yn217/Ramen_Sim_Hyogo/issues/15)、および [新12モジュールの子Issue #3〜#14](gaps/README.md) を利用。各子Issueの実装範囲と受入条件を1PRに対応付ける。

## 料理プロトタイプ実装の初期ケース

[料理操作仕様](../game-design/cooking-interactions.md)と[数値契約](cooking-prototype-contract.md)を読み、6食材・3技法・料理3例の**評価計算と12枠の実操作**を優先して実装する。[期待値テスト](../../data/tests/cooking-prototype-cases.json)の結果をハードコードせず、独立のCOOK03評価関数で計算。未解放の食材/技法と試食時の一度だけの在庫消費もテストする。

## 調理操作・ミニゲームに関する確定指示（後続実装者必読）

**通常調理は技法ボタンを1回押すだけ。** 玉ねぎを選び「ロースト」を1回押すと、ローストした状態/画像/味変化が決定的に確定する。火加減・温度・時間操作やタイミング判定を挟まない。コンフィ/ソテー/ピューレ/乳化にも同じ原則を適用。調理アニメーションは視覚的演出であり、品質の判定に関与しない。

**ミニゲームは料理とは別の独立機能**。[仕様](../game-design/minigames.md)。従来の料理操作仕様にあった`mode:"direct"/"manual"`分岐は撤回。COOK02の`applyTechnique`に手動ミニゲーム・手動温度/時間パラメータを追加しない。参加しなくても料理/試食/経営/ストーリーが完了できることを確認する。

## 5人の合成音声キャラクターへの配役変更（確定）

小春以外の話者は東北ずん子、東北きりたん、ONE、結月ゆかり、紲星あかりのみ。新IDと旧speakerId移行は[cast-migration.md](../story/cast-migration.md)。[voice-casting](../../data/voices/casting.json)から音声プロフィールを解決し、未収録音声は無音の文字会話として扱う。ストーリー36イベント・大会結果の新ID/日英ローカライズを検証すること。旧NPC立ち絵指示を復活させない。立ち絵/音源の商用・AI生成・再配布権について[権利確認](../assets/voice-cast-licensing.md)前に制作済み/リリース可能と記さない。

## 最新の第一優先：実際に触れるWeb試遊版（2026-10-12）

[決定済みADR](technology.md)：PCブラウザ、Vite + TypeScript + React（GUI）+ PixiJS（2D描画）。[Issue #19](https://github.com/yn217/Ramen_Sim_Hyogo/issues/19)が最優先。既存PR #17の実装基盤をつなぎ、まず起動→具材追加/ドラッグ→ロースト1クリック→試食→改良→保存が動くこと。テストケースを増やす前に**実画面を操作**し、起動URL・画面写真・未完成部分を報告。テストは壊れやすい保存/在庫とスモークだけは並行。

## タイトルからの2モード（UI実装の確定仕様）

[詳細仕様](../game-design/title-and-game-modes.md)：タイトルに「ストーリーモード」「ラーメン制作モード」の2大カードを置く。StoryはPRO001、イベント解放・在庫消費・ストーリー専用保存。Freeは実装済み食材・技法を最初からすべて選べ、在庫無制限（実際の数量をInfinityにはしない）、試食の在庫/通貨消費なし。両モードでCOOK採点とPixi描画は共通。Freeの料理制作画面を#19で先に動かし、Storyは次にPRO001へ接続する。両セーブは独立、設定のみ共有。[機械可読モード定義](../../data/gameplay/play-modes.json)。
