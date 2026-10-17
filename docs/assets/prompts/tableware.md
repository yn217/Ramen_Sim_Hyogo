# 器・盛り付けジオメトリ — 生成・制作プロンプト

旧プロンプトには上面視点の語が残っていたが、**2026-10-14以降に料理画面へ新規制作する器はすべて最新モックアップ準拠の共通3/4斜め俯瞰視点**。参照：[新仕様](../../game-design/cooking-mockup-2026-10-14.md)、[制作仕様](../production-spec.md)。元の上視点画像は削除しない。必ず「器＋スープ＋麺」の完成見本を先に整合させ、その後器内側／前縁／液面／配置マスクを同一キャンバス・同一透視で作成する。各プロンプトの個別器形状は保つが、視点はここに統一する。

合計 **12 件**。

---

<a id="bwl001"></a>

## BWL001 — 藍色の伝統ラーメン鉢

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/food/bowls/bwl001/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL001 — 藍色の伝統ラーメン鉢. Specific creative direction: Round deep ceramic ramen bowl with cobalt blue wave pattern, matching the shared 3/4 oblique camera, base interior and separately compositable front rim / mask pack.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

<a id="bwl016"></a>

## BWL016 — 藍波文様の斜め器・手前縁レイヤー v2

- **優先度:** P0 / **状態:** 試作候補・Pixi重ね合わせ確認待ち
- **保存先:** `assets/food/bowls/bwl001/bwl001-foreground-oblique-v2.png`
- **参照:** BWL015 (`bowl-oblique-v6.png`)
- **形式:** PNG RGBA; 斜め器の手前壁・前縁だけを切り出した透過レイヤー

```text
Image 1 is the existing BWL015 bowl and is the edit target. Preserve its exact 1312x1199
canvas, object position, scale, color and pixels. Change only alpha: retain the near/front
wall and foot below the bowl's near inner-lip boundary; make the back rim, bowl interior and
background above that boundary transparent. The cut follows the existing ellipse's near
arc. This registered layer is composited above soup, noodles and toppings in PixiJS. Do not
redraw, shift, resize, crop or invent ornament. Keep draft status until Pixi alignment,
visual quality and release rights are reviewed.
```

<a id="bwl017"></a>

## BWL017 — 藍波文様の横長浅型斜めラーメン鉢 v7

- **優先度:** P0 / **状態:** 試作候補・Pixi盛り付け位置と前縁確認待ち
- **保存先:** `assets/food/bowls/bwl001/bowl-oblique-v7.png`
- **参照:** BWL015の器意匠とラーメン開発モックアップの器比率
- **形式:** PNG RGBA 1561x1007; 透明背景、内側が広く見える高めの3/4斜め視点

```text
Create a new draft bowl sprite based on the existing ivory ceramic and cobalt wave identity of BWL015. Match the reference cooking mockup's broad, shallow, horizontally elliptical ramen bowl, approximately 1.55:1 overall width-to-height. Keep the full front wall and foot visible but shallower than BWL015; leave a large, unobstructed empty interior for separately composited soup, noodles and toppings. Center the whole object on a genuinely transparent background. No food, table, UI, text, character, props or watermark. Do not replace BWL015 or mark this candidate approved. Verify the liquid surface, normalized topping plane and near-rim occlusion in Pixi before changing status.
```

<a id="bwl018"></a>

## BWL018 — BWL017斜め器・手前縁アルファマスク v3

- **優先度:** P0 / **状態:** draft（Pixi実機確認中）
- **保存先:** `assets/food/bowls/bwl001/bwl001-foreground-mask-oblique-v3.svg`
- **参照:** BWL017 (`bowl-oblique-v7.png`)、canvas 1561×1007
- **形式:** 透過SVG。白領域が手前の器壁、透明領域が食材を表示する内側

BWL017と同一のキャンバス・カメラに正規化登録した近縁マスク。器絵は含めず、PixiでBWL017の同じテクスチャをこのマスクで切り出し、食材レイヤーの前面へ重ねる。曲線は現時点の斜め器シルエットに合わせた試作値のため、解像度別の画面で確認後もdraftを維持する。BWL016の旧BWL015向けレイヤーは変更しない。

<a id="bwl002"></a>

