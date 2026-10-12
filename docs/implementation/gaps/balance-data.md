# BAL01 — 食材・技法・器・評価の正式数値データ（P0）

**責務:** 現在の `story-unlock-ingredients.json`（仮IDのみ13件）と `story-unlock-techniques.json`（仮IDのみ12件）を、料理エンジンの**実働カタログ**へ安全に結び付ける。食材/調理技法/原価/評価係数は表示アニメから独立した宣言データ。

## データファイル（作成予定）

- `data/ingredients/catalog.json`：食材ID、産地、単位、原価、重量、味ベクトル、香りタグ、食感、相性タグ、画像ID、初期解放。
- `data/techniques/catalog.json`：技法ID、調理可能タグ、内部プリセットとしての加熱条件（温度帯・時間帯は**プレイヤー入力にしない**）、係数/加算変化、対応完成画像、スープ/具材の対象種別。操作方式は`single_press`。
- `data/economy/vendors.json`：仕入先、仕入単価/在庫、仕入条件、初期チュートリアルの救済供給。
- `data/balance/rules.json`：味評価の重み、過剰使用ペナルティ、スコア範囲、試食/営業消費量、チュートリアル初期資源、客層の好み、大会重み。
- `data/dishes/vessels.json`：器ID、盛付領域と遮蔽画像、料理形態の可否。
- **これらは今後実装する正式データ**。現在の物語用仮IDを、完成データと誤認しないこと。

## 単位・値の規約

- 味はsweet/salty/sour/bitter/umami/aroma/fat（0〜100、整数か固定小数点を採用し浮動小数の誤差方針を規約化）。
- 食感は tenderness/firmness/chewiness等を正規化（0〜100）。甘み・塩味とは独立。割合と重量を混同しない（`portionGrams`、`stockMilliliters`）。
- 金額はinteger、単価も同じ通貨単位。仕入数量は購入単位を明示。マイナス在庫不可。
- 料理評価は`taste` / `texture` / `visual` / `novelty` / `regionalIdentity` / `costEfficiency` を独立計算。独創性だけで味点数を加算しない。
- 同じルール版/レシピ/シードでスコアと診断が決定的。ランダムな幅は試食者・営業側のみ、種固定で再現。
- `dishStyle` ramen / tsukemen / mazesoba / cold / french_plate を条件に技法・器の互換性を検証。

## API・スキーマ

```ts
type Flavor={sweet:number;salty:number;sour:number;bitter:number;umami:number;aroma:number;fat:number};
interface BalanceCatalog {
  rulesVersion:string;
  ingredients:Record<string,{unit:"g"|"ml"|"piece";baseFlavor:Flavor;
    costPerUnit:number;regionId:string;tags:string[];imageId:string}>;
  techniques:Record<string,{allowedTags:string[];steps:unknown[];resultVariantByIngredient?:Record<string,string>}>;
  limits:{toppingSlots:12;scoreMin:0;scoreMax:100};
}
interface BalanceLoader {loadValidated():Promise<BalanceCatalog>;}
```

`steps:unknown[]` は擬似API例。実装時には列挙union/JSON Schemaで演算の型を制限し、コード文字列として評価しない。既存`ING01`/`COOK02`/`COOK03`/`ECO01`とこのデータを共有。

## 最小検証用データ・テスト

最初は**6食材**（麺、鶏がら、ねぎ、玉ねぎ、タコ、塩）と**3技法**（だし、ロースト、塩調整）を実数値付きで用意して1杯を作る。徐々に物語の13食材・12技法とアセット台帳へ拡張。正式な値がないものは仮データとして`draft`と記載。

- [ ] ID参照切れ、重複、画像ID欠落、重量0以下、非有限値、マイナス原価をバリデート。
- [ ] 同一レシピの結果を繰り返し計算して同じ点数・診断を得る。
- [ ] 玉ねぎの過剰量で甘味にペナルティが掛かり、量を減らすと改善可能。
- [ ] 塩加減が強すぎる時に薄めるだけでなく他の旨味要素も診断できる。
- [ ] 新技法解放後に過去の不評レシピを改善できる。
- [ ] 正式カタログへ移行しても既存ストーリーの解放ID、セーブとアセット参照を壊さない。

## 最小6食材・3技法の数値入りデータ

[初期食材](../../../data/ingredients/catalog.prototype.json)、[技法](../../../data/techniques/catalog.prototype.json)、[評価ルール](../../../data/balance/cooking-prototype-rules.json)、[レシピ3例](../../../data/recipes/examples.prototype.json)、[期待値テスト](../../../data/tests/cooking-prototype-cases.json)を設計フィクスチャとして追加。正式な値・全食材への展開は未完成。詳細は[計算契約](../cooking-prototype-contract.md)。

## 通常調理の操作方式（確定）

ローストなどの技法は**技法ボタンを1回押すだけ**で適用し、結果は食材・分量・技法定義から算出。技法カタログの`interactionMode`は`single_press`で統一する。調理の火加減・時間・タイミングの入力をCodexが追加してはいけない。ミニゲームは[通常調理と独立](../../game-design/minigames.md)させる。
