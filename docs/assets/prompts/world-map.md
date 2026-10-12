# 世界地図・地域・ロケーションマーカー — 生成・制作プロンプト

すべて制作待ち。各プロンプトは独立して使う。共通仕様は [制作仕様](../production-spec.md) を参照。

合計 **16 件**。

---

<a id="map001"></a>

## MAP001 — 兵庫輪郭・幾何形状

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/maps/map001.svg`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP001 — 兵庫輪郭・幾何形状. Specific creative direction: TECHNICAL VECTOR TASK: trace the geographic reference image supplied by the user as a north-up SVG mainland silhouette, separately trace south-of-mainland elongated Awaji Island; preserve coastline proportions and correct position; do not invent outlines; verify against source overlay.

This is a GIS/vector tracing and QA task, NOT freeform image generation. Use the user-supplied Hyogo Prefecture administrative map as a reference; trace the exact geometry in SVG, inspect landmark alignment and polygon overlap; preserve north-up orientation and separate Awaji polygon. Geographic fidelity takes priority over decoration.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map002"></a>

## MAP002 — 五国地域クリック判定

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/maps/map002.svg`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP002 — 五国地域クリック判定. Specific creative direction: TECHNICAL VECTOR TASK: generate five nonoverlapping selectable polygon masks within MAP001, mapping Tajima north/northwest, Tamba northeast inland, Harima southwest, Settsu southeastern coast, Awaji separate southern island; coverage complete and no gaps beyond coastline.

This is a GIS/vector tracing and QA task, NOT freeform image generation. Use the user-supplied Hyogo Prefecture administrative map as a reference; trace the exact geometry in SVG, inspect landmark alignment and polygon overlap; preserve north-up orientation and separate Awaji polygon. Geographic fidelity takes priority over decoration.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map003"></a>

## MAP003 — 地形装飾付き全体地図

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/maps/map003/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP003 — 地形装飾付き全体地図. Specific creative direction: Decorative paint strictly INSIDE the locked MAP001 coastline and MAP002 regions; watercolor fantasy mountains/forests/castle/towns, true Hyogo relative geography, Japan Sea north and Seto Inland Sea south; do not move Awaji.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map004"></a>

## MAP004 — 但馬エリア地形差分

- **優先度:** P1 / **状態:** 未制作
- **保存先:** `assets/maps/map004/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP004 — 但馬エリア地形差分. Specific creative direction: Separate transparent illustrated terrain overlay clipped to MAP002 Tajima polygon; northern coast, crabs, snow mountains, hot springs, cool blue greens; unchanged world-map geometry.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map005"></a>

## MAP005 — 丹波エリア地形差分

- **優先度:** P1 / **状態:** 未制作
- **保存先:** `assets/maps/map005/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP005 — 丹波エリア地形差分. Specific creative direction: Separate transparent illustrated terrain overlay clipped to MAP002 Tamba polygon; forests, chestnut groves and bean farms, warm green and ochre; unchanged world-map geometry.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map006"></a>

## MAP006 — 播磨エリア地形差分

- **優先度:** P1 / **状態:** 未制作
- **保存先:** `assets/maps/map006/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP006 — 播磨エリア地形差分. Specific creative direction: Separate transparent illustrated terrain overlay clipped to MAP002 Harima polygon; white fantasy castle, salt coast and fishing towns, blossom accents; unchanged geometry.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map007"></a>

## MAP007 — 摂津エリア地形差分

- **優先度:** P1 / **状態:** 未制作
- **保存先:** `assets/maps/map007/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP007 — 摂津エリア地形差分. Specific creative direction: Separate transparent illustrated terrain overlay clipped to MAP002 Settsu polygon; dense Kobe-inspired waterfront, stone harbor architecture, bridges, shops; unchanged geometry.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map008"></a>

## MAP008 — 淡路エリア地形差分

- **優先度:** P1 / **状態:** 未制作
- **保存先:** `assets/maps/map008/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP008 — 淡路エリア地形差分. Specific creative direction: Separate transparent illustrated terrain overlay clipped to MAP001 Awaji Island mask, long north-south island with onion fields, light fishing villages, no mainland connection except accurately placed bridge indicator.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map009"></a>

## MAP009 — 地域選択ハイライト

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/maps/map009/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP009 — 地域選択ハイライト. Specific creative direction: Transparent looping UI highlight overlay: gentle gold outline of selected region, soft emanating glow, avoid changing map terrain or label positioning.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map010"></a>

## MAP010 — 地図・道と航路

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/maps/map010/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP010 — 地図・道と航路. Specific creative direction: Independent transparent dashed road and sea route overlay connecting region centers and ports in geographic position, unobtrusive warm cream lines; no coastline changes.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map011"></a>

## MAP011 — マーカー・町

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/maps/map011/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP011 — マーカー・町. Specific creative direction: Small legible illustrated fantasy settlement pin, 3 readable UI states normal/hover/selected, no letters, transparent.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map012"></a>

## MAP012 — マーカー・農場

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/maps/map012/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP012 — マーカー・農場. Specific creative direction: Small legible farm/farming field pin in same icon system, normal/hover/selected states, transparent.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map013"></a>

## MAP013 — マーカー・漁港

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/maps/map013/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP013 — マーカー・漁港. Specific creative direction: Small legible anchor and fish-harbor pin, normal/hover/selected states, transparent.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map014"></a>

## MAP014 — マーカー・料理教室

- **優先度:** P1 / **状態:** 未制作
- **保存先:** `assets/maps/map014/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP014 — マーカー・料理教室. Specific creative direction: Small legible chef hat/book pin to mark cooking technique tutor, normal/hover/selected states, transparent.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map015"></a>

## MAP015 — マーカー・イベント

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/maps/map015/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP015 — マーカー・イベント. Specific creative direction: Small festival flag pin with icon family style, normal/hover/selected states, transparent.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```

<a id="map016"></a>

## MAP016 — マーカー・未開放地点

- **優先度:** P0 / **状態:** 未制作
- **保存先:** `assets/maps/map016/`
- **形式:** SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks

```text
Asset MAP016 — マーカー・未開放地点. Specific creative direction: Small darkened/sealed pin indicating locked exploration region, same proportions and icon system, transparent.

Use the fixed SVG shape and regional masks from MAP001/MAP002 as immutable geometry. Create decorative artwork as independent transparent layers registered to those masks.

Art direction: Original hand-drawn 2D fantasy ramen-adventure game art: delicate semi-painterly anime rendering, thin controlled linework, layered translucent lilac-pink iris gradients where people are present, softly diffused highlights, gentle color gradients and realistic soft contact shadows; warm parchment, carved wood and brass for UI. Keep cohesive with the established Ramen Sim Hyogo concept; use original artwork, not direct copies of existing games.

Target deliverable: SVG vector for masks and geometry; art 2048x2048 RGBA clipped to masks.

Quality constraints / negative prompt: No invented coastline on topology-locked tasks, no misplaced Awaji, no additional province labels baked into image, no UI characters, no watermark.
```
