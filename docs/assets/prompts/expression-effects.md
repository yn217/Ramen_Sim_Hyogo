# キャラクター感情エフェクト — 全24種の生成プロンプト

## 共通ルール

- 立ち絵・背景・UIとは**完全に独立したアニメーションオーバーレイ**として制作する。
- 本ページの英語プロンプトは、画像生成・動画生成・手動のフレームアニメーション制作に利用する。AIの単発画像だけでアニメーション完成扱いにはしない。
- 透明512×512 RGBA、12または16フレームを基準。最終フレーム数と再生時間は台帳の値に従う。正確な連続アニメーションは後処理・検収が必要。
- 目元に付ける涙は顔側アンカーを使用し、眼球表情を描き直さない。料理用は器プレビューのアンカーに付ける。
- 描画権利・著作権と元の小春立ち絵の使用条件を確認する。
- [再生・実装仕様](../expression-effects-spec.md) / [完全版JSON](../../../data/assets/expression-effects-manifest.json) / [台帳](../checklist.md)

<a id="efx001"></a>

## EFX001 — はてなマーク

- 優先度: **P0** / 状態: `planned` / 表示位置: `head_top`
- 再生: `loop` / 1.2秒 / 16フレーム
- ファイル出力先: `assets/effects/expression/efx001/`
- 表情参照: `CH005`、トリガー: `confused`, `questioning`

```text
EFX001: はてなマーク
Create a game-ready transparent animated emotion symbol effect. One hand-drawn question mark rises 18 pixels, tilts 8 degrees left then right, settles and eases back to its first frame. Gently pulsing lilac tint.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 16 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 13.333 fps, total duration 1.2 seconds, playback loop. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx002"></a>

## EFX002 — びっくりマーク

- 優先度: **P0** / 状態: `planned` / 表示位置: `head_top`
- 再生: `play_once` / 0.75秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx002/`
- 表情参照: `CH004`、トリガー: `surprised`, `discovery`

```text
EFX002: びっくりマーク
Create a game-ready transparent animated emotion symbol effect. One cream and amber exclamation mark pops from scale 0.5 to 1.18 then eases to 1.0, with two short emphasis rays and 0.2 second hold.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 16 fps, total duration 0.75 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx003"></a>

## EFX003 — はてな＋びっくり

- 優先度: **P0** / 状態: `planned` / 表示位置: `head_top`
- 再生: `play_once` / 1秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx003/`
- 表情参照: `CH004`、トリガー: `unexpected`, `perplexed`

```text
EFX003: はてな＋びっくり
Create a game-ready transparent animated emotion symbol effect. A lilac question mark appears first then an amber exclamation mark arrives 0.15 seconds later, staggered light bounce and synchronized fade.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 12 fps, total duration 1.0 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx004"></a>

## EFX004 — ひらめきマーク

- 優先度: **P0** / 状態: `planned` / 表示位置: `head_top`
- 再生: `play_once` / 1秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx004/`
- 表情参照: `CH009`、トリガー: `idea`, `recipe_insight`

```text
EFX004: ひらめきマーク
Create a game-ready transparent animated emotion symbol effect. Small golden insight star/exclamation motif blooms with three soft light rays then sparkles outward and holds before fading, no light bulb realism.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 12 fps, total duration 1.0 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx005"></a>

## EFX005 — 汗たらし

- 優先度: **P0** / 状態: `planned` / 表示位置: `temple_right`
- 再生: `play_once` / 0.8秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx005/`
- 表情参照: `CH005`、トリガー: `nervous`, `embarrassed`, `awkward`

```text
EFX005: 汗たらし
Create a game-ready transparent animated emotion symbol effect. One soft sky-blue sweat droplet forms near temple, elongates and slides diagonally down 12 pixels, wobbles and disappears; avoid covering the eye.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 15 fps, total duration 0.8 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'temple_right', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx006"></a>

## EFX006 — しょんぼり線

- 優先度: **P0** / 状態: `planned` / 表示位置: `head_top`
- 再生: `loop` / 1.4秒 / 16フレーム
- ファイル出力先: `assets/effects/expression/efx006/`
- 表情参照: `CH006`、トリガー: `dejected`, `failed_attempt`

```text
EFX006: しょんぼり線
Create a game-ready transparent animated emotion symbol effect. Three muted blue-gray drooping vertical strokes and a faint sorrow puff slowly descend 10 pixels, dim and rise back, almost still.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 16 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 11.429 fps, total duration 1.4 seconds, playback loop. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx007"></a>

