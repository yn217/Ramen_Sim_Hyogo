# CUSTOMER01 — 客層・注文・接客リアクション（P1）

**責務:** 店舗営業をプレイヤーに理解しやすくするため、既存 `ECO01`（売上計算）と`COOK04`（評価コメント）をつなぐ。オーダー生成、メニュー選択、提供結果、客別感想、再来店傾向を管理。シミュレーション結果は再現可能で、見た目のNPCアニメとは分離。

## 客層・購入と評価

- 客層: 地元客、観光客、ラーメン通、洋食好き、新しい味好き。好みは属性重み（taste/texture/visual/novelty/price）としてデータ定義。
- 注文: 日付、店の評判、季節、在庫、値段、客数設定から`demand`を生成。店が持つメニューから客の選好で選ぶ。
- 提供: 注文時点で在庫と材料所要量を検証。実際に販売できる皿数を上限とし、売上=売値×提供数。食材消費はSALE_COMMITTEDと同時確定。
- 評価: 完成レシピの確定 `TasteScores` を各客層嗜好で解釈して、テキストキー/改善ヒントを返す。`Fame`と`Reputation`は別の変数。
- 同じ`gameDay`・`shopMenuRevision`・`rulesVersion`・`seed`なら同じ注文/売上/反応。表示アニメによる変更なし。

## API

```ts
type CustomerArchetype={id:string;nameKey:string;weights:Record<string,number>;
 priceSensitivity:number;regionPreferences:string[]};
type Order={orderId:string;customerTypeId:string;recipeId:string;quantity:number};
type ServiceDayPlan={gameDay:number;menuRevision:number;seed:string;orders:Order[]};
type ServiceDayResult={transactionId:string;served:Order[];unserved:Order[];
 revenue:number;ingredientConsumed:Record<string,number>;
 feedback:Array<{orderId:string;textKey:string;reputationDelta:number}>};
interface CustomerService {
 planDay(input:{gameDay:number;menuRevision:number;seed:string}):ServiceDayPlan;
 commitDay(plan:ServiceDayPlan,state:GameState):{state:GameState;result:ServiceDayResult};
}
```

不正メニュー・未入手レシピ・在庫不足は明示的に「提供できない」と表示し、売上が負数になったり在庫をマイナスにしない。連続「営業開始」押下やロード後再適用は`transactionId`で冪等化。

## 演出・UI

営業前：メニュー数/価格/必要食材/来客予測（必ず予測と表示）。営業結果：客層ごとの短い反応、利益、評判/知名度の前後、在庫消費、売れたレシピ。小春のリアクションは会話/EFXで表示。客数0の日も営業結果画面へ進める。

## 受入条件

- [ ] 同一種/入力seedで売上とコメントが一致。seedを変えてもルールを破らない。
- [ ] 在庫不足の注文は提供しない。売上・原価・消費量が一致。
- [ ] FameとReputationが独立に増減する。失敗で一気にゲーム進行不能にならない。
- [ ] 同一日に営業二重確定しない。SAVE/LOAD後にも同じ。
- [ ] プレイヤーの試食スコアを変更せず、客の嗜好で反応が変わる。
