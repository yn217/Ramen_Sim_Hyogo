# システム横断の契約（Codex実装用）

## 原則

- `GameState`の所有者はCORE01のみ。シーンUIの一時入力は各ViewModelで管理し、確定操作をCommandとしてCORE01へ送信。
- 純粋計算：BAL01→COOK02→COOK03、PLATE03、イベント条件、注文計画。これらは時間/描画/ネットワークと独立。
- 副作用：Save、Audio、アセットロード/ファイル出力等はアダプタ注入。Codex実装時にUIレイヤーから直接在庫や所持金を書き換えない。
- `result` とエラー理由は翻訳可能なコードにし、ドメイン内部に日本語文字列を固定しない。
- `gameDay`と実時間/アニメframeTimeを混同しない。
- 仕様はエンジン中立であり以下の型は**擬似TypeScript**、実ソースではない。

## 正規のCommandとドメインイベント

```typescript
type GameCommand =
 | {type:"NEW_GAME"; requestId:string;slotId:string;overwriteConfirmed:boolean}
 | {type:"BUY_INGREDIENTS";transactionId:string;offerId:string;quantity:number}
 | {type:"USE_TECHNIQUE";recipeId:string;slotId?:number;techniqueId:string}
 | {type:"CONFIRM_TASTING";transactionId:string;recipeId:string;recipeRevision:number}
 | {type:"PUBLISH_MENU";menuRevision:number;recipeIds:string[]}
 | {type:"COMMIT_SHOP_DAY";transactionId:string;gameDay:number;menuRevision:number}
 | {type:"END_DAY";transactionId:string;gameDay:number}
 | {type:"TRACK_QUEST";questId:string|null}
 | {type:"TUTORIAL_SKIP";stepId:string};
type DomainEvent =
 | {type:"IngredientPurchased";transactionId:string;ingredientId:string;quantity:number}
 | {type:"RecipeTasted";transactionId:string;recipeId:string;scoreId:string}
 | {type:"RegionVisited";regionId:string;visitId:string}
 | {type:"EventCompleted";eventId:string;occurrenceId:string}
 | {type:"ShopDayCommitted";transactionId:string;gameDay:number}
 | {type:"QuestCompleted";questId:string};
```

既存の`RECIPE_ADD_TOPPING`、`PLATING_MOVE`、`DIALOGUE_ADVANCE`等とのunion拡張。TUT01/QUEST01/JOURNAL01は**確定した**DomainEvent/保存済み状態を購読する。ビュークリックだけでは達成しない。

## 単一トランザクション

- 購入、試食の材料消費、店の日次営業、イベント報酬、チュートリアル救済は`transactionId`/`occurrenceId`の一意性により一度だけ適用。
- 書き換える残高/在庫/売上/報酬/完了フラグは同一のゲーム状態更新単位で確定。失敗時は**全て不変**。
- 確定した更新の再送には前回Resultを返すか、`already_applied`として明示。何もせず成功して見せるだけにしない。
- 画面のアニメーションや遅延アセットロードがドメイン状態を更新してはいけない。

## IDとデータの参照

| 系統 | 正のソース | 未完成 |
|---|---|---|
| 既存素材 | `data/assets/asset-manifest.json` | 235 planned |
| 表情EFX | `data/assets/expression-effects-manifest.json` | 実アニメ未制作 |
| 料理CFX | `data/effects/ramen-cooking-effects.json` | 実コード未実装 |
| ストーリー | `data/events/story-events.json`, `data/dialogues/story-dialogues.json` | エンジン未結合 |
| ja/en | `locales/ja/`, `locales/en/` | ゲームUIの不足文言あり |
| 食材/技法 | `data/ingredients/story-unlock-ingredients.json`, `data/techniques/story-unlock-techniques.json` | 名称・IDのみ、BAL01で実数値追加 |
| map geometry | `data/regions/story-regions.json`は名称と対応のみ | 実ポリゴン未制作 |

**同じIDの別意味を作らない。** 画像ID（`ING001`）と食材ドメインID（`ingredient.onion`）はマッピングを保持する。ストーリー側の解放IDと正式カタログのIDは完全一致が必要。

## 状態所有者のマトリクス

| データ | 書き込み主体 | 読む側 |
|---|---|---|
| recipe draft / 12 slots | COOK01 (CORE01経由) | SCREEN01, PLATE01, JOURNAL01 |
| ingredient qty / cash | ING01/TRADE01/ECO01 (CORE01でatomic) | procurement, cooking, shop |
| score / recipe diagnostics | COOK03 (+ COOK05履歴) | tasting, journal, customers |
| completedEventKeys / unlock | EVT01 (CORE01経由) | QUEST01, MAP02, UI |
| user tutorial progress | TUT01 (SAVE01) | UI, DIA01 |
| quest tracking preference | QUEST01 (SAVE01) | UI |
| scene stack / current scene | CORE02 | SYS01, SCREEN01 |
| BGM/SE play handles | AUDIO01（永続化しない） | scene adapter |
| animation play handles | FX01/CFX adapter（永続化しない） | UI/scene adapter |

## セーブバージョン

`schemaVersion`・`contentVersion`の移行対象を明記：チュートリアル進捗、購入トランザクション履歴(必要範囲)、救済の開催回、図鑑発見ID、追跡クエスト、日次営業の確定IDを追加。ビューモデル・演出フレームやオーディオハンドルは保存しない。

## 独立に検証すべきシナリオ

1. 新規ゲーム→会話→はじめての具材→試食→改良→マップ。
2. 食材屋で2個購入（連打送信）→在庫+2、残金−2×単価、以後リロードしても一度だけ。
3. 在庫0・残金0→救済→ラーメン試作可能、換金で無限に所持金を増やせない。
4. 料理12スロット→ロースト→盛付け→試食→ノートに改良前後を保存→販売→当日結果。
5. 五国をランダム順に達成→FIN001が開放、大会の評価結果3分岐→自由調理へ。
6. スキップ/日英切替/解像度変化/セーブ・ロードでEFX/CFXのレイヤーと結果が壊れない。

## 技法実行とミニゲームの境界（確定）

通常調理の`APPLY_TECHNIQUE`は`requestId`、`recipeId`、`targetId`、`techniqueId`のみを要求。温度・火加減・時間・反射神経・ミニゲームスコアを入力しない。ワンクリックでレシピ状態と視覚アセットが決定的に更新され、CFX演出は結果を変更できない。

[ミニゲーム仕様](../game-design/minigames.md)の進行・スコアは通常調理と別保存領域で、COOK02の`mode:manual`に統合しない。

## ストーリー／自由料理モードの状態境界

[タイトル・モード契約](../game-design/title-and-game-modes.md)を正とし、アプリ層が`PlayMode`と`resourcePolicy`/`unlockPolicy`/`saveNamespace`を持つ。Storyは在庫/資金/イベントを変更し、Freeは利用可能な素材を無制限使用可能だが在庫/資金/イベント更新はゼロ。両方とも同じCOOK03評価関数を使用。Freeに架空の巨大在庫や`Infinity`を置かない。Story/Free/設定の保存域は分離し、セッションの切替はタイトル経由。React/Pixiに互いに独立したモード判定を実装しない。
