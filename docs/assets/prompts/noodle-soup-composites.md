# 麺・スープ一体ベース素材

通常ラーメンの麺とスープは同一のRGBA画像に描き、別々のPixiレイヤーへ分解しない。つけ麺だけは麺皿とつけ汁の器が別なので、それぞれの領域へ個別に描画できる。

## NSC001 — 藍波丼・鶏清湯・旧候補（中央麺が波状）

- 用途：NSC027に置き換え済みの旧候補。中央麺が波状のためランタイムでは使用しない
- 参照：BWL017は器の斜め視点と内側液面の形状、BRO009は清湯の色・油膜、NDL015は細い平行麺の並び方
- 出力：透過PNG 1860×845。器、手前縁、具材は含めない
- 状態：draft、`runtimeUse:false`。品質不適合としてNSC027が後継。旧ファイルは履歴のため保持。release不可・ライセンス承認待ち
- 生成：組み込みImageGen。初稿を確認後、麺・スープの一体感を保って液面を横長・浅めへ編集。生成seedはツールから提供されていないため未記録
- ファイル：`assets/food/noodle-soup-composites/nsc001-bwl017-bro001-ndl015-v2.png`

## NSC027 — 藍波丼・鶏清湯・中央直線整列細麺

- 用途：`vessel.indigo_bowl × BRO001 × NDL015` の新しいランタイム一体ベース
- 中央は長く密な直線・平行麺。器の透視による曲率は外周だけに限定し、麺とスープは一枚のRGBA画像に含める
- 出力：透過PNG 1860×845。液面alphaBounds `{left:20,top:139,rightExclusive:1836,bottomExclusive:718}`
- Pixi液面フィットでBWL017へ配置。器・具材・独立麺レイヤーは含めない
- 状態：draft、runtime使用可、release不可。視覚受入・ライセンス承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc027-bwl017-bro001-ndl015-v3.png`

## NSC028 — 藍波丼・鶏白湯・中央直線整列細麺

- 用途：`vessel.indigo_bowl × BRO002 × NDL015` のランタイム一体ベース
- NSC027の液面形状をマスク基準として、白湯の見た目だけを変える。中央直線麺と配置を維持し、麺とスープは一枚のRGBA画像
- 出力：透過PNG 1860×845。NSC027をgeometry maskとして使用
- 状態：draft、runtime使用可、release不可。視覚受入・ライセンス承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc028-bwl017-bro002-ndl015-v1.png`

## NSC029 — 藍波丼・豚骨・中央直線整列細麺

- 用途：`vessel.indigo_bowl × BRO003 × NDL015` の麺＋スープ一体画像
- NSC027を編集基準に、BRO003の淡いクリーム色・乳化した豚骨見た目へ変更。中央直線麺・液面輪郭・水位・配置を維持
- 出力：透過PNG 1860×845。NSC027共通geometry maskで液面外周を固定
- 状態：draft、runtime使用可、release不可。実画面確認後もユーザー視覚承認・ライセンス承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc029-bwl017-bro003-ndl015-v1.png`

## NSC030 — 藍波丼・味噌・中央直線整列細麺

- 用途：`vessel.indigo_bowl × BRO006 × NDL015` の麺＋スープ一体画像
- NSC027を編集基準に、BRO006の温かい琥珀褐色・控えめな味噌粒子と油膜へ変更。中央直線麺、液面輪郭、水位、カメラを維持
- 出力：透過PNG 1860×845。NSC027を共通geometry maskとして使用
- 状態：draft、runtime使用可、release不可。Pixi表示確認後もユーザー視覚承認・ライセンス承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc030-bwl017-bro006-ndl015-v1.png`

## NSC031 — 藍波丼・魚介清湯・中央直線整列細麺

- 用途：`vessel.indigo_bowl × BRO004 × NDL015` の麺＋スープ一体画像
- NSC027を編集基準に、BRO004らしい淡い魚介清湯と控えめな魚介油滴へ変更。中央直線麺、液面輪郭、水位、カメラを維持
- 出力：透過PNG 1860×845。NSC027を共通geometry maskとして使用
- 状態：draft、runtime使用可、release不可。色味の人間受入・Pixi検収・ライセンス承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc031-bwl017-bro004-ndl015-v1.png`

## NSC032 — 藍波丼・牛骨コンソメ・中央直線整列細麺

- 用途：`vessel.indigo_bowl × BRO005 × NDL015` の麺＋スープ一体画像
- NSC027を編集基準に、BRO005の深い琥珀褐色・透明感・控えめな牛脂の反射へ変更。中央直線麺、液面輪郭、水位、カメラを維持
- 出力：透過PNG 1860×846。NSC027を共通geometry maskとして液面形状を固定
- 状態：draft、runtime使用可、release不可。Pixi表示後も視覚/ライセンス承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc032-bwl017-bro005-ndl015-v1.png`

## NSC033 — 藍波丼・野菜ポタージュ・中央直線整列細麺

- 用途：`vessel.indigo_bowl × BRO007 × NDL015` の麺＋スープ一体画像
- 生成元：NSC027。BRO007の淡い金色で滑らかな野菜ポタージュへ変更し、NSC027の中央直線麺・液面形状・水位・カメラを維持
- 出力：透過PNG 1860×845。PixiでNSC027をgeometry maskとして使用
- 状態：draft、runtime表示候補。色味・見た目の人間受入、権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc033-bwl017-bro007-ndl015-v1.png`

### Derivation prompt

Edit NSC027 only. Change the clear chicken broth appearance to silky pale-gold BRO007 vegetable potage, with subtly creamy opacity, extremely restrained fine vegetable texture, and a modest sheen. Preserve the exact 1860×845 transparent canvas, BWL017 liquid contour, waterline, camera, placement, lighting, noodle shape, count, spacing, direction, thickness and immersion. Center noodles remain long, straight, dense and parallel; the oval outer contour belongs to the vessel perspective. Keep broth and noodles as one inseparable image. Pixi clips the result to NSC027's geometry mask. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC034 — 浅皿・野菜ポタージュ・中央直線整列細麺

- 用途：`vessel.french_soup_plate × BRO007 × NDL015` の麺＋スープ一体画像
- 生成元：NSC002。BRO007の淡い金色で滑らかな野菜ポタージュへ変更し、浅皿の液面輪郭・水位・カメラ・中央直線麺を維持
- 出力：透過PNG 1562×1007。PixiでNSC002をgeometry maskとして使用
- 状態：draft、runtime表示候補。色味・皿内への収まり・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc034-bwl023-bro007-ndl015-v1.png`

### Derivation prompt

Edit NSC002 only. Change the clear golden BRO001 broth to silky pale-gold BRO007 vegetable potage, lightly creamy and subtly opaque with restrained vegetable flecks. Preserve the exact 1562×1007 transparent canvas, BWL023 shallow liquid contour, waterline, camera, scale, placement, lighting, and straight, dense, parallel NDL015 center strands. Keep noodles immersed and physically contacting broth as one inseparable image. Use NSC002 as the geometry mask so the shallow-plate surface remains fixed. No plate, rim, toppings, garnish, props, background, text, logo or watermark. Draft only, not distribution-approved.

## NSC035 — 浅皿・魚介清湯・中央直線整列細麺

- 用途：`vessel.french_soup_plate × BRO004 × NDL015` の麺＋スープ一体画像
- 生成元：NSC002を直接編集。BRO004の淡い琥珀色の澄んだ魚介だしへ変更し、液面形状・水位・中央直線麺を維持
- 出力：透過PNG 1562×1007、alphaBounds `{left:76, top:144, rightExclusive:1486, bottomExclusive:898}`。PixiでNSC002をgeometry maskとして使用
- 状態：draft、runtime表示候補。スープ色・皿内への収まり・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc035-bwl023-bro004-ndl015-v1.png`

### Derivation prompt

Edit NSC002 only. Change the clear golden broth appearance to delicate clear BRO004 seafood dashi: pale amber, lightly translucent, with restrained tiny iridescent seafood-oil droplets. Preserve exactly the 1562×1007 transparent canvas, liquid alpha silhouette, shallow BWL023 camera and waterline, and every existing long fine straight parallel noodle strand aligned through the center. Noodles and soup remain one inseparable image. No plate, rim, toppings, garnish, utensils, props, background, text, logo, watermark, or external glow. Draft only, not distribution-approved.

## NSC036 — 浅皿・牛骨コンソメ・中央直線整列細麺

- 用途：`vessel.french_soup_plate × BRO005 × NDL015` の麺＋スープ一体画像
- 生成元：NSC002を参照編集。BRO005の深い琥珀褐色で澄んだ牛骨コンソメへ変更し、液面・水位・中央直線麺を維持
- 出力：透過PNG 1562×1007、alphaBounds `{left:75, top:143, rightExclusive:1489, bottomExclusive:899}`。PixiでNSC002の液面マスクを使用
- 状態：draft、runtime表示候補。色味・器との合成・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc036-bwl023-bro005-ndl015-v1.png`

### Derivation prompt

Edit NSC002 only. Change only the broth into BRO005 beef-bone consommé: noticeably deeper amber-brown than the current golden liquid, still clear and translucent (not creamy), with refined small warm highlights. Preserve the exact transparent canvas, shallow-plate liquid silhouette, camera, level, and existing long straight parallel center noodles. Noodles and broth remain one inseparable image. No plate, toppings, garnish, props, background, external glow, text, logo, or watermark. Draft only, not distribution-approved.

### Generation prompt

Create ONE inseparable painted image of orderly fine ramen noodles immersed in a moderately generous clear golden chicken broth. Use the empty indigo bowl reference for camera, perspective and inner basin shape only; do not include the bowl. Use the broth reference for texture/color and the fine parallel noodle reference for strand appearance. Center a shallow oblique elliptical pool with many parallel fine noodles across the center, naturally immersed with contact refraction and subtle submerged strands. Leave a small inset margin around the liquid edge. Polished semi-painterly 2D game food illustration, warm consistent light, transparent outside the food. No bowl, rim, plate, toppings, scallions, meat, egg, utensils, table, text, logo or watermark. One coherent food surface, not separable layers.

### Edit prompt

Preserve the noodle-and-soup composite's parallel noodles, clear golden broth, painterly highlights, colors and transparency. Flatten the liquid oval vertically by about 25% while keeping its width, making a wider, shallower oblique ellipse around 2.2:1. Keep noodles and broth as one inseparable coherent image. Do not add or remove details other than the perspective flattening. No vessel, toppings, props, text or background.

## NSC002 — 浅皿・鶏清湯・整列細麺

- 用途：`vessel.french_soup_plate × BRO001 × NDL015` のランタイム用一体ベース
- 参照：BWL023は浅皿の斜め視点と中央の窪み、CMP007は食品を置く中心領域のみ、BRO009は清湯の色・油膜、NDL015は細い平行麺の並び方
- 出力：透過PNG 1562×1007。器、広い装飾リム、具材は含めない
- 状態：draft。画面表示用に限りruntime使用可。release不可・ライセンス/品質承認待ち
- 生成：組み込みImageGen。BWL023の中央窪みに合わせた専用液面として生成。seedはツールから提供されていないため未記録
- ファイル：`assets/food/noodle-soup-composites/nsc002-bwl023-bro001-ndl015-v1.png`

