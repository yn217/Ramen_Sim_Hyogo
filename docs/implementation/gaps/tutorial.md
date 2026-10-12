# TUT01 — 段階的チュートリアル（P0）

**責務:** 初心者がストーリーを楽しみながらゲーム操作を覚える。既存の小春の明るく前向きなキャラクター性を利用し、長い強制説明を避ける。会話実行は`DIA01`、操作実行は既存`GameCommand`に委譲。

## 進行計画

1. PRO001：会話送り・選択肢。小春の「！」を発火し、スキップも可能。
2. PRO002：鍋/スープ選択、食材追加1つ、12具材枠の説明、プレビューと試食。
3. 失敗から改善：結果の「改善のヒント」を押す→分量/技法を1変更→再試食。
4. PRO003：五国マップ移動、イベントの目印、手帖・目標確認。
5. 初めての購入・初めての営業時だけ、それぞれ1〜2ステップの説明を**遅延提示**。

画面全体を操作不能な透明オーバーレイで覆わない。強調が必要な場合は対象要素にfocus/highlightを表示し、その他の操作は必要な場合だけ明示的に制限。操作不能要素の理由を表示する。

## データ／API

```ts
interface TutorialStep {
  id:string; version:number; contextScene:string; promptTextKey:string;
  completion:{type:"command_observed"|"event_completed"|"ui_confirm";key:string};
  highlightTarget?:string; skippable:boolean; prerequisites:string[];
}
interface TutorialProgress {version:number;completedStepIds:string[];skippedStepIds:string[]}
interface TutorialService {
  next(state:GameState,progress:TutorialProgress):TutorialStep|null;
  onCommandCommitted(command:GameCommand):void;
  skip(stepId:string):void;
}
```

進捗をSAVE01で永続化。条件判定は実際に**コミットされた**ゲーム操作/イベントだけで判定し、ボタンクリックだけでは達成にしない。UIで進捗の直接書換を禁止。

## リスク・設計ルール

- チュートリアルを飛ばしても食材/技法の解放条件が欠落しない。**導線と報酬解放は別**。
- セーブロードで同じヒントが無限表示されない。チュートリアル途中の料理の編集内容も復元。
- 初回用の食材・お金は初期ゲームデータで確保し、チュートリアル中に買い物できなくても必ず1杯試作できる。
- チュートリアル中でもセーブ可能。開放済みレシピを勝手に置換しない。
- 小春は失敗を責めず「やってみよう！」「次はこうしよう！」で促す。ja/en両方に翻訳キー。

## 受入条件

- [ ] 新規セーブで会話→食材投入→試食→改良→マップまで通過。
- [ ] 全ステップでスキップ・戻る・再起動/ロード後の復帰が可能。
- [ ] 不正な手順で進めてもハードロックしない（復帰・ヘルプあり）。
- [ ] 操作対象がドラッグ・クリックでき、画面の透明UIが操作を妨げない。
- [ ] 日英・1280×720・1920×1080・reducedMotionで成立。

## 技法の教え方（確定）

ローストの学習は「玉ねぎ選択 → **ローストボタンを1回押す** → 見た目/味が変化したことを確認」で完結。火加減や調理時間のミニゲームは挟まない。ミニゲームは独立画面の別機能で、チュートリアル進行の必須条件にしない。
