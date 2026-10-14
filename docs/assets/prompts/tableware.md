# 器・盛り付けジオメトリ — 生成・制作プロンプト

旧プロンプトには上面視点の語が残っていたが、**2026-10-14以降に料理画面へ新規制作する器はすべて最新モックアップ準拠の共通3/4斜め俯瞰視点**。参照：[新仕様](../../game-design/cooking-mockup-2026-10-14.md)、[制作仕様](../production-spec.md)。元の上視点画像は削除しない。必ず「器＋スープ＋麺」の完成見本を先に整合させ、その後器内側／前縁／液面／配置マスクを同一キャンバス・同一透視で作成する。各プロンプトの個別器形状は保つが、視点はここに統一する。

合計 **11 件**。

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

- **優先度:** P1 / **状態:** 未制作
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

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/food/bowls/bwl005/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL005 — フレンチ平皿. Specific creative direction: Broad near-flat white gourmet plating plate with empty center, no broth built in, shared 3/4 oblique camera view, accurate plate mask and subtle shadow pack.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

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

<a id="bwl008"></a>

## BWL008 — 丹波焼モチーフ器

- **優先度:** P1 / **状態:** 未制作
- **保存先:** `assets/food/bowls/bwl008/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL008 — 丹波焼モチーフ器. Specific creative direction: Original handmade brown/olive ceramic bowl inspired by traditional regional pottery textures; unique nontrademark pattern, shared 3/4 oblique camera view pack.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```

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

- **優先度:** P1 / **状態:** 未制作
- **保存先:** `assets/food/bowls/bwl010/`
- **形式:** PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered

```text
Asset BWL010 — 小皿・薬味. Specific creative direction: Small plain neutral ceramic garnish saucer for side toppings, shared 3/4 oblique camera view, mask and rim pack.

Create production-ready matching pack: vessel interior/base texture, separately compositable foreground rim/occlusion layer and valid placement mask, aligned pixels and the single registered 3/4 oblique camera with identical anchors and front-edge occlusion; preview composite separately.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: PNG RGBA 1536x1536; pack interior+front rim+alpha mask all registered.

Quality constraints / negative prompt: No noodles, soup, garnish, hands, lettering, logo or character; preserve repeatable registration across layers.
```
