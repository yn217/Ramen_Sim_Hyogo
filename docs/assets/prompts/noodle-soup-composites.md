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

### Generation prompt

Produce one inseparable transparent food-surface illustration for the shallow gold-rimmed ivory soup plate BWL023. Use its elevated oblique camera and central recessed basin shape. Use the finished BWL023 hero concept only to understand where food sits in the recessed center; do not reproduce its plate or toppings. Use the clear golden broth reference for color/texture and the fine parallel noodle reference for arrangement. Create a shallow wide oblique ellipse of clear golden chicken broth with tidy thin noodles running diagonally across the basin, immersed and touching the liquid with subtle submerged strands and refraction. Leave the decorative plate rim outside the food. Polished semi-painterly 2D game food art with soft warm highlights. Transparent outside the food. No vessel, plate, rim, toppings, meat, egg, scallion, props, table, background, text, logo, or watermark.
