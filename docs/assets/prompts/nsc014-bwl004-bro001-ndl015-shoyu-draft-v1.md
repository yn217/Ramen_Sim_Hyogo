# NSC014 BWL004 noodle+soup composite draft v1

- Asset ID: `NSC014`
- Vessel: `BWL004` / `vessel.french_soup_plate`
- Soup: `BRO001` shoyu
- Noodle: `NDL015` thin noodle
- Status: draft, runtime disabled, release disabled
- Source hero: [`bwl004-shallow-plate-shoyu-hero-master-draft-v1.png`](../../design-review/food-heroes/bwl004-shallow-plate-shoyu-hero-master-draft-v1.png)
- Output: [`nsc014-bwl004-bro001-ndl015-shoyu-draft-v1.png`](../../../assets/food/noodle-soup-composites/nsc014-bwl004-bro001-ndl015-shoyu-draft-v1.png)
- Generation: built-in `image_gen`; seed unavailable

## Prompt

```text
Use case: background-extraction
Asset type: draft game asset, BWL004 noodle+soup composite only
Input images: Image 1 is the BWL004 shoyu hero master showing the intended liquid boundary, noodle placement, lighting, and camera. Image 2 is the exact empty BWL004 plate silhouette and inner well.
Primary request: create a clean transparent RGBA cutout containing ONLY the integrated amber shoyu broth surface and naturally irregular thin noodles that belong inside the BWL004 shallow plate. The broth and noodles must be one continuous image with contact and submersion cues, following the exact shallow wide inner ellipse from the references. Exclude every topping and all ceramic: no chashu, egg, scallion, menma, nori, rim, outer plate, table, parchment, or shadows outside the liquid surface.
Composition/framing: retain the reference canvas and oblique camera; align the liquid boundary to the BWL004 inner well, with transparent pixels outside it. The liquid should have a clean but organic boundary, subtle oil glints, and irregular noodle strands rather than a combed pattern.
Constraints: transparent background is required. This is a draft noodle+soup composite for later Pixi layering, not a finished screenshot. Do not redraw or alter the BWL004 rim because the vessel base/front layers are separate. No text, watermark, logo, chopsticks, or toppings.
Avoid: separate noodle and soup images, perfectly parallel noodles, floating ingredients, circular top-down soup, altered camera, ceramic fragments, opaque background.
```

## Required review

Do not add NSC014 to runtime resolution or mark it approved until its alpha bounds, liquid boundary, BWL004 placement mask, vessel front occlusion, and real browser rendering have been reviewed.
