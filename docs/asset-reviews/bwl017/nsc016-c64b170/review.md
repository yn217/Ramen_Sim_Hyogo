# BWL017 NSC016 candidate at c64b170

Status: **REVIEW**. User approval: **NOT_RECORDED**. Related: #142, #141, #119.

Source: PR #134, `codex/nsc016-straight-diagonal-noodle-soup`, commit `c64b1705de5028a26314dd006addc60e54cdfaa1`. Qualified identity: `c64b170@NSC016`. Main's same ID names a different BWL021/BRO002 asset.

Tuple: BWL017 / `vessel.indigo_bowl`, surface main, BRO001, NDL015, straight-diagonal integrated noodle/soup candidate.

| Existing game capture | State |
|---|---|
| [1920×1080](https://github.com/yn217/Ramen_Sim_Hyogo/blob/c64b1705de5028a26314dd006addc60e54cdfaa1/docs/design-review/screenshots/noodle-composites/nsc016-1920x1080.png) | REVIEW |
| [1600×900](https://github.com/yn217/Ramen_Sim_Hyogo/blob/c64b1705de5028a26314dd006addc60e54cdfaa1/docs/design-review/screenshots/noodle-composites/nsc016-1600x900.png) | REVIEW |
| [1280×720](https://github.com/yn217/Ramen_Sim_Hyogo/blob/c64b1705de5028a26314dd006addc60e54cdfaa1/docs/design-review/screenshots/noodle-composites/nsc016-1280x720.png) | REVIEW |

The source [cooking-multi-surface-platter test](https://github.com/yn217/Ramen_Sim_Hyogo/blob/c64b1705de5028a26314dd006addc60e54cdfaa1/tests/e2e/cooking-multi-surface-platter.e2e.ts) creates a real cooking save from recipe example 0, selects the indigo bowl/BRO001/NDL015, clears all 12 topping slots, enters Free Cooking and checks the actual dish-canvas composite ID and loaded-assets marker before capture. It records all three viewports. PR #134 reports that focused browser case passing; this index did not rerun it.

Independent checks on 2026-10-22: all three Git blobs exist, are PNG files and match their named viewport dimensions. Actual byte counts and hashes are in [capture-evidence.json](../../capture-evidence.json). No new visual quality decision is assigned. Liquid outline/level, inner wall, front occlusion, noodle immersion/floating and contact remain pending.

These captures are **not a fully controlled visual comparison** against the five 0cfb57b fixtures: the NSC016 test explicitly removes toppings, while the comparison record describes a shared baseline recipe and the inspected v4 frame contains one scallion slot. Source commits and renderer registration also differ. Neither group's immutable source record includes a complete saved-recipe fingerprint or measured camera matrix. Do not infer a best candidate from cross-group image differences without resolving these conditions.

The ID conflict must be resolved by the asset/renderer owner before integration. No runtime switch, image approval, rights approval or main merge is performed by this record.