## BWL002 — 白磁ラーメン鉢

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/food/bowls/bwl002/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL002 — 白磁ラーメン鉢. Specific creative direction: Simple glossy ivory porcelain ramen bowl, clean neutral rim, shared 3/4 oblique camera view, base/interior plus occluding front rim and mask pack.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

<a id="bwl003"></a>

## BWL003 — 黒釉ラーメン鉢

- **優先度:** P1 / **状態:** 既存PNG一式あり、Pixi配置は試作検証中（配布承認なし）
- **保存先:** `assets/food/bowls/bwl003/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL003 — 黒釉ラーメン鉢. Specific creative direction: Deep charcoal ceramic ramen bowl with subdued handmade glaze, shared 3/4 oblique camera view, interior and front lip / mask pack.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

<a id="bwl004"></a>

## BWL004 — フレンチ風浅皿

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/food/bowls/bwl004/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL004 — フレンチ風浅皿. Specific creative direction: Large elegant ivory shallow wide rim plate for noodle soup with generous negative space, shared 3/4 oblique camera view, rim and editable placement mask pack.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

<a id="bwl005"></a>

## BWL005 — フレンチ平皿

- **優先度:** P0 / **状態:** 真上素材あり、斜め視点派生素材ドラフト
- **保存先:** `assets/food/bowls/bwl005/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL005 — フレンチ平皿. Specific creative direction: Broad near-flat white gourmet plating plate with empty center, no broth built in, shared 3/4 oblique camera view, accurate plate mask and subtle shadow pack.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

### 斜め視点ランタイム候補

- **アセットID:** BWL025（器）、BWL026（手前縁マスク）
- **保存先:** `assets/food/bowls/bwl005/`
- **状態:** ドラフト。器の液面・盛り付け面・マスクはPixi実画面で要確認。

**BWL025 prompt:** Edit BWL005 as the target, preserving the broad white porcelain French flat-plate identity and restrained gold lines. Change only the camera to an elevated three-quarter oblique view consistent with BWL017. Keep a shallow plate and empty center; use a real transparent alpha background, not a checkerboard. No food, utensils, lettering, logo, copied blue motifs, or added objects. Output registered RGBA PNG 1562x1007.

**BWL026 mask:** Provisional near/front rim alpha path registered to the BWL025 canvas. Validate the visible soup/noodle/topping edge and pointer geometry in Pixi before enabling selection.

<a id="bwl006"></a>

## BWL006 — ワンプレート皿

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/food/bowls/bwl006/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL006 — ワンプレート皿. Specific creative direction: Large oval ceramic platter segmented in three practical areas for noodles, dipping broth cup and toppings, shared 3/4 oblique camera view base/mask pack.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

<a id="bwl007"></a>

## BWL007 — つけ麺セット

- **優先度:** P1 / **状態:** 未制作
- **保存先:** `assets/food/bowls/bwl007/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL007 — つけ麺セット. Specific creative direction: Two separate matching ceramic bowls for noodles and dipping soup, correctly aligned pack with independent masks and front rims.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

<a id="bwl030"></a>

## BWL030 — つけ麺セット・手前縁レイヤー

- **状態:** ドラフト（既存レイヤーをBWL007へ登録。Pixiでの遮蔽検収前）
- **保存先:** `assets/food/bowls/bwl007/bwl007-foreground-rim.png`
- **形式:** PNG RGBA 1536x1536、BWL007と同一キャンバス

独立した大鉢・小鉢の前縁を食材の上へ重ねる既存透過レイヤー。器の境界、麺・つけ汁・具材への遮蔽を実画面で検証する。ドラフト素材であり、配布許諾・承認を意味しない。

<a id="bwl008"></a>

## BWL008 — 丹波焼モチーフ器

- **優先度:** P1 / **状態:** 真上素材あり、斜め視点派生素材ドラフト
- **保存先:** `assets/food/bowls/bwl008/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL008 — 丹波焼モチーフ器. Specific creative direction: Original handmade brown/olive ceramic bowl inspired by traditional regional pottery textures; unique nontrademark pattern, shared 3/4 oblique camera view pack.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

### 斜め視点ランタイム候補

- **アセットID:** BWL027（器）、BWL028（手前縁マスク）
- **保存先:** `assets/food/bowls/bwl008/`
- **状態:** ドラフト。器形状とマスクはPixi実画面で要確認。

