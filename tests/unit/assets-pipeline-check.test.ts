import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AssetTool,
  inspectAssetFiles,
  parseDeclaredFormat,
  readPngHeader,
  runAssetPipeline,
} from "../../tools/assets-pipeline/asset-pipeline.mjs";

const repoRoot = path.resolve(import.meta.dirname, "../..");
const temporaryRoots: string[] = [];
afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
  return value >>> 0;
});
function crc32(bytes: Buffer) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, crc]);
}
/** Encodes an 8-bit PNG with filter 0 on every row. `channels` is 4 for RGBA (color type 6) or 3 for RGB (color type 2). */
function makePng(width: number, height: number, pixels: number[], channels = 4) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = channels === 4 ? 6 : 2;
  const rowBytes = width * channels;
  const raw: number[] = [];
  for (let y = 0; y < height; y += 1) {
    raw.push(0);
    for (let x = 0; x < rowBytes; x += 1) raw.push(pixels[y * rowBytes + x]!);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.from(raw))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function makeOggVorbis() {
  const page = (sequence: number, granule: number, packet: Buffer) => {
    const header = Buffer.alloc(28);
    header.write("OggS", 0, "ascii");
    header[4] = 0;
    header[5] = sequence === 0 ? 2 : 4;
    header.writeBigUInt64LE(BigInt(granule), 6);
    header.writeUInt32LE(1, 14);
    header.writeUInt32LE(sequence, 18);
    header[26] = 1;
    header[27] = packet.length;
    return Buffer.concat([header, packet]);
  };
  const identification = Buffer.alloc(30);
  identification[0] = 1;
  identification.write("vorbis", 1, "ascii");
  identification[11] = 2;
  identification.writeUInt32LE(48000, 12);
  return Buffer.concat([page(0, 0, identification), page(1, 48000, Buffer.from([0]))]);
}

async function repo(assets: unknown[], files: Record<string, Buffer | string>) {
  const root = await mkdtemp(path.join(os.tmpdir(), "assets-pipeline-"));
  temporaryRoots.push(root);
  await mkdir(path.join(root, "data/assets"), { recursive: true });
  await writeFile(path.join(root, "data/assets/asset-manifest.json"), JSON.stringify({ statusDefinitions: ["planned", "draft", "review", "approved", "integrated"], assets }));
  for (const [relative, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, relative)), { recursive: true });
    await writeFile(path.join(root, relative), content);
  }
  return root;
}

describe("ASSET03 PNG header inspection", () => {
  it("reads size, color type and alpha presence without decoding pixels", () => {
    const png = makePng(2, 1, [1, 2, 3, 255, 0, 0, 0, 0]);
    expect(readPngHeader(png)).toMatchObject({ width: 2, height: 1, colorType: 6, hasAlpha: true, interlace: 0 });
    expect(readPngHeader(makePng(3, 1, [1, 2, 3, 4, 5, 6, 7, 8, 9], 3))).toMatchObject({ width: 3, colorType: 2, hasAlpha: false });
  });

  it("rejects non-PNG bytes", () => {
    expect(() => readPngHeader(Buffer.from("not a png at all, just text"))).toThrow("invalid_png");
  });
});

describe("ASSET03 declared format parsing", () => {
  it("extracts declared size and alpha expectation from ledger format strings", () => {
    expect(parseDeclaredFormat("PNG RGBA 2048x3072 (expression overlays)")).toEqual({ width: 2048, height: 3072, alpha: "required" });
    expect(parseDeclaredFormat("512x512 RGBA PNG frames/spritesheet")).toEqual({ width: 512, height: 512, alpha: "required" });
    expect(parseDeclaredFormat("PNG RGB 1024x1024")).toEqual({ width: 1024, height: 1024, alpha: "forbidden" });
    expect(parseDeclaredFormat("WAV 48kHz master")).toBeNull();
  });
});

