# JOURNAL01 — 研究ノート・図鑑・レシピ比較（P1）

**責務:** 小春の「失敗メモ」と五国の味の発見を、プレイヤーが後から参照できる知識システムにする。レシピの編集履歴は `COOK05`、在庫は `ING01`、地域解放は `MAP02` を真実源とし、**ノートが別のインベントリを持たない**。

## タブと表示

1. `recipeHistory`：レシピ名、作成日時(ゲーム内日付)、バージョン、試食評価6軸、技法、使用食材、盛付けプレビュー、改良理由。
2. `ingredients`：発見済み食材、産地(五国)、味の特徴/食感/対応技法、初回入手日。未発見はアイコンをシルエット化（ネタバレ文言を出さない）。
3. `techniques`：習得技法、適用可能カテゴリ、完成画像差分、初回成功レシピ。
4. `regions`：五つの地域で集めた手帖のしるし、訪問済み地点、イベントとNPC。
5. `tips`：実際の試食診断から導かれた改善ヒントを保存、未実行なら`Try again`ボタンで元レシピを複製して編集。

## データ契約

```ts
interface JournalEntry {
  id:string; kind:"recipe"|"ingredient"|"technique"|"region"|"tip";
  sourceId:string; discoveredAtGameDay:number; unlocked:boolean;
  titleKey:string; bodyKey?:string; tags:string[];
}
interface RecipeComparison {
  beforeRevision:number; afterRevision:number; changes:string[];
  beforeScore?:TasteScores; afterScore?:TasteScores;
}
interface JournalService {
  list(state:GameState,filter?:{kind?:string;query?:string}):JournalEntry[];
  compare(state:GameState,recipeId:string,revisionA:number,revisionB:number):RecipeComparison;
  // Caller supplies a fresh idempotency key for this action.
  retryRecipe(transactionId:string,recipeId:string,revision:number):GameCommand;
}
```

編集履歴のリビジョン参照が消えないよう、履歴は安定IDを持つ。ノートの注記は後から変更可能だが確定した評価結果/原価履歴は改ざんしない。「前よりおいしくなった」比較は同じrulesVersion同士を原則とし、評価ルールが異なる場合は明示。

## 受入条件

- [ ] 一度失敗したレシピに技法を適用した改良前後が同じ画面で比較できる。
- [ ] 食材・技法・地域のアンロック後のみ解説が見える。
- [ ] 図鑑から該当食材の店/地域/レシピへ辿れる（未開放なら理由を表示）。
- [ ] 検索フィルター、日英、セーブロード、レシピバージョン更新に対応。
- [ ] ノートの表示が在庫数や実際のレシピを勝手に書き換えない。
