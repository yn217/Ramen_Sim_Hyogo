import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildAssetReport, writeAssetReport } from "../../tools/assets/report-manifest.mjs";
import { inspectAssetFiles } from "../../tools/assets-pipeline/asset-pipeline.mjs";

const temporaryRoots: string[] = [];
async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "asset-report-"));
  temporaryRoots.push(root);
  await mkdir(path.join(root, "assets", "batch"), { recursive: true });
  await writeFile(path.join(root, "assets", "small.bin"), Buffer.from([1, 2, 3]));
  await writeFile(path.join(root, "assets", "batch", "b.bin"), "second");
  await writeFile(path.join(root, "assets", "batch", "a.bin"), "first");
  const manifestPath = path.join(root, "manifest.json");
  await writeFile(manifestPath, JSON.stringify({
    statusDefinitions: ["planned", "draft", "review", "approved", "integrated"],
    assets: [
      { id: "Z-MISSING", status: "draft", deliverable: "assets/missing.png" },
      { id: "C-DIRECTORY", status: "draft", deliverable: "assets/batch/" },
      { id: "B-PLACEHOLDER", status: "planned", deliverable: "assets/small.bin", placeholder: true },
      { id: "A-READY", status: "approved", deliverable: "assets/small.bin", releaseAllowed: true, licenseStatus: "approved" },
    ],
  }));
  return { root, manifestPath };
}

