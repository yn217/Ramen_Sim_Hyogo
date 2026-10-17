# 料理プロトタイプのデータ契約と計算式

> `BAL01`/ `COOK01–05` / `ING01` / `PLATE01–05` を実装するCodex向け。**この文書とJSONは数値入り設計フィクスチャで、ゲームの実装済みコードではない。** 値はゲーム用の仮パラメータで栄養成分や実在する料理の物性を表さない。

## 収録ファイル

| ファイル | 件数 | 用途 |
|---|---:|---|
| [食材](../../data/ingredients/catalog.prototype.json) | 6 | 味ベクトル、数量単位、原価、産地、解放イベント |
| [技法](../../data/techniques/catalog.prototype.json) | 3 | 適用可能な食材、味の差分、完成画像 |
| [評価ルール](../../data/balance/cooking-prototype-rules.json) | 1版 | スコア計算・コスト・減点と診断 |
| [器](../../data/dishes/vessels.prototype.json) | 1 | 藍色ラーメン鉢と配置用の**暫定楕円マスク** |
| [料理構成・加工状態](../../data/dishes/components.prototype.json) | 1+5 | スープとTOP系の素材参照 |
| [完成料理](../../data/recipes/examples.prototype.json) | 3 | 12枠固定の完全なレシピ＋期待スコア |
| [期待値テスト](../../data/tests/cooking-prototype-cases.json) | 10 | 採点のゴールデンケース、不正操作・決定性 |

`*.prototype.json` はリリース用のバランス値ではない。仮IDは物語データの `ingredient.*` と `tech.*` をそのまま使う。画像IDのING/TOP/NDL/BRO/BWLは[既存素材台帳](../../data/assets/asset-manifest.json)へ参照し、素材は全てplannedのまま。

> **画面操作との関係（2026-10-14）：** [新しい料理操作仕様](../game-design/cooking-mockup-2026-10-14.md)に従い、g/mlは内部評価・在庫・保存の単位として維持するが**プレイヤーには数値入力欄を出さない**。調味料はデータ定義の1回用量×使用回数で換算。旧セーブの非整数回の内部量は黙って丸めない。

## 量・原価の単位

- 食材量は全て **g**、スープ液量は **ml**。具材の`portion = quantityGrams/referenceQuantityGrams`。
- 在庫数量の表記単位は仕入れデータと統一し、個数と質量の暗黙変換は禁止。
- 通貨は`coin`（ゲーム内架空通貨）、**整数**。原価は食材行ごとに`ceil(costCoinsPerReference * q/referenceQuantityGrams)`して合計する。
- 味ベクトルは`sweet/salty/sour/bitter/umami/aroma/fat`の7軸。単位はゲーム内規約のスコア係数。実物理の濃度ではない。
- 鶏だしの入力は`broth.sourceItems`、塩は`seasonings`、麺は`noodles`、具材は固定長12の`slots`で**別々に保持**する。
- `style: "ramen"`では従来どおり全てを一つの丼で提供する。`style: "tsukemen"`では既存の`broth`がつけ汁、`noodles`が麺鉢、`seasonings`がつけ汁側、12具材枠が麺鉢側を表す。具材座標は選択器の`placementArea`（麺鉢）に対する正規化座標で保存する。
- BWL007の具材配置マスクと自動盛り付け候補は、麺鉢の表面領域を`placementArea`座標へ写像して共有する。候補配置は仮レイアウトで、アート整合・重なりの最終調整は未承認。
- 試作段階のつけ麺も既存6軸評価・原価・消費計算をそのまま使い、スタイル固有の係数は追加しない。正式な別ルールは出典値とBAL01の決定が揃うまで導入しない。
- `vessels.prototype.json`の`allowedStyles`を料理形式との互換契約とし、`PrototypeCookingSession`は不一致のレシピを拒否する。BWL007は`tsukemen`専用。旧セーブの`style: "ramen"`とschemaVersion 1〜3は変更・再解釈せず、現行schemaVersion 3でそのまま保存できる。
- soup/麺/塩の材料原価と消費は1杯のレシピに含むが、具材カウントに含めない。

## 味計算の正確な手順（V1仮仕様）

1. `broth.sourceItems`, `seasonings`, `slots`の各食材について `scale = quantityGrams/referenceQuantityGrams`。
2. `baseFlavor + flavorDeltaPerReference(technique)` にscaleを掛け、7軸ごとに総和。**麺は味ベクトルに含めず**食感へ反映。
3. 目標味ベクトルと差を計算し、`sum(abs(actual[k]-ideal[k])*weight[k])`を基礎減点とする。
4. 甘味20超/塩味24超/脂24超/うま味90超には追加減点。具材の量が基準の2倍を超える場合も超過分量にペナルティ。
5. `taste = clampRound(95 - distance - excessPenalty - portionPenalty)`。
6. `texture/visual/novelty/regionalIdentity/costEfficiency`はそれぞれ独立式（すべて[ルールJSON](../../data/balance/cooking-prototype-rules.json)で定義）。**noveltyをtasteに加算しない。**
7. 診断は最も大きい重み付き偏差を`axis + high/low`で返す。翻訳は`locales/ja,en/cooking-prototype.json`の診断キーを利用。

> JSONの他軸のうち visual は試作レシピの盛り付けが衝突なしを仮定した固定フィクスチャ。PLATE03を実装したら衝突ペナルティを別に加算する。バランス確定では全6軸の式を詳細化し、`rulesVersion`を上げてゴールデンテストを更新。

## 3サンプルの期待値（このルール版の値）