**BWL027 prompt:** Edit BWL008 as the target, preserving warm brown/olive kiln-glaze panels, pale cross-bands, speckled handmade texture, and the identity of the original bowl. Change only to an elevated three-quarter oblique camera consistent with BWL017. Empty interior, real transparent alpha, no blue motifs or food. Output registered RGBA PNG 1562x1007.

**BWL028 mask:** Provisional near/front rim alpha path registered to BWL027. Check broth and topping occlusion against the visible lip before enabling bowl selection.

<a id="bwl009"></a>

## BWL009 — 彩色木製トレイ

- **優先度:** P1 / **状態:** 未制作
- **保存先:** `assets/food/bowls/bwl009/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL009 — 彩色木製トレイ. Specific creative direction: Empty light wood serving tray that can accommodate bowls and side dishes, matching the shared 3/4 oblique camera asset with accurate mask.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

<a id="bwl010"></a>

## BWL010 — 小皿・薬味

- **優先度:** P1 / **状態:** ドラフト（従来素材は視点/レイヤー不整合。斜め視点候補 BWL031 を追加）
- **保存先:** `assets/food/bowls/bwl010/`
- **形式:** PNG RGBA; BWL031 は斜め視点の単独小皿候補。器前縁/配置マスクは未整備

```text
Asset BWL010 — 小皿・薬味. Specific creative direction: Small plain neutral ceramic garnish saucer for side toppings, shared 3/4 oblique camera view, mask and rim pack.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

### BWL031 — BWL010薬味小皿・斜め視点候補 v1

- **状態:** ドラフト。BWL010の小皿セットをPixi上で確認するための候補画像。配布承認・権利承認・独立前縁マスクの完成を意味しない。
- **保存先:** `assets/food/bowls/bwl010/bwl010-oblique-v1.png`
- **構成:** 空の小皿1点、透明背景、斜め俯瞰。現在はBWL017ラーメン鉢の後方へ小さく合成して表示する。

```text
Use case: stylized-concept
Asset type: original game-ready ramen serviceware sprite, BWL010 garnish saucer, for a 2D PixiJS cooking game
Primary request: Create one empty small shallow ceramic side saucer used for serving ramen condiments; it must read unmistakably as a small garnish saucer, not a ramen bowl.
Scene/backdrop: none; isolated object only
Subject: a single small round shallow ivory ceramic saucer with a restrained cobalt-blue rim motif, clean empty interior, subtle visible thickness and a soft contact shadow directly beneath it
Style/medium: polished semi-painterly 2D game food illustration, warm natural highlights, crisp silhouette, hand-painted ceramic details; visually compatible with an elevated three-quarter oblique ramen bowl asset
Composition/framing: elevated three-quarter oblique camera matching a wide ramen bowl seen from slightly above and in front; saucer centered, viewed as a low oval, fully visible with comfortable transparent padding, object occupies about 70% of canvas
Lighting/mood: soft warm upper-left light, gentle grounded shadow
Materials/textures: glazed ivory stoneware, subtle cobalt decorative rim, no metallic parts
Constraints: true transparent background, single isolated empty saucer, no text, no brand, no watermark, no chopsticks, no ramen bowl, no soup, no noodles, no food, no garnish contents; not top-down; match an oblique camera rather than overhead. Preserve clean alpha transparency around the full silhouette.
```

<a id="bwl019"></a>

## BWL019 — 白磁ラーメン鉢・斜め視点 v1

- **状態:** ドラフト（描画候補。選択UIの有効化前にPixi配置レビューが必要）
- **元素材:** BWL002の白磁器。BWL017はカメラ角度だけを参照
- **保存先:** `assets/food/bowls/bwl002/bwl002-oblique-v1.png`
- **形式:** PNG RGBA 1562x1007、空の器、背景透過

```text
Transform only the camera view of BWL002 from directly overhead to the elevated three-quarter oblique view of BWL017. Preserve BWL002's plain warm-white ivory porcelain identity, shape, and clean undecorated surface. Use BWL017 only for camera, framing, and rendering style; do not copy its blue pattern. Empty bowl, fully visible, centered, transparent background. No broth, noodles, toppings, utensils, table, text, logo, or detached pixels. Requires Pixi composition review; draft and not approved for distribution.
```

