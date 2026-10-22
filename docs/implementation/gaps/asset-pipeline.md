# ASSET03 — アセット制作・変換・検証ツール（P0）

**責務:** 既存235件の素材台帳、感情EFX24件、料理CFX24件を、それぞれ正しい形式でゲームに渡す。制作予定の絵や音が完成済みであると誤って扱わない。素材ファイルのマスタとランタイムの縮小・圧縮派生物を分離する。

## 入力と派生物

- 入力: `data/assets/asset-manifest.json`、`data/assets/expression-effects-manifest.json`、`data/effects/ramen-cooking-effects.json`、実際のPNG/SVG/音源・フレーム連番・アトラスメタデータ。
- 立ち絵/背景: 透過や解像度・カラープロファイルをチェックして縮小/圧縮派生物を生成（原画は保持）。
- EFX: `frame_000.png`〜N-1を同一キャンバス・同一anchorで読み、sprite atlas + frame metadata + static reducedMotion poseを生成。
- 調理差分: 食材ID×技法ID×状態の`before`/`after`と画像/マスク参照を照合。
- 器/マップ: 2Dマスクとレンダリング対象の座標系を共有する。兵庫型地域の選択マスクはイラストではなく検証可能なベクター情報。
- 音源: ランタイム向けエンコードを作成、長さ/ループ/チャンネル数/ライセンス属性のメタデータを検証。

## コマンドライン仕様案

```text
asset-tool validate --manifest data/assets/asset-manifest.json
asset-tool build --target web --out build/assets/
asset-tool report --format json --out build/asset-report.json
```

Current Node CLI entry points are `npm run assets:check` for the read-only prototype audit, `npm run assets:report` for a stable JSON report with per-file SHA-256 and byte counts, and `npm run assets:release-check` for a hard release gate. The report prints to stdout by default; `--out <relative-path>` writes an explicitly requested report inside the repository and refuses to overwrite the manifest or any delivered source file. The release command fails unless every asset is approved/integrated, physically present, explicitly allowed by `releaseAllowed: true`, not declared as a placeholder, free of audit findings, and has no non-approved declared license status. It does not generate or modify source assets.

The lower-level `tools/assets-pipeline/asset-pipeline.mjs` can be run directly with Node for geometry-tuple, manifest SHA-256/byte-count, and PNG-header checks. Add `--headers-only` to skip PNG pixel decoding and alpha-occupancy statistics while retaining file hashing, dimensions, duplicate-tuple checks, and manifest-integrity checks. Omit it when alpha statistics are needed. JSON is written to stdout unless `--out-dir <repository-relative-directory>` is supplied; findings with severity `error` return exit code 1. This direct entry point remains separate from the npm scripts while `package.json` is being changed by the BUILD01 work.

For `.ogg`/`.opus` files the report streams file bytes for hashing and inspects Ogg pages for Vorbis/Opus codec, channels, sample rate and duration. Malformed, unsupported or uninspected Ogg files are errors. This is structural metadata inspection. CRC integrity, audible quality, loop points, loudness and rights are outside its scope, as are decoding and transcoding.

Ogg files containing multiple logical streams are valid container layouts, but this inspector does not parse their chaining/multiplexing. They are reported as `unsupported` (not `invalid`) and still block the asset pipeline/release gate.

Ogg files containing multiple logical streams are valid container layouts, but this inspector does not parse their chaining/multiplexing. They are reported as `unsupported` (not `invalid`) and still block the asset pipeline/release gate.