| レシピ | 解放条件 | 味 | 食感 | 見た目 | 独創性 | 郷土性 | 原価 |
|---|---|---:|---:|---:|---:|---:|---:|
| `recipe.prototype.clear_chicken` | PRO002 | **68** | 77 | 68 | 20 | 20 | 45 coin |
| `recipe.prototype.roasted_onion` | AW001 | **77** | 85 | 76 | 35 | 40 | 50 coin |
| `recipe.prototype.sea_breeze` | AW002＋HA001 | **87** | 89 | 84 | 45 | 60 | 84 coin |

甘味過多や塩の入れすぎを無条件に有利としない。序章の料理は塩なしなので「味が弱い」診断が主だが、**料理として失敗に固定されるわけではない**。プレイヤーの調整によって結果が変わる。

## 技法を適用する1ボタン契約

- 選択食材の技法ボタン（例：**ロースト**）の`click`/`tap`/`Enter`が、そのまま1回の`APPLY_TECHNIQUE`コマンドになる。ロースト開始・停止・温度設定・時間設定の二段階UIは存在しない。
- 技法定義には`interactionMode: "single_press"`を設定。ユーザー指定`temperature`、`seconds`、`timingScore`、`manualMode`をAPIに追加しない。
- 分量はレシピマスタの基準量または調味料の整数回数を内部質量に換算し、技法の効果は`flavorDeltaPerReference`から決定。結果が`CFX007`で表示されても、スキップで同じ味・完成画像。
- ミニゲームは[別仕様](../game-design/minigames.md)に隔離し、料理試作・12スロット・大会への必須ステップにしない。

```ts
type ApplyTechniqueCommand = {
  type: "APPLY_TECHNIQUE";
  requestId: string; recipeId: string; targetId: string; techniqueId: string;
}; // player timing / heat parameters are forbidden
type TechniqueApplication = {
  recipeRevision: number; ingredientState: string; resultingVisualAssetId: string | null;
};
```

## 擬似API

```ts
interface PrototypeIngredient {
  id:string; category:"broth_source"|"noodle"|"topping"|"seasoning";
  referenceQuantityGrams:number;costCoinsPerReference:number;
  baseFlavor:Record<string,number>;visualAssetId:string;
  unlockEventId:string;
}
interface TechniqueRule {
  id:string;interactionMode:"single_press";allowedIngredientIds:string[];
  flavorDeltaPerReference:Record<string,number>;
  resultState:string;visualAssetId:string|null;
}
interface RecipeSlot {
  slotId:number;ingredientId:string;quantityGrams:number;portion:number;
  techniqueId:string|null;variantState:string;visualAssetId:string|null;
  placement:{x:number;y:number;rotationDeg:number;scale:number;locked:boolean};
}
interface PrototypeRecipe {
  id:string;rulesVersion?:string;seasoningDoseMasterVersion?:string;style:"ramen"|"tsukemen";
  broth:{sourceItems:Array<{ingredientId:string;quantityGrams:number;techniqueId:string}>;volumeMl:number;visualAssetId:string};
  noodles:{ingredientId:string;quantityGrams:number;visualAssetId:string};
  seasonings:Array<{ingredientId:string;quantityGrams:number;techniqueId:string;doseMasterVersion?:string}>;
  slots:Array<RecipeSlot|null>; // 必ず12
  vesselId:string;
}
interface EvaluationResult {
  rulesVersion:string;flavor:Record<string,number>;
  scores:{taste:number;texture:number;visual:number;novelty:number;regionalIdentity:number;costEfficiency:number};
  totalIngredientCostCoins:number;topDiagnostic:{axis:string;direction:"high"|"low"};
}
function evaluateRecipe(recipe:PrototypeRecipe, catalogue:unknown, rules:unknown):EvaluationResult;
```

調味料の回数UIは `doseMasterVersion` を行単位で保持する。旧セーブでは行に版情報がないため、互換目的でレシピ単位の `seasoningDoseMasterVersion` をフォールバックとして読む。異なる版の量を回数へ丸めず、プレイヤーがその調味料の回数を明示変更した場合に限って、対象行を現行マスター版へ更新する。他の調味料行の版と量は維持する。

## スキーマをチェックする条件

- 正しい食材ID/技法ID/描画アセットIDのみ許可。解放条件は既存`PRO002/AW001/AW002/HA001`などのイベントに存在。
- 量は有限の正の数（塩は最大5g）。負量・NaN・Infinity・未定義は拒否。
- 具材配列は12個ちょうど。`slotId`と配列index一致。空欄は`null`。
- `tech.roast_onion`を`ingredient.octopus`などへ適用しない。未解放の技法を編集確定できない。
- `ingredient.octopus`は初期プロトタイプでは**仕入れ時点で下処理済み**。生食や任意の加熱アニメを勝手に追加しない。
- `expectedPrototypeEvaluation`は自動計算と一致し、結果をハードコードして評価処理を偽装しない。
- 試食確定前に在庫を消費しない。同一のtransactionIdの試食は1回だけ消費。
- `TOP001/TOP002/TOP005/TOP008/BRO001/NDL001/BWL001`は**参照先予定**で画像がリポジトリに存在するという意味ではない。

## 未決の項目

- 正式な仕入れ商品/店の在庫と初期無料材料の量
- 他の料理形式（まぜそば/フレンチ）のルール。つけ麺は既存要素を割り当てたブラウザ試作契約であり、正式バランスは未確定。
- 完成画像や器の本物のマスク/遮蔽、食感や重なりのより細かな評価係数
- スコアを実際のNPCコメントに割り当てる閾値

未決内容は別Issueに切り分け、初期の動く試作を止めない。

- 技法の試作データの`interactionMode`が全件`single_press`であること、技法ボタンが追加の火加減・時間・ミニゲーム入力を要求しないことを契約テストで検証する。[期待操作ケース](../../data/tests/cooking-button-contracts.json)。
