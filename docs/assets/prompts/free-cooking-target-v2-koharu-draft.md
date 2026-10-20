# Free Cooking target v2 — Koharu draft

## Status

- Asset ID: `MOCK-FREE-COOKING-V2-KOHA-001`
- Type: design mockup / reference only
- Status: draft, not approved for runtime
- Rights: Koharu source asset is already present in the project; generated composition remains subject to project review and distribution-rights confirmation.
- Generated with: built-in `image_gen` tool
- Seed: unavailable in built-in mode
- Output: 1672×941 PNG
- Runtime use: none; do not use the complete mockup as a game background

## Prompt

```text
Use case: ui-mockup
Asset type: high-fidelity target mockup for a Japanese PC browser ramen creation game, reference-only design document
Input images: Image 1 is the formal Koharu character reference; preserve her white-lavender twin-bun hair, pink eyes, school uniform, navy skirt, cream cardigan tied at the waist, and small pink octopus bag charm.
Scene/backdrop: warm Hyogo seaside ramen shop kitchen at sunset, subtle wood and washi textures, restrained background detail so the interface remains readable.
Subject: a polished Free Cooking screen centered on one appetizing ramen bowl with a dark lacquer vessel, natural loose noodles integrated into the soup, glossy chashu, half-boiled egg, scallions, menma, and nori. Koharu appears as a smaller full-body assistant on the left, cheerful and encouraging.
Style/medium: commercial Japanese anime game UI mockup, coherent hand-painted fantasy UI, wood/brass/cream-paper palette, crisp readable panels and controls, production-quality composition.
Composition/framing: 16:9 1920x1080. Left column for ingredient categories and ingredient cards; center is the largest area for the ramen and clear drag/drop placement zones; right column is a compact evaluation panel with four attributes and readable progress bars; top has a clear cooking-step navigation; bottom has undo, reset, taste, save controls. Strong visual hierarchy: ramen first, action second, metrics third.
Lighting/mood: warm golden rim light, appetizing steam and specular highlights on broth, soft shadows, celebratory but uncluttered.
Color palette: deep indigo, warm amber, cream paper, muted vermilion accents, brass highlights.
Materials/textures: lacquered bowl, glossy broth, translucent egg yolk, irregular handmade noodles, brushed brass frames, lightly fibrous washi panels.
Text (verbatim): Use short Japanese UI labels only where legible: 「自由制作」「食材を選ぶ」「味の評価」「レシピ」「調理」「盛り付け」「試食する」「保存」. Do not add logos or watermarks.
Constraints: This is a visual target only, not a game screenshot. Preserve Koharu's identity and outfit from the reference. Keep all UI areas as separate-looking panels so they can be implemented in DOM/CSS/PixiJS; do not use the image itself as a background in the game. Make the ramen look delicious and the noodles naturally irregular, not evenly combed.
Avoid: generic character, different outfit, photorealism, flat wireframe, excessive text, illegible microcopy, duplicated Koharu, perfectly parallel noodle lines, separate floating soup/noodle layers, watermark, logo, fake screenshot chrome.
```

## Implementation reading

The mockup suggests a stronger visual hierarchy and panel density, but it does not authorize replacing the existing UI. If adopted, implement the layout in DOM/CSS/PixiJS using asset IDs, preserve the integrated noodle+soup image rule, and continue to use independent topping assets.