### NSC002 v2 — 中央直線麺

- ファイル：`assets/food/noodle-soup-composites/nsc002-bwl023-bro001-ndl015-v2.png`
- 浅皿向けの一体スープ・麺画像。中央を直線平行にし、v1の液面形状をマスクとして維持
- draft。Pixi上の見た目、権利、配布承認は未完了

### v2 edit prompt

Revise the supplied NSC002 image only. Preserve the transparent 1562×1007 canvas, shallow oval food-surface silhouette, camera, placement, clear golden chicken broth and lighting. Make the central noodle mass long, straight, dense, orderly, close parallel strands with consistent direction. Only the outermost strands may subtly follow the shallow oval perspective. Keep noodles and broth as one inseparable image. No vessel, rim, toppings, garnish, background, text, logo, or watermark. Draft only.

### Generation prompt

Produce one inseparable transparent food-surface illustration for the shallow gold-rimmed ivory soup plate BWL023. Use its elevated oblique camera and central recessed basin shape. Use the finished BWL023 hero concept only to understand where food sits in the recessed center; do not reproduce its plate or toppings. Use the clear golden broth reference for color/texture and the fine parallel noodle reference for arrangement. Create a shallow wide oblique ellipse of clear golden chicken broth with tidy thin noodles running diagonally across the basin, immersed and touching the liquid with subtle submerged strands and refraction. Leave the decorative plate rim outside the food. Polished semi-painterly 2D game food art with soft warm highlights. Transparent outside the food. No vessel, plate, rim, toppings, meat, egg, scallion, props, table, background, text, logo, or watermark.

## NSC003 — 白磁鉢・鶏清湯・直線整列細麺（完成見本CMP010から派生）

- 用途：`vessel.ivory_bowl × BRO001 × NDL015` のランタイム用一体ベース
- 先行完成見本：CMP010（ユーザー写真を麺の並びだけに参照し、白磁鉢BWL019に鶏清湯・中央が直線平行の麺・代表具材を盛った flattened hero master）
- 派生方法：CMP010を唯一の配置・水位・視点・照明の基準にし、器と具材だけを除去。中央の麺線は直線・平行のまま、麺とスープは接触・沈み・反射を含め一枚のまま保持。外側のカーブは麺でなく器の内形/遠近で表現
- 出力：透過PNG 1562×1007。同じキャンバス上の座標を維持し、器・具材・器由来の影を含めない
- 状態：draft。画面表示用に限りruntime使用可。release不可・ライセンス/品質承認待ち
- 生成：組み込みImageGenでCMP010から編集。seedは提供されていないため未記録
- ファイル：`assets/food/noodle-soup-composites/nsc003-bwl019-bro001-ndl015-v1.png`

### NSC003 v2 — 中央直線麺

- ファイル：`assets/food/noodle-soup-composites/nsc003-bwl019-bro001-ndl015-v2.png`
- 中央の麺を長く密な直線平行にし、最外周だけ器の楕円遠近に沿わせた一体画像
- 透過PNG 1562×1007。スープと麺は分離せず、BWL019用の既存液面形状・配置を維持
- draft。品質・権利・配布承認待ち

### v2 edit prompt

Revise the supplied NSC003 image only. Preserve its transparent 1562×1007 canvas, exact liquid oval geometry, camera angle, scale, position, golden clear chicken broth appearance, and compatibility with BWL019. Make the dominant center noodles long, straight, dense, and orderly parallel strands. Only at the extreme perimeter may strands subtly follow the oval perspective of the liquid surface. Broth and noodles remain one inseparable image. No bowl, toppings, garnish, background, text, logo, or watermark. Draft only.

### Derivation prompt

Derive from CMP010, the exact completed-dish master for BWL019. Keep only its clear golden chicken broth and fine noodles as one inseparable surface; remove the porcelain bowl and all toppings (pork and green shoots). Preserve CMP010's exact 1562×1007 canvas, camera, perspective, food placement, liquid boundary, waterline, lighting, colors, and noodle/liquid contact. Keep the center noodles straight, dense and parallel as in the master; the bowl perspective creates the curved outer boundary, not curved strands. Do not resize, rotate, shift, or redesign. Transparent everywhere outside the single broth-and-noodle composite. No bowl/rim, topping fragments, tabletop, background, props, text, or watermark. Draft runtime art only; not distribution-approved.

## NSC004 — 仕切り皿・鶏清湯・直線整列細麺（完成見本CMP011から派生）

- 用途：`vessel.divided_platter × BRO001 × NDL015` の一体ベース。単一surface fitではなく、**BWL006の全キャンバスに合わせて描画**する
- 完成見本：CMP011。大きな左区画に麺＋スープ、小さな右上区画にスープのみ、右下区画は空。麺の中心線は直線・平行
- 派生方法：CMP011から器と固定具材（豚肉・ねぎ）だけを除去。全区画の位置と液面輪郭を保持し、麺と全スープ領域は一枚の透過PNGにする
- 出力：透過PNG 1254×1254。BWL006と同じ正方形全体キャンバス。ゲーム側は画像全体を器キャンバスへフィットする
- 状態：draft。画面表示用に限りruntime使用可。release不可・ライセンス/品質承認待ち
- 現行ファイル：`assets/food/noodle-soup-composites/nsc004-bwl006-bro001-ndl015-v2.png`（v1も履歴として保持）

### Derivation prompt

Derive from completed BWL006 hero master CMP011. Remove the entire porcelain platter and all fixed toppings. Preserve only the golden broth and straight, dense, parallel noodles from the large left compartment, plus the separate small golden broth pool from the upper-right round well. Keep each food region registered to its original compartment and maintain the same 1254×1254 full-vessel canvas. Keep a clearly visible transparent clearance inside each compartment wall, especially along the front edge. Do not merge the pools, curve the straight center strands, or introduce separate noodle/soup files. Transparent everywhere outside these food regions. Interactive toppings remain independent. Draft runtime composite only, not distribution-approved.

### NSC004 v2 inset revision

- ファイル：`assets/food/noodle-soup-composites/nsc004-bwl006-bro001-ndl015-v2.png`
- v1の食材外周を内側へ寄せ、Pixi表示もキャンバス比0.92・上方向0.024で調整。実画面で前縁に見えた液体のはみ出しを抑えつつ、手前側の空きを詰めるdraft修正
- 麺中心は直線平行を維持し、曲線は器の区画形状のみで表現。麺とスープは引き続き一枚の一体画像
- v1は履歴として保持。v2も品質・権利の承認前であり、完成扱いにしない

## NSC005 — 白磁鉢・鶏白湯・直線整列細麺（NSC003から同形状派生）

- 用途：`vessel.ivory_bowl × BRO002 × NDL015`。鶏清湯NSC003と同じ器・同じ液面輪郭・同じカメラを保つ
- 生成元：`assets/food/noodle-soup-composites/nsc003-bwl019-bro001-ndl015-v1.png`
- 変更点：鶏清湯の透明な琥珀色から、乳化したアイボリー色の鶏白湯へ。麺との接触、沈み、反射を含め、スープと麺は一枚のまま
- 麺は中央で直線・平行。器の透視による外周カーブだけを維持し、麺筋は曲げない
- 出力：透過PNG 1562×1007。v1から麺をさらに直線・平行に調整したv2ドラフト（ピクセル単位の差分は検収待ち）
- 状態：runtime表示候補。release不可、品質・権利承認待ち
- 現行ファイル：`assets/food/noodle-soup-composites/nsc005-bwl019-bro002-ndl015-v2.png`（v1も履歴として保持）

### Derivation prompt

Edit NSC003 only: change its clear golden broth to milky ivory-white chicken paitan with fine emulsified texture and restrained highlights. Keep BWL019's liquid contour, waterline, camera, alpha silhouette, placement, and lighting fixed. Preserve all NDL015 noodle strands as straight parallel lines in the center, with the same count impression and contact/submersion relationship. Broth and noodles remain one inseparable transparent PNG; no bowl, toppings, background, or text. Draft only, not distribution-approved.

### NSC005 v2 straight-strand revision

- ファイル：`assets/food/noodle-soup-composites/nsc005-bwl019-bro002-ndl015-v2.png`
- v1の鶏白湯色・液面を維持し、中央の麺筋をより長い直線平行に調整した版。Pixi実画面での確認対象
- 透過アルファ外周には数ピクセルの版差があるため、BWL019との厳密な輪郭一致は引き続き検収待ち。v1は履歴

## NSC006 — 白磁鉢・豚骨・直線整列細麺（NSC005からスープ派生）

- 用途：`vessel.ivory_bowl × BRO003 × NDL015`。NSC005と同じBWL019用の一体画像
- 生成元：`assets/food/noodle-soup-composites/nsc005-bwl019-bro002-ndl015-v2.png`
- 変更点：BRO003仕様の、鶏白湯よりやや暖色で濃厚な淡いクリーム色の豚骨スープ。細かな乳化泡・控えめな油膜を付ける
- 中央の麺は長い直線・平行を維持。器、液面、接地、カメラ、透過外周を動かさない
- 麺とスープを一体化した透過PNG。出力1562×1007
- 状態：draft、画面表示候補のみ。形状一致・権利・release承認待ち

### Derivation prompt

Edit NSC005 to the BRO003 tonkotsu visual. Change only broth appearance to rich pale-cream tonkotsu with subtle fine oil rings and delicate small foam, slightly warmer than paitan. Keep the straight, long, parallel center NDL015 strands unchanged. Preserve BWL019's liquid silhouette, camera, waterline, placement, lighting and transparent canvas. Broth and noodles remain one inseparable image; no bowl, toppings, background, or text. Draft only, not distribution-approved.

## NSC007 — 白磁鉢・魚介清湯・直線整列細麺

- 用途：`vessel.ivory_bowl × BRO004 × NDL015` のランタイム用一体ベース
- 生成元：NSC003。BWL019の液面形状・カメラ・直線平行の麺中心を共通化し、魚介清湯の淡い琥珀色と控えめな魚介油滴へ派生
- 出力：透過PNG 1562×1007。PixiではNSC003の共通幾何マスクで液面輪郭を固定
- 状態：draft。色/質感の人間確認、権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc007-bwl019-bro004-ndl015-v1.png`

### Derivation prompt

Edit the NSC003 integrated noodle-and-broth image into a delicate pale amber fish/seafood clear dashi. Preserve the same 1562×1007 canvas, BWL019 liquid silhouette, oblique camera, placement, lighting, transparent background, and straight parallel fine NDL015 noodle strands. Change only the soup appearance to a clearer, lighter amber seafood broth with very restrained tiny iridescent oil droplets. The noodles and soup remain one inseparable image. No bowl, rim, toppings, garnish, props, text, logo, watermark, or background. Draft only, not distribution-approved.

## NSC008 — 白磁鉢・牛骨コンソメ・直線整列細麺

- 用途：`vessel.ivory_bowl × BRO005 × NDL015`。NSC003の器対応形状と、中心が直線・平行に揃った麺を維持した一体画像
- 生成元：NSC003 v2を構図・麺・液面の編集基準、BRO005を牛骨コンソメの色・質感参照として組み込みImageGenで編集
- 出力：透過PNG 1562×1007。スープと麺は一つの画像で、器・具材は含めない
- 状態：draft。runtime表示候補。実画面での色・器との位置確認、権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc008-bwl019-bro005-ndl015-v1.png`

