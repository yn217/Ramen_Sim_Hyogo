# BWL017 麺＋スープ一体レイヤー比較

> 2026-10-20更新：NSC013の中央麺が波打って見えるという指摘を受け、中央を直線・平行に揃えたNSC015を生成し、通常のBWL017×BRO001×NDL015解決先を切り替えた。NSC013は比較履歴として保持し、runtimeUse=false。NSC015はdraftで、実画面品質・権利の最終承認前。Pixi本番ビルドでの確認画像：[NSC015実描画](../screenshots/bwl017-bro001-straight-center-integrated-noodle-soup.png)。

## 比較条件

- 画面：Free Cooking / BWL017 `vessel.indigo_bowl`
- スープ：BRO001
- 麺：NDL015
- viewport：1600×900
- 操作：タイトルから自由制作へ遷移し、チュートリアルをスキップ
- 背景・小春・UI・評価値・具材状態：同一

## 現状画像

### NSC012

[実画面スクリーンショット](../ui-skin/screenshots/cooking-layout/nsc012-runtime-audit-1600x900.png)

NSC012は透明な麺＋スープ一体画像として読み込まれるが、細い麺線が液面全体へ均等に広がり、中央の料理の塊が弱い。渦状の反復が目立ち、参考画像の「まとまった自然な麺束」より人工的に見える。

### NSC013

[実画面スクリーンショット](../ui-skin/screenshots/cooking-layout/nsc013-runtime-audit-1600x900.png)

NSC013は同じ液面輪郭・水位・カメラ・背景を保ったまま、麺を中央のまとまりとして見せる。麺の束感とスープの余白が増え、器の柄・小春・食材選択UIとの視線競合が減ったため、現時点の表示候補をNSC013とする。

## 採用判断

- 旧表示候補：NSC013（現在はNSC015に置換）
- NSC012：比較用ドラフトとして保持
- 両方：`status=draft`、`releaseAllowed=false`、権利確認待ち
- 器本体、具材、前縁遮蔽、Undo/Redo、保存形式は変更しない
- 麺とスープは別画像へ分割せず、器×スープ×麺の一体画像として扱う

## 残りの確認

1. 1920×1080、1280×720での実画面撮影
2. BWL017の具材配置・前縁遮蔽との組合せ
3. 試食リアクション・結果画面での麺の視認性
4. 既存の他器・他スープとの画風/照明差
5. 権利確認と正式採用判断

## 試食画面での確認

NSC013を同じレシピの試食リビールと結果画面へ進め、麺・スープ一体画像が演出中も保持されることを確認した。

- [試食リビール 1600×900](screenshots/ns013/tasting-reveal-1600x900.png)
- [試食結果 1600×900](screenshots/ns013/tasting-result-1600x900.png)
- [試食リビール 1920×1080](screenshots/ns013/tasting-reveal-1920x1080.png)
- [試食結果 1920×1080](screenshots/ns013/tasting-result-1920x1080.png)
- [試食リビール 1280×720](screenshots/ns013/tasting-reveal-1280x720.png)
- [試食結果 1280×720](screenshots/ns013/tasting-result-1280x720.png)

確認できたこと：湯気エフェクト、小春の立ち絵、評価パネル、編集へ戻る操作が同一画面内で成立する。未確認の項目は他解像度、具材を複数配置した完成形、正式な権利承認である。
