# 会話・立ち絵・24種感情エフェクト — コード仕様

参照：[画面構図](../ui/dialogue-layout.md)、[感情EFX制作仕様](../assets/expression-effects-spec.md)、[EFX24件JSON](../../data/assets/expression-effects-manifest.json)。

## 2026-10-15 追加：イベント開始時のトランジションと立ち絵／全画面CGの切替

Storyでは、**イベントを開く瞬間に画面遷移のエフェクトを再生**する。通常会話は背景＋立ち絵、重要イベントは**全画面イベントイラスト**。新食材を得る場面は会話/CGに続けてミニゲームへ遷移する。[Storyゲームプレイ仕様](../story/gameplay-hooks.md)／[遷移Issue #41](https://github.com/yn217/Ramen_Sim_Hyogo/issues/41)／[全画面CG #42](https://github.com/yn217/Ramen_Sim_Hyogo/issues/42)／[獲得ミニゲーム #43](https://github.com/yn217/Ramen_Sim_Hyogo/issues/43)。

- **TransitionController（アプリ/シーンの境界）**：イベントID→プレゼンテーション定義を読み、素材先読み、背景のcover、画面/立ち絵/CGの切替、reveal、入力許可までを管理する。セリフEFXを管理するEmotionEffectControllerと混ぜず、イベント開始/終了・ミニゲーム入場/復帰で共用する。
- **5つのプリセット**：通常会話のフェード、食材発見カットイン、ライバル登場ワイプ、章/大会の暗転→全画面CG、ミニゲーム開始ワイプ。任意のSE/BGMは再生ハンドルで制御し、他シーンの音を残さない。
- **DialogueRunner**：演出の後に初めて操作可能とするが、セリフ選択/分岐/lineId管理は以前と同じ。CGで立ち絵を退場/非表示にしても会話は継続でき、字幕/操作ボタンが見える配置とする。
- **安全性**：不正素材/遅い先読みは安全なフェード・既存立ち絵へフォールバック。スキップ/reducedMotionでは動きを簡略化し、アニメ終了は報酬やクリア判定を呼ばない。ポインタを透過する演出レイヤーと、短時間の入力ガード用レイヤーを分離する。
- **検収**：マップ→通常会話/重要CG/ミニゲームの各開始、連打・ロード失敗・途中キャンセル/離脱・セーブ再開・言語変更・reducedMotionを確認。1920×1080/1600×900/1280×720と日英でイベント画面の文字や絵が切れないこと。画像/音声は権利未承認のまま製品ビルドに含めない。

## 必要なコード

1. DialogueRunner：会話データを読み、行ごとの話者/立ち絵/ポーズ/表情ID/EFX/台詞キーをUIへ配る状態機械。
2. PortraitController：左右大きな立ち絵、話者の明暗、位置、反転、表情差分の切替を制御。ベース小春の容姿は変更しない。
3. AssetPreloader + SpriteSequencePlayer：EFX連番を先読みし、フレーム時刻からフレーム番号を決めて透明オーバーレイ描画。
4. AnchorResolver：表示立ち絵のボーン座標ではなく、アセットごとの正規化ローカルマーカー(head_top / temple_right / temple_left / eye_corners / shoulder_right)を使う。
5. EffectPolicy：連続台詞の中断、上書き、loop停止、同時主要EFX数上限、設定のreducedMotion対応。
6. DialoguePanel：会話欄、名前、テキストタイプ表示、選択肢、オート/スキップ/履歴、JP/ENの文字量に対応する折返し。

## 状態機械

~~~text
idle --start(dialogueId)--> loading
loading --assetsReady or fallback--> playing_line
playing_line --next--> playing_line | choice | complete
playing_line --skip--> complete
playing_line --auto--> playing_line (一行一回だけ開始)
choice --select--> playing_line | complete
any --sceneUnmount--> stopped (再生トークン無効化)
complete --return--> caller scene (元のレシピ編集状態維持)
~~~

- すべての行に不変のlineIdを持つ。描画フレーム数をlineIdやテキスト長から算出しない。
- 言語切替は同じlineIdのテキストを引き直すだけで、EFXを再発火しない。
- 行送り・スキップ・画面離脱は現在の連続EFXとボイス/効果音(将来)の再生ハンドルを停止。
- 遅延した非同期先読み結果が次のセリフに遡って表示されないよう、lineVersion/sessionVersionを比較する。
- 元の画面の状態（料理編集・保存前レシピ）はモードスタックに保存して復帰。会話演出用の前面レイヤーはポインタイベントを捕捉しない。

## ランタイムAPI案（TypeScript例、Godot採用時も同じ意味のI/F）

~~~typescript
type EmotionAnchor =
  | "head_top" | "temple_left" | "temple_right"
  | "eye_corners" | "around_head" | "shoulder_right" | "dish_top";
type EffectPlayback = "play_once" | "loop";

interface EffectRequest {
  assetId: string;                  // "EFX002"
  targetId: string;                 // characterId or dishId
  lineId?: string;                  // 再発火防止
  priority: number;
  playback?: EffectPlayback;       // データにあれば省略
}

interface PortraitLayout {
  targetId: string;
  transform: { x: number; y: number; scale: number; mirrored: boolean };
  localAnchors: Record<string, { x: number; y: number }>;
}

interface AnimationHandle {
  stop(): void;
  isRunning(): boolean;
}
interface EmotionEffectController {
  play(request: EffectRequest): Promise<AnimationHandle>;
  cancelTarget(targetId: string): void;
  cancelSession(dialogueId: string): void;
  setReducedMotion(enabled: boolean): void;
}
~~~

位置は baseSprite のサイズとtransformから得る。例えば座標系が左右反転した場合はhead_topは同じ頭に追従し、temple_left/rightの**解釈はキャラクターのローカル左右**で固定する。eye_cornersは目元2点に分けて描画する。立ち絵顔差分の基準点は基準PSDの同一キャンバスと整合すること。

## 描画層の分離

- Layer 0: 背景/場所
- Layer 10: 通常ゲーム地形
- Layer 20: キャラクター立ち絵
- Layer 25: 目元の涙等（必要な場合）
- Layer 30: 頭上/肩の感情EFX
- Layer 40: 会話枠・名前・セリフ
- Layer 45: 台詞選択肢・操作
- Layer 50: フォーカス/モーダル（入力ブロックはモーダルだけ）
- 料理専用のdish_topは料理プレビュー内の相対レイヤーに表示し、会話枠より手前へ出さない。

## 再生コスト

- メタデータを起動/シーン移行時に一度検証、フレーム画像は必要なEFXだけプリロード。
- EFX001〜EFX024は 512px マスタ、256px 実行時画像を想定（容量が大きければアトラス化）。SpriteSequencePlayerで描画オブジェクトを再利用。
- ゲーム内日数でアニメを進めず、monotonic animationTimeで計算。大きなフレーム遅延/背景タブ復帰は適切に進み/停止させる。
- 主要EFXは同話者に1つ。後続の強い演出で前のものをキャンセルし、最後に出したシーンのハンドルだけが残る。
- 動き軽減時は最も識別しやすい静止フレームを出し、明滅を避ける。
- APNG/WebPはプレビュー可能だがランタイムの正はPNG連番＋frameメタデータ。画像生成だけで全フレームの位置が揃うとは見なさない。

## 実際のシーケンス例

~~~text
[料理評価] 味の失敗要因を3つ検出
 -> TasteFeedback: "甘みが強すぎる"
 -> DialogueRunner: lineId = "taste_01"
 -> PortraitController: CH006 落ち込み
 -> EFX006 loop再生 (頭上、1.4秒周期)
 -> JP/ENのtextKey取得、会話ウィンドウ表示
 -> line_next
 -> EFX006 停止
 -> 次行: CH009 真剣 + EFX004 ひらめき
 -> 終了で料理編集画面・12スロット状態に戻る
~~~

## 受入テスト

- 右/左立ち絵を移動、拡縮、左右反転しても!/?/汗/涙が顔/頭に追従する。
- EFX007は目尻から発生、顔や台詞を不自然に覆わない。
- EFX001(loop)は行送り/スキップ/画面離脱で止まり、復帰後に幽霊EFXが残らない。
- 2つの会話行を素早く切替えても遅延ロードで旧EFXが再出現しない。
- JP⇔EN中に表情変更/音声/EFXが重複発火しない。
- reducedMotionでは静止フレームを表示し、どの感情か記号で認識できる。
- 1280×720、1920×1080でキャラ頭上、会話欄・スキップに被らない。
- 12具材ドラッグ中にキャラ小アイコンのEFXがポインタを遮断しない。

## 小春の新しい表情・仕草（CH021〜CH044）

[演技仕様](../assets/koharu-playful-spec.md)を参照。表情12件をCH001の顔レイヤー、仕草12件をposeIdで管理する。ポーズが変わると頭・目・肩のアンカーも変わるので、poseId別アンカー座標を持ち、EFXが追従すること。首の傾きなどが異なる場合は顔差分の位置合わせが必要。短い動作はレイヤー補間で再生し、スキップ/reducedMotionで停止・静止表示する。

## 登場人物5人と音声の紐付け（設計段階）

キャスト一覧：[新キャラクター台帳](../../data/dialogues/story-characters.json) / [音声ID対応表](../../data/voices/casting.json)。小春以外は東北ずん子、東北きりたん、ONE、結月ゆかり、紲星あかりの**5人**。地の文はキャストに含まない。NPC立ち絵CH015〜020、表情セットCH016/CH045〜CH048を権利未確認のplannedとして追加。各会話`speakerId`から立ち絵IDと`voiceProfileId`を解決する。旧人物IDは[移行表](../story/cast-migration.md)によって旧セーブだけを読み替える。音声未制作の間はセリフをテキストで再生し、ボイスの有無がゲーム進行を止めない。[権利確認](../assets/voice-cast-licensing.md)前に音声生成や画像素材を製品ビルドに含めない。
