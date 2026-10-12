# QUEST01 — クエスト・次の目的・イベント追跡（P1）

**責務:** 「自由に五国を巡れる」一方、次に何をするか迷わない目的管理。EventEngineの真実状態を参照して**派生表示**する。イベント報酬処理は `EVT01` が担い、このサービスは二重付与しない。

## クエスト種類

- `main`：PRO001〜FIN003 の章進行。五国訪問順は任意で、5地域クリアの進捗 `0/5`〜`5/5` を集計。
- `regional`：地域の素材・技法を発見する目標。プレイヤーの好みでトラックする。
- `cooking`：たとえば「玉ねぎをローストする」「薄味を改善して試食する」。完成済みの成果を誤って未達扱いしない。
- `festival`：季節/年で再発するイベントの参加目標。開催外は予告だけ表示。
- `daily`：任意の今日の目標。新たな回収型報酬は初期版では不要。

## 状態/API

```ts
type GoalCondition =
 | {kind:"eventComplete";eventId:string}
 | {kind:"recipeAction";techniqueId?:string;requiredCount:number}
 | {kind:"regionVisit";regionId:string}
 | {kind:"contestSubmitted";contestId:string};
interface QuestDefinition {id:string;titleKey:string;descriptionKey:string;type:string;
  conditions:GoalCondition[]; prerequisiteIds:string[]; rewardEventId?:string}
interface QuestView {id:string;progress:number;target:number;status:"locked"|"available"|"active"|"complete";
  navigateToScene?:string;disabledReasonKey?:string}
interface QuestService {list(state:GameState):QuestView[];track(questId:string):void;}
```

目標達成の判定は受理済みのDomainEvent/保存済み実績を入力とする。単に「会話を見た」だけで料理作成目標を達成としない。複数回到来したイベントでも実績を重複計上しない。

## UI

左上の小さな「今のおすすめ」1件、一覧画面の「メイン」「地域」「料理」「祭り」、マップの該当地域アイコン。押すと関連画面へ移動、未開放なら理由を示す。追跡先は複数を持たず原則1つ、プレイヤーは「追跡しない」を選べる。小春の元気な短いヒントは必要に応じテキストキー化。

## 受入条件

- [ ] 五国の順番を変えて進めても5/5の進捗が正しい。
- [ ] 進行中のクエストが全て消えても、探索/調理が継続できる。
- [ ] 1回の料理技法を複数回のイベント配送で重複カウントしない。
- [ ] クエスト完了は一つのイベント報酬しか確定せず、Quest側の二重付与なし。
- [ ] 日英表示、セーブロードと季節再開催の更新、未解放遷移の防止。
