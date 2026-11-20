# BWL017 comparison fixtures at 0cfb57b

Status: **REVIEW**. User approval: **NOT_RECORDED**. Related: #142, #141, #119, #131.

Source: PR #118, `codex/cmp012-natural-noodle-bundle`, pinned commit `0cfb57b41f8d9e7e2c5b66162ee09cb5d6a96752`. These are branch-specific identities, not main's NSC012/013/015 records.

Vessel: BWL017 / `vessel.indigo_bowl`; surface: main; broth: BRO001; noodles: NDL015. The [original comparison record](https://github.com/yn217/Ramen_Sim_Hyogo/blob/0cfb57b41f8d9e7e2c5b66162ee09cb5d6a96752/docs/design-review/investigations/nsc013-pixi-comparison-20261021.md) reports constant vessel, viewport, recipe, toppings and camera, changing only the dev-only review composite.

| Qualified fixture | Underlying candidate | Existing game capture | State |
|---|---|---|---|
| NSC013V1 | NSC012 natural-v1 predecessor | [1600×900](https://github.com/yn217/Ramen_Sim_Hyogo/blob/0cfb57b41f8d9e7e2c5b66162ee09cb5d6a96752/docs/design-review/screenshots/bwl017-review/comparison-NSC013V1-1600x900.png) | REVIEW |
| NSC013V2 | NSC013 natural-bundle-v2 | [1600×900](https://github.com/yn217/Ramen_Sim_Hyogo/blob/0cfb57b41f8d9e7e2c5b66162ee09cb5d6a96752/docs/design-review/screenshots/bwl017-review/comparison-NSC013V2-1600x900.png) | REVIEW |
| NSC013V3 | NSC013 natural-bundle-v3-draft | [1600×900](https://github.com/yn217/Ramen_Sim_Hyogo/blob/0cfb57b41f8d9e7e2c5b66162ee09cb5d6a96752/docs/design-review/screenshots/bwl017-review/comparison-NSC013V3-1600x900.png) | REVIEW |
| NSC013V4 | NSC013 natural-bundle-v4-draft | [1600×900](https://github.com/yn217/Ramen_Sim_Hyogo/blob/0cfb57b41f8d9e7e2c5b66162ee09cb5d6a96752/docs/design-review/screenshots/bwl017-review/comparison-NSC013V4-1600x900.png) | REVIEW |
| NSC015 | NSC015 straight-center-v1 | [1600×900](https://github.com/yn217/Ramen_Sim_Hyogo/blob/0cfb57b41f8d9e7e2c5b66162ee09cb5d6a96752/docs/design-review/screenshots/bwl017-review/comparison-NSC015-1600x900.png) | REVIEW |

The first four fixtures are selected through `reviewComposite` URL values in the development-only React entry and passed as `reviewCompositeAssetId` to the real PlatingCanvas. The source [resolver](https://github.com/yn217/Ramen_Sim_Hyogo/blob/0cfb57b41f8d9e7e2c5b66162ee09cb5d6a96752/src/ui/cooking/plating-asset-resolver.ts) maps those fixture names to PNG assets. The [existing browser tests](https://github.com/yn217/Ramen_Sim_Hyogo/blob/0cfb57b41f8d9e7e2c5b66162ee09cb5d6a96752/tests/e2e/bwl017-review.e2e.ts) assert the composite ID and dish asset readiness for NSC013 and v4. The exact five-capture automation script is not preserved there; the comparison record supplies that provenance. No browser tests were rerun for this index.

Independent checks on 2026-10-22: all five Git blobs exist, are PNG files and measure 1600×900; hashes and byte counts are in [capture-evidence.json](../../capture-evidence.json). Codex B inspected the v4 frame and confirmed it contains the game UI and complete bowl. That establishes framing, not liquid contact, immersion, occlusion, topping contact or user acceptance. Other four frames have not received a new visual inspection here.

## Registration discrepancy to resolve

The source v4 PNG measures **1254×1254**, confirmed from its Git blob header. The comparison document reports alpha bounds `(43,314)–(1213,957)` against 1254. The resolver's NSC013V4 fixture uses `44/1280, 315/1280, 1214/1280, 960/1280`. These registrations differ; the renderer owner must explain or reconcile them before reusing the document's numeric containment results as the screenshot's geometry evidence. This is a provenance discrepancy, not an automatic visual NG finding.

No exact saved-recipe fingerprint or camera transform was captured in the reused record. Its prose reports mask center (0.5, 0.52), radii (0.35, 0.23), surface scale 1.08. Those values were not freshly measured in a running browser. The original author's v4 preference is a recommendation awaiting the user, not approval. Keep all liquid level, far wall, near-rim, noodle immersion/floating and topping-contact decisions pending.
