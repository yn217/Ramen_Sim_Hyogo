# 小春の「あざとい」愛嬌ある表情・仕草 — 生成プロンプト（24件）

小春の基本性格は**明るい・好奇心旺盛・ちょっとドジ・失敗しても前向き**。「あざとい」は気取ってみせるかわいらしさや小悪戯であり、性的演出や悪意ある媚びではない。

## 制作基準

- 元の小春PSDと [CH001基準立ち絵](characters.md#ch001) を参照し、銀髪・小さいサイドお団子・衣装と小物を変えない。
- CH021〜CH032：同じニュートラル立ち絵に重なる顔差分だけ。髪・ポーズ・顔の位置は変えない。
- CH033〜CH044：別ポーズ。表情レイヤーは顔向きが変われば再登録が必要。EFX素材は独立させる。
- すべて `planned`。**画像・アニメーションは未制作**。
- [絵柄と受入条件](../koharu-playful-spec.md) / [専用JSON](../../../data/assets/koharu-playful-manifest.json)。

| ID | 種別 | 表情・仕草 | 優先度 | 使用場面 | EFX |
|---|---|---|---|---|---|
| [CH021](#ch021) | 表情 | 上目遣いのにっこり | P0 | 試食を勧める | EFX009 |
| [CH022](#ch022) | 表情 | ぱちっとウィンク | P0 | 料理の秘密を教える | EFX009 |
| [CH023](#ch023) | 表情 | てへっ・ちょこっと舌出し | P0 | 計量ミスからすぐやり直す | EFX005 |
| [CH024](#ch024) | 表情 | ほっぺぷくっと | P0 | ライバルにからかわれる | EFX008 |
| [CH025](#ch025) | 表情 | いたずらっぽいニヤリ | P0 | 新レシピを思いつく | EFX004 |
| [CH026](#ch026) | 表情 | 困り眉のお願い笑顔 | P0 | もう一度味見をお願いする | EFX001 |
| [CH027](#ch027) | 表情 | 目を閉じた幸せ笑顔 | P1 | おいしいスープを試食する | EFX010 |
| [CH028](#ch028) | 表情 | 期待でキラキラした瞳 | P0 | 新しい食材を見つける | EFX009 |
| [CH029](#ch029) | 表情 | 照れ隠しの目そらし | P1 | 褒められた時 | EFX005 |
| [CH030](#ch030) | 表情 | きょとんぽかん顔 | P1 | ドジに後から気づく | EFX001 |
| [CH031](#ch031) | 表情 | うるうるお願い目 | P1 | もうひと口食べてほしい | EFX010 |
| [CH032](#ch032) | 表情 | 内緒をこらえる笑顔 | P1 | 隠し味を考える | EFX009 |
| [CH033](#ch033) | ポーズ | 小首をこてん | P0 | 初めての食材の説明を聞く | EFX001 |
| [CH034](#ch034) | ポーズ | 胸元で両手を合わせてお願い | P0 | 味見をお願いする | EFX010 |
| [CH035](#ch035) | ポーズ | 頬の横で小さくピース | P0 | 完成した一杯の記念 | EFX009 |
| [CH036](#ch036) | ポーズ | 唇の前で内緒のしーっ | P1 | こっそり隠し味を教える | EFX001 |
| [CH037](#ch037) | ポーズ | 頬に指をとんとん | P1 | 材料の相性を考える | EFX001 |
| [CH038](#ch038) | ポーズ | 両手を頬に添える感動 | P0 | 新しいだしに感動 | EFX010 |
| [CH039](#ch039) | ポーズ | くるっと振り向く | P1 | 探索先に向かう時 | EFX002 |
| [CH040](#ch040) | ポーズ | 小さな指ハート | P1 | 好きな料理を見つける | EFX010 |
| [CH041](#ch041) | ポーズ | 両手でラーメン鉢を見せる | P0 | 新作ラーメンのお披露目 | EFX009 |
| [CH042](#ch042) | ポーズ | じゃじゃーんと手を広げる | P0 | マップ・料理の案内 | EFX002 |
| [CH043](#ch043) | ポーズ | 胸元で小さくガッツポーズ | P1 | 失敗後の再挑戦 | EFX004 |
| [CH044](#ch044) | ポーズ | 手を口横に添えてひそひそ | P1 | ライバルにこっそり助言 | EFX001 |

<a id="ch021"></a>

## CH021 — 小春・上目遣いのにっこり

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch021/`
- **用途:** 試食を勧める / **連動FX:** `EFX009`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH021: 上目遣いのにっこり (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Warm, slightly upward-looking pink-violet eyes under soft lashes, small sincere playful smile, gentle eyebrows. Not a different face.
Game context: 試食を勧める. Recommended separate emotion overlay: EFX009; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch022"></a>

## CH022 — 小春・ぱちっとウィンク

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch022/`
- **用途:** 料理の秘密を教える / **連動FX:** `EFX009`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH022: ぱちっとウィンク (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Crisp wink closing just one eye, other pink-lilac iris sparkling, tiny asymmetric cheeky grin; exact neutral facial alignment.
Game context: 料理の秘密を教える. Recommended separate emotion overlay: EFX009; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch023"></a>

## CH023 — 小春・てへっ・ちょこっと舌出し

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch023/`
- **用途:** 計量ミスからすぐやり直す / **連動FX:** `EFX005`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH023: てへっ・ちょこっと舌出し (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Tiny visible tongue tip at mouth corner, sheepish warm smile, mild blush, amused eyebrows; friendly harmless acknowledgment of a mishap.
Game context: 計量ミスからすぐやり直す. Recommended separate emotion overlay: EFX005; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch024"></a>

## CH024 — 小春・ほっぺぷくっと

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch024/`
- **用途:** ライバルにからかわれる / **連動FX:** `EFX008`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH024: ほっぺぷくっと (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Subtle one-cheek puff, restrained cute pout, friendly eye contact and slightly bent eyebrows; playful mock annoyance not hostility.
Game context: ライバルにからかわれる. Recommended separate emotion overlay: EFX008; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch025"></a>

## CH025 — 小春・いたずらっぽいニヤリ

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch025/`
- **用途:** 新レシピを思いつく / **連動FX:** `EFX004`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH025: いたずらっぽいニヤリ (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Slightly lifted one eyebrow and uneven knowing grin, bright sideways glance and mischievous anticipation, never villainous or alluring.
Game context: 新レシピを思いつく. Recommended separate emotion overlay: EFX004; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch026"></a>

## CH026 — 小春・困り眉のお願い笑顔

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch026/`
- **用途:** もう一度味見をお願いする / **連動FX:** `EFX001`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH026: 困り眉のお願い笑顔 (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Hopeful inward raised eyebrows, little sincere smile, bright eyes; pleading gently but upbeat and not distressed.
Game context: もう一度味見をお願いする. Recommended separate emotion overlay: EFX001; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch027"></a>

## CH027 — 小春・目を閉じた幸せ笑顔

- **優先度:** P1 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch027/`
- **用途:** おいしいスープを試食する / **連動FX:** `EFX010`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH027: 目を閉じた幸せ笑顔 (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Both eyes curved shut as gentle crescents, relaxed lifted cheeks, broad happy smile, warm blush, pleasure from tasty food.
Game context: おいしいスープを試食する. Recommended separate emotion overlay: EFX010; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch028"></a>

## CH028 — 小春・期待でキラキラした瞳

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch028/`
- **用途:** 新しい食材を見つける / **連動FX:** `EFX009`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH028: 期待でキラキラした瞳 (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Both eyes wide with nuanced multilayer translucent iris highlights, raised eyebrows and tiny anticipatory open-mouth smile; genuine curiosity.
Game context: 新しい食材を見つける. Recommended separate emotion overlay: EFX009; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch029"></a>

## CH029 — 小春・照れ隠しの目そらし

- **優先度:** P1 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch029/`
- **用途:** 褒められた時 / **連動FX:** `EFX005`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH029: 照れ隠しの目そらし (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Pink subtle cheek blush, glance to the side and slightly downward, tucked shy smile; playful embarrassment after praise.
Game context: 褒められた時. Recommended separate emotion overlay: EFX005; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch030"></a>

## CH030 — 小春・きょとんぽかん顔

- **優先度:** P1 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch030/`
- **用途:** ドジに後から気づく / **連動FX:** `EFX001`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH030: きょとんぽかん顔 (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Innocent round open eyes, tiny o-shaped open mouth, relaxed brows; pause after sudden realization with unchanged facial proportions.
Game context: ドジに後から気づく. Recommended separate emotion overlay: EFX001; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch031"></a>

## CH031 — 小春・うるうるお願い目

- **優先度:** P1 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch031/`
- **用途:** もうひと口食べてほしい / **連動FX:** `EFX010`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH031: うるうるお願い目 (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Glossy pink irises with delicate reflections and hopeful small smile, eyebrows raised; no large tears or despair.
Game context: もうひと口食べてほしい. Recommended separate emotion overlay: EFX010; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch032"></a>

## CH032 — 小春・内緒をこらえる笑顔

- **優先度:** P1 / **状態:** 未制作 / **保存先:** `assets/characters/expressions/ch032/`
- **用途:** 隠し味を考える / **連動FX:** `EFX009`
- **形式:** PNG RGBA 2048x3072 facial replacement layers matching CH001 canvas

```text
Asset CH032: 内緒をこらえる笑顔 (playful facial expression).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FACE-ONLY OVERLAY: match CH001's exact neutral portrait canvas and face/neck/shoulder transforms. Change ONLY eyebrows, eyelids, gaze, mouth, blush and nearby face shading. Keep hair silhouette, pose, shoulders and clothing pixel-registered; deliver a layer-ready transparent overlay and reference composite. Do NOT move or rotate the whole head.

Specific action: Suppressed small closed-mouth giggle, smiling eyes and softly flushed cheeks, hint of exciting secret; no hands in face overlay.
Game context: 隠し味を考える. Recommended separate emotion overlay: EFX009; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch033"></a>

## CH033 — 小春・小首をこてん

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch033/`
- **用途:** 初めての食材の説明を聞く / **連動FX:** `EFX001`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH033: 小首をこてん (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: Tilt the head about eight degrees with questioning smile, natural shoulder balance and clear neck alignment, arms relaxed.
Game context: 初めての食材の説明を聞く. Recommended separate emotion overlay: EFX001; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch034"></a>

## CH034 — 小春・胸元で両手を合わせてお願い

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch034/`
- **用途:** 味見をお願いする / **連動FX:** `EFX010`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH034: 胸元で両手を合わせてお願い (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: Gently clasp both hands in front of chest with relaxed five fingers, elbows tucked, soft hopeful lean, cheerful request.
Game context: 味見をお願いする. Recommended separate emotion overlay: EFX010; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch035"></a>

## CH035 — 小春・頬の横で小さくピース

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch035/`
- **用途:** 完成した一杯の記念 / **連動FX:** `EFX009`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH035: 頬の横で小さくピース (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: One hand makes a clear V sign beside cheek without hiding the eyes, bright playful smile, anatomically correct fingers.
Game context: 完成した一杯の記念. Recommended separate emotion overlay: EFX009; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch036"></a>

## CH036 — 小春・唇の前で内緒のしーっ

- **優先度:** P1 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch036/`
- **用途:** こっそり隠し味を教える / **連動FX:** `EFX001`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH036: 唇の前で内緒のしーっ (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: Hold a single index finger lightly upright before closed lips, mischievous but gentle smile, natural elbow; not sensual.
Game context: こっそり隠し味を教える. Recommended separate emotion overlay: EFX001; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch037"></a>

## CH037 — 小春・頬に指をとんとん

- **優先度:** P1 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch037/`
- **用途:** 材料の相性を考える / **連動FX:** `EFX001`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH037: 頬に指をとんとん (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: One index finger taps cheek lightly in thought, the other arm relaxed; 2-3 keyframes for small finger movement.
Game context: 材料の相性を考える. Recommended separate emotion overlay: EFX001; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch038"></a>

## CH038 — 小春・両手を頬に添える感動

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch038/`
- **用途:** 新しいだしに感動 / **連動FX:** `EFX010`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH038: 両手を頬に添える感動 (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: Both palms held beside cheeks in delighted surprise about good food, fingers spread naturally, eyes sparkle.
Game context: 新しいだしに感動. Recommended separate emotion overlay: EFX010; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch039"></a>

## CH039 — 小春・くるっと振り向く

- **優先度:** P1 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch039/`
- **用途:** 探索先に向かう時 / **連動FX:** `EFX002`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH039: くるっと振り向く (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: Body angled 30 degrees away, head looks back over shoulder with open cheerful smile, bag and buns keep consistency; prepare turn keyframes.
Game context: 探索先に向かう時. Recommended separate emotion overlay: EFX002; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch040"></a>

## CH040 — 小春・小さな指ハート

- **優先度:** P1 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch040/`
- **用途:** 好きな料理を見つける / **連動FX:** `EFX010`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH040: 小さな指ハート (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: One thumb and index finger form a clear small heart near shoulder, friendly food-appreciation grin, keep natural anatomy.
Game context: 好きな料理を見つける. Recommended separate emotion overlay: EFX010; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch041"></a>

## CH041 — 小春・両手でラーメン鉢を見せる

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch041/`
- **用途:** 新作ラーメンのお披露目 / **連動FX:** `EFX009`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH041: 両手でラーメン鉢を見せる (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: Both hands safely hold and present an imaginary ramen bowl at waist-to-chest level, separate bowl prop layer, wrists and fingers natural.
Game context: 新作ラーメンのお披露目. Recommended separate emotion overlay: EFX009; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch042"></a>

## CH042 — 小春・じゃじゃーんと手を広げる

- **優先度:** P0 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch042/`
- **用途:** マップ・料理の案内 / **連動FX:** `EFX002`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH042: じゃじゃーんと手を広げる (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: One arm extends in enthusiastic presenting gesture with open palm, other arm bent joyfully; clear silhouette without covering UI.
Game context: マップ・料理の案内. Recommended separate emotion overlay: EFX002; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch043"></a>

## CH043 — 小春・胸元で小さくガッツポーズ

- **優先度:** P1 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch043/`
- **用途:** 失敗後の再挑戦 / **連動FX:** `EFX004`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH043: 胸元で小さくガッツポーズ (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: Two small clenched fists close to chest in excited determination, elbows tucked, upbeat lively energy, not aggressive.
Game context: 失敗後の再挑戦. Recommended separate emotion overlay: EFX004; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

<a id="ch044"></a>

## CH044 — 小春・手を口横に添えてひそひそ

- **優先度:** P1 / **状態:** 未制作 / **保存先:** `assets/characters/portraits/ch044/`
- **用途:** ライバルにこっそり助言 / **連動FX:** `EFX001`
- **形式:** PNG RGBA 2048x3072 full standing pose with optional separable motion keyframes

```text
Asset CH044: 手を口横に添えてひそひそ (playful gesture).

Create an original production-ready visual novel character asset for Koharu from the previously supplied ORIGINAL Koharu PSD. Character identity must remain exact: short pale silver / faint lilac bob with small side buns, little flower hair clip, soft pink-magenta irises, white short-sleeved blouse, large pink ribbon at collar, navy pleated skirt, cream jacket tied at waist, backpack strap and small pink octopus charm. Maintain her established high-quality soft pastel semi-painterly anime rendering: fine eyelashes, layered translucent iris gradients, smooth luminous skin shadows, detailed silver hair highlights and delicate restrained linework. Personality: cheerful, optimistic, slightly clumsy, playfully and knowingly cute. Her charming expressions must be wholesome, without suggestive pose, camera angle, body emphasis or costume changes.

FULL-BODY GESTURE: draw the same recognizable Koharu with natural arm/hand/head pose and fixed full-body height/camera/foot baseline as CH001. Provide transparent layered sprite, reference composite and optionally 2-4 distinct pose keys with anchors for rigging. Do not slap a face overlay from CH001 onto a rotated head unless deliberately re-registered.

Specific action: One hand cupped beside mouth sharing a cheerful secret, slight forward lean, clear hand anatomy and facial visibility.
Game context: ライバルにこっそり助言. Recommended separate emotion overlay: EFX001; do not paint the symbol directly into the portrait. The result should read at dialogue-scene scale and be emotionally recognizable even without any overlay.

Deliverable: transparent RGBA 2048x3072, registration/pivots and source layers, no environment, writing, watermark, unrelated props or new accessories. No anatomy glitches, no altered eye color or hairstyle; no seductive expressions. Review alongside CH001 for identity and proportion stability.
```