### Derivation prompt

Edit NSC003 only. Change the clear chicken broth appearance to the deep golden-brown BRO005 beef consommé, guided by the BRO005 visual reference. Preserve the exact 1562×1007 transparent canvas, BWL019 liquid silhouette, camera, placement, lighting and long, straight, dense, parallel NDL015 center strands. Noodles remain immersed and physically connected to the broth; soup and noodles are one inseparable image. No bowl, rim, topping, garnish, props, text, logo, watermark or background. Draft runtime art only, not distribution-approved.

## NSC009 — 白磁鉢・味噌スープ・直線整列細麺

- 用途：`vessel.ivory_bowl × BRO006 × NDL015`。NSC003のBWL019用液面形状・カメラ・直線平行麺を維持した一体画像
- 生成元：NSC003 v2を構図/麺/液面基準、BRO006を味噌色/質感参照として組み込みImageGenで編集
- 出力：透過PNG 1562×1007。麺とスープは一枚。器・具材は含めない
- 状態：draft、runtime表示候補。実画面の色/位置確認、権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc009-bwl019-bro006-ndl015-v1.png`

### Derivation prompt

Edit NSC003 only. Change the clear chicken broth to warm amber-brown BRO006 miso soup, with a slightly cloudy savory appearance and restrained oil sheen. Preserve the exact 1562×1007 transparent canvas, BWL019 liquid silhouette, camera, placement, lighting and long, straight, dense, parallel NDL015 center strands. Keep noodle immersion/contact and natural reflections; broth and noodles remain one inseparable image. No bowl, rim, topping, garnish, props, text, logo, watermark or background. Draft runtime art only, not distribution-approved.

## NSC010 — 白磁鉢・野菜ポタージュ・直線整列細麺

- 用途：`vessel.ivory_bowl × BRO007 × NDL015`。NSC003の器用液面形状・カメラ・直線平行麺を維持した一体画像
- 生成元：NSC003 v2を構図/麺/液面基準、BRO007を淡い金色の野菜ポタージュの色/質感参照として組み込みImageGenで編集
- 出力：透過PNG 1562×1007。麺とスープは一枚。器・具材は含めない
- 状態：draft、runtime表示候補。実画面の色/位置確認、権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc010-bwl019-bro007-ndl015-v1.png`

### Derivation prompt

Edit NSC003 only. Change the clear chicken broth to silky pale-gold BRO007 vegetable potage, with subtle fine vegetable texture and a restrained oil sheen. Preserve the exact 1562×1007 transparent canvas, BWL019 liquid silhouette, camera, placement, lighting and long, straight, dense, parallel NDL015 center strands. Keep noodle immersion/contact and natural reflections; broth and noodles remain one inseparable image. No bowl, rim, topping, garnish, props, text, logo, watermark or background. Draft runtime art only, not distribution-approved.

## NSC011 — 黒釉鉢・鶏清湯・中央直線整列細麺

- 用途：`vessel.black_glaze_bowl × BRO001 × NDL015`。BWL021専用の器内面に合わせた、スープ＋麺一体画像
- 参照：BWL021黒釉鉢で開口カメラ/向きを参照し、NSC003で透明な食材レイヤー・鶏清湯・麺の質感を参照。器そのものは合成レイヤーに含めない
- 麺：中央は長く真っ直ぐな平行麺線。外周のみ液面の楕円透視に沿わせる
- 出力：透過PNG 1562×1007。alphaBoundsはメタデータに記録。PixiはBWL021の液面領域へ一枚の素材として配置
- 状態：draft。黒釉鉢との画面内位置・前縁遮蔽・視覚品質/権利/配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc011-bwl021-bro001-ndl015-v1.png`

### Production prompt

Create ONLY one transparent food layer for BWL021: a shallow clear golden BRO001 chicken broth with fine NDL015 noodles physically immersed together in the same inseparable image. Use the black-glaze bowl reference only for camera and inner opening shape; exclude the bowl itself. Match its 1562×1007 landscape canvas and oblique three-quarter view, centered liquid surface with a modest rim margin. The dominant center noodles are long, straight, dense, evenly spaced and parallel along the bowl's long axis; only the far perimeter may gently follow the oval. Keep natural contact reflections and a modest liquid level. No bowl, rim, toppings, garnish, props, text, logo, watermark or background. Draft only, not distribution-approved.

## NSC016 — 黒釉鉢・鶏白湯・中央直線整列細麺

- 用途：`vessel.black_glaze_bowl × BRO002 × NDL015`。NSC011を基準にした黒釉鉢用の麺＋鶏白湯一体画像
- 参照：NSC011でBWL021のカメラ/液面/麺構図を維持し、BRO002の色・質感へ変更
- 麺：中心部は長く真っ直ぐな平行線。スープとの接触を含む一枚絵
- 出力：透過PNG 1562×1007。実測alphaBounds `{left:64, top:177, rightExclusive:1499, bottomExclusive:859}`。NSC011基準との差は最大7px
- 状態：draft。NSC011を共通液面マスクとして使用。目視受入、権利/配布承認未完了
- ファイル：`assets/food/noodle-soup-composites/nsc016-bwl021-bro002-ndl015-v1.png`

### Derivation prompt

Edit NSC011 only. Change only broth appearance to silky creamy ivory BRO002 chicken paitan with fine emulsified bubbles and restrained highlights. Preserve the BWL021 exact canvas, transparent liquid silhouette, placement, level, camera, and long straight dense parallel NDL015 center noodles. Keep soup and noodles inseparable. No bowl, toppings, garnish, text, watermark, or background. Draft only, not distribution-approved.

## NSC026 — 黒釉鉢・味噌・中央直線整列細麺

- 用途：`vessel.black_glaze_bowl × BRO006 × NDL015`。黒釉鉢向けの味噌＋麺一体画像
- 参照：NSC016の麺配置・液面・カメラを維持し、NSC011を共通形状マスクとして使用
- 麺：中心部は長く真っ直ぐな平行線。外周のみ器の楕円遠近に沿う
- 出力：透過PNG 1561×1008。NSC011のalphaをマスクとしてNSC016と同じ液面境界に揃える
- 状態：draft。Pixi表示/目視受入、権利/配布承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc026-bwl021-bro006-ndl015-v1.png`

### Derivation prompt

Edit NSC016 only. Change only the soup appearance to rich savory warm amber-brown BRO006 miso with subtle fine miso texture and restrained oil sheen. Preserve the exact BWL021 liquid silhouette, level, placement, camera, all noodle geometry, and transparent canvas; keep central strands long, straight, dense, and parallel, with only outer strands following the oval perspective. Keep soup and noodles in one inseparable image. No bowl, toppings, garnish, utensils, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC012 — 丹波焼モチーフ器・鶏清湯・中央直線整列細麺

- 用途：`vessel.tamba_ware_bowl × BRO001 × NDL015`。BWL027専用の麺＋スープ一体画像
- 参照：BWL027で器の開口形状・斜め視点を参照し、NSC003で鶏清湯と麺表現を参照。器はゲーム内で別レイヤーのため出力には含めない
- 麺：中心部は長くまっすぐな平行線。外周だけが液面の弧に沿う
- 出力：透過PNG 1562×1007、alphaBoundsは素材メタデータに記録
- 状態：draft。現行ランタイムのBRO001基準画像で、BRO002/006派生のgeometry mask元として使用。権利/配布承認未完了
- ファイル：`assets/food/noodle-soup-composites/nsc012-bwl027-bro001-ndl015-v1.png`

### Production prompt

Create ONLY one transparent food layer for BWL027: shallow clear golden BRO001 chicken broth with fine NDL015 noodles physically immersed together in one inseparable image. Use the Tamba-ware bowl reference only for inner opening shape and oblique three-quarter camera; exclude bowl pixels. Use a 1562×1007 landscape canvas. Keep the center noodles long, straight, dense, evenly spaced and parallel along the bowl's long axis; only the outer perimeter may gently follow the oval. Preserve natural broth contact, restrained reflections, and a modest liquid level. Transparent outside the liquid. No bowl, rim, toppings, garnish, utensil, table, text, logo, watermark or background. Draft only, not distribution-approved.

## NSC013 — 丹波焼モチーフ器・味噌スープ・中央直線整列細麺

- 用途：`vessel.tamba_ware_bowl × BRO006 × NDL015`。NSC012と同じ器/麺の組み合わせに対する麺＋味噌スープ一体画像
- 参照：NSC012をスープ差分の基準、BWL027を器の内面/斜め視点、BRO006を味噌色/質感の参照として生成
- 麺：中央部は長く真っ直ぐな平行線。外周のみ器の楕円透視に沿う
- 出力：透過PNG 1562×1007。実測alphaBoundsは`{left:69, top:107, rightExclusive:1503, bottomExclusive:893}`
- 幾何確認：外形はNSC012と近似するが、alphaBoundsは一致していない。Pixi画面の液面適合を確認し、同一器の固定形状として採用できるかレビューが必要
- 状態：draft。権利・配布承認も未完了
- ファイル：`assets/food/noodle-soup-composites/nsc013-bwl027-bro006-ndl015-v1.png`

### Derivation prompt

Edit NSC012 only. Change only the clear chicken soup to cloudy warm-brown BRO006 miso soup with restrained savory oil sheen and subtle fine miso texture. Preserve the BWL027 oblique camera, liquid level, silhouette, placement, center NDL015 long straight dense parallel strands, and transparent 1562×1007 canvas. Keep noodles and broth inseparable. Do not enlarge, shrink, stretch, crop, or reposition the liquid oval. No bowl, toppings, garnish, text, or background. Draft only, not distribution-approved.

## NSC015 — 丹波焼モチーフ器・味噌スープ・中央直線整列細麺（形状合わせ版）

- 用途：`vessel.tamba_ware_bowl × BRO006 × NDL015`。不採用候補NSC013を置き換える実行時候補
- 参照：NSC012を形状・麺・配置の基準、BRO006を味噌の色/質感参照として再生成
- 麺：中心は長く真っ直ぐな平行線。麺とスープは一体画像
- 出力：透過PNG 1562×1007。alphaBounds `{left:113, top:143, rightExclusive:1469, bottomExclusive:859}`。NSC012の `{114,144,1468,858}` との差は境界で最大1px
- 状態：draft、Pixi表示候補。権利/配布承認未完了
- ファイル：`assets/food/noodle-soup-composites/nsc015-bwl027-bro006-ndl015-v1.png`

