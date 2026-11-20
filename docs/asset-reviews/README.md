# Asset review evidence index

Related: #141, #142, #119. Snapshot inspected on 2026-10-22 by Codex B.

## Main inventory

[CSV inventory](inventory-main-fd709b1.csv) covers every one of the **382** manifest IDs at main `fd709b186e99373a187b6660b79c3b23af4be924`. It describes tracked content at that commit, excluding other branches and untracked local files.

- Manifest declarations: 378 draft, 4 planned.
- Physical report: 354 records with at least one file; 28 missing; 629,054,959 bytes across asset records.
- Existing reporter classifies 354 draft, 28 missing, 0 ready. This is a file/release classification, not visual acceptance.
- All 72 NSC records remain draft; 70 declare `runtimeUse=true`. That flag does not establish actual renderer selection or user approval.
- Header inspection measured dimensions, bit depth and PNG color type for 222 PNG deliverables. Alpha-channel presence does not prove useful transparent pixels; alpha coverage remains uninspected.
- Declared SHA-256 is available for 75 records. NSC026 differs from its actual file. The reporter does not itself compare declared hashes; the separate CSV `hash_status` column exposes this discrepancy.
- Visual, geometry and actual runtime-reference tracing remain UNKNOWN/NOT_TRACED in the main CSV. No asset receives approval through this inventory.

`single_file_sha256` is the actual file hash when exactly one file was reported. `file_set_sha256` hashes UTF-8 `JSON.stringify(files)` from the existing reporter's sorted file records (`path`, `bytes`, `sha256`); it is not an image hash. Empty optional manifest fields are NOT_DECLARED, not assumed false or approved. Integration status means only that the manifest record exists at the pinned main commit.

To reproduce this CSV from the pinned commit, run the exporter from a clean checkout of that commit. It verifies the manifest and every reported deliverable against the commit's Git tree, refuses untracked/modified/missing local candidates, and writes only to stdout. It streams delivered file bytes to compute sizes and SHA-256 hashes without decoding pixels. PNG metadata inspection reads only the header:

```powershell
node tools/assets/export-review-inventory.mjs --root . --manifest data/assets/asset-manifest.json --source-commit fd709b186e99373a187b6660b79c3b23af4be924
```

Redirect stdout to a file outside the repository if a saved copy is needed. PNG header fields are inspected only when the manifest deliverable itself is a single `.png` file; files contained in directory deliverables remain `NOT_INSPECTED`.

The focused safety checks use Node's built-in test runner and need no dependency install:

```powershell
node --test tests/assets/export-review-inventory.test.mjs
```

Reproduce the physical report without changing source assets:

```powershell
node tools/assets/report-manifest.mjs --manifest data/assets/asset-manifest.json --root . --format json
```

The CSV enriches that report with manifest declarations, header-only PNG inspection and explicit unknown review states. No full image decode or new reporting implementation was added. Recheck this snapshot when assets, manifest or renderer registration change.

## Existing Pixi evidence

| Source-qualified candidate group | Evidence | State |
|---|---|---|
| BWL017 / BRO001 / NDL015, five comparison fixtures at 0cfb57b | [Comparison review](bwl017/comparison-0cfb57b/review.md) | REVIEW |
| BWL017 / BRO001 / NDL015, NSC016 at c64b170 (PR #134) | [Three-viewport review](bwl017/nsc016-c64b170/review.md) | REVIEW |

[Machine-readable capture evidence](capture-evidence.json) records eight existing screenshots, their source commits, pixel dimensions, byte counts and SHA-256 hashes. Images remain at their existing paths; none were copied, generated or recaptured.

Candidate names are scoped to their source commit because NSC012/013/015/016 have conflicting meanings between branches. Do not attach these screenshots to same-named main records without reconciling the identities. Main's NSC016 is BWL021/BRO002/NDL015, while PR #134's NSC016 is BWL017/BRO001/NDL015.

## Meaning of review states

UNKNOWN: evidence missing or not independently traced. REVIEW: an existing capture is linked, awaiting visual acceptance. NG: a specific visible defect has evidence. PASS: explicit user visual approval exists. No PASS is assigned here. License approval, visual approval and main integration are separate.

BWL001–010 rollout, missing assets, per-file inspection of directory deliverables, exact recipe fingerprints, full runtime traces, geometry decisions and user/rights acceptance remain open. This index does not complete #141 or #142.