## EFX007 — 泣き涙

- 優先度: **P0** / 状態: `planned` / 表示位置: `eye_corners`
- 再生: `loop` / 1.2秒 / 16フレーム
- ファイル出力先: `assets/effects/expression/efx007/`
- 表情参照: `CH007`、トリガー: `crying`, `sad`

```text
EFX007: 泣き涙
Create a game-ready transparent animated emotion symbol effect. Two separate crystal-clear tears originate from eye outer corners, pool slightly and travel down cheek paths, then softly fade, with transparent highlights.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 16 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 13.333 fps, total duration 1.2 seconds, playback loop. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'eye_corners', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx008"></a>

## EFX008 — 怒りマーク

- 優先度: **P0** / 状態: `planned` / 表示位置: `temple_left`
- 再生: `play_once` / 0.8秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx008/`
- 表情参照: `CH008`、トリガー: `angry`, `pouting`

```text
EFX008: 怒りマーク
Create a game-ready transparent animated emotion symbol effect. Compact four-point mauve-red anger vein mark pops and gently pulses twice, then contracts and fades; avoid eye overlap.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 15 fps, total duration 0.8 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'temple_left', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx009"></a>

## EFX009 — きらきら

- 優先度: **P0** / 状態: `planned` / 表示位置: `head_top`
- 再生: `loop` / 1.2秒 / 16フレーム
- ファイル出力先: `assets/effects/expression/efx009/`
- 表情参照: `CH003`、トリガー: `happy`, `success`

```text
EFX009: きらきら
Create a game-ready transparent animated emotion symbol effect. Four tiny ivory/gold star glints appear sequentially with 0.16 second offsets, twinkle and drift softly up 6 pixels, seamless loop.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 16 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 13.333 fps, total duration 1.2 seconds, playback loop. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx010"></a>

## EFX010 — ハート

- 優先度: **P0** / 状態: `planned` / 表示位置: `head_top`
- 再生: `play_once` / 1.1秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx010/`
- 表情参照: `CH003`、トリガー: `affection`, `delicious`, `pleased`

```text
EFX010: ハート
Create a game-ready transparent animated emotion symbol effect. Two tiny soft dusty-pink hearts inflate from 80 percent size, rise 22 pixels with opposing rotations, then fade.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 10.909 fps, total duration 1.1 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx011"></a>

## EFX011 — もやもや雲

- 優先度: **P1** / 状態: `planned` / 表示位置: `head_top`
- 再生: `loop` / 1.4秒 / 16フレーム
- ファイル出力先: `assets/effects/expression/efx011/`
- 表情参照: `CH005`、トリガー: `worry`, `confusion`

```text
EFX011: もやもや雲
Create a game-ready transparent animated emotion symbol effect. One compact dusty purple-gray puff cloud rotates a little and deforms into a loose question swirl, soft loop with no thunder or rain.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 16 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 11.429 fps, total duration 1.4 seconds, playback loop. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx012"></a>

## EFX012 — 青ざめ線

- 優先度: **P1** / 状態: `planned` / 表示位置: `head_top`
- 再生: `play_once` / 1.1秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx012/`
- 表情参照: `CH004`、トリガー: `shock`, `anxiety`

```text
EFX012: 青ざめ線
Create a game-ready transparent animated emotion symbol effect. Four thin desaturated blue vertical stress lines appear above hair, drift gently downward and vanish; no face repaint or dramatic flashes.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 10.909 fps, total duration 1.1 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx013"></a>

## EFX013 — くるくる・めまい

- 優先度: **P1** / 状態: `planned` / 表示位置: `head_top`
- 再生: `loop` / 1.3秒 / 16フレーム
- ファイル出力先: `assets/effects/expression/efx013/`
- 表情参照: `CH005`、トリガー: `dizzy`, `overwhelmed`

```text
EFX013: くるくる・めまい
Create a game-ready transparent animated emotion symbol effect. Three small pale lavender stars rotate in a slow oval orbit with a tiny center spiral, designed to remain legible at 96px.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 16 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 12.308 fps, total duration 1.3 seconds, playback loop. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx014"></a>