NSC014とNSC015はPixiでNSC012を共通geometry maskとして適用する。各スープ＋麺は一枚の合成画像のまま、液面輪郭だけを基準へ揃える。派生画像のalpha外周差をそのまま表示に反映させず、同一器で水位・輪郭が揺れないようにする。生成素材の状態はdraftのまま。

### Derivation prompt

Edit NSC012 only. Change only broth appearance to cloudy savory warm amber-brown BRO006 miso with subtle fine miso texture and restrained oil sheen. Preserve exact canvas, BWL027 liquid silhouette, placement, liquid level, camera, and center NDL015 long straight dense parallel noodles. Keep soup and noodles physically inseparable. No bowl, toppings, garnish, utensils, text, logos, or background. Draft only, not distribution-approved.

## NSC020 — 浅皿・鶏白湯・中央直線整列細麺

- 用途：`vessel.french_soup_plate × BRO002 × NDL015`。麺とスープを分離しない一体画像
- 参照：NSC002の浅い楕円液面、斜め視点、配置、中央直線麺を維持し、BRO002の鶏白湯へ変更
- 麺：中央は真っ直ぐな平行麺。器の透視による弧は外周だけ
- 出力：透過PNG 1562×1007。alphaBounds `{left:79, top:141, rightExclusive:1485, bottomExclusive:902}`。NSC002 v2の境界との差は最大5px
- Pixi表示：2026-10-18に浅皿の内側への収まりと中央直線麺を確認。スクリーンショットは`docs/screenshots/bwl023-bro002-integrated-noodle-soup.png`。NSC002を液面形状マスクとして使用。draft、配布/権利承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc020-bwl023-bro002-ndl015-v1.png`

### Derivation prompt

Edit NSC002 only. Change only the clear golden BRO001 broth to silky creamy ivory BRO002 chicken paitan with restrained emulsified texture and oil highlights. Preserve the exact shallow BWL023 oblique camera, transparent canvas, liquid silhouette and placement, and long straight dense parallel NDL015 center strands. Only the far outermost strands may follow the shallow oval perspective. Noodles and broth remain one inseparable image. No bowl, rim, toppings, garnish, utensils, text, logo, or background. Draft only, not distribution-approved.

## NSC021 — 浅皿・味噌スープ・中央直線整列細麺

- 用途：`vessel.french_soup_plate × BRO006 × NDL015`。麺とスープを分離しない一体画像
- 参照：NSC002の浅い楕円液面、斜め視点、配置、中央直線麺を維持し、BRO006の味噌へ変更
- 麺：中央は真っ直ぐな平行麺。器の透視による弧は外周だけ
- 出力：透過PNG 1562×1007。alphaBounds `{left:76, top:141, rightExclusive:1489, bottomExclusive:900}`。NSC002 v2の境界との差は最大3px
- Pixi表示：2026-10-18に浅皿の内側への収まりと中央直線麺を確認。スクリーンショットは`docs/screenshots/bwl023-bro006-integrated-noodle-soup.png`。NSC002を液面形状マスクとして使用。draft、配布/権利承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc021-bwl023-bro006-ndl015-v1.png`

### Derivation prompt

Edit NSC002 only. Change only the clear golden BRO001 broth to rich savory cloudy warm-brown BRO006 miso with subtle fine texture and restrained oil sheen. Preserve the exact shallow BWL023 oblique camera, transparent canvas, liquid silhouette and placement, and long straight dense parallel NDL015 center strands. Only the far outermost strands may follow the shallow oval perspective. Noodles and broth remain one inseparable image. No bowl, rim, toppings, garnish, utensils, text, logo, or background. Draft only, not distribution-approved.

## NSC022 — 浅皿・豚骨スープ・中央直線整列細麺

- 用途：`vessel.french_soup_plate × BRO003 × NDL015`。麺とスープを分離しない一体画像
- 参照：NSC002の浅い楕円液面、斜め視点、配置、中央直線麺を維持し、BRO003の豚骨へ変更
- 麺：中央は真っ直ぐな平行麺。器の透視による弧は外周だけ
- 出力：透過PNG 1562×1007。alphaBounds `{left:70, top:126, rightExclusive:1490, bottomExclusive:887}`。NSC002の基準輪郭はPixi形状マスクで固定
- Pixi表示：2026-10-18に浅皿内へ収まることと中央直線麺を確認。スクリーンショットは`docs/screenshots/bwl023-bro003-integrated-noodle-soup.png`。基準液面の輪郭はNSC002マスクで固定。BRO002との差の人間による味色受入は未完了。draft、配布/権利承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc022-bwl023-bro003-ndl015-v1.png`

### Derivation prompt

Edit NSC002 only. Change only the clear golden BRO001 broth to creamy warm ivory-beige BRO003 pork-bone broth with subtle emulsified body and restrained oil sheen. Preserve the exact shallow BWL023 oblique camera, transparent canvas, liquid silhouette and placement, and long straight dense parallel NDL015 center strands. Only the far outermost strands may follow the shallow oval perspective. Noodles and broth remain one inseparable image. No bowl, rim, toppings, garnish, utensils, text, logo, or background. Draft only, not distribution-approved.

## NSC023 — 仕切り皿・鶏白湯・中央直線整列細麺

- 用途：`vessel.divided_platter × BRO002 × NDL015`。主区画の麺＋スープと上右のスープ小区画を同一画像に含める
- 参照：NSC004 v2の区画シルエット、位置、麺方向、器キャンバスfitを維持。下右区画は空のまま
- 麺とスープ：通常ラーメンの仕様どおり分離せず、一枚の画像。主区画では中央直線平行麺、上右区画はスープのみ
- 出力：透過PNG 1254×1254。NSC004を全キャンバス形状マスクとして使用し、生成時の区画外ノイズをクリップ
- Pixi表示：2026-10-18に器内への収まり、主区画の麺・スープ、上右のスープ小区画、下右の空区画を確認。スクリーンショットは`docs/screenshots/bwl006-bro002-integrated-noodle-soup.png`。前縁は旧BWL029マスクでは料理を隠しすぎたため、正規化カーブを使用。draft、権利/配布承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc023-bwl006-bro002-ndl015-v1.png`

### Derivation prompt

Edit NSC004 v2 only. Change only the broth appearance in both existing liquid zones to silky warm ivory BRO002 chicken paitan with subtle emulsified texture. Preserve the exact BWL006 divided-platter canvas and surface contours, scale, placement, camera, straight parallel NDL015 noodles in the large main compartment, broth-only upper-right well, and empty lower-right compartment. Keep all noodles and broth in one inseparable PNG. No plate, rim, toppings, garnish, utensils, text, logos, or background. Draft only, not distribution-approved.

## NSC024 — 仕切り皿・味噌・中央直線整列細麺

- 用途：`vessel.divided_platter × BRO006 × NDL015`。主区画の麺＋味噌スープと上右の味噌スープ小区画を同一画像に含める
- 参照：NSC004 v2の形状、区画位置、カメラ、麺方向、器キャンバスfitを固定。下右区画は空のまま
- 麺とスープ：分離しない一体画像。中央は長く真っ直ぐな平行麺、両区画は同じ味噌スープ
- 出力：透過PNG 1254×1254。NSC004を全キャンバス形状マスクとして使用
- Pixi表示：BRO001/002と同一の器マスク・fit・曲線前縁を使用。生成後の実表示確認を記録する。draft、権利/配布承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc024-bwl006-bro006-ndl015-v1.png`

### Derivation prompt

Edit NSC004 only. Change only broth appearance in both existing liquid zones to rich savory warm-brown BRO006 miso with subtle fine miso texture and restrained oil sheen. Preserve the exact 1254×1254 transparent canvas, alpha silhouette, BWL006 compartment contours, camera, placement, scale, straight parallel NDL015 center noodles, broth-only upper-right well, and empty lower-right compartment. Keep noodles and broth as one inseparable image. No platter, toppings, garnish, utensils, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC025 — 仕切り皿・豚骨・中央直線整列細麺

- 用途：`vessel.divided_platter × BRO003 × NDL015`。麺＋豚骨スープと上右の豚骨スープ小区画を一枚に含める
- 参照：NSC004 v2を基準に区画、液面形状、麺配置、カメラ、器キャンバスfitを固定。下右区画は空
- 麺とスープ：分離しない一体画像。中心の麺は長く真っ直ぐな平行配置
- 出力：透過PNG 1254×1254。NSC004を全キャンバス形状マスクとして使用
- Pixi表示：BRO001/002/006と同じマスク、fit、前縁カーブで検収する。draft、権利/配布承認待ち
- ファイル：`assets/food/noodle-soup-composites/nsc025-bwl006-bro003-ndl015-v1.png`

### Derivation prompt

Edit NSC004 only. Change only broth appearance in both existing liquid areas to creamy warm ivory-beige BRO003 pork-bone broth with subtle emulsified body and restrained oil sheen. Preserve the exact transparent 1254×1254 canvas, alpha silhouette, BWL006 compartment contours, camera, placement, scale, straight parallel NDL015 center noodles, broth-only upper-right well, and empty lower-right compartment. Keep noodles and broth inseparable in one image. No vessel, toppings, garnish, utensils, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC014 — 丹波焼モチーフ器・鶏白湯・中央直線整列細麺

- 用途：`vessel.tamba_ware_bowl × BRO002 × NDL015`。NSC012と同じ器・麺構成の鶏白湯一体画像
- 参照：NSC012を幾何/麺配置の基準、BRO002を鶏白湯の色と質感の参照として生成
- 麺：中心部は長く真っ直ぐな平行線。液面外形はNSC012とほぼ同一
- 出力：透過PNG 1562×1007。実測alphaBounds `{left:114, top:142, rightExclusive:1469, bottomExclusive:860}`。NSC012との差は境界で最大2px
- 状態：draft。Pixi表示候補、権利/配布承認未完了
- ファイル：`assets/food/noodle-soup-composites/nsc014-bwl027-bro002-ndl015-v1.png`

### Derivation prompt

Edit NSC012 only. Change only clear chicken broth to silky ivory BRO002 paitan with subtle fine emulsified bubbles and soft natural reflections. Preserve the BWL027 liquid silhouette and level, camera, placement, long straight dense parallel NDL015 center strands, and transparent 1562×1007 canvas. Noodles and broth remain inseparable. No bowl, toppings, garnish, utensils, text, logo, or background. Draft only, not distribution-approved.

## NSC037 — 丹波焼モチーフ器・野菜ポタージュ・中央直線整列細麺

- 用途：`vessel.tamba_ware_bowl × BRO007 × NDL015` の麺＋スープ一体画像
- 生成元：NSC012の器固有液面・カメラ・麺配置を参照。BRO007の淡い金色で滑らかな野菜ポタージュへ変更
- 出力：透過PNG 1562×1007、alphaBounds `{left:114, top:143, rightExclusive:1469, bottomExclusive:859}`。PixiでNSC012をgeometry maskとして使用
- 状態：draft、runtime表示候補。見た目・器との合成・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc037-bwl027-bro007-ndl015-v1.png`