<a id="bwl020"></a>

## BWL020 — 白磁ラーメン鉢・斜め視点手前縁マスク v1

- **状態:** ドラフト（BWL019に仮合わせ。実画面確認が必要）
- **保存先:** `assets/food/bowls/bwl002/bwl002-foreground-mask-oblique-v1.svg`
- **形式:** SVG 1562x1007。白い領域は手前側の器壁のみ

```text
Create a transparent vector alpha mask registered exactly to the BWL019 1562x1007 canvas. White marks only the near/front wall below its elliptical rim; the back rim, interior, and outside remain transparent. The provisional curve is derived from BWL019 and must be corrected after Pixi review with broth, noodles and toppings. No embedded image or text.

<a id="bwl021"></a>

## BWL021 — 黒釉ラーメン鉢・斜め視点 v1

- **状態:** ドラフト（Pixiの具材・液面・マスク検収前）
- **元素材:** BWL003黒釉器。BWL017はカメラと画角のみ参照
- **保存先:** `assets/food/bowls/bwl003/bwl003-oblique-v1.png`
- **形式:** PNG RGBA 1562x1007、空の器、背景透過

```text
Change only the camera view of the existing BWL003 deep charcoal handmade-glaze ramen bowl from top-down to the elevated three-quarter oblique camera of BWL017. Preserve its dark glaze, plain identity and proportions. Use BWL017 only for camera/framing, never copy its blue wave decoration or ivory color. One complete empty bowl with interior, far rim, front wall and foot; centered and fully visible on genuine transparency. No broth, noodles, toppings, utensils, table, text, logo, watermark or detached pixels. Draft only; verify the separately rendered soup, noodles, toppings and near-rim occlusion in Pixi before enabling selection.
```

<a id="bwl022"></a>

## BWL022 — 黒釉ラーメン鉢・斜め視点手前縁マスク v1

- **状態:** ドラフト（BWL021に仮合わせ。実画面確認が必要）
- **保存先:** `assets/food/bowls/bwl003/bwl003-foreground-mask-oblique-v1.svg`
- **形式:** SVG 1562x1007。白領域は仮の手前器壁のみ

```text
Create a transparent vector alpha mask registered exactly to the BWL021 1562x1007 canvas. White marks only the near/front wall below its elliptical rim; the back rim, interior and outside remain transparent. The provisional curve is derived from BWL021 and must be corrected after Pixi review with broth, noodles and toppings. No embedded image or text.

<a id="bwl023"></a>

## BWL023 — フレンチ風浅皿・斜め視点 v2

- **状態:** ドラフト（Pixiの液面・食材・前縁検収前）
- **元素材:** BWL004の白磁・金縁スカラップ皿。BWL017はカメラのみ参照
- **保存先:** `assets/food/bowls/bwl004/bwl004-oblique-v2.png`
- **形式:** PNG RGBA 1562x1007、空の皿、背景透過

```text
Change only the camera view of BWL004 from top-down to the elevated three-quarter oblique view of BWL017. Preserve BWL004's ivory porcelain, scalloped edge, delicate gold trim, broad rim, and shallow soup-plate shape. Do not turn it into a deep ramen bowl. Keep a wide empty interior for separately rendered broth and noodles, show the full near edge and shallow side wall, centered and fully visible on genuine transparency. No food, utensils, table, blue pattern, text, logo, watermark, or detached pixels. Draft only; verify the liquid surface and near-edge occlusion in Pixi before enabling selection.
```

<a id="bwl024"></a>

## BWL024 — フレンチ風浅皿・斜め視点手前縁マスク v1

- **状態:** ドラフト（BWL023に仮合わせ）
- **保存先:** `assets/food/bowls/bwl004/bwl004-foreground-mask-oblique-v1.svg`
- **形式:** SVG 1562x1007。白領域は仮の手前縁のみ

```text
Create a transparent vector alpha mask registered exactly to the BWL023 1562x1007 canvas. White marks only the near/front wall below the shallow plate's near rim; the far rim, inner well and outside remain transparent. The provisional path must be corrected after Pixi review with broth, noodles and toppings. No embedded image or text.
```
```
```