Opus duration assumes a zero-origin PCM timeline: `(end granule - pre-skip) / 48000`, per [RFC 7845 §4.3](https://www.rfc-editor.org/rfc/rfc7845.html#section-4.3). If no end-of-stream granule is present, the report uses the greatest observed granule and does not establish stream completeness. A duration granule below pre-skip is rejected. Cropped or joined-live Opus streams with a nonzero initial PCM position are not duration-validated: the inspector does not parse audio packet timings to infer that origin. `inspected` establishes metadata extraction, not full bitstream validity or sample-accurate duration for those streams.

`npm run effects:build -- --effect EFX001` builds one EFX (or all EFX entries when `--effect` is omitted) from contiguous `frame_000.png`…`frame_NNN.png` RGBA masters into `build/effects/<EFX-ID>/`. It writes a fixed-order master atlas, a premultiplied-alpha resized runtime atlas, a reduced-motion PNG, and JSON frame/hash metadata. The output location is restricted to `build/`; source frames remain untouched. The static pose currently uses maximum alpha coverage as a deterministic *unreviewed heuristic* and must receive visual review before use. This command does not change asset-manifest status or release eligibility. Missing frames, gaps, invalid PNGs, and dimension mismatch fail the build.

`npm run assets:event-plan -- --scene <sceneId>` emits the scene-specific event-art packet from the canonical `data/assets/event-art-plans.prototype.json#<sceneId>` entry. The packet carries separate SHA-256 values for the exact trimmed UTF-8 prompt (`promptSha256`) and its revisioned source tuple (`promptSourceSha256`: eventId, sceneId, promptRevision, productionPrompt). Validation rejects a stale source pointer instead of silently treating a generic prompt as the selected scene. This is a provenance/preflight packet only: it does not invoke an image generator or approve an asset, and generation remains blocked until explicit scene/rights/asset/backend gates are satisfied.

`npm run assets:links-check` verifies cross-file game-asset contracts: every ingredient/technique/prepared-state visual refers to a canonical asset; a prepared state matches its technique's allowed ingredient, result state and visual ID; footprint alpha masks and source-image paths are valid; vessel ellipses and visual IDs are well-formed; and all five region bindings resolve to selectable path groups in MAP002. Missing front-rim occlusion assignments are warnings because the current vessel geometry is explicitly prototype-only. It is a read-only validator and does not change asset status.

The repository currently has draft PNGs whose dimensions disagree with their manifest declarations (including BWL001 and CH001). The read-only pipeline correctly reports these as errors; the asset-pipeline contract test pins this known state and ensures these findings are not silently treated as a clean/release-ready audit. Correct the source/deliverable contract in a separately reviewed asset change; do not suppress the check.

未制作plannedは自動生成したplaceholderの参照にフォールバックできるが、`approved`や`integrated`扱いに昇格させない。レポートは素材ID別に missing / draft / ready / invalid / placeholder を区別。違反（重複ID、ファイル欠落、フレーム数不一致、非透明素材に誤alpha指定）はビルド構成でエラー/警告を使い分ける。

## Codex向け設計制限

- ソース画像の上書き禁止、マスタは不可逆変換の入力専用。実際の元PSD等の権利/ソースライセンスが不明なら配布物から除外する。
- EFXとCFXを全て画像アセットだと誤解しない（多くのCFXは純粋なプログラム補間・シェーダー）。
- 構成ファイルとテストデータから疑似画像(単色・線画)を生成することは可能だが、ゲーム本体の欠損素材を黙って完成画像扱いしない。
- 生成物の差分が安定しない場合はhash+入力ソート順を固定。ランダムアトラス詰めは禁止。
- 既存のキャラ立ち絵元素材の商用/改変利用と配布可否を別記録し、配布対象に含める前に承認する。

## 受入条件

- [ ] 同じ入力で同じファイル名・フレーム・ハッシュの派生物を作る。
- [ ] 欠落/重複/参照切れ/バージョン違いをレポートし、想定外をCI失敗にできる。
- [ ] EFXループ先頭のジャンプ・半透明縁の白フリンジ・フレーム位置揺れを検出/目視検収へ誘導。
- [ ] ロースト後の食材差分、器のマスク、マップ地域の当たり判定を欠損なく照合。
- [ ] plannedの仮素材でプロトタイプ動作するが、リリースビルドではapproved以上のみ許可。
- [ ] タブレット/PC表示向けの容量・読み込み時間のレポートを生成する。