### Derivation prompt

Edit NSC012 only. Change only the broth appearance from clear golden chicken broth to BRO007 vegetable potage: silky pale gold, gently creamy and lightly opaque, with restrained fine vegetable texture. Preserve the exact BWL027 liquid oval, camera, transparency, canvas, waterline, scale, and noodle layout. Keep the existing noodles straight and parallel through the center; soup and noodles remain one inseparable image. No toppings, garnish, bowl, rim, table, props, background, external shadows, text, logo, or watermark. Draft only, not distribution-approved.

## NSC038 — 黒釉丼・魚介清湯・中央直線整列細麺

- 用途：`vessel.black_glaze_bowl × BRO004 × NDL015` の麺＋スープ一体画像
- 生成元：NSC011を参照編集。元の濃い橙金色から、BRO004の淡い麦わら琥珀色の魚介清湯へ変更
- 出力：透過PNG 1562×1007、alphaBounds `{left:65, top:182, rightExclusive:1498, bottomExclusive:859}`。PixiでNSC011の黒釉丼専用液面maskを使用
- 状態：draft、runtime表示候補。Pixi合成の視覚確認・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc038-bwl021-bro004-ndl015-v1.png`

### Derivation prompt

Edit NSC011 only. Transform its saturated orange-gold chicken broth into visibly lighter, less saturated pale straw-amber clear BRO004 seafood dashi, with sparse tiny iridescent oil highlights. Preserve the exact black-glaze bowl liquid silhouette, camera, waterline, canvas, placement and every existing long straight dense parallel NDL015 center strand. Keep broth and noodles inseparable in one transparent PNG. No bowl, toppings, garnish, background, outer glow, props, text, logo or watermark. Draft only, not distribution-approved.

## NSC039 — 丹波焼モチーフ器・魚介清湯・中央直線整列細麺

- 用途：`vessel.tamba_ware_bowl × BRO004 × NDL015` の麺＋スープ一体画像
- 生成元：NSC012を参照編集。BRO004の淡い琥珀色の澄んだ魚介だしへ変更し、丹波焼器の液面・直線麺配置を維持
- 出力：透過PNG 1562×1007、alphaBounds `{left:112, top:141, rightExclusive:1468, bottomExclusive:858}`。PixiでNSC012の器固有geometry maskを使用
- 状態：draft、runtime表示候補。スープ色・合成表示・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc039-bwl027-bro004-ndl015-v1.png`

### Derivation prompt

Edit NSC012 only. Change only the broth from saturated golden chicken broth to clearly distinct BRO004 seafood dashi: pale straw-amber, clear and lightly translucent, with sparse tiny iridescent seafood-oil highlights. Preserve the exact BWL027 liquid oval, camera, canvas, transparency, waterline, placement, and every noodle strand. Keep long straight dense parallel noodles aligned through the center. Soup and noodles remain a single inseparable image. No bowl/rim, toppings, garnish, background, external glow, props, text, logo, or watermark. Draft only, not distribution-approved.

## NSC040 — 丹波焼モチーフ器・牛骨コンソメ・中央直線整列細麺

- 用途：`vessel.tamba_ware_bowl × BRO005 × NDL015` の麺＋スープ一体画像
- 生成元：NSC012を参照編集。BRO005の濃い琥珀褐色で澄んだ牛骨コンソメへ変更し、液面と中央麺を維持
- 出力：透過PNG 1562×1007、alphaBounds `{left:116, top:142, rightExclusive:1467, bottomExclusive:859}`。PixiでNSC012の器固有geometry maskを使用
- 状態：draft、runtime表示候補。色味・Pixi合成・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc040-bwl027-bro005-ndl015-v1.png`

### Derivation prompt

Edit NSC012 only. Change only the broth to clear but noticeably deeper amber-brown BRO005 beef-bone consommé, with restrained warm highlights; not creamy or opaque. Preserve exact liquid oval geometry, camera, level, composition, canvas, transparency and the existing long straight parallel noodles centered across the liquid. Keep noodles and broth as one inseparable RGBA image. No bowl/rim, toppings, garnish, background, external glow, props, text, logo or watermark. Draft only, not distribution-approved.

## NSC041 — 黒釉丼・牛骨コンソメ・中央直線整列細麺

- 用途：`vessel.black_glaze_bowl × BRO005 × NDL015` の麺＋スープ一体画像
- 生成元：NSC011を参照編集。BRO005の濃い琥珀褐色コンソメへ変更し、黒釉丼の液面形状と中央麺を維持
- 出力：透過PNG 1562×1007、alphaBounds `{left:65, top:181, rightExclusive:1498, bottomExclusive:858}`。PixiでNSC011の黒釉丼専用maskを使用
- 状態：draft、runtime表示候補。器内合成・色味・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc041-bwl021-bro005-ndl015-v1.png`

### Derivation prompt

Edit NSC011 only. Change only broth to BRO005 beef-bone consommé: distinctly deeper amber-brown, clear and translucent, richer/darker than chicken broth and seafood dashi, with warm refined highlights. Keep exact liquid ellipse, canvas, perspective, placement, waterline and every straight parallel noodle strand unchanged. Noodles remain centered, dense and orderly; broth and noodles are one inseparable image. No bowl/rim, toppings, garnish, background, external glow, props, text, logo, or watermark. Draft only, not distribution-approved.

## NSC042 — 黒釉丼・豚骨・中央直線整列細麺

- 用途：`vessel.black_glaze_bowl × BRO003 × NDL015` の麺＋スープ一体画像
- 生成元：NSC026を構図基準、BRO003を豚骨の色・質感参照として編集。NSC011の黒釉丼用液面マスクで器の形状を固定
- 出力：透過PNG 1562×1007、alphaBounds `{left:63, top:172, rightExclusive:1500, bottomExclusive:863}`
- 状態：draft、runtime表示候補。色味・実画面合成・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc042-bwl021-bro003-ndl015-v1.png`

### Derivation prompt

Use NSC026 as the exact target geometry and BRO003 only as the broth color/texture reference. Replace the brown miso liquid around the noodles with clearly pale ivory-beige, creamy, softly emulsified pork-bone broth. Preserve the black-bowl liquid ellipse, camera, canvas, placement, highlight direction and long, straight, parallel NDL015 center noodles. Keep noodles and broth in one inseparable RGBA image with actual transparency outside. No bowl/rim, toppings, background, text, logo or watermark. Draft only, not distribution-approved.

## NSC044 — 黒釉丼・野菜ポタージュ・中央直線整列細麺

- 用途：`vessel.black_glaze_bowl × BRO007 × NDL015` の麺＋スープ一体画像
- 生成元：NSC011を構図基準、BRO007を野菜ポタージュの色・質感参照として編集。黒釉丼専用のNSC011液面マスクを使用
- 出力：透過PNG 1562×1007、alphaBounds `{left:65, top:170, rightExclusive:1496, bottomExclusive:856}`
- 状態：draft、runtime表示候補。色味・実画面合成・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc044-bwl021-bro007-ndl015-v1.png`

### Derivation prompt

Use NSC011 as the exact black-glaze bowl composition and BRO007 only as the vegetable-potage color/texture reference. Change the clear amber broth to smooth pale-golden, lightly opaque creamy vegetable potage with very subtle fine vegetable texture. Preserve the liquid ellipse, canvas, perspective, placement, lighting and every long straight parallel NDL015 center noodle. Keep broth and noodles inseparable in one RGBA image with true transparency outside. No bowl/rim, toppings, garnish, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC043 — 丹波焼モチーフ器・豚骨・中央直線整列細麺

- 用途：`vessel.tamba_ware_bowl × BRO003 × NDL015` の麺＋スープ一体画像
- 生成元：NSC012を構図基準、BRO003を豚骨の色・質感参照として編集。NSC012の丹波焼器専用液面マスクを使用
- 出力：透過PNG 1562×1007、alphaBounds `{left:112, top:140, rightExclusive:1468, bottomExclusive:858}`
- 状態：draft、runtime表示候補。色味・実画面合成・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc043-bwl027-bro003-ndl015-v1.png`

### Derivation prompt

Use NSC012 as the exact target composition and BRO003 only as the pork-bone broth appearance reference. Change the clear golden soup to creamy pale ivory-beige, softly emulsified tonkotsu. Preserve the Tamba bowl liquid silhouette, oblique camera, placement, and all long straight parallel center noodles. Keep noodles and broth in one inseparable RGBA image with true transparency outside. No bowl/rim, toppings, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC045 — 仕切り皿・魚介清湯・中央直線整列細麺

- 用途：`vessel.divided_platter × BRO004 × NDL015` の麺＋スープ一体画像
- 生成元：NSC004を構図・仕切り領域の基準にし、BRO004を魚介清湯の色・質感参照として編集
- 主領域の麺とスープは単一RGBA画像。小さな別区画のつけ汁はこの一体素材に含めず、既存の器面レイヤーで描画
- 出力：透過PNG 1254×1254、alphaBounds `{left:41, top:351, rightExclusive:1253, bottomExclusive:1097}`。PixiでNSC004の形状マスクを適用
- 状態：draft、runtime表示候補。実画面での色味・合成、権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc045-bwl006-bro004-ndl015-v1.png`

### Derivation prompt

Edit NSC004 only. Preserve its exact transparent 1254×1254 canvas, divided-platter perspective, main-basin liquid silhouette, waterline, and the long fine straight parallel noodle strands aligned through the center. Change only the main basin broth to clear, lightly translucent pale straw-amber BRO004 seafood dashi with restrained tiny oil highlights. Noodles and main-basin broth must remain one inseparable RGBA image. Keep the small separate dipping-broth well visually separate; do not add noodles, toppings, bowl, platter, props, background, text, logo, watermark, or external glow. Draft only, not distribution-approved.

## NSC046 — 仕切り皿・牛骨コンソメ・中央直線整列細麺

