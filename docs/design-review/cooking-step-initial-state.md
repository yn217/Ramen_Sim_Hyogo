# 調理工程の初期状態レビュー

## 確認結果

Free Cooking の初期レシピは `recipe.prototype.clear_chicken` で、鶏ガラのソース項目にすでに `tech.clear_stock` が設定されている。

- 参照: `data/recipes/examples.prototype.json`
- 初期レシピ: `prototypeRecipes[0]`
- 初期の鶏ガラ: `ingredient.chicken_bones`
- 初期の技法: `tech.clear_stock`
- UI上の表示名: `清湯をとる`
- UI状態: 同じ技法が適用済みのため、ボタンは disabled

## 視覚レビューへの影響

`cook-step-1600x900.png` は調理タブへの遷移自体を確認できるが、初期状態では「清湯をとる」を押して結果を見る導線にならない。そのため、プレイ可能な調理工程の完成度を評価するには、次のいずれかの実行条件を明示した追加キャプチャが必要である。

1. 技法未適用の調理前レシピから開始し、`清湯をとる` を1回押す。
2. 現在の fixture を維持し、適用済み状態・準備済み表示を調理工程の完了状態として見せる。

本記録では仕様変更を行わず、初期 fixture の事実だけを固定する。通常調理は単一押下で確定する既存契約を維持し、タイマーや追加の Start/Stop 操作は導入しない。

## 次のレビュー条件

- 調理前と調理後を同じ 1600×900 viewport で撮影する。
- クリック回数、対象技法、recipe revision、`data-dish-assets-loaded` を記録する。
- 料理画像は麺＋スープ一体画像ルールを維持し、調理演出は状態を変更しない。
