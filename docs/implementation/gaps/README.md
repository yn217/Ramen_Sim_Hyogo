# 不足していた12システムの追加設計（実装前）

既存の [42コードモジュール](../modules.md) を監査した結果、ゲームを最初から最後まで破綻なく遊ぶために必要な下記12領域を**独立設計**した。全てのIDは `data/implementation/module-registry.json` の既存42件と新規12件を合わせた54モジュールで管理。

> これらは**仕様書のみ**。コード・素材・ゲーム本体の実装済みを意味しない。採用エンジンはADR-001で未決定。

| 番号 | モジュール | 優先 | 対象 | 仕様 |
|---|---|---|---|---|
| 1 | [SYS01](https://github.com/yn217/Ramen_Sim_Hyogo/issues/3) | P0 | タイトル・新規ゲーム・ロード・設定 | [title-menu.md](title-menu.md) |
| 2 | [TUT01](https://github.com/yn217/Ramen_Sim_Hyogo/issues/4) | P0 | 小春が教える段階的チュートリアル | [tutorial.md](tutorial.md) |
| 3 | [TRADE01](https://github.com/yn217/Ramen_Sim_Hyogo/issues/5) | P0 | 仕入れ・購入・在庫・詰み防止 | [procurement.md](procurement.md) |
| 4 | [BAL01](https://github.com/yn217/Ramen_Sim_Hyogo/issues/6) | P0 | 食材・技法・器・評価の数値カタログ | [balance-data.md](balance-data.md) |
| 5 | [SCREEN01](https://github.com/yn217/Ramen_Sim_Hyogo/issues/7) | P0 | タイトル〜試食〜店まで画面別UI | [screens.md](screens.md) |
| 6 | [QUEST01](https://github.com/yn217/Ramen_Sim_Hyogo/issues/8) | P1 | 目標/クエスト追跡 | [quests.md](quests.md) |
| 7 | [JOURNAL01](https://github.com/yn217/Ramen_Sim_Hyogo/issues/9) | P1 | 研究ノート・図鑑・レシピ比較 | [journal.md](journal.md) |
| 8 | [CUSTOMER01](https://github.com/yn217/Ramen_Sim_Hyogo/issues/10) | P1 | 注文・客層・接客の結果 | [customers.md](customers.md) |
| 9 | [AUDIO01](https://github.com/yn217/Ramen_Sim_Hyogo/issues/11) | P1 | BGM/SE再生と音量 | [audio.md](audio.md) |
| 10 | [BALSIM01](https://github.com/yn217/Ramen_Sim_Hyogo/issues/12) | P1 | バランス検証シミュレーター | [balance-simulation.md](balance-simulation.md) |
| 11 | [ASSET03](https://github.com/yn217/Ramen_Sim_Hyogo/issues/13) | P0 | 素材のチェック・最適化・変換 | [asset-pipeline.md](asset-pipeline.md) |
| 12 | [BUILD01](https://github.com/yn217/Ramen_Sim_Hyogo/issues/14) | P0 | 開発環境・CI・配布 | [build-release.md](build-release.md) |

## 併読必須

- [棚卸し／未解決の判断事項](../coverage-audit.md)
- [統合データ契約](../interface-contracts.md)
- [Codexへの実装引き継ぎ](../codex-handoff.md)
- [段階的な検証と実装順](../milestones-testing.md)
- [料理・盛り付け](../cooking-plating.md)、[マップ・店舗](../world-simulation.md)、[ストーリー](../../story/gameplay-hooks.md)

## モジュールとアセット・コンテンツは別

- **54モジュール**はこれから作るコードの責務を指す。ソースコードが揃ったわけではない。
- **235件**の素材が制作台帳でplanned。表情EFX・小春のポーズも含む。
- **24 CFX**は料理画面の描画挙動（多くはコード実装）。別途素材235件に重複登録しない。
- **36イベント**は脚本・進行条件の初稿。ストーリー体験を動かすEventEngineは未実装。


**実装管理：** [親Issue #2](https://github.com/yn217/Ramen_Sim_Hyogo/issues/2) / [配布先・エンジンの正式決定（ADR-001 #15）](https://github.com/yn217/Ramen_Sim_Hyogo/issues/15)。各Issueは未実装の状態で登録。
