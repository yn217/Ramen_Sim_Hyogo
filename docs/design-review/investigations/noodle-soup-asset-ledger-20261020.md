# Noodle/soup composite asset ledger — 2026-10-20

This is an inventory snapshot for Issue #119. It separates files present on disk, manifest registration, normal resolver references, development-only review references, and approval status. It is not an approval list.

## Scope and source

- Repository: `yn217/Ramen_Sim_Hyogo`
- Branch: `codex/cmp012-natural-noodle-bundle`
- Snapshot commit: `8d2a2dc3d255bc1ad0e373dd546badff19d84d92`
- File inventory: `assets/food/noodle-soup-composites/`
- Catalog: `data/assets/asset-manifest.json`
- Resolver: `src/ui/cooking/plating-asset-resolver.ts`
- Related issues: #99, #112, #119, #130, #131

## Counts

| Measure | Count | Interpretation |
|---|---:|---|
| Composite PNG files on disk | 22 | Includes revisions and drafts |
| Composite JSON metadata files | 22 | One metadata file per present PNG in this snapshot |
| `NSC*` manifest entries | 15 | Registered catalog entries |
| Manifest entries with `runtimeUse: true` | 13 | Catalog flag; not equivalent to current resolver selection |
| Manifest entries with `releaseAllowed: true` | 0 | No composite is approved for distribution |
| Normal resolver composite IDs | 12 | `NSC002`–`NSC011`, `NSC015`; exact tuple lookup |
| Development-only resolver IDs | 2 | `NSC014`, `NSC013-v4-draft`; explicit review hooks |
| Matching review/audit screenshot files found | 15 | Evidence files; not all are independent visual approvals |

## Current representative tuple

`vessel.indigo_bowl × BRO001 × NDL015` currently has six PNG candidates:

1. `NSC001` — `nsc001-bwl017-bro001-ndl015-v2.png`
2. `NSC012` — `nsc012-bwl017-bro001-ndl015-natural-v1.png`
3. `NSC013` v2 — `nsc013-bwl017-bro001-ndl015-natural-bundle-v2.png`
4. `NSC013` v3 draft — `nsc013-bwl017-bro001-ndl015-natural-bundle-v3-draft.png`
5. `NSC013` v4 draft — `nsc013-bwl017-bro001-ndl015-natural-bundle-v4-draft.png`
6. `NSC015` — `nsc015-bwl017-bro001-ndl015-straight-center-v1.png`

The normal resolver selects `NSC015`. The manifest still reports older `NSC001` and `NSC012` as `runtimeUse: true`, so the catalog flag needs an explicit history/current classification before it can be used for usage counts.

## Registration discrepancy

The following PNGs are present on disk but were not matched by an `NSC*` manifest entry in this snapshot:

- `nsc014-bwl004-bro001-ndl015-shoyu-draft-v1.png`
- `nsc014-bwl004-bro001-ndl015-shoyu-draft-v2.png`

The resolver exposes `NSC014` only through the development review hook. This must be reconciled with the manifest before considering the catalog complete.

## Approval and verification status

- All counted composite manifest entries are `draft`.
- No counted entry has `releaseAllowed: true`.
- The representative runtime screenshot verified the `NSC015` path and registered BWL018 occlusion source in a real browser.
- The screenshot verifies runtime loading and scene composition; it does not constitute user visual approval.
- No old candidate was deleted, promoted, or reclassified during this audit.

## Required follow-up

1. Decide whether `NSC001` and `NSC012` are historical candidates or still supported runtime combinations; update `runtimeUse` only after that decision.
2. Register or explicitly classify the two `NSC014` revisions without deleting them.
3. Keep draft and rights-pending status until visual review and distribution rights are separately approved.
4. Reconcile the ledger with the parent/child PR structure before merging any asset PR.

## Snapshot refresh — 2026-10-20

The inventory was rechecked at `d6d06b369495259764a77506f1829179bd49b5a1`. The counts and discrepancies above remain applicable. No candidate was deleted, renamed, promoted, or connected to runtime during this refresh. The 72-entry dirty worktree was left untouched; those entries are not part of this ledger snapshot.