- 用途：`vessel.divided_platter × BRO005 × NDL015` の麺＋スープ一体画像
- 生成元：NSC004を構図基準、BRO005を牛骨コンソメの色・質感参照として編集
- 中央の麺線と主液面の器形状を維持し、透過PNG 1254×1254、alphaBounds `{left:41, top:368, rightExclusive:1250, bottomExclusive:1129}`。PixiでNSC004の形状マスクを適用
- 状態：draft、runtime表示候補。実画面合成・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc046-bwl006-bro005-ndl015-v1.png`

### Derivation prompt

Edit NSC004 only. Preserve its exact 1254×1254 transparent canvas, divided-platter perspective, main liquid silhouette, waterline, and every long straight parallel noodle strand. Change only the broth appearance to clear translucent deep amber-brown BRO005 beef-bone consommé, not red or opaque, with restrained warm highlights. Keep the dense central noodles straight and aligned in the same direction; do not bend them to follow the platter edge. The main-basin noodles and soup remain one inseparable image. Preserve the small upper-right well as a separate broth region with no noodles, matching the same consommé tone. No bowl/platter, toppings, garnish, props, background, text, logo, watermark, or external glow. Draft only, not distribution-approved.

## NSC047 — 仕切り皿・野菜ポタージュ・中央直線整列細麺

- 用途：`vessel.divided_platter × BRO007 × NDL015` の麺＋スープ一体画像
- 生成元：NSC004を構図基準、BRO007を野菜ポタージュの色・質感参照として編集
- 麺線と主液面の形状を維持。透過PNG 1254×1254、alphaBounds `{left:30, top:347, rightExclusive:1249, bottomExclusive:1119}`。PixiでNSC004の形状マスクを適用
- 状態：draft、runtime表示候補。実画面合成・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc047-bwl006-bro007-ndl015-v1.png`

### Derivation prompt

Edit NSC004 only. Preserve the exact 1254×1254 transparent canvas, divided-platter perspective, main liquid silhouette, waterline, and every straight parallel noodle strand. Change only the broth to silky smooth pale-golden vegetable potage, lightly creamy and subtly opaque, with delicate fine vegetable texture. Keep central noodles straight and aligned; do not bend them to follow the platter edge. The main-basin noodles and broth remain one inseparable image. Preserve the small upper-right broth well as a separate noodle-free region with matching potage. No bowl/platter, toppings, garnish, props, background, text, logo, watermark, or external glow. Draft only, not distribution-approved.

## NSC048 — 藍波丼・鶏清湯・中央直線整列中太麺

- 用途：`vessel.indigo_bowl × BRO001 × NDL002` の麺＋スープ一体画像
- 生成元：NSC027を編集対象、NDL002を中太麺の太さ・質感参照として組み込みImageGenで編集
- 中央は中太麺を長く、真っ直ぐ、密な平行線に整列。器の透視による弧は最外周の麺端に限定
- 出力：透過PNG 1860×845、alphaBounds `{left:20, top:135, rightExclusive:1839, bottomExclusive:720}`
- 状態：draft、runtime表示候補。視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc048-bwl017-bro001-ndl002-v1.png`

### Derivation prompt

Edit NSC027 only. Use NDL002 only as the medium-thick noodle thickness and cooked texture reference. Change the fine noodles to medium-thick, distinct strands arranged long, straight, closely aligned, and parallel across the center. Keep the center straight; only the outermost ends may subtly follow the oblique vessel perspective. Preserve the exact 1860×845 transparent canvas, shallow elliptical liquid silhouette, BRO001 clear chicken broth hue, waterline, camera, lighting, scale, and placement. Noodles and soup remain one inseparable RGBA image. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC049 — 藍波丼・鶏白湯・中央直線整列中太麺

- 用途：`vessel.indigo_bowl × BRO002 × NDL002` の麺＋スープ一体画像
- 生成元：NSC048を編集対象、BRO002を鶏白湯の色・質感参照として組み込みImageGenで編集
- 中央の中太麺の直線配列と配置を維持し、鶏白湯を淡いクリーム色の乳化スープへ変更。スープと麺は単一RGBA画像
- 出力：透過PNG 1860×845、alphaBounds `{left:22, top:129, rightExclusive:1835, bottomExclusive:723}`。NSC027の器固有液面マスクで輪郭を固定
- 状態：draft、runtime表示候補。視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc049-bwl017-bro002-ndl002-v1.png`

### Derivation prompt

Edit NSC048 only, with BRO002 as broth appearance reference. Change the clear amber broth to creamy ivory-beige, softly emulsified chicken paitan with restrained fine bubbles. Preserve NSC048's medium-thick noodles exactly as long, straight, parallel, aligned center strands, the 1860×845 transparent canvas, oblique camera, placement, and liquid silhouette. Noodles and broth remain one inseparable image. Apply NSC027 as the geometry mask to keep the vessel liquid contour fixed. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC050 — 白磁深鉢・鶏清湯・中央直線整列中太麺

- 用途：`vessel.ivory_bowl × BRO001 × NDL002` の麺＋スープ一体画像
- 生成元：NSC003を編集対象、NDL002を中太麺の太さ・質感参照として組み込みImageGenで編集
- 波打っていた中央麺を長い直線・平行の中太麺に修正。器の楕円へ沿う弧は外周の端だけ
- 出力：透過PNG 1562×1007、alphaBounds `{left:62, top:99, rightExclusive:1501, bottomExclusive:908}`。PixiでNSC003の器固有液面マスクを適用
- 状態：draft、runtime表示候補。視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc050-bwl019-bro001-ndl002-v1.png`

### Derivation prompt

Edit NSC003 only. Use NDL002 only as the medium-thick noodle thickness and texture reference. Replace thin noodles with many medium-thick strands, straight and parallel through the full center; do not bend them along the oval liquid perimeter. Let only a few outermost ends gently follow bowl perspective. Preserve the exact 1562×1007 transparent canvas, BWL019-specific shallow oval liquid silhouette, BRO001 golden clear broth, waterline, camera, lighting, and placement. Keep broth and noodles as one inseparable image. Apply NSC003 geometry mask. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC051 — 黒釉鉢・鶏清湯・中央直線整列中太麺

- 用途：`vessel.black_glaze_bowl × BRO001 × NDL002` の麺＋スープ一体画像
- 生成元：NSC011を編集対象、NDL002を中太麺の太さ・質感参照として組み込みImageGenで編集し、中央麺を直線化
- 出力：透過PNG 1562×1007、alphaBounds `{left:63, top:174, rightExclusive:1499, bottomExclusive:859}`。PixiでNSC011の器固有液面マスクを適用
- 状態：draft、runtime表示候補。視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc051-bwl021-bro001-ndl002-v1.png`

### Derivation prompt

Edit NSC011 only, using NDL002 only for medium-thick noodle thickness and cooked texture. Replace thin strands with distinct medium-thick noodles, genuinely straight and parallel through the central area with consistent spacing. Do not curve center noodles along the oval broth perimeter; only a few terminal tips at the far perimeter may turn slightly. Preserve the exact 1562×1007 transparent canvas, BWL021 liquid contour, BRO001 amber clear broth and reflections, camera, lighting, and placement. Keep broth and noodles as one inseparable image. Apply NSC011 geometry mask. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC052 — 浅皿・鶏清湯・中央直線整列中太麺

- 用途：`vessel.french_soup_plate × BRO001 × NDL002` の麺＋スープ一体画像
- 生成元：NSC002を編集対象、NDL002を中太麺の太さ・質感参照として組み込みImageGenで編集し、中央麺を直線化
- 出力：透過PNG 1562×1007、alphaBounds `{left:79, top:141, rightExclusive:1488, bottomExclusive:902}`。PixiでNSC002の浅皿固有液面マスクを適用
- 状態：draft、runtime表示候補。視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc052-bwl023-bro001-ndl002-v1.png`

### Derivation prompt

Edit NSC002 only, using NDL002 only as medium-thick noodle thickness and texture reference. Replace fine/wavy noodles with long, distinct medium-thick strands, straight and parallel through the center. Do not curve center strands around the shallow plate perimeter; only outermost ends may turn subtly. Preserve exact 1562×1007 transparent canvas, BWL023 shallow liquid contour, BRO001 broth, waterline, camera, lighting, and placement. Keep broth and noodles as one inseparable image. Apply NSC002 geometry mask. No plate, rim, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC053 — 浅皿・鶏白湯・中央直線整列中太麺

- 用途：`vessel.french_soup_plate × BRO002 × NDL002` の麺＋スープ一体画像
- 生成方法：NSC020の鶏白湯とNSC052の直線整列中太麺を同一画素座標でRGBA合成し、NSC002の液面アルファマスクを適用
- 中央は麺線を真っ直ぐ平行に保ち、器の弧に沿うのは外周端のみ
- 出力：透過PNG 1562×1007、alphaBounds `{left:79, top:145, rightExclusive:1487, bottomExclusive:897}`
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc053-bwl023-bro002-ndl002-v1.png`

### Derivation prompt

Use NSC020 as the chicken-paitan broth and shallow-plate perspective source, NSC052 as the straight aligned medium-thick noodle source, and NSC002 as the exact liquid-boundary alpha mask. Composite the existing RGBA pixels without changing their geometry or camera. Keep the center noodles long, straight, evenly spaced, and parallel; only outer tips follow plate perspective. Soup and noodles are one inseparable image. Transparent outside the masked liquid. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only; not distribution-approved.

## NSC054 — 白磁深鉢・鶏白湯・中央直線整列中太麺

- 用途：`vessel.ivory_bowl × BRO002 × NDL002` の麺＋スープ一体画像
- 生成元：NSC005の鶏白湯を維持し、NSC050を麺線配置参照にして白湯の質感・色を保ちながら編集
- 中央は長い直線・平行の中太麺。器の楕円に沿う曲がりは端部のみ
- 出力：透過PNG 1562×1007、alphaBounds `{left:63, top:84, rightExclusive:1504, bottomExclusive:911}`。PixiでNSC003のBWL019液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc054-bwl019-bro002-ndl002-v1.png`

### Derivation prompt

Edit NSC005 only and use NSC050 only as the medium-thick straight noodle arrangement reference. Keep NSC005's milky ivory chicken-paitan broth color, emulsified texture, shallow oval liquid silhouette, camera, lighting, and position. Replace its fine noodles with medium-thick, long, straight, evenly spaced parallel center strands. Preserve exact 1562×1007 transparent canvas and clip to NSC003 liquid mask. Noodles and soup remain one inseparable image. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC055 — 黒釉鉢・鶏白湯・中央直線整列中太麺

- 用途：`vessel.black_glaze_bowl × BRO002 × NDL002` の麺＋スープ一体画像
- 生成元：NSC016の鶏白湯を維持し、NSC051を中太直線麺の配置参照として編集
- 中央は長く真っ直ぐ平行な麺線、端のみ器の透視に沿う
- 出力：透過PNG 1562×1007、alphaBounds `{left:63, top:174, rightExclusive:1500, bottomExclusive:862}`。PixiでNSC011のBWL021液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc055-bwl021-bro002-ndl002-v1.png`

### Derivation prompt

Edit NSC016 only and use NSC051 only as the medium-thick straight noodle arrangement reference. Preserve NSC016's milky ivory chicken-paitan broth, BWL021 shallow oval liquid silhouette, camera, lighting, and placement. Replace fine/wavy noodles with medium-thick, long, straight, evenly spaced parallel center strands. Preserve exact 1562×1007 transparent canvas and clip to NSC011 liquid mask. Soup and noodles remain one inseparable image. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC056 — 丹波焼モチーフ器・鶏白湯・中央直線整列中太麺

