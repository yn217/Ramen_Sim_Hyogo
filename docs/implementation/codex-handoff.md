# Codex実装ハンドオフ（ゲーム設計 v1）

> **Codexへ渡すメイン指示書。** これらは設計文書のみであり、ゲームのコードはまだ作っていない。

## 最初に読む順番

1. [概要](README.md)、[全体設計監査](coverage-audit.md)、[新しい12システム](gaps/README.md)
2. [54モジュール台帳](../../data/implementation/module-registry.json) / [12不足システム台帳](../../data/implementation/system-gap-registry.json)
3. [横断契約](interface-contracts.md)、[アーキテクチャ](architecture.md)、[技術選定](technology.md)
4. [既存料理設計](cooking-plating.md)、[世界と店舗](world-simulation.md)、[会話EFX](dialogue-effects.md)、[料理CFX](../effects/ramen-cooking-effects.md)
5. [ストーリー](../story/gameplay-hooks.md)、[アセット台帳](../../data/assets/asset-manifest.json)

## 指示（Codex）

- 仕様を勝手に簡略化しない。具材の12枠と、スープ/麺/タレ/器の別管理を維持。
- **実装着手前にADR-001を確認**。未確定なら、画面エンジンに依存しない純粋ドメイン/JSON検証だけ実装可能。仮にTS＋PixiJS＋DOMを提案する場合も、その採用決定を仕様に勝手に書き込まない。
- 仕様ファイルは真実源。台帳の`status`をテスト・独立レビュー前にcompleteへ更新しない。ユーザーが求めていない仕様の変更は先にIssueにする。
- 1PR = 1機能的な縦スライス。初期はBUILD01/ASSET03→BAL01/TRADE01→SYS01/SCREEN01/TUT01の順番が目安。必要な基本モジュールから実装。
- 毎PRで「変更ファイル」「使った仕様」「ユーザー操作」「実行したfocusedテスト」「未検証項目」「測定条件」「スクリーンショット/録画（必要時）」を簡潔に記録。
- ドメイン結果をアニメの表示タイミングで変化させない。旧画面の非同期返答が新画面へ割り込まないようキャンセルトークン/セッションIDを使う。
- GitHub Actions等のCIで型、データ参照、少数E2Eを検証。CIを通すためにテストデータの意味、測定条件、テスト件数を黙って変更しない。
- 料理・イベント・購入の財務更新は冪等。明るい主人公・失敗の再挑戦・五国順不同・低スコアでもストーリー進行という約束を保つ。
- 動作確認では、人が**実際にクリック/ドラッグ/入力/セーブロード**して成功することを検証。単純に関数内部の処理をなぞるだけのテストで済ませない。
- 出荷時までに元キャラ素材の利用条件と音声/効果音の権利を確認する。

## 推奨するPRの順（エンジン決定後）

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
yn217/Ramen_Sim_Hyogo の docs/implementation/codex-handoff.md、
docs/implementation/gaps/README.md と全体の module-registry.json を読んでください。
まだ未実装のゲームを作る作業です。
まず ADR-001（実装エンジン/配布先）が確定しているか確認し、未決なら
エンジン非依存のデータ検証・GameState/Commandの設計だけを進め、
UIフレームワークの採用を決め打ちしないでください。
段階的な縦スライスで実装し、各PRに対応するIssue・仕様リンクと
独立テスト結果を記録してください。
食材12枠・五国順不同・小春の前向きな性格・購入/販売の冪等性を守ってください。
```

## 引継ぎ状態

- 既存42＋新規12＝**54件**、全て`planned`。
- 仕様/イベント/アセット台帳の登録は完了しているが、実働コード・テスト・正式パラメータ・最終素材は未完了。
- GitHub Issueの親タスクから各12システムへリンクし、実装単位と依存を追跡する。

## GitHub Issueナビゲーション

[実装親Issue #2](https://github.com/yn217/Ramen_Sim_Hyogo/issues/2)、[技術選定のADR-001 #15](https://github.com/yn217/Ramen_Sim_Hyogo/issues/15)、および [新12モジュールの子Issue #3〜#14](gaps/README.md) を利用。各子Issueの実装範囲と受入条件を1PRに対応付ける。

## 料理プロトタイプ実装の初期ケース

[料理操作仕様](../game-design/cooking-interactions.md)と[数値契約](cooking-prototype-contract.md)を読み、6食材・3技法・料理3例の**評価計算と12枠の実操作**を優先して実装する。[期待値テスト](../../data/tests/cooking-prototype-cases.json)の結果をハードコードせず、独立のCOOK03評価関数で計算。未解放の食材/技法と試食時の一度だけの在庫消費もテストする。