describe("ASSET03 per-asset inspection", () => {
  const png = (relative: string, width: number, height: number, hasAlpha = true) => ({
    path: relative,
    sha256: "0",
    bytes: 1,
    header: { width, height, bitDepth: 8, colorType: hasAlpha ? 6 : 2, hasAlpha, hasTransparencyChunk: false, interlace: 0 },
  });

  it("flags dimension mismatch, missing alpha, invalid PNG and naming problems", () => {
    const findings = inspectAssetFiles({
      id: "X1",
      deliverable: "assets/Bad Dir/",
      declaredFormat: { width: 2048, height: 3072, alpha: "required" },
      files: [
        png("assets/x/a.png", 100, 100),
        png("assets/x/b.png", 2048, 3072, false),
        { path: "assets/x/c.png", sha256: "0", bytes: 1, error: "invalid_png" },
        png("assets/x/UPPER.png", 2048, 3072),
      ],
    });
    const codes = findings.map((finding) => `${finding.severity}:${finding.code}`);
    expect(codes).toEqual(expect.arrayContaining([
      "error:dimension_mismatch",
      "error:missing_alpha_channel",
      "error:invalid_png",
      "warning:naming_convention",
      "warning:deliverable_naming",
    ]));
  });

  it("detects frame gaps and size differences in EFX frame sequences", () => {
    const findings = inspectAssetFiles({
      id: "EFX1",
      deliverable: "assets/effects/efx1/",
      declaredFormat: null,
      files: [
        png("assets/effects/efx1/frame_000.png", 512, 512),
        png("assets/effects/efx1/frame_002.png", 512, 512),
        png("assets/effects/efx1/frame_003.png", 256, 256),
      ],
    });
    expect(findings.map((finding) => finding.code)).toEqual(expect.arrayContaining(["frame_sequence_gap", "frame_size_mismatch"]));
  });

  it("accepts a contiguous, same-size frame sequence", () => {
    const findings = inspectAssetFiles({
      id: "EFX2",
      deliverable: "assets/effects/efx2/",
      declaredFormat: null,
      files: [0, 1, 2].map((index) => png(`assets/effects/efx2/frame_00${index}.png`, 512, 512)),
    });
    expect(findings.filter((finding) => finding.severity === "error")).toEqual([]);
  });

  it("blocks Ogg assets that are corrupt, unsupported, or missing inspected metadata", () => {
    const inspected = { status: "inspected", container: "ogg", codec: "vorbis", channelCount: 2, sampleRateHz: 48000, durationSeconds: 3 } as const;
    const invalid = { ...inspected, status: "invalid", issue: "ogg_page_sequence_gap" } as const;
    const unsupported = { ...inspected, status: "unsupported", codec: "unknown" } as const;
    const findings = inspectAssetFiles({
      id: "AUDIO",
      deliverable: "assets/audio/",
      declaredFormat: null,
      files: [
        { path: "assets/audio/good.ogg", sha256: "0", bytes: 1, audio: inspected },
        { path: "assets/audio/bad.ogg", sha256: "0", bytes: 1, audio: invalid },
        { path: "assets/audio/unknown.ogg", sha256: "0", bytes: 1, audio: unsupported },
        { path: "assets/audio/uninspected.ogg", sha256: "0", bytes: 1 },
      ],
    });
    expect(findings).toEqual(expect.arrayContaining([
      expect.objectContaining({ severity: "error", code: "invalid_ogg_stream", path: "assets/audio/bad.ogg" }),
      expect.objectContaining({ severity: "error", code: "unsupported_ogg_codec", path: "assets/audio/unknown.ogg" }),
      expect.objectContaining({ severity: "error", code: "audio_metadata_missing", path: "assets/audio/uninspected.ogg" }),
      expect.objectContaining({ severity: "info", code: "audio_metadata", path: "assets/audio/good.ogg" }),
    ]));
  });
});