- 用途：`vessel.tamba_ware_bowl × BRO002 × NDL002` の麺＋スープ一体画像
- 生成元：NSC014の鶏白湯を維持し、NSC055を中太直線麺の配置参照として編集
- 中央は長く真っ直ぐ平行な麺線。丹波焼モチーフ器の長軸に沿わせ、端のみ器の透視に沿う
- 出力：透過PNG 1562×1007、alphaBounds `{left:111, top:139, rightExclusive:1468, bottomExclusive:863}`。PixiでNSC012のBWL027液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc056-bwl027-bro002-ndl002-v1.png`

### Derivation prompt

Edit NSC014 only and use NSC055 only as the medium-thick straight noodle arrangement reference. Preserve NSC014's milky ivory chicken-paitan broth, BWL027 liquid silhouette, camera, lighting, and position. Replace fine noodles with medium-thick, long, straight, evenly spaced parallel center strands along the bowl's long axis. Preserve exact 1562×1007 transparent canvas and clip to NSC012 liquid mask. Noodles and soup remain one inseparable image. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC057 — 藍波丼・豚骨・中央直線整列中太麺

- 用途：`vessel.indigo_bowl × BRO003 × NDL002` の麺＋スープ一体画像
- 生成元：NSC029の豚骨スープの色・質感を維持し、NSC048を中央直線の中太麺配置参照として編集
- 中央の麺線は真っ直ぐ平行に揃える。器の楕円に沿う曲がりは端部のみ
- 出力：透過PNG 1860×845、alphaBounds `{left:24, top:129, rightExclusive:1823, bottomExclusive:728}`。PixiでNSC027の液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc057-bwl017-bro003-ndl002-v1.png`

### Derivation prompt

Edit NSC029 as the exact indigo-bowl tonkotsu broth target. Preserve its creamy tonkotsu color, broth texture, liquid shape, camera, lighting, and placement. Use NSC048 only as the medium-thick straight noodle arrangement reference: across the central 70 percent of the noodle field, strands are long, perfectly straight, evenly spaced, and parallel; only the outer tips may curve with the bowl perspective. Keep broth and noodles inseparable as one RGBA image, on an exact 1860×845 transparent canvas, clipped to NSC027. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC058 — 白磁丼・豚骨・中央直線整列中太麺

- 用途：`vessel.ivory_bowl × BRO003 × NDL002` の麺＋スープ一体画像
- 生成元：NSC006の豚骨スープの色・質感を維持し、NSC054を中太麺の直線配置参照として編集
- 中央の麺線を長く真っ直ぐ平行に揃え、端だけ器の楕円遠近に沿わせる
- 出力：透過PNG 1562×1007、alphaBounds `{left:61, top:81, rightExclusive:1502, bottomExclusive:914}`。PixiでNSC003の液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc058-bwl019-bro003-ndl002-v1.png`

### Derivation prompt

Edit NSC006 as the exact ivory-bowl tonkotsu broth target. Preserve its creamy tonkotsu color, broth texture, liquid shape, camera, lighting, and placement. Use NSC054 only as the medium-thick straight noodle arrangement reference: keep central strands long, straight, evenly spaced, and parallel along the bowl long axis, with curvature only at the far ends. Keep broth and noodles inseparable as one RGBA image on an exact 1562×1007 transparent canvas, clipped to NSC003. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC059 — 浅皿・豚骨・中央直線整列中太麺

- 用途：`vessel.french_soup_plate × BRO003 × NDL002` の麺＋スープ一体画像
- 生成元：NSC022の豚骨スープ色と浅皿遠近を保ち、NSC053を中太麺の直線配置参照として編集
- 中央の麺線を長く真っ直ぐ平行に揃え、端だけ器の楕円遠近に沿わせる
- 出力：透過PNG 1562×1007、alphaBounds `{left:68, top:126, rightExclusive:1492, bottomExclusive:888}`。PixiでNSC002の液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc059-bwl023-bro003-ndl002-v1.png`

### Derivation prompt

Edit NSC022 as the exact shallow-plate tonkotsu broth target. Preserve its golden tonkotsu color, broth texture, liquid shape, camera, lighting, and placement. Use NSC053 only as the medium-thick straight noodle arrangement reference: keep central strands long, straight, evenly spaced, and parallel along the plate long axis, with curvature only at far ends. Keep broth and noodles inseparable as one RGBA image on an exact 1562×1007 transparent canvas, clipped to NSC002. No plate object, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC060 — 黒釉丼・豚骨・中央直線整列中太麺

- 用途：`vessel.black_glaze_bowl × BRO003 × NDL002` の麺＋スープ一体画像
- 生成元：NSC042の豚骨スープ色・質感を維持し、NSC055を中太麺の直線配置参照として編集
- 中央の麺線を長く真っ直ぐ平行に揃え、端だけ器の楕円遠近に沿わせる
- 出力：透過PNG 1562×1007、alphaBounds `{left:64, top:170, rightExclusive:1498, bottomExclusive:866}`。PixiでNSC011の液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc060-bwl021-bro003-ndl002-v1.png`

### Derivation prompt

Edit NSC042 as the exact black-glaze bowl tonkotsu broth target. Preserve its creamy tonkotsu color, broth texture, liquid shape, camera, lighting, and placement. Use NSC055 only as the medium-thick straight noodle arrangement reference: keep center strands long, straight, evenly spaced and parallel along the bowl long axis; only the far tips may curve to follow perspective. Keep broth and noodles inseparable as one RGBA image on an exact 1562×1007 transparent canvas, clipped to NSC011. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC061 — 丹波焼モチーフ器・豚骨・中央直線整列中太麺

- 用途：`vessel.tamba_ware_bowl × BRO003 × NDL002` の麺＋スープ一体画像
- 生成元：NSC043の豚骨スープ色・質感を維持し、NSC056を中太麺の直線配置参照として編集
- 中央の麺線を長く真っ直ぐ平行に揃え、端だけ器の楕円遠近に沿わせる
- 出力：透過PNG 1562×1007、alphaBounds `{left:111, top:138, rightExclusive:1471, bottomExclusive:861}`。PixiでNSC012の液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc061-bwl027-bro003-ndl002-v1.png`

### Derivation prompt

Edit NSC043 as the exact Tamba-style bowl tonkotsu broth target. Preserve its creamy tonkotsu color, broth texture, liquid shape, camera, lighting, and placement. Use NSC056 only as the medium-thick straight noodle arrangement reference: keep central strands long, straight, evenly spaced, and parallel along the bowl long axis, with curvature only at far ends. Keep broth and noodles inseparable as one RGBA image on an exact 1562×1007 transparent canvas, clipped to NSC012. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC062 — 丹波焼モチーフ器・魚介清湯・中央直線整列中太麺

- 用途：`vessel.tamba_ware_bowl × BRO004 × NDL002` の麺＋スープ一体画像
- 生成元：NSC039の魚介清湯の色・質感を維持し、NSC056を中太麺の直線配置参照として編集
- 中央の麺線を長く真っ直ぐ平行に揃え、端だけ器の楕円遠近に沿わせる
- 出力：透過PNG 1562×1007、alphaBounds `{left:110, top:138, rightExclusive:1469, bottomExclusive:862}`。PixiでNSC012の液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc062-bwl027-bro004-ndl002-v1.png`

### Derivation prompt

Edit NSC039 as the exact Tamba-style bowl seafood-dashi target. Preserve its pale amber broth color, texture, liquid shape, camera, lighting, and placement. Use NSC056 only as the medium-thick straight noodle arrangement reference: keep central strands long, straight, evenly spaced, and parallel along the bowl long axis, with curvature only at far ends. Keep broth and noodles inseparable as one RGBA image on an exact 1562×1007 transparent canvas, clipped to NSC012. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC063 — 浅皿・魚介清湯・中央直線整列中太麺

- 用途：`vessel.french_soup_plate × BRO004 × NDL002` の麺＋スープ一体画像
- 生成元：NSC035の魚介清湯を保ち、NSC053を中太麺の直線配置参照として編集
- 中央の麺線を長く真っ直ぐ平行に揃え、端だけ浅皿の楕円遠近に沿わせる
- 出力：透過PNG 1562×1007、alphaBounds `{left:77, top:142, rightExclusive:1488, bottomExclusive:902}`。PixiでNSC002の液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc063-bwl023-bro004-ndl002-v1.png`

### Derivation prompt

Edit NSC035 as the exact shallow-plate seafood-dashi target. Preserve its pale amber broth, texture, liquid shape, camera, lighting, and placement. Use NSC053 only as the medium-thick straight noodle arrangement reference: keep central strands long, straight, evenly spaced, and parallel along the plate long axis, with curvature only at far ends. Keep broth and noodles inseparable as one RGBA image on an exact 1562×1007 transparent canvas, clipped to NSC002. No plate object, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC064 — 黒釉丼・魚介清湯・中央直線整列中太麺

- 用途：`vessel.black_glaze_bowl × BRO004 × NDL002` の麺＋スープ一体画像
- 生成元：NSC038の魚介清湯色・質感を維持し、NSC055を中太麺の直線配置参照として編集
- 中央の麺線を長く真っ直ぐ平行に揃え、端だけ器の楕円遠近に沿わせる
- 出力：透過PNG 1562×1007、alphaBounds `{left:53, top:150, rightExclusive:1508, bottomExclusive:881}`。PixiでNSC011の液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc064-bwl021-bro004-ndl002-v1.png`

### Derivation prompt

Edit NSC038 as the exact black-glaze-bowl seafood-dashi target. Preserve its pale amber broth, texture, liquid shape, camera, lighting, and placement. Use NSC055 only as the medium-thick straight noodle arrangement reference: keep central strands long, straight, evenly spaced, and parallel along the bowl long axis, with curvature only at far ends. Keep broth and noodles inseparable as one RGBA image on an exact 1562×1007 transparent canvas, clipped to NSC011. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC065 — 白磁丼・魚介清湯・中央直線整列中太麺

- 用途：`vessel.ivory_bowl × BRO004 × NDL002` の麺＋スープ一体画像
- 生成元：NSC050の白磁丼向け液面形状・斜め視点・麺配置を維持し、スープを魚介清湯に変更
- 中央の麺線は長く真っ直ぐ平行に揃え、端のみ器の楕円遠近に沿わせる
- 出力：透過PNG 1562×1007、alphaBounds `{left:52, top:77, rightExclusive:1511, bottomExclusive:899}`。PixiでNSC003の液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc065-bwl019-bro004-ndl002-v1.png`

### Derivation prompt

Edit NSC050 as the exact ivory-bowl seafood-dashi target. Change the broth to pale amber seafood clear broth while preserving its liquid silhouette, camera, scale, lighting, and straight parallel medium-thick center noodle placement. Keep broth and noodles inseparable as one RGBA image on an exact 1562×1007 transparent canvas, clipped to NSC003. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC066 — 白磁丼・牛骨コンソメ・中央直線整列中太麺

