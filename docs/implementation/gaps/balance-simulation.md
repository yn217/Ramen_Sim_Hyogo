# BALSIM01 — バランス検証・自動シミュレーター（P1）

**責務:** `BAL01`のゲーム数値を検証し、「特定食材の大量投入だけが最強」「資金切れで進めない」「大会が絶対勝てない」などを早期に発見する。ゲームロジックを複製せず、**実際のCOOK03/ECO01/TRADE01/DAY01**をヘッドレス実行する。

## 検証シナリオ（固定データ＋乱数シード）

- 料理評価: 基本6食材×0〜12具材×技法3種から合法な組み合わせを大量生成。塩味・脂・甘味の過剰ペナルティと味の多様性を検証。
- 料理改善: わざと甘すぎる玉ねぎ、しょっぱすぎるスープ、香り不足を作り、**一回の編集で改善可能**なケースを測定。
- ゲーム経済: 30/60/120ゲーム日、初期資金、在庫0、仕入価格の上下、来客数の偏り、救済制度の利用を検証。
- 進行: 五国の順不同の地域攻略、本編16イベント、seasonal再開催、大会の三つの結果が適切に発生するか。
- 客層: 地元/観光/通/洋食/新味で同じ一杯の反応が異なるか、偏りが行き過ぎないか。

## 入出力・API

```ts
interface BalanceScenario {id:string;seed:number;gameDays:number;
  initialMoney:number;scenarioFlags:string[];strategyId:string}
interface SimulationReport {rulesVersion:string;scenarioId:string;seed:number;
  softLocks:number;negativeInventory:number;medianMoney:number;
  recipesScored:number;scoreDistribution:Record<string,number>;
  festivalOutcomes:Record<"champion"|"finalist"|"encouraged",number>;
  warnings:string[]}
```

JSONレポートとHTML/Markdown概要を出力。経済・料理評価の`rulesVersion`、テストseed、前提データハッシュを記録し差分比較できるようにする。固定seed・テスト数を調整せず比較し、警告率だけを良く見せない。

### 計算資源上限

レシピ候補プールは1シナリオあたり最大1,000件（現在の設定200件の5倍）とする。公開ジェネレーターとシミュレーション設定の両方で拒否し、誤設定による実質無限の生成を防ぐ。この上限は計算資源保護用であり、料理データやバランスの受入基準ではない。

## 実装済みの部分スライス（2026-10-24）

- `sim.30d.zero-cash-control` と `sim.30d.zero-cash-rescue` を同seed・同日数・所持金0で比較する。
- Rescue側は既存の`BasicStockRestockService`を使い、上位メニューの1レシピ分を明示的な暫定救済目標とする。在庫のみ補い、所持金は増やさない。日次冪等キーと非売却在庫の台帳を維持する。
- 報告値`rescueDays`/`rescueUnits`は救済適用日と追加個数。経済バランス合格を意味しない。救済対象レシピの選び方は仮のシミュレーション方針であり、ゲーム本編の正式なBAL01数値ではない。
- これは「ゼロ資金・救済あり/なし」の経済継続性を比べる部分実装であり、30/60/120日、五国順不同、価格変動、大会、全合法レシピなどの受入完了ではない。

## 受入条件

- [ ] 同一commit・同一seed・同一ルール版で結果が完全一致。
- [ ] 現実に不可能な負の在庫/無限資金増殖/複数報酬付与が0。
- [ ] 初心者の主要導線で食材不足や資金不足によるゲーム続行不能が0（救済を含む）。
- [ ] 甘味過剰などから分量変更/技法解放で改善するケースが存在。
- [ ] すべての料理が0点/100点に張り付かない。大量投入のみが有利にならない。
- [ ] シミュレーターは描画不要でPR CIに短いスモーク、長時間探索は夜間/手動へ分離。
