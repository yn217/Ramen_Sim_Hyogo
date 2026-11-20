# ストーリーをゲームで動かすためのデータ契約

> **現行ルール（2026-10-24、ユーザー確認・AGENTS.md優先）:** 獲得ミニゲームは任意であり、未実施・失敗・キャンセル・未実装でもストーリー、通常イベント報酬、後続イベント、地域解放は進行する。成功時だけ対応する初回食材解放と在庫3個をイベント報酬とは分離した冪等処理で付与する。失敗・キャンセル時は食材を付与せず、後から再挑戦可能とする。下記の旧「クリア必須」仕様は superseded。

**現状はStoryマップ/会話の一部と、食材獲得用の収穫タイミングゲームがブラウザで動作する。** 全画面CGなど未実装の演出は残る。[実装仕様](../implementation/world-simulation.md) のEventEngine/DialogueRunner/SaveServiceと獲得セッションが本書に従ってイベントを再生する。

## 旧仕様（superseded）：2026-10-15 Storyイベント開始の画面遷移、立ち絵／全画面CG、食材獲得ミニゲーム

> ユーザー要望：**イベント開始時に画面遷移のエフェクトを入れる**。通常会話は立ち絵、重要イベントは全画面CG。**Storyの新食材獲得はイベント中のミニゲームクリアを条件にする**。Free（自由制作）は全食材/全器が使える従来の無制限契約を維持する。追跡：[遷移 #41](https://github.com/yn217/Ramen_Sim_Hyogo/issues/41)、[立ち絵/CG #42](https://github.com/yn217/Ramen_Sim_Hyogo/issues/42)、[獲得ミニゲーム #43](https://github.com/yn217/Ramen_Sim_Hyogo/issues/43)。

### イベント開始演出（最優先）

- Storyマップのイベントタップ/プロローグ自動開始から、**共通トランジション**を再生してから会話/CGを開く。従来の「クリックした瞬間に会話画面へ切替」ではなく、`idle → preloading → cover → scene_swap → reveal → interactive`を一元管理。イベントが複数起動しないよう短い遷移区間だけ入力を守る。
- 通常会話：`portrait_fade`（軽い暗転、背景→立ち絵/会話欄フェード、目安150〜300ms）。新食材発見：`discovery_cutin`（背景暗転→ハイライト/カットイン→イベント会話/CG→ミニゲーム）。ライバル登場：`dramatic_wipe`（暗転とSE→立ち絵スライドイン）。章・大会の重要場面：`chapter_cg`（暗転→全画面イラスト/イベント名→台詞）。ミニゲーム開始：`minigame_wipe`（会話/CG→ワイプ→ゲーム画面）。エフェクトは固定例で、各イベントはデータで選択可能。
- event presentation metadata（**型案**）：
  ```ts
  type Presentation = {
    mode: "portrait" | "cutin" | "fullscreen_cg";
    enterTransition: "portrait_fade" | "discovery_cutin" | "dramatic_wipe" | "chapter_cg" | "minigame_wipe";
    illustrationAssetId?: string;
    portraitIds?: string[];
    musicCueId?: string;
    soundCueId?: string;
  };
  ```
  実コード/既存JSONと互換性を精査して採用する。未設定イベントは安全な`portrait_fade`と登録済み背景/立ち絵へフォールバック。実在しないCGを参照・表示できたふりをしない。
- イベントCGは**16:9の全画面イラスト**を中心に、字幕・名前表示・次へ/スキップが見えるよう安全領域を確保。通常会話は左右立ち絵と表情差分＋EFX。どちらも日本語/英語のセリフ長へ対応し、画面中央に過大なUIを被せない。
- 最小限の背景・CG・立ち絵を非同期先読み。失敗時は暗転のまま固まらず、既存会話へフォールバック。旧イベントの遅いロード、タブ復帰/アンマウント、二重入力により幽霊CG・古いEFXが出ないようセッショントークンで取消。
- 設定`reducedMotion`ではワイプ・ズーム・点滅・強いフラッシュを使わず即時切替/静止フェード。スキップ/オート/再開も同じ最終画面に収束する。**画面演出はゲーム進行・食材付与・報酬に一切副作用を持たない**。

### 旧仕様（superseded）：Story食材獲得はミニゲーム成功が解放条件

- 既存の`objective.type: dialogue_complete` + `rewards:unlockIngredient`の**会話終了時無条件解放は今回の仕様と不一致**。食材を得るイベントは会話で紹介→獲得用ミニゲーム→成功リザルト→食材解放/初回在庫を**同一の確定トランザクション**で保存する流れへ移行する。**ミニゲームの開始演出・スキップ・結果画面の表示自体では付与しない**。
- `acquisitionMinigameId`・`ingredientId`・`rewardQuantity`・`retryPolicy`はID参照で定義する。初期11イベントは、収穫タイミングを3回成功、1往復2.5秒、中央25%の成功帯、1回失敗後に再挑戦可能、対象食材の初回3個付与で統一する。機械可読設定は `data/minigames/harvest-timing.json` と `data/minigames/story-acquisitions.json`。最初のプロローグ食材を手に入れる前でも開始できる。
- 失敗・中断時は未獲得のまま再挑戦。二重クリック、イベント再入、ロード/再挑戦で報酬を重複付与しない。**旧セーブで既に解放した食材を遡って奪わない**。初回獲得前にShopを使ってミニゲーム条件を迂回させず、獲得後の仕入れ/補充は既存の経済ルールに従う。
- Freeの料理は完全に独立：ミニゲーム未クリアでも全食材（技術的なデータ/描画未完成を除く）にアクセスでき、Storyのイベント・在庫・資金・図鑑を変えない。通常料理のロースト/鶏だしは一押しで確定し、ミニゲームを調理画面へ混ぜない。
- 受入：Storyマップ→**イベント開始演出**→会話立ち絵/全画面CG→ミニゲーム→成否演出→Story復帰、成功時1回のみ食材獲得→料理→保存/再開を実操作。失敗/連打/遷移キャンセル/旧セーブ、Ja/En・1920×1080/1600×900/1280×720で確認。ドラフト画像や未許諾アセットを完成・配布可とみなさない。

**適用順位：** 本節は従来の「会話を見れば食材を入手」「ミニゲーム不要でStoryの全食材を取得可能」と解釈できる過去の例より優先する。下の既存イベントJSON例は取得前の形を示す説明用であり、実行時の獲得条件・報酬は上記の機械可読設定と原子的な確定処理を正とする。食材解放11イベントの成功経路はブラウザ確認済みで、8地域イベントの失敗・再挑戦・再読込後の冪等性、およびPRO001の保存失敗再試行も確認済み。獲得対象別の短い小春の成否反応は日英実装済み。残りはPRO002/AW001等の全イベント失敗経路、Story全編到達性・旧セーブ移行の横断確認、イベント導入会話との連続性、CG/地域背景/音素材の統合である。BG017はAW001専用のdraft背景で、配布承認を意味しない。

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
