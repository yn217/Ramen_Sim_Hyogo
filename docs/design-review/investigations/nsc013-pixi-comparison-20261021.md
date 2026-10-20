# NSC013 PixiJS comparison — 2026-10-21

## Scope and status

This is a review record, not an adoption decision. The screenshots below are real Vite/PixiJS browser captures at 1600×900. Vessel, viewport, camera, recipe, broth (`BRO001`), noodles (`NDL015`), toppings, and UI state were held constant. Only the development-only composite review fixture changed.

The normal resolver, manifest `runtimeUse`, release status, and production runtime were not switched. All draft candidates remain draft and rights-pending.

## Comparison captures

| Candidate | Capture |
|---|---|
| NSC013 v1 (NSC012 natural-v1 predecessor) | [Pixi capture](../screenshots/bwl017-review/comparison-NSC013V1-1600x900.png) |
| NSC013 v2 (`natural-bundle-v2`) | [Pixi capture](../screenshots/bwl017-review/comparison-NSC013V2-1600x900.png) |
| NSC013 v3 (`natural-bundle-v3-draft`) | [Pixi capture](../screenshots/bwl017-review/comparison-NSC013V3-1600x900.png) |
| NSC013 v4 (`natural-bundle-v4-draft`) | [Pixi capture](../screenshots/bwl017-review/comparison-NSC013V4-1600x900.png) |
| Existing adopted candidate NSC015 (`straight-center-v1`) | [Pixi capture](../screenshots/bwl017-review/comparison-NSC015-1600x900.png) |

## Numeric checks

These are geometry/asset checks; they do not decide whether the dish looks natural.

| Candidate | Canvas | Alpha bounds (threshold 8) | Alpha pixels / containment evidence |
|---|---:|---|---|
| v1 | 1254×1254 | `(43,314)–(1213,958)` | recorded from the source composite metadata |
| v2 | 1254×1254 | `(46,320)–(1211,953)` | 0.6225% of the BWL017 liquid-mask ellipse in the prior audit |
| v3 | 1254×1254 | source metadata has no finalized bounds | visual capture only; do not infer release geometry |
| v4 | 1254×1254 | `(43,314)–(1213,957)` | 585,252 alpha pixels; ellipse containment 0.8902% |
| NSC015 | 1254×1254 | `(44,315)–(1213,959)` | 584,432 alpha pixels; ellipse containment 0.8586% |

Shared geometry: BWL017 liquid mask center `(0.5, 0.52)`, radii `(0.35, 0.23)`, current broth surface scale `1.08`. The prior front-mask sensitivity check estimated NSC015 overlap at 1.0651% at scale 1.08; 1.10 would be 1.9838% and was not applied.

## Human visual review

| Candidate | Liquid position / vessel contact | Noodle immersion | Front-rim occlusion | Floating feel |
|---|---|---|---|---|
| v1 | Broth boundary is stable; bowl contact reads clean | Strands are broadly spread and readable | No new front-rim regression observed | Low-to-moderate; still reads as a laid surface |
| v2 | Boundary remains aligned; contact is acceptable | More organic than NSC015, but the bundle is loose and tangled | No material regression | Moderate; center mass can read slightly lifted |
| v3 | Boundary is preserved in the capture | More variation and overlaps, but the center becomes congested | No material regression | Moderate-to-high where the bundle loses a clear bed |
| v4 | Best visual continuity with the liquid boundary and bowl | Mostly parallel fine strands with gentle undulation and irregular spacing | No material regression observed | Lowest among the drafts; still requires approval |
| NSC015 | Current runtime baseline; clean contact | Very even, horizontal, mechanically gridded | Known baseline | Low physical floating, but high “procedural” feel |

Recommendation for review only: **NSC013 v4 is the strongest visual candidate**. Keep NSC015 as the runtime baseline until the user explicitly approves v4, rights, and manifest/runtime changes.

## Adjustment history and causes of repetition

- `f5f808b` moved the free-cooking preview toward the compact natural bundle, while also changing the asset-manifest/resolver/test references. This is the point where visual review and runtime wiring became coupled.
- `76e176c` added v3 as a new draft after v2; the intent was to add natural variation, but the resulting center became denser. This is a visual iteration, not a production approval.
- `fcf216e` added v4 as an imagegen edit of v3, explicitly preserving canvas, camera, broth boundary, and transparency while refining only the noodle arrangement. The corresponding v4 review hook and screenshot were added for isolated comparison.
- The repeated back-and-forth came from optimizing two different goals at once: reducing the mechanical parallel pattern of NSC015 while preserving the fixed liquid boundary and vessel contact. The safe path is to keep the vessel/camera/mask fixed and iterate only the noodle bundle, then review it in the actual Pixi scene before any runtime wiring.

## Approval required before adoption

The following are intentionally **not** performed:

1. switching the normal runtime from NSC015;
2. changing manifest `runtimeUse` or release status;
3. merging the related adoption PR;
4. marking NSC013 v4 approved or release-allowed.

User approval is needed for the v4 visual candidate itself, followed separately by rights confirmation and the exact runtime/manifest/PR integration plan. Independent work may continue on unrelated save/inventory validation; no new soup/noodle type is introduced here.
