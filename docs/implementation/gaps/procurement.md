# TRADE01 — 仕入れ・購入・在庫・ソフトロック防止（P0）

**責務:** `ING01` が管理する在庫へ、採集・購入・報酬などのルートから安全に入出庫。店舗の消費は`ECO01`に委譲し、**お金・品物の増減を単一トランザクション**で確定。

## 購入体験・ルール

- 仕入先の場所/営業日/季節/品揃え/在庫/値段/解放条件をデータで定義。初回は波灯亭の港の食材屋1店舗と、補充できる基本食材から開始。
- 表示: 食材名、手持ち数、在庫数、単価、数量、合計、所持金、購入可否の理由。買い物は**確認ボタン**で確定。
- `availableCash >= unitPrice * quantity` かつ `shopStock >= quantity` かつ解放済みなら購入成功。金額は非負の**整数・ゲーム通貨の最小単位**で扱う（浮動小数誤差禁止）。数量は正の安全な整数。
- 研究試食の材料消費は試食の確定コマンド時、営業時は売上/在庫更新を原子的にまとめる。UIプレビュー・Undo・調理エフェクトでは消費しない。
- 買った直後のセーブ/ロード、複数回クリック、描画遅延、在庫切れで増殖・二重消費が起きないこと。

## 契約（擬似TypeScript）

```ts
type ShopOffer={offerId:string;vendorId:string;ingredientId:string;
  unitPrice:number;stock:number|null;available:boolean;reasonKey?:string};
type PurchaseRequest={transactionId:string;offerId:string;quantity:number};
type PurchaseResult={ok:true;receipt:{transactionId:string;cost:number;items:{id:string;quantity:number}[]}}
 | {ok:false;reason:"insufficient_funds"|"out_of_stock"|"locked"|"invalid_quantity"|"conflict"};
interface ProcurementService {
  offers(vendorId:string,state:GameState):ShopOffer[];
  purchase(state:GameState,request:PurchaseRequest):{state:GameState;result:PurchaseResult};
}
```

Command側でidempotency tokenを処理し、処理済み取引IDは再適用しない。ショップ在庫が無制限の場合`stock:null`。イベント報酬で開放された食材IDは既存Inventoryの定義に接続。

## 初心者の詰み防止・救済

- 初期在庫はチュートリアルの1杯＋研究用の再試作分を確保。
- 所持金0、食材ゼロでも、`basicStockRestock`（一日に1回、売却不可/換金不可の最低限試作用食材を配布）で再起可能。救済対象は実際にレシピ作成できない場合に限る。
- 救済を無限換金できないよう、無料食材はnonTradeableタグと日次idempotency keyを付ける。制度発動のルールはBAL01のデータで調整可能。
- 借金、食中毒、リアル課金は初期バージョンに導入しない。

## 受入条件

- [ ] 数量0、負数、NaN、上限オーバーを拒否。
- [ ] 同一purchase.transactionIdを2回送信しても支払い・加算が1回。
- [ ] 在庫不足/残高不足/未解放/同時買い物で状態不変＋説明表示。
- [ ] セーブロード後も残高・在庫・ショップ在庫・領収書が一致。
- [ ] 研究の編集/UndoやCFX調理演出で在庫が勝手に減らない。
- [ ] 初期残高0、在庫0からでも救済を用いて試作→営業へ復帰可能。
