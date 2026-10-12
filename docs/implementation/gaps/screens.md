# SCREEN01 — 画面別UI・操作導線（P0）

**責務:** 既存 `UI01` 共通パーツ/`UI02` 入力を組み合わせ、ドメイン状態から画面のViewModelを作る。調理/マップ/仕入/店舗/図鑑/イベント/結果の画面を**独立コンポーネント**として設計する。

## 画面一覧と遷移

| sceneId | 主画面 | 主要操作・表示 | 表示元データ |
|---|---|---|---|
| title | タイトル | **ストーリーモード／ラーメン制作モード**の2つの主ボタン、各モード内で新規/続き、設定/クレジット | SYS01/SAVE01 |
| map | 五国マップ | 地域選択・季節・探索・イベントバッジ | MAP01/MAP02/EVT01/QUEST01 |
| procurement | 食材屋 | 商品、手持ち、単価、数量、確認、入手先 | TRADE01/ING01 |
| cooking | 料理制作 | スープ/麺/油/器/12枠、調理、盛付け、Undo、Story/Free共通画面 | COOK01/PLATE04/CFX |
| tasting | 試食 | 6軸スコア、診断、ヒント、再編集 | COOK03/COOK04 |
| recipes | レシピ・研究ノート | 作成履歴・技法・食材図鑑・比較 | COOK05/JOURNAL01 |
| shop | 店舗営業 | メニュー、値付け、売上、客層、残材料 | ECO01/CUSTOMER01 |
| result | 日次結果 | 売上、在庫変動、評判、次の日 | DAY01/ECO01 |
| quest | 依頼/目標 | アクティブ目標、条件、報酬、追跡 | QUEST01/EVT01 |
| dialogue | 会話 | 立ち絵、表情EFX、選択肢、スキップ | DIA01/DIA03 |
| settings | 設定 | ja/en、音量、reducedMotion | SYS01/AUDIO01 |

## UI状態とコマンド

画面はゲーム状態を直接編集しない。フォーム値/ドラッグ表示等の一時状態と確定済みドメイン状態を分離する。

```ts
interface SceneViewModel {id:string; titleKey:string; loading:boolean;
  notices:Array<{key:string;severity:"info"|"warning"|"error"}>;
  actions:Array<{actionId:string;labelKey:string;enabled:boolean;disabledReasonKey?:string}>}
interface ScreenController {
  getView(sceneId:string,state:GameState):SceneViewModel;
  submit(actionId:string,payload:unknown):Promise<{ok:boolean;reasonKey?:string}>;
}
```

アクション入力はコマンドスキーマで検証。`ScreenController`は具体のReact/Godot widgetを参照しない。正式なViewModel型はシーンごとに別ファイル。

## ルック＆フィール・入力

- 16:9 基準1920×1080、1280×720でも必須ボタン・セリフが見える。狭い時は中身のscrollを許し、固定フッターが重ならない。
- 木/羊皮紙枠の9-sliceを流用。背景に日本語を焼き込まず、ja/enの名前・説明・エラーをUIテキストで表示。
- マップ右側の地域詳細・左側小春の台詞を保持。兵庫県の外形・淡路島分離はMAP01のベクターマスクを正にする。
- 料理画面は12枠を2行・6列の基本配置にし、常に現在数 `N/12` を表示。スープ/麺/器等は独立操作。
- 料理エフェクト・感情エフェクト・装飾の透明部分は入力を奪わない。Modalのときだけ専用Backdropを作る。
- キーボードTab/矢印/Enter/Esc、フォーカス表示、ドラッグの代替入力（選択→位置調整）を用意する。
- ロード中、在庫不足、未解放、保存失敗時は文言で説明し、クリック連打しても状態二重適用しない。

## 受入条件

- [ ] タイトル→マップ→食材屋→料理→試食→店→日次結果→マップが画面遷移可能。
- [ ] 料理編集中に会話/設定に移動して戻っても状態を保持。
- [ ] 12/12追加、13個目の拒否、タッチ/マウスのドラッグ、Undo/Redoを実際に操作できる。
- [ ] 1280/1920幅、日英、長いNPC名、モーダル、フォーカス、キーボードで操作可能。
- [ ] 装飾レイヤーがクリックを妨げないユーザー操作テスト。
- [ ] デザインスクリーンショットは参考であり、画像内UIをそのまま1枚絵にしない。

## 通常調理とミニゲームのUI境界

料理画面の技法ボタンは押下1回で即時コマンド確定。追加の温度・タイマー・タイミングゲージ・調理ミニゲームのサブ画面を挟まない。今後独立ミニゲームが必要になっても[別仕様](../../game-design/minigames.md)に従い別シーンとして実装し、料理画面の技法の必須操作にはしない。

## 技術選定（2026-10-12 採用）

PCブラウザ / Vite + TypeScript + React (DOM UI) + PixiJS (器・スープ・麺・具材の2D描画) を正式採用。Reactが画面・ボタン・12枠・試食スコア/会話を管理し、PixiJSはCanvas内のスプライトを描画する。画面ごとに不透明でない全面DOMレイヤーを作ってクリックを奪わない。ゲーム状態はPR #17のドメインを通して更新し、Canvas側に在庫/採点の第2の真実源を置かない。[ADR-001](../technology.md)。最初の実画面の受入先は[Issue #19](https://github.com/yn217/Ramen_Sim_Hyogo/issues/19)。

## タイトルの2モード仕様

[タイトル・保存・遷移](../../game-design/title-and-game-modes.md)：StoryではPRO001/ストーリー専用Save、Freeではイベント・在庫/お金なしで料理へ直接。ストーリーと自由料理は別セーブで、味評価と料理UIは共通。まず#19の自由料理モードを実際に触れるようにする。