- 用途：`vessel.ivory_bowl × BRO005 × NDL002` の麺＋スープ一体画像
- 生成元：NSC065の白磁丼向け液面形状・斜め視点・麺配置を維持し、スープを牛骨コンソメに変更
- 中央の麺線は長く真っ直ぐ平行に揃え、端のみ器の楕円遠近に沿わせる
- 出力：透過PNG 1562×1007、alphaBounds `{left:54, top:74, rightExclusive:1513, bottomExclusive:905}`。PixiでNSC003の液面マスクを適用
- 状態：draft、runtime表示候補。実画面視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc066-bwl019-bro005-ndl002-v1.png`

### Derivation prompt

Edit NSC065 as the exact ivory-bowl beef-bone-consommé target. Change the broth to silky warm-tan beef-bone consommé while preserving its liquid silhouette, camera, scale, lighting, and straight parallel medium-thick center noodle placement. Keep broth and noodles inseparable as one RGBA image on an exact 1562×1007 transparent canvas, clipped to NSC003. No bowl, toppings, garnish, props, background, text, logo, or watermark. Draft only, not distribution-approved.

## NSC067 — 白磁丼・味噌・中央直線整列中太麺

- 用途：`vessel.ivory_bowl × BRO006 × NDL002` の麺＋スープ一体画像
- 生成元：NSC065の白磁丼用カメラ・液面輪郭・麺配置を維持し、淡い黄金色の味噌スープへ変更
- 出力：透過PNG 1562×1007、alphaBounds `{left:55, top:75, rightExclusive:1512, bottomExclusive:900}`。PixiでNSC003の液面マスクを適用
- 状態：draft、runtime表示候補。視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc067-bwl019-bro006-ndl002-v1.png`

### Derivation prompt

Edit NSC065 as the exact ivory-bowl miso target. Change the broth to pale golden, slightly opaque miso while preserving liquid silhouette, camera, scale, lighting and straight parallel medium-thick center noodles. Keep broth and noodles inseparable on a 1562×1007 transparent RGBA canvas, clipped to NSC003. No bowl, toppings, garnish, props, background, text, logo or watermark. Draft only.

## NSC068 — 白磁丼・野菜ポタージュ・中央直線整列中太麺

- 用途：`vessel.ivory_bowl × BRO007 × NDL002` の麺＋スープ一体画像
- 生成元：NSC065の白磁丼用カメラ・液面輪郭・麺配置を維持し、淡いクリーム色の野菜ポタージュへ変更
- 出力：透過PNG 1562×1007、alphaBounds `{left:54, top:75, rightExclusive:1512, bottomExclusive:902}`。PixiでNSC003の液面マスクを適用
- 状態：draft、runtime表示候補。視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc068-bwl019-bro007-ndl002-v1.png`

### Derivation prompt

Edit NSC065 as the exact ivory-bowl vegetable-potage target. Change the broth to smooth pale ivory-beige creamy potage while preserving liquid silhouette, camera, scale, lighting and straight parallel medium-thick center noodles. Keep broth and noodles inseparable on a 1562×1007 transparent RGBA canvas, clipped to NSC003. No bowl, toppings, garnish, props, background, text, logo or watermark. Draft only.

## NSC069 — 黒釉丼・牛骨コンソメ・中央直線整列中太麺

- 用途：`vessel.black_glaze_bowl × BRO005 × NDL002` の麺＋スープ一体画像
- 生成元：NSC064の黒釉丼用液面形状・斜め視点・横方向の麺配置を維持し、牛骨コンソメへ変更
- 出力：透過PNG 1562×1007、alphaBounds `{left:55, top:150, rightExclusive:1508, bottomExclusive:885}`。PixiでNSC011液面マスクを適用
- 状態：draft、runtime表示候補。視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc069-bwl021-bro005-ndl002-v1.png`

### Derivation prompt

Edit NSC064 as the exact black-glaze-bowl beef-bone-consommé target. Change broth appearance to silky warm tan beef-bone consommé while preserving liquid silhouette, camera, scale, lighting and straight horizontal medium-thick center noodles. Keep broth and noodles inseparable on a 1562×1007 transparent RGBA canvas, clipped to NSC011. No bowl, toppings, garnish, props, background, text, logo or watermark. Draft only.

## NSC070 — 黒釉丼・味噌・中央直線整列中太麺

- 用途：`vessel.black_glaze_bowl × BRO006 × NDL002` の麺＋スープ一体画像
- 生成元：NSC064の黒釉丼用液面形状・斜め視点・横方向の麺配置を維持し、味噌スープへ変更
- 出力：透過PNG 1562×1007、alphaBounds `{left:47, top:128, rightExclusive:1515, bottomExclusive:896}`。PixiでNSC011液面マスクを適用
- 状態：draft、runtime表示候補。視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc070-bwl021-bro006-ndl002-v1.png`

### Derivation prompt

Edit NSC064 as the exact black-glaze-bowl miso target. Change broth to pale golden-brown, slightly opaque miso while preserving liquid silhouette, camera, scale, lighting and straight horizontal medium-thick center noodles. Keep broth and noodles inseparable on a 1562×1007 transparent RGBA canvas, clipped to NSC011. No bowl, toppings, garnish, props, background, text, logo or watermark. Draft only.

## NSC071 — 黒釉丼・野菜ポタージュ・中央直線整列中太麺

- 用途：`vessel.black_glaze_bowl × BRO007 × NDL002` の麺＋スープ一体画像
- 生成元：NSC070の黒釉丼用液面形状・斜め視点・横方向の麺配置を維持し、野菜ポタージュへ変更
- 出力：透過PNG 1562×1007、alphaBounds `{left:47, top:127, rightExclusive:1515, bottomExclusive:898}`。PixiでNSC011液面マスクを適用
- 状態：draft、runtime表示候補。視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc071-bwl021-bro007-ndl002-v1.png`

### Derivation prompt

Edit NSC070 as the exact black-glaze-bowl vegetable-potage target. Change broth to smooth pale cream-colored vegetable potage while preserving liquid silhouette, camera, scale, lighting and straight horizontal medium-thick center noodles. Keep broth and noodles inseparable on a 1562×1007 transparent RGBA canvas, clipped to NSC011. No bowl, toppings, garnish, props, background, text, logo or watermark. Draft only.

## NSC072 — 丹波焼丼・牛骨コンソメ・中央直線整列中太麺

- 用途：`vessel.tamba_ware_bowl × BRO005 × NDL002` の麺＋スープ一体画像
- 生成元：NSC062の丹波焼丼用液面輪郭・斜め視点・横方向の麺配置を維持し、牛骨コンソメへ変更
- 出力：透過PNG 1562×1007、alphaBounds `{left:108, top:134, rightExclusive:1471, bottomExclusive:868}`。PixiでNSC012液面マスクを適用
- 状態：draft、runtime表示候補。視覚受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc072-bwl027-bro005-ndl002-v1.png`

### Derivation prompt

Edit NSC062 as the exact Tamba-bowl beef-bone-consommé target. Change broth to warm tan beef-bone consommé while preserving liquid silhouette, camera, scale, lighting and straight horizontal medium-thick center noodles. Keep broth and noodles inseparable on a 1562×1007 transparent RGBA canvas, clipped to NSC012. No bowl, toppings, garnish, props, background, text, logo or watermark. Draft only.

## NSC073 — 丹波焼丼・味噌・中央直線整列中太麺

- 用途：`vessel.tamba_ware_bowl × BRO006 × NDL002` の麺＋スープ一体画像
- 生成元：NSC062を器形状・横方向の麺配置の正本、NSC067を味噌スープ外観だけの参照として使用
- 出力：透過PNG RGBA 1562×1007、alphaBounds `{left:91, top:106, rightExclusive:1476, bottomExclusive:873}`。PixiでNSC012液面マスクを適用
- 状態：draft、runtime表示候補。色味の人間受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc073-bwl027-bro006-ndl002-v1.png`

### Generation prompt

Use NSC062 as the exact BWL027 layout: preserve its liquid ellipse, horizontal straight parallel center noodles, camera, scale, and placement. Use NSC067 only as the miso broth appearance reference; ignore its bowl and diagonal noodle direction. Create warm golden-brown, lightly opaque miso broth with the noodle geometry unchanged. Generate genuine transparent RGBA; no checkerboard, bowl, toppings, garnish, scene, text or watermark. Keep soup and noodles as one inseparable image; clip to NSC012. Draft only.

## NSC074 — 丹波焼丼・野菜ポタージュ・中央直線整列中太麺

- 用途：`vessel.tamba_ware_bowl × BRO007 × NDL002` の麺＋スープ一体画像
- 生成元：NSC062を器形状/横方向の麺配置の正本、NSC068をポタージュ外観だけの参照として使用
- 出力：透過PNG RGBA 1562×1007、alphaBounds `{left:90, top:104, rightExclusive:1482, bottomExclusive:875}`。PixiでNSC012液面マスクを適用
- 状態：draft、runtime表示候補。人間の品質受入・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc074-bwl027-bro007-ndl002-v1.png`

### Generation prompt

Use NSC062 as the exact layout: preserve BWL027's liquid ellipse, horizontal straight parallel center noodles, camera, scale, and placement. Use NSC068 only as pale cream vegetable-potage appearance reference; ignore its vessel and diagonal noodle direction. Change broth to smooth pale ivory, slightly creamy and opaque. Generate genuine transparent RGBA; no checkerboard, bowl, toppings, garnish, setting, props, text or watermark. Keep broth and noodles inseparable; clip to NSC012. Draft only.

## NSC075 — 丹波焼丼・鶏清湯・中央直線整列中太麺

- 用途：`vessel.tamba_ware_bowl × BRO001 × NDL002` の麺＋スープ一体画像。BRO001×NDL015のNSC012とは麺種が異なるため別の組合せとして登録
- 生成元：NSC062をBWL027の液面形状・カメラ・中太麺配置の正本、NSC012を鶏清湯の色/外観のみの参照として使用（NSC012の細麺配置は引き継がない）
- 出力：透過PNG RGBA 1562×1007、alphaBounds `{left:109, top:136, rightExclusive:1470, bottomExclusive:864}`。PixiでNSC012器固有マスクを適用
- 状態：draft、runtime表示候補。実画面品質・権利・配布承認は未完了
- ファイル：`assets/food/noodle-soup-composites/nsc075-bwl027-bro001-ndl002-v1.png`

### Generation prompt

Use NSC062 as the exact target layout: preserve BWL027 liquid silhouette, camera, scale, placement, waterline and straight horizontal medium-thick center noodles. Use NSC012 only as the clear golden BRO001 chicken-broth appearance reference; ignore its fine noodles and retain NDL002 from NSC062. Create the broth and noodles together as one inseparable transparent RGBA image. No bowl, rim, toppings, garnish, backdrop, text, logo or watermark. Draft only; clip in Pixi to NSC012.
