# BWL017 alignment audit — 2026-10-20

## Scope

- Issue context: #99, #130, #131
- Vessel: `vessel.indigo_bowl` / `BWL017`
- Broth: `BRO001`
- Noodles: `NDL015`
- Runtime composite: `NSC015`
- Review-only alternative: `NSC013-v4-draft`
- Branch: `codex/cmp012-natural-noodle-bundle`
- Commit at capture: `fcf216e3fa80ccf8e06de29a25ecbcc2533b99a0`
- Browser viewport: 1600×900

## Runtime evidence

The production preview was entered through the visible Free Cooking button. The real browser reported:

```text
data-noodle-soup-composite-asset = NSC015
data-dish-assets-loaded        = true
data-vessel-occlusion-source   = registered-mask-asset
```

The screenshot was captured at:

`C:/Users/yuuna/AppData/Local/Temp/ramen-audit-20261020-1600x900.png`

This file is local runtime evidence for this audit and is not a committed game asset.

## Geometry facts

- BWL017 liquid surface is the fallback `liquidSurfaceMask`: center `(0.5, 0.52)`, radii `(0.35, 0.23)`.
- The runtime expands the broth target by `BROTH_SURFACE_SCALE = 1.08`.
- NSC015 is a 1254×1254 transparent image with alpha bounds `(44, 315)–(1214, 960)` at threshold 8.
- NSC015 is fitted by its alpha bounds to the broth target; the runtime does not use a separate semantic geometry mask for this tuple.
- The front vessel layer is registered as `BWL018` and is rendered after the food layer.

## Alpha containment check

The NSC015 alpha pixels were mapped from its measured alpha bounds into a unit ellipse and checked at alpha threshold 8.

| Asset | Alpha pixels | Outside fitted ellipse | Outside ratio |
|---|---:|---:|---:|
| NSC015 | 584,432 | 5,018 | 0.8586% |
| NSC013 v4 draft | 585,252 | 5,211 | 0.8902% |
| NSC013 v2 | 579,715 | 3,611 | 0.6225% |

This is an image-containment diagnostic, not an approval decision. It does not prove natural contact between noodles and broth or correctness of the vessel rim geometry.

## Visual finding

The real screenshot shows the food inside the bowl and the near rim occludes the lower edge. The remaining visible quality issue is that NSC015's central noodles are highly regular, straight, and parallel. The current evidence does not support changing Pixi draw order or returning to separate soup/noodle runtime layers.

## Decision

- Keep the required draw order: `vessel_back → noodle_soup_composite → toppings → vessel_front`.
- Do not generate another soup/noodle image from this audit alone.
- Do not promote NSC013 v4 or mark any draft approved.
- Next diagnostic should compare the BWL017 opening contour and BWL018 foreground mask against the rendered screenshot in the same coordinate system, then inspect noodle-to-liquid contact separately.

## Snapshot refresh — 2026-10-20

- Current branch HEAD: `d6d06b369495259764a77506f1829179bd49b5a1`
- `origin/main`: `ea345657448a241c1b4489e32aa5e2e0c72053f8`
- Current representative tuple and resolver result are unchanged: `BWL017 × BRO001 × NDL015 → NSC015`.
- `npm run assets:check`: passed; 326 manifest entries, no findings.
- `npm run typecheck`: passed.
- No runtime source, asset file, or manifest change was made in this refresh.

The available browser evidence is a runtime screenshot from the production preview, not a generated mockup. A same-condition Before/After pair is not yet available because no placement parameter was changed after the audit. Therefore the visual acceptance gate remains open.

## Foreground-mask overlap check

Using the registered BWL018 quadratic path, NSC015 alpha pixels were projected through the current BWL017 broth target into the vessel canvas. The fraction mapped into the near-rim mask was:

| Broth surface scale | Alpha pixels mapped into BWL018 near-rim region |
|---:|---:|
| 1.00 | 0.0000% |
| 1.08 (current) | 1.0651% |
| 1.10 (sensitivity only; not applied) | 1.9838% |

This sensitivity check is not a proposed tuning change. It shows that changing the liquid scale alone does not establish reliable front-rim occlusion; the vessel opening and foreground path must be compared in the same rendered coordinate system. No runtime parameter was changed for this check.

## Tuple duplication audit

The repository currently contains six PNG candidates for the same `BWL017 × BRO001 × NDL015` tuple:

- `NSC001`
- `NSC012`
- `NSC013` v2
- `NSC013` v3 draft
- `NSC013` v4 draft
- `NSC015`

The normal resolver selects `NSC015`. The manifest still reports `runtimeUse: true` for the older `NSC001` and `NSC012` entries as well. This is a catalog/runtime discrepancy, not evidence that all three are rendered. It must be resolved by an explicit history classification; no old asset was deleted or reclassified during this audit.

## Existing-candidate visual comparison — review only

The six existing candidates were inspected as transparent source images, without changing the resolver or manifest. The qualitative result is:

| Candidate | Visible noodle character | Review finding |
|---|---|---|
| `NSC001` | Broad, mostly parallel sweeping strands | More organic than `NSC015`, but still reads as a deliberately arranged sheet |
| `NSC012` | Dense irregular crossings | Natural variation is present, but the bundle is visually crowded and lacks a clear center flow |
| `NSC013` v2 | Looser tangled bundle | Organic direction is improved, but several crossings look noisy at game scale |
| `NSC013` v3 draft | Dense irregular bundle | Stronger variation, but the center becomes visually congested |
| `NSC013` v4 draft | Broad, gently curved bundle with spacing variation | Best visual match to the reference direction among the inspected candidates; still draft only |
| `NSC015` | Straight, evenly spaced horizontal strands | Current runtime candidate; the mechanical parallel arrangement remains visibly unnatural |

This is a visual comparison, not an approval or a runtime recommendation. No candidate has been promoted, and no candidate has been deleted. The result identifies the remaining issue as primarily asset appearance rather than evidence that the Pixi draw order is wrong. A final decision still requires the selected candidate to be fitted into BWL017 and checked in the real browser scene.

## Alpha-bound comparison — threshold 8

Both candidates use the same 1254×1254 canvas and have nearly identical measured alpha extents:

| Candidate | Alpha pixels | Bounds `(left, top)–(right, bottom)` |
|---|---:|---|
| `NSC015` | 584,432 | `(44, 315)–(1213, 959)` |
| `NSC013-v4-draft` | 585,252 | `(43, 314)–(1213, 957)` |

## Same-condition browser visual comparison

The following two 1600×900 browser captures were compared side by side:

- Current runtime `NSC015`: `C:/Users/yuuna/AppData/Local/Temp/ramen-audit-20261020-1600x900.png`
- Development-only `NSC013-v4-draft`: `docs/design-review/screenshots/bwl017-review/bwl017-nsc013-v4-1600x900.png`

The bowl, background, UI, viewport, liquid placement, and topping state are visually the same. The material difference is the noodle geometry: `NSC015` produces evenly spaced horizontal strands, while `NSC013-v4-draft` produces a curved bundle with spacing variation. The v4 capture therefore improves the specific “mechanically aligned noodles” issue without evidence of a placement or occlusion regression. This remains a review result only; the v4 asset is not promoted to runtime.

This does not prove visual quality, but it rules out a gross canvas-size or transparent-margin mismatch as the primary explanation for the regular-noodle impression. The remaining distinction is the authored noodle geometry and its interaction with the same fitted liquid surface.