function oggPage({ granule, sequence, packet, serial = 1, flags = 0 }: { granule: number; sequence: number; packet: Buffer; serial?: number; flags?: number }) {
  const header = Buffer.alloc(28);
  header.write("OggS", 0, "ascii");
  header[4] = 0;
  header[5] = flags;
  header.writeBigUInt64LE(BigInt(granule), 6);
  header.writeUInt32LE(serial, 14);
  header.writeUInt32LE(sequence, 18);
  header[26] = 1;
  header[27] = packet.length;
  return Buffer.concat([header, packet]);
}
afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("ASSET03 deterministic report", () => {
  it("sorts assets and files, hashes bytes, classifies state, and leaves sources intact", async () => {
    const { root, manifestPath } = await fixture();
    const sourceBefore = await readFile(path.join(root, "assets", "small.bin"));
    const first = await buildAssetReport({ manifestPath, repositoryRoot: root });
    const second = await buildAssetReport({ manifestPath, repositoryRoot: root });

    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(first.assets.map((asset) => [asset.id, asset.category])).toEqual([
      ["A-READY", "ready"],
      ["B-PLACEHOLDER", "placeholder"],
      ["C-DIRECTORY", "draft"],
      ["Z-MISSING", "missing"],
    ]);
    expect(first.assets[0]).toMatchObject({ declaredLicenseStatus: "approved", declaredReleaseAllowed: true });
    expect(first.assets[0]?.files).toEqual([{
      path: "assets/small.bin",
      bytes: 3,
      sha256: createHash("sha256").update(Buffer.from([1, 2, 3])).digest("hex"),
    }]);
    expect(first.assets[2]?.files.map((file) => file.path)).toEqual(["assets/batch/a.bin", "assets/batch/b.bin"]);
    expect(first.summary).toMatchObject({ total: 4, ready: 1, draft: 1, missing: 1, placeholder: 1, invalid: 0, bytes: 17 });
    expect(await readFile(path.join(root, "assets", "small.bin"))).toEqual(sourceBefore);
  });

  it("reports Ogg codec, channels, sample rate and duration from headers without decoding", async () => {
    const { root, manifestPath } = await fixture();
    const audioPath = path.join(root, "assets", "sample.ogg");
    const identification = Buffer.alloc(30);
    identification[0] = 1;
    identification.write("vorbis", 1, "ascii");
    identification.writeUInt32LE(0, 7);
    identification[11] = 2;
    identification.writeUInt32LE(48000, 12);
    const validStream = Buffer.concat([
      oggPage({ granule: 0, sequence: 0, packet: identification }),
      oggPage({ granule: 96000, sequence: 1, packet: Buffer.from([0]) }),
    ]);
    await writeFile(audioPath, validStream);
    const gapPath = path.join(root, "assets", "sequence-gap.ogg");
    await writeFile(gapPath, Buffer.concat([
      oggPage({ granule: 0, sequence: 0, packet: identification }),
      oggPage({ granule: 96000, sequence: 2, packet: Buffer.from([0]) }),
    ]));
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.assets.push({ id: "AUDIO-TEST", status: "draft", deliverable: "assets/sample.ogg" });
    manifest.assets.push({ id: "AUDIO-GAP", status: "draft", deliverable: "assets/sequence-gap.ogg" });
    await writeFile(manifestPath, JSON.stringify(manifest));

    const report = await buildAssetReport({ manifestPath, repositoryRoot: root });
    const audio = report.assets.find((asset) => asset.id === "AUDIO-TEST")?.files[0]?.audio;
    expect(audio).toEqual({
      status: "inspected",
      container: "ogg",
      codec: "vorbis",
      channelCount: 2,
      sampleRateHz: 48000,
      durationSeconds: 2,
    });
    const gapAudio = report.assets.find((asset) => asset.id === "AUDIO-GAP")?.files[0]?.audio;
    expect(gapAudio).toMatchObject({ status: "invalid", issue: "ogg_page_sequence_gap" });
  });

  it("reports multi-logical-stream Ogg as unsupported, while keeping it blocked by the asset pipeline", async () => {
    const { root, manifestPath } = await fixture();
    const identification = Buffer.alloc(30);
    identification[0] = 1;
    identification.write("vorbis", 1, "ascii");
    identification[11] = 2;
    identification.writeUInt32LE(48000, 12);
    const chainedStream = Buffer.concat([
      oggPage({ granule: 0, sequence: 0, packet: identification, serial: 1, flags: 2 }),
      oggPage({ granule: 48000, sequence: 1, packet: Buffer.from([0]), serial: 1, flags: 4 }),
      oggPage({ granule: 0, sequence: 0, packet: identification, serial: 2, flags: 2 }),
      oggPage({ granule: 48000, sequence: 1, packet: Buffer.from([0]), serial: 2, flags: 4 }),
    ]);
    await writeFile(path.join(root, "assets", "chained.ogg"), chainedStream);
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.assets.push({ id: "AUDIO-CHAINED", status: "draft", deliverable: "assets/chained.ogg" });
    await writeFile(manifestPath, JSON.stringify(manifest));

    const report = await buildAssetReport({ manifestPath, repositoryRoot: root });
    const audio = report.assets.find((asset) => asset.id === "AUDIO-CHAINED")?.files[0]?.audio;
    if (!audio) throw new Error("missing chained Ogg inspection result");
    expect(audio).toMatchObject({ status: "unsupported", issue: "ogg_multiple_logical_streams_unsupported", durationSeconds: null });

    const findings = inspectAssetFiles({
      id: "AUDIO-CHAINED",
      deliverable: "assets/chained.ogg",
      declaredFormat: null,
      files: [{ path: "assets/chained.ogg", sha256: "unused", bytes: chainedStream.byteLength, audio }],
    });
    expect(findings).toContainEqual(expect.objectContaining({ severity: "error", code: "unsupported_ogg_layout" }));
  });

  it.each([0, 312, 3840])("subtracts Opus pre-skip %i from the zero-origin playback duration", async (preSkip) => {
    const { root, manifestPath } = await fixture();
    const identification = Buffer.alloc(19);
    identification.write("OpusHead");
    identification[8] = 1;
    identification[9] = 2;
    identification.writeUInt16LE(preSkip, 10);
    identification.writeUInt32LE(44100, 12);
    const comment = Buffer.alloc(16);
    comment.write("OpusTags");
    const end = oggPage({ granule: 48000 + preSkip, sequence: 2, packet: Buffer.from([0]) });
    end[5] = 4;
    await writeFile(path.join(root, "assets", "sample.opus"), Buffer.concat([
      oggPage({ granule: 0, sequence: 0, packet: identification }),
      oggPage({ granule: 0, sequence: 1, packet: comment }),
      end,
    ]));
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.assets.push({ id: "OPUS", status: "draft", deliverable: "assets/sample.opus" });
    await writeFile(manifestPath, JSON.stringify(manifest));

    const report = await buildAssetReport({ manifestPath, repositoryRoot: root });
    expect(report.assets.find((asset) => asset.id === "OPUS")?.files[0]?.audio).toMatchObject({
      status: "inspected", codec: "opus", channelCount: 2, sampleRateHz: 48000, durationSeconds: 1,
    });
  });

  it("rejects an Opus end granule below pre-skip", async () => {
    const { root, manifestPath } = await fixture();
    const identification = Buffer.alloc(19);
    identification.write("OpusHead");
    identification[8] = 1;
    identification[9] = 2;
    identification.writeUInt16LE(312, 10);
    const end = oggPage({ granule: 311, sequence: 1, packet: Buffer.from([0]) });
    end[5] = 4;
    await writeFile(path.join(root, "assets", "invalid.opus"), Buffer.concat([
      oggPage({ granule: 0, sequence: 0, packet: identification }), end,
    ]));
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.assets.push({ id: "OPUS", status: "draft", deliverable: "assets/invalid.opus" });
    await writeFile(manifestPath, JSON.stringify(manifest));

    const report = await buildAssetReport({ manifestPath, repositoryRoot: root });
    expect(report.assets.find((asset) => asset.id === "OPUS")?.files[0]?.audio).toMatchObject({
      status: "invalid", issue: "invalid_opus_granule_position", durationSeconds: null,
    });
  });

  it("refuses source overwrite through an in-repository directory alias", async () => {
    const { root, manifestPath } = await fixture();
    const source = path.join(root, "assets", "small.bin");
    const original = await readFile(source);
    const alias = path.join(root, "asset-alias");
    await symlink(path.join(root, "assets"), alias, "junction");

    await expect(writeAssetReport({ manifestPath, repositoryRoot: root, outputPath: path.join(alias, "small.bin") }))
      .rejects.toThrow(/source file/i);
    expect(await readFile(source)).toEqual(original);
  });

  it("writes only an explicit in-repository output and refuses source overwrite", async () => {
    const { root, manifestPath } = await fixture();
    const outputPath = path.join(root, "build", "asset-report.json");
    const first = await writeAssetReport({ manifestPath, repositoryRoot: root, outputPath });
    const firstContents = await readFile(outputPath, "utf8");
    const second = await writeAssetReport({ manifestPath, repositoryRoot: root, outputPath });
    expect(second).toStrictEqual(first);
    expect(await readFile(outputPath, "utf8")).toBe(firstContents);
    await expect(writeAssetReport({ manifestPath, repositoryRoot: root, outputPath: path.join(root, "assets", "small.bin") }))
      .rejects.toThrow(/source file/i);
    await expect(writeAssetReport({ manifestPath, repositoryRoot: root, outputPath: path.join(root, "..", "escape.json") }))
      .rejects.toThrow(/inside repository/i);
    expect(await readFile(path.join(root, "assets", "small.bin"))).toEqual(Buffer.from([1, 2, 3]));
  });
});
