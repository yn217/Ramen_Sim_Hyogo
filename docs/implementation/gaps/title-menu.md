# SYS01 — タイトル・ゲーム開始・設定（P0）

**責務:** プレイ開始/中断/再開の入口。SceneRouterやSaveServiceを**呼び出すだけ**で、セーブの構造やゲームルールを二重実装しない。主要担当: `src/scenes/title` と `src/systems/shell`。

## ユーザー操作・画面

- タイトルに「はじめから」「つづきから」「設定」「クレジット」。Web版の「終了」はブラウザを閉じる操作を強制できないため非表示、デスクトップ配布版のみ対応。
- **つづきから**は有効なセーブがある時だけ有効化。存在しない場合は理由を表示。壊れていた場合はロード結果/復旧方法を表示。
- 新規ゲームは初期状態とP0序章PRO001を起動。セーブが存在する場合は**上書き確認**が必要。既存セーブを黙って削除しない。
- 設定: ja/en、BGM/SE各音量、効果アニメ軽減(reducedMotion)、入力ヘルプ。設定はセーブ進行とは独立して保持。
- プレイ中「メニュー」→「セーブ」「設定」「タイトルに戻る」。戻る時は未保存の料理編集中内容の破棄を確認し、キャンセルすれば画面へ復帰。

## コード契約（擬似TypeScript）

```ts
type StartAction =
  | {kind:"newGame"; saveSlotId?:string; confirmedOverwrite:boolean}
  | {kind:"continue"; saveSlotId:string}
  | {kind:"settings"} | {kind:"credits"} | {kind:"returnToTitle"};
interface TitleMenuService {
  listSlots():Promise<Array<{slotId:string;valid:boolean;updatedAt:string;reason?:string}>>;
  execute(action:StartAction):Promise<{ok:boolean;scene?:string;errorCode?:string}>;
}
```

`SaveService`は壊れたセーブを区別可能なResultで返す。新規ゲーム初期状態の生成は`GameFactory`1箇所に委譲する。ナビゲーションスタックの復帰先をクリーンにする。

## 状態遷移

`boot → title → (new_confirm → prologue / continue → savedScene / settings → title)`。ゲーム中は`pauseMenu → resume / save / settings / returnConfirm → title`。非同期ロード中は重複クリックを1操作にまとめ、完了前にゲーム画面を表示しない。

## 受入条件

- [ ] 有効なセーブが0件、1件、破損1件の各ケースで操作表示が正しい。
- [ ] 新規ゲームが既存保存を確認なしに上書きしない。連続クリックで二重初期化しない。
- [ ] 料理編集中に設定を開閉してもドラフト、配置ロック、Undo履歴を失わない。
- [ ] 言語/音量/動き軽減の変更を再起動後も保持。
- [ ] キーボード操作・画面縮小・ロードエラーからタイトル復帰が可能。
- [ ] Webとデスクトップで可能な操作だけ表示。任意のエンジンで同じ意味になる。
