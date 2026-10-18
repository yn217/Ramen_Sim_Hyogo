# Free Cooking 操作状態調査

これは、Free Cooking の実画面を Playwright + Chromium で操作して取得した状態比較です。画像生成・モック・ダミー画像は使用していません。

## 撮影条件

- URL: `http://127.0.0.1:5174/`
- モード: Free Cooking
- ビューポート: 1600x900
- ブランチ: `codex/vessel-aware-pixi`
- 撮影時 HEAD: `f6ece0457aefb4749f924617ffdf8ae4c363d32f`
- 撮影時の未コミット変更: あり
- 操作: タイトル → Free Cooking → 全器を順番に選択 → BRO001/NDL015（登録済み候補）と BRO005/NDL015（未登録候補）を切替 → onion を追加・移動
- 待機条件: `data-dish-assets-loaded=true`、器画像ロード完了、料理ステージの ready 状態を確認してから撮影

## 器の対象

| 器ID | 画像ファイルの接頭辞 |
|---|---|
| `vessel.indigo_bowl` | `indigo_bowl` |
| `vessel.ivory_bowl` | `ivory_bowl` |
| `vessel.black_glaze_bowl` | `black_glaze_bowl` |
| `vessel.french_soup_plate` | `french_soup_plate` |
| `vessel.french_flat_plate` | `french_flat_plate` |
| `vessel.divided_platter` | `divided_platter` |
| `vessel.tsukemen_set` | `tsukemen_set` |
| `vessel.serving_tray` | `serving_tray` |
| `vessel.condiment_saucer_set` | `condiment_saucer_set` |
| `vessel.tamba_ware_bowl` | `tamba_ware_bowl` |

各組み合わせには `before`、`after-add`、`after-move` を保存しています。状態の詳細は `report.json` の DOM 属性に記録しています。

## 確認できた状態

1. `vessel.indigo_bowl + BRO001 + NDL015` は `NSC001`、`vessel.ivory_bowl + BRO001 + NDL015` は `NSC003`、`vessel.french_soup_plate + BRO001 + NDL015` は `NSC002`、`vessel.divided_platter + BRO001 + NDL015` は `NSC004` が実画面に表示されました。これらは一体画像が存在する状態です。
2. `BRO005 + NDL015` は対象器で `data-noodle-soup-composite-pending=true`、`data-noodle-soup-composite-status=missing`、一体画像属性なしになりました。実画面では空の器と「麺・スープ一体素材 準備中」が表示され、今回の「料理が消える／仮表示になる」症状を再現できる状態です。
3. `vessel.ivory_bowl + BRO001 + NDL015` は一体画像 `NSC003` が存在する一方、今回のドラッグ操作では具材追加・移動が成立しませんでした（`added=false`, `moved=false`）。同じ器の未登録組み合わせも同様でした。器の配置面・マスク・ドラッグ判定の組み合わせを次の修正調査対象とします。
4. 右側の器表示名は、白い器を選択した状態でも「藍色のラーメン鉢（仮）」のままで、画像とラベルの不一致も確認できました。
5. 現在の dirty worktree では、少なくとも `src/ui/cooking/PlatingCanvas.tsx` の未コミット変更が missing composite 時の pending 表示を追加しています。したがって、未登録組み合わせの空器表示は、現行 dirty 差分と実画面の双方で相関しています。ただし今回の調査ではコード修正・差分の巻き戻しは行っていません。

## 参照

- [matrix report](./report.json)
- ファイル名の `registered-candidate` は実画面に一体画像属性が存在した組み合わせ、`unregistered-candidate` は missing/pending になった組み合わせです。
- 前回の良い画面と悪い画面の比較資料は [`../free-cooking-mode-compare/README.md`](../free-cooking-mode-compare/README.md) にあります。
