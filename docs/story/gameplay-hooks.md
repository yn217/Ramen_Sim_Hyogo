# ストーリーをゲームで動かすためのデータ契約

**現状はイベントと会話の設計データを登録しただけで、ゲーム本体への組み込みは未実装。** [実装仕様](../implementation/world-simulation.md) のEventEngine/DialogueRunner/SaveServiceが本書に従ってイベントを再生する。

## 参照契約

- イベントをロード：`data/events/story-events.json` の `events[]`
- 会話をロード：`data/dialogues/story-dialogues.json` の `dialogues[]`
- ローカライズをロード：`locales/{ja,en}/story.json`
- キャラ/地域/食材・技法：`data/dialogues/story-characters.json`、`data/regions/story-regions.json`、`data/ingredients/story-unlock-ingredients.json`、`data/techniques/story-unlock-techniques.json`
- 同一の食材/技法IDは将来の正式カタログに移行予定。今は**物語報酬用のID・表示名のみ**で、味や原価の数値が未設定。
- データ内の `regionId` は架空地名。兵庫県モチーフの地形クリックマスクと結び付けて利用する。

## イベント構造（JSON）

~~~json
{
  "id": "AW001",
  "category": "main",
  "regionId": "region.shionagi",
  "titleKey": "story.AW001.title",
  "requiresCompleted": ["PRO003"],
  "dialogueId": "dialogue.AW001",
  "objective": { "type": "dialogue_complete" },
  "rewards": [
    { "kind": "unlockIngredient", "id": "ingredient.onion" },
    { "kind": "unlockTechnique", "id": "tech.roast_onion" }
  ],
  "repeat": { "mode": "once" }
}
~~~

`requiresCompleted` はイベント完了フラグを参照し、イベント中の操作/会話ノードは分離する。EventEngineは一つのイベントを複数回実行しても同じ報酬を二重付与しない。

## 会話ノードと表情・エフェクト

各 `dialogues[].nodes[]` の `type:"line"` は `speakerId` と `textKey` を持ち、必要なら `expressionId` と `effectId` を持つ。表情参照はCH001〜CH014、感情EFXはEFX001〜EFX024の既存台帳に対応。会話行の変更時に以前のEFXを停止。

`type:"choice"` ノードは `options[].next` で選択肢ごとの返答行へ遷移。最終的に本筋へ復帰する。選択肢で行き先地域を強制せず、好きな順番で旅できることを守る。

## 感情演出の目安

| 心情 | 表情＋効果 | 例 |
|---|---|---|
| 喜び | CH003＋EFX009 | 新食材発見、仲間との食事 |
| 驚き | CH004＋EFX002 | 初めての技法を知る |
| ドジ・照れ | CH004＋EFX005 | お玉を飛ばす、具材を転がす |
| 疑問 | CH005＋EFX001 | 味の秘密を考える |
| ひらめき | CH009＋EFX004 | 失敗の改善案 |
| 玉ねぎの涙 | CH007＋EFX007 | 感情の落ち込みではなく玉ねぎ |

## FIN002 大会結果のフック

`FIN002.objective.type="contest_entry"` は、ユーザーが確定したレシピを一杯出品したときに完了する。コンテスト採点は [料理評価](../implementation/cooking-plating.md) の得点を参考に別の`ContestJudge`で評価。**会話の選択肢の文言や固定シナリオでは勝敗を決めない。**

実装側が順位・スコアから `champion` / `finalist` / `encouraged` に分類し、[結果ごとの会話](../../data/dialogues/contest-result-dialogues.json) を挿入してからFIN003へ進む。閾値は技術設計時に決定し、定義ファイルに保持する。低評価でもコンテストの再挑戦とFIN003への前進が可能。

## cookingイベントとプレイヤーの実際の結果

`recipe_experiment` はプレイヤーによる操作とシナリオ演出の関係を明示する必要がある。既定案：料理が評価済みかつ診断に該当する弱点がある場合にヒントイベントを表示。該当しない場合は別の「試しに作ってみた」会話を使い、完成品を強制的に失敗へ上書きしない。代替会話本文は**未制作**なので実装タスクとして残す。

## 季節イベント

`repeat.mode="seasonal"` の場合、`occurrenceKey` をシーズンと開催年で解決する。開催中だけリスト表示。過去の参加フラグを理由に翌年の参加を禁止しない。現在のデータは開催季節のみ指定しており、開催日程と行動コストは未決定。

## データ検証とエラー対策

- すべての requiresCompleted に存在するイベントIDがあり、本編16件の必須依存が巡回しない。
- すべての dialogueId / node.next / choice.next と ja/en テキストキーが存在。
- 顔差分とEFXは既存アセットマニフェストIDを参照。素材がまだ未制作なら安全なプレースホルダーで再生。
- すべての unlockIngredient/Technique は暫定ID表にある。正式図鑑への移行後もID参照切れを防ぐ。
- 言語切替・スキップ・ゲームロードで報酬/演出を二重発火させない。
- 書き込み失敗時に進行フラグだけ進めず、報酬と完了状態を同一トランザクションで保存。

## 不足する素材と今後の実装タスク

小春以外の5人（東北ずん子、東北きりたん、ONE、結月ゆかり、紲星あかり）について、CH015〜020の再割当とCH045〜048の表情差分制作仕様を登録。すべて権利未確認・素材未制作（planned）。既存キャラクターの名称/姿と各音声ソフトの利用規約を別々に検証するまで、外部配布ビルドへ同梱しない。小春六花の提供PSDについても商用・改変/配布条件を確認する。

イベントの日本語セリフは初稿。英語翻訳も初稿であり、ネイティブレビュー・UI幅・ボイス収録対象は今後の作業とする。

## 配役更新（旧ID→新ID）

会話グラフの`speakerId`は小春＋5人のみを使用。地の文は非登場人物として維持する。旧セーブとの移行は[配役移行表](cast-migration.md)を参照。イベントID、報酬、地域と大会スコア判定は不変。[音声・画像権利確認](../assets/voice-cast-licensing.md)を配布ゲートへ追加する。
