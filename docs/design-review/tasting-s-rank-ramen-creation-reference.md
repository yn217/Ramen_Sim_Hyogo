# ラーメン制作モード：実食後・評価S演出リファレンス

![実食後・評価Sの参考画像](references/tasting-s-rank-ramen-creation-reference.png)

## 用途

ラーメン制作モードで試食を完了し、総合評価がSになったときの演出設計に使用する参考画像。これは完成ゲームのスクリーンショットではなく、演出品質の目標を示すデザインリファレンスである。

## 参考にする要素

- 「実食」から評価結果へ切り替わる明確な演出段階
- 小春が完成したラーメンを実際に味わい、強い喜びを表情とポーズで示すこと
- ラーメンを大きく見せ、湯気・光・水面反射で食欲と達成感を出すこと
- Sランク、総合点、項目別評価を一目で読める評価パネル
- 「もう一口」「結果を見る」など、次の操作を明確に分けたボタン
- 木・暖色照明・真鍮系の料理空間と、濃色の評価パネルのコントラスト

## GitHub版への適用方針

- 小春はGitHub版の正式キャラクター素材・設定を使用する
- 既存の評価ロジック、試食消費、保存状態、Story/Free分離は変更しない
- 麺＋スープは器×スープ×麺の一体画像ルールを維持する
- NSC013は現時点でdraft / rights-pending / `releaseAllowed=false` のため、S演出の参考画像へ直接合成しない
- 画像をゲーム背景として貼り付けず、UI・演出・アセット制作の目標資料として扱う

## 必要になり得るアセット

- Sランク表示用の装飾・光エフェクト
- 小春の実食・喜び表情とポーズ
- 完成ラーメンを主役にする試食ステージ演出
- 項目別評価パネルのアイコン、ゲージ、ランク装飾
- 「もう一口」「結果を見る」に相当する操作ボタンの状態差分

## 状態

- 参照専用
- ユーザー提供画像
- 承認済みゲーム素材ではない
- 実装変更・既存アセット置換はこの登録では行わない

## 現行画面との差分

現行の試食結果画面は、評価ゲージと小春のコメントは成立しているが、参考画像のようなSランク専用の大きな達成演出、実食中の表情変化、完成ラーメンを画面全体の主役にする構図は未実装である。

- 現行結果画面（1600×900）：[NSC013試食結果](screenshots/ns013/tasting-result-1600x900.png)
- 現行結果画面（1920×1080）：[NSC013試食結果](screenshots/ns013/tasting-result-1920x1080.png)
- 目標：本資料の参考画像
- 優先度：P1（評価結果の達成感と料理の訴求に直結）
- 実装前提：S判定そのもののドメインロジックは変更せず、既存の評価結果を受けた表示演出として設計する

## 生成プロンプト案

### Sランク達成エフェクト（透過）

Use case: stylized-concept  
Asset type: transparent game VFX overlay for the tasting result screen  
Primary request: a restrained premium S-rank celebration effect for a Japanese anime ramen game  
Composition: centered gold and crimson brushstroke halo, small star sparks, subtle steam-like glow, clear empty center for DOM-rendered rank text  
Style/medium: polished 2D game UI effect, ink-brush and lacquer-gold motif, crisp edges  
Constraints: transparent background, no text, no logo, no character, no bowl, no food, no watermark; the center must remain readable; effect must not block pointer interaction  
Status: prompt proposal only; rights and visual approval pending

### 小春・実食成功表情（正式素材の派生候補）

Use case: identity-preserve  
Asset type: Koharu tasting-success expression/pose reference  
Primary request: preserve the official Koharu hairstyle, hair color, eyes, face proportions, sailor-style outfit and apron; add a joyful eyes-closed tasting reaction with a lifted noodle gesture  
Composition: three-quarter upper-body pose beside the completed ramen, expression clearly readable at 1280×720  
Constraints: use the approved project character source as identity reference; no redesign, no new costume, no other character, no text, no background; draft/reference only until rights and art direction are approved  
Status: prompt proposal only; do not replace the current Koharu asset yet