## EFX014 — Zzz

- 優先度: **P1** / 状態: `planned` / 表示位置: `head_top`
- 再生: `loop` / 1.5秒 / 16フレーム
- ファイル出力先: `assets/effects/expression/efx014/`
- 表情参照: `CH001`、トリガー: `sleepy`, `resting`

```text
EFX014: Zzz
Create a game-ready transparent animated emotion symbol effect. Three hand-painted sequential Z glyphs float upward and grow slightly smaller, dissolving before the loop resets; symbol only, no other writing.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 16 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 10.667 fps, total duration 1.5 seconds, playback loop. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx015"></a>

## EFX015 — 音符

- 優先度: **P1** / 状態: `planned` / 表示位置: `head_top`
- 再生: `loop` / 1.2秒 / 16フレーム
- ファイル出力先: `assets/effects/expression/efx015/`
- 表情参照: `CH002`、トリガー: `cheerful`, `humming`

```text
EFX015: 音符
Create a game-ready transparent animated emotion symbol effect. Two gold and rose musical notes bounce gently along a short curved path and float upward, no black text-like icons.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 16 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 13.333 fps, total duration 1.2 seconds, playback loop. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx016"></a>

## EFX016 — 花びら・ふわり

- 優先度: **P1** / 状態: `planned` / 表示位置: `around_head`
- 再生: `loop` / 1.6秒 / 16フレーム
- ファイル出力先: `assets/effects/expression/efx016/`
- 表情参照: `CH002`、トリガー: `gentle`, `warmth`, `spring`

```text
EFX016: 花びら・ふわり
Create a game-ready transparent animated emotion symbol effect. Five delicate pink-white blossom petals spiral gently around the head perimeter and drift out, at most two visible simultaneously near the face.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 16 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 10 fps, total duration 1.6 seconds, playback loop. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'around_head', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx017"></a>

## EFX017 — 小さな火花

- 優先度: **P1** / 状態: `planned` / 表示位置: `shoulder_right`
- 再生: `play_once` / 0.9秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx017/`
- 表情参照: `CH009`、トリガー: `motivated`, `competitive`

```text
EFX017: 小さな火花
Create a game-ready transparent animated emotion symbol effect. Three tiny warm amber sparks flicker near shoulder, jump 12 pixels up then fade, suggesting enthusiasm not violent fire.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 13.333 fps, total duration 0.9 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'shoulder_right', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx018"></a>

## EFX018 — 食欲きらめき

- 優先度: **P1** / 状態: `planned` / 表示位置: `dish_top`
- 再生: `play_once` / 1.2秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx018/`
- 表情参照: `CH003`、トリガー: `looks_delicious`, `tasting_delight`

```text
EFX018: 食欲きらめき
Create a game-ready transparent animated emotion symbol effect. Three warm golden glints twinkle just over the plated ramen and a short delicate steam curl forms, emphasizing delicious aroma without covering toppings.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 10 fps, total duration 1.2 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'dish_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx019"></a>

## EFX019 — 王冠きらり

- 優先度: **P2** / 状態: `planned` / 表示位置: `head_top`
- 再生: `play_once` / 1.4秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx019/`
- 表情参照: `CH013`、トリガー: `victory`, `award`

```text
EFX019: 王冠きらり
Create a game-ready transparent animated emotion symbol effect. A miniature original brass-gold laurel crown silhouette unfolds above the head, small star rays pulse and fade; no royalty or trademark symbol.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 8.571 fps, total duration 1.4 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx020"></a>

## EFX020 — 玉ねぎアイコンぽん

- 優先度: **P2** / 状態: `planned` / 表示位置: `head_top`
- 再生: `play_once` / 1秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx020/`
- 表情参照: `CH003`、トリガー: `onion_event`, `ingredient_unlock`

