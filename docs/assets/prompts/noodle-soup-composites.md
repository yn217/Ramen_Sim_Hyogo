# 麺・スープ一体ベース素材

通常ラーメンの麺とスープは同一のRGBA画像に描き、別々のPixiレイヤーへ分解しない。つけ麺だけは麺皿とつけ汁の器が別なので、それぞれの領域へ個別に描画できる。

## NSC001 — 藍波丼・鶏清湯・整列細麺

- 用途：`vessel.indigo_bowl × BRO001 × NDL015` のランタイム用一体ベース
- 参照：BWL017は器の斜め視点と内側液面の形状、BRO009は清湯の色・油膜、NDL015は細い平行麺の並び方
- 出力：透過PNG 1860×845。器、手前縁、具材は含めない
- 状態：draft。画面表示用に限りruntime使用可。release不可・ライセンス/品質承認待ち
- 生成：組み込みImageGen。初稿を確認後、麺・スープの一体感を保って液面を横長・浅めへ編集。生成seedはツールから提供されていないため未記録
- ファイル：`assets/food/noodle-soup-composites/nsc001-bwl017-bro001-ndl015-v2.png`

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

## NSC012 — BWL017・鶏清湯・自然な麺束の一体候補

- 用途：`vessel.indigo_bowl × BRO001 × NDL015` の自然な麺束を検証する候補レイヤー
- 参照元：`CMP012` のBWL017完成見本。器・具材は除外し、麺とスープだけを一体化する
- 出力：`assets/food/noodle-soup-composites/nsc012-bwl017-bro001-ndl015-natural-v1.png`
- 状態：ドラフト、権利確認待ち、`releaseAllowed=false`。Pixi上のBWL017液面登録を確認するまでランタイムへ割り当てない

Create ONLY one transparent integrated food layer for BWL017: clear golden BRO001 chicken broth with thin NDL015 noodles immersed as naturally varied bundles. Preserve the BWL017 oblique three-quarter camera, liquid silhouette, waterline, lighting and transparent canvas. Avoid a mechanically perfect rectangular grid; use subtle organic spacing and gentle bundle curvature while retaining readable noodle direction. Broth and noodles must remain one inseparable PNG. Exclude bowl, rim, toppings, garnish, background, text, logo and watermark. Draft only, not distribution-approved.

## NSC013 — BWL017・自然な麺束 改良候補 v2

- 用途：NSC012の渦状の見え方を抑え、中央にまとまりのある麺束へ再編集した比較候補
- 入力：NSC012。BWL017の液面輪郭、スープ色、透明キャンバス、カメラは維持
- 出力：`assets/food/noodle-soup-composites/nsc013-bwl017-bro001-ndl015-natural-bundle-v2.png`
- 状態：ドラフト、権利確認待ち、`releaseAllowed=false`。NSC012との実画面比較後に採否を判断する

Edit NSC012 only. Keep the exact transparent 1254x1254 canvas, BWL017 liquid-surface silhouette, clear golden BRO001 broth, waterline, lighting, alpha placement and camera unchanged. Replace the all-over mechanically tangled pattern with one compact appetizing natural noodle bundle centered in the broth: readable grouped strands, a loose fan/coil with slight irregular spacing, gentle bends, and a clear central flow. Avoid a rectangular grid, a perfect spiral, or noodles filling the entire liquid surface uniformly. Keep noodles physically immersed and inseparable from the soup. No bowl, toppings, garnish, background, text, logo or watermark. Draft only, not distribution-approved.

## NSC015 — BWL017・中央直線整列麺と鶏清湯の一体版

- 用途：`vessel.indigo_bowl × BRO001 × NDL015`。NSC013の自然な束表現を置き換える実行時比較版
- 方針：麺とスープは別レイヤーにせず、一枚の透過PNGとして生成する
- 麺の中心部は器の長軸に沿った直線・平行配置。弧を描くのは器の楕円透視に沿う外周だけとする
- 出力：`assets/food/noodle-soup-composites/nsc015-bwl017-bro001-ndl015-straight-center-v1.png`（1254×1254）
- NSC013は履歴保持し、runtime選択を解除。NSC015もdraft・権利確認待ち・`releaseAllowed=false`

### Derivation prompt

Preserve the BWL017 liquid silhouette and oblique camera. Render clear golden broth and noodles as one inseparable transparent layer. Keep the central noodle bed straight, horizontal, dense and parallel; only the outer perimeter follows the bowl's oval perspective. Keep the noodles immersed with natural contact reflections and a modest broth margin. Exclude the bowl, rim, toppings, garnish, background, text, logo and watermark. Draft only, not distribution-approved.

## NSC016 — BWL017・斜め直線整列麺と鶏清湯の一体候補

- 用途：`vessel.indigo_bowl × BRO001 × NDL015`。NSC015の水平束に対し、参照写真の斜め方向に中央の麺線を揃えた比較候補
- 方針：麺とスープは一枚の透過画像。丼・具材はPixiの別レイヤー
- 比率：透過範囲は約1.86:1。BWL017の液面形状に対して縦横の歪みを抑える
- 出力：`assets/food/noodle-soup-composites/nsc016-bwl017-bro001-ndl015-straight-diagonal-v1-draft.png`
- 状態：draft、`releaseAllowed=false`、権利確認待ち。Pixi実表示で角度・縁との位置関係を確認する候補

Edit the generated transparent ramen composite only. Preserve the glossy amber clear broth, realistic fine noodle texture and one inseparable soup+noodle layer. Set the visible food silhouette to approximately 1.8:1 width-to-height for the oblique BWL017 opening. Keep the central noodle bundle dense, straight, parallel and diagonal from upper-left to lower-right; only the outer tips and broth perimeter follow the oval perspective. No bowl, rim, toppings, garnish, table, text or watermark. Draft only, not distribution-approved.
