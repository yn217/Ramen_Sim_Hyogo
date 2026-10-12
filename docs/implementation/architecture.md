# アーキテクチャ仕様

## 依存方向（重要）

~~~mermaid
flowchart TD
UI["画面/UI・入力"] --> APP["アプリケーション制御・Command"]
APP --> DOMAIN["ドメイン：料理・評価・イベント・経営"]
APP --> DIALOGUE["会話状態機械"]
UI --> RENDER["2D描画アダプタ"]
DIALOGUE --> ANIM["感情演出制御"]
ANIM --> RENDER
DOMAIN --> DATA["静的データ・検証済みID"]
APP --> SAVE["セーブポート"]
APP --> LOC["ローカライズ"]
~~~

ドメイン層はレンダラ、UIウィンドウ、フレーム時間へ依存しない。描画層も料理評価を書き換えない。画面は状態を読み、編集操作を **Command** として送る。Commandは検証後に新状態と発火イベントを返す。イベントは必要なサービスにのみ配信する。

## コード境界

- Domain：レシピ、調理変換、味評価、自動配置の幾何演算、条件・報酬の計算。副作用を持たない関数を基本とする。
- Application：探索/料理研究/会話/営業/セーブをまとめるステートマシン。状態遷移を単一の責務に限定。
- Adapter：レンダラ、入力、音、アセット読み込み、永続化。採用エンジンの具体的クラスはここに集約。
- UI：会話表示、ドラッグ、キャラクタープレビュー、イベント選択、レシピ画面。状態を直接変えない。
- Content：data/以下のID付き静的データ、locales/以下のja/en辞書、assets/以下の個別画像・音声。

## アプリ状態

状態は最低以下に分ける。UI編集中も背景営業シミュレーションを暗黙に進めない。

- global: scenarioFlags, day, season, money, fame, reputation, inventory, unlockedIds
- scenes: mode（map/cooking/shop/event/dialogue）、対話の復帰先、選択地域
- cookingSession: recipeDraft、12個までのslots、platingEdits、undoStack、試食履歴
- dialogueSession: dialogueId、lineId、speaker、表情ID、EFX状態、オート/スキップ、会話ログ
- settings: language（ja/en）、effectsReducedMotion、volume、controls
- save: schemaVersion、lastSavedAt、contentVersion

**派生データ**（味点数、販売結果、画像合成の描画オブジェクト）は原則セーブしない。再計算できるものは再計算し、確定済み試食結果/営業実績は記録する。

## ステート遷移

~~~mermaid
flowchart LR
Map["ワールドマップ"] --> Explore["食材探索"]
Explore --> Map
Map --> Cooking["料理研究"]
Cooking --> Taste["試食"]
Taste --> Cooking
Cooking --> Shop["店舗営業"]
Shop --> Day["日次結果"]
Day --> Map
Map --> Dialogue["会話イベント"]
Cooking --> Dialogue
Dialogue --> Return["元の画面を復帰"]
Return --> Map
Return --> Cooking
~~~

会話を重ねたときに元のrecipeDraftとドラッグ編集履歴を**破棄しない**。画面遷移先を会話結果だけで決めず、復帰用モードスタックに保存する。ゲーム日付と描画フレームは別の時計。

## パフォーマンス/安全性

- 立ち絵+24種EFXは素材の初回ロード時に必要なものだけ非同期に読み込む。表示中アセットとレイヤーは使い回す。
- 1フレームごとに画像をデコードしない。アニメは時間差からフレームを算出して描画、非表示で停止。
- 12具材の自動配置は料理/器/配置が変更された時のみ。ドラッグ中に全候補再探索しない。
- 透明な全面オーバーレイで入力を遮断しない。モーダルのみ意図的に入力遮断し、その範囲とレイヤー順をテスト。
- 切り替え頻度が高いUIでセーブやJSON再パースを行わない。描画遅延によって調理結果が変わらない。
- 決定性のある評価と配置はデータ版および固定seedを使い、フレームレート非依存にする。

## テスト可能性

乱数、時計、素材ローダー、ストレージ、ローカライズをDIし、ドメインロジックはヘッドレス単体テスト可能とする。E2Eは必要な少数のユーザー動作を確認し、すべての計算組み合わせをブラウザでテストしない。