```text
EFX020: 玉ねぎアイコンぽん
Create a game-ready transparent animated emotion symbol effect. Small simplified golden onion icon with green sprout appears with squash-stretch bounce and two tiny light flecks, not a photo, celebratory.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 12 fps, total duration 1.0 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx021"></a>

## EFX021 — タコマークぽよん

- 優先度: **P2** / 状態: `planned` / 表示位置: `head_top`
- 再生: `play_once` / 1秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx021/`
- 表情参照: `CH003`、トリガー: `octopus_event`, `seafood_unlock`

```text
EFX021: タコマークぽよん
Create a game-ready transparent animated emotion symbol effect. Small stylized coral-pink octopus mascot icon appears with a rubbery bounce and two little curved accent marks; distinct from realistic food illustration.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 12 fps, total duration 1.0 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx022"></a>

## EFX022 — 湯気＋感嘆符

- 優先度: **P2** / 状態: `planned` / 表示位置: `dish_top`
- 再生: `play_once` / 1.1秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx022/`
- 表情参照: `CH004`、トリガー: `amazing_ramen`, `taste_surprise`

```text
EFX022: 湯気＋感嘆符
Create a game-ready transparent animated emotion symbol effect. A delicate steam plume twists into a small cream-colored exclamation mark over the dish, pauses and disperses; warm translucent layered motion.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 10.909 fps, total duration 1.1 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'dish_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx023"></a>

## EFX023 — 失敗バツマーク

- 優先度: **P2** / 状態: `planned` / 表示位置: `head_top`
- 再生: `play_once` / 0.8秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx023/`
- 表情参照: `CH006`、トリガー: `critical_failure`

```text
EFX023: 失敗バツマーク
Create a game-ready transparent animated emotion symbol effect. A small muted rust-red crossed X symbol tilts in, jiggles once, then fades; restrained and respectful to failed cooking.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 15 fps, total duration 0.8 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```

<a id="efx024"></a>

## EFX024 — 成功マルマーク

- 優先度: **P2** / 状態: `planned` / 表示位置: `head_top`
- 再生: `play_once` / 0.85秒 / 12フレーム
- ファイル出力先: `assets/effects/expression/efx024/`
- 表情参照: `CH003`、トリガー: `pass`, `goal_reached`

```text
EFX024: 成功マルマーク
Create a game-ready transparent animated emotion symbol effect. A soft verdigris green hand-brushed circle appears as a smooth drawn-on stroke then gives a subtle gold glint; clear at 64px.

Hand-painted 2D emotion effects for Ramen Sim Hyogo: soft anime visual-novel/Atelier-like presentation without copying any existing game's UI or symbols; delicate ink-like edges, pastel translucent gradients, low-intensity luminous highlights, gentle shadows. Use warm gold/rose/lilac/blue-gray accents. Keep separate from the standing character sprite, background and dialogue UI.

Technical storyboard: draw 12 consistently aligned frames on the SAME fixed 512x512 transparent RGBA canvas, with fixed symbol registration point. Supply separate transparent PNG frames or a numbered sprite sheet plus a single static key pose; frame rate approximately 14.118 fps, total duration 0.85 seconds, playback play_once. The image-generation stage may only produce static frames; assemble and validate the actual animation separately, maintaining identical symbol shape across frames. Deliver a 256px-runtime-scale preview in addition to the 512px masters. Use premultiplied/straight alpha consistently and avoid white edge fringes.

Attach to the game at anchor 'head_top', not in absolute screen coordinates; follow character movement and mirrored pose when character-linked. For 'eye_corners', attach each tear separately to its eye marker and follow facial position; 'dish_top' attaches to the plated dish. Leave the face and text window readable. Alternate reduced-motion output is the clearest static frame.

Negative prompt: No person, character portrait, dish (except as unrendered attachment context), environment, opaque background, UI frame, watermark, extra text, labels, non-symbol letters, heavy bloom, strobe lighting or sudden full-screen motion. Do not redraw the heroine's eye or face; all motion must be an isolated overlay.
```