describe("ASSET03 pipeline on repository fixtures", () => {
  const pixelsRgba = [
    255, 0, 0, 255, 0, 255, 0, 0,
    0, 0, 255, 128, 10, 10, 10, 255,
  ];

  it("decodes real RGBA deliverables, reports alpha occupancy, and is deterministic", async () => {
    const root = await repo(
      [{ id: "CH001", group: "characters", status: "approved", deliverable: "assets/characters/ch001/", format: "PNG RGBA 2x2", releaseAllowed: true, licenseStatus: "approved" }],
      { "assets/characters/ch001/base.png": makePng(2, 2, pixelsRgba) },
    );
    const first = await runAssetPipeline({ manifestPath: "data/assets/asset-manifest.json", repositoryRoot: root });
    const second = await runAssetPipeline({ manifestPath: "data/assets/asset-manifest.json", repositoryRoot: root });
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(first.ok).toBe(true);
    expect(first.packaging.status).toBe("not_implemented");
    const asset = first.assets[0] as { files: Array<{ path: string; alpha?: { transparentRatio: number }; sha256: string }> };
    expect(asset.files[0]?.sha256).toBe(createHash("sha256").update(makePng(2, 2, pixelsRgba)).digest("hex"));
    expect(asset.files[0]?.alpha?.transparentRatio).toBeCloseTo(0.25);
    expect(first.findings.find((finding) => finding.code === "alpha_occupancy")?.severity).toBe("info");
  });

  it("keeps planned assets with no files as missing, not errors", async () => {
    const root = await repo([{ id: "BG1", status: "planned", deliverable: "assets/backgrounds/bg1/" }], {});
    const result = await runAssetPipeline({ manifestPath: "data/assets/asset-manifest.json", repositoryRoot: root });
    expect(result.ok).toBe(true);
    expect(result.summary.missing).toBe(1);
    expect(result.summary.releaseEligible).toBe(0);
  });

  it("passes inspected audio metadata through and blocks malformed Ogg files", async () => {
    const validRoot = await repo(
      [{ id: "BGM1", status: "draft", deliverable: "assets/audio/bgm1.ogg", format: "OGG Vorbis" }],
      { "assets/audio/bgm1.ogg": makeOggVorbis() },
    );
    const valid = await runAssetPipeline({ manifestPath: "data/assets/asset-manifest.json", repositoryRoot: validRoot });
    expect(valid.ok).toBe(true);
    const validFiles = (valid.assets[0] as { files: Array<Record<string, unknown>> }).files;
    expect(validFiles[0]).toMatchObject({ audio: { codec: "vorbis", channelCount: 2, sampleRateHz: 48000, durationSeconds: 1 } });
    expect(valid.findings).toContainEqual(expect.objectContaining({ severity: "info", code: "audio_metadata", id: "BGM1" }));

    const invalidRoot = await repo(
      [{ id: "BGM2", status: "draft", deliverable: "assets/audio/bgm2.ogg", format: "OGG Vorbis" }],
      { "assets/audio/bgm2.ogg": Buffer.from("not an Ogg stream") },
    );
    const invalid = await runAssetPipeline({ manifestPath: "data/assets/asset-manifest.json", repositoryRoot: invalidRoot });
    expect(invalid.ok).toBe(false);
    expect(invalid.findings).toContainEqual(expect.objectContaining({ severity: "error", code: "invalid_ogg_stream", id: "BGM2" }));
  });

  it("fails the pipeline on a declared-size mismatch in a real file", async () => {
    const root = await repo(
      [{ id: "CH002", status: "draft", deliverable: "assets/characters/ch002/", format: "PNG RGBA 4x4" }],
      { "assets/characters/ch002/base.png": makePng(2, 2, pixelsRgba) },
    );
    const result = await runAssetPipeline({ manifestPath: "data/assets/asset-manifest.json", repositoryRoot: root });
    expect(result.ok).toBe(false);
    expect(result.findings.some((finding) => finding.code === "dimension_mismatch" && finding.severity === "error")).toBe(true);
  });

  it("degrades alpha decoding failures to warnings through the injected port", async () => {
    const root = await repo(
      [{ id: "CH003", status: "draft", deliverable: "assets/characters/ch003/", format: "PNG RGBA 2x2" }],
      { "assets/characters/ch003/base.png": makePng(2, 2, pixelsRgba) },
    );
    const result = await runAssetPipeline({
      manifestPath: "data/assets/asset-manifest.json",
      repositoryRoot: root,
      decodeAlpha: () => {
        throw new Error("decoder unavailable");
      },
    });
    expect(result.ok).toBe(true);
    expect(result.findings.find((finding) => finding.code === "alpha_decode_failed")).toMatchObject({ severity: "warning", id: "CH003" });
  });

  it("keeps PNG dimension errors while skipping optional pixel alpha statistics", async () => {
    const root = await repo(
      [{ id: "CH004", status: "draft", deliverable: "assets/characters/ch004/", format: "PNG RGBA 4x4" }],
      { "assets/characters/ch004/base.png": makePng(2, 2, pixelsRgba) },
    );
    const decodeAlpha = vi.fn(() => { throw new Error("pixel decode should be skipped"); });

    const result = await runAssetPipeline({
      manifestPath: "data/assets/asset-manifest.json",
      repositoryRoot: root,
      decodeAlpha,
      includeAlphaStats: false,
    });

    expect(decodeAlpha).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    expect(result.findings.some((finding) => finding.code === "dimension_mismatch" && finding.severity === "error")).toBe(true);
  });

  it("still decodes pixels for a requested mask while omitting alpha statistics", async () => {
    const root = await repo(
      [{ id: "CH005", status: "draft", deliverable: "assets/characters/ch005/", format: "PNG RGBA 2x2" }],
      { "assets/characters/ch005/base.png": makePng(2, 2, pixelsRgba) },
    );
    const decodeAlpha = vi.fn(() => ({ width: 2, height: 2, alpha: new Uint8Array([255, 0, 128, 255]) }));
    const deriveMask = vi.fn(() => ({ derived: true }));

    const result = await runAssetPipeline({
      manifestPath: "data/assets/asset-manifest.json",
      repositoryRoot: root,
      decodeAlpha,
      deriveMask,
      includeAlphaStats: false,
    });

    const assetFiles = result.assets[0]?.["files"] as Array<{ alpha?: unknown; mask?: unknown }>;
    expect(decodeAlpha).toHaveBeenCalledOnce();
    expect(deriveMask).toHaveBeenCalledOnce();
    expect(assetFiles[0]).toMatchObject({ mask: { derived: true } });
    expect(assetFiles[0]).not.toHaveProperty("alpha");
  });

  it("surfaces current declared-vs-delivered dimension gaps and blocks release eligibility", async () => {
    const result = await runAssetPipeline({
      manifestPath: "data/assets/asset-manifest.json",
      repositoryRoot: repoRoot,
      includeAlphaStats: false,
    });
    const errors = result.findings.filter((finding) => finding.severity === "error");
    expect(result.ok).toBe(false);
    expect(result.summary.total).toBeGreaterThan(0);
    expect(result.summary.releaseEligible).toBe(0);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.every((finding) => finding.code === "dimension_mismatch")).toBe(true);
    expect(errors.some((finding) => finding.id === "BWL001")).toBe(true);
    expect(errors.some((finding) => finding.id === "CH001")).toBe(true);
    expect(AssetTool.renderPipelineMarkdown(result)).toContain("errors found");
  }, 20_000);
});
