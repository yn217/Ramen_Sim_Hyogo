import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { validateExpressionEffects } from "../../tools/assets/validate-expression-effects.mjs";

const json = async <T>(path: string): Promise<T> => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8")) as T;
const source = async () => ({
  effectManifest: await json<any>("../../data/assets/expression-effects-manifest.json"),
  assetManifest: await json<any>("../../data/assets/asset-manifest.json"),
});
const crc32 = (buffer: Buffer) => {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
};
const pngChunk = (type: string, data: Buffer) => {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, checksum]);
};
const rgbaPng = (width: number, height: number, colorType = 6) => {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;
  const scanlines = Buffer.alloc((width * 4 + 1) * height);
  return Buffer.concat([signature, pngChunk("IHDR", ihdr), pngChunk("IDAT", deflateSync(scanlines)), pngChunk("IEND", Buffer.alloc(0))]);
};

describe("ASSET03 expression-effect metadata validation", () => {
  it("checks the checked-in 24-effect contract and derives stable frame names without changing declared status", async () => {
    const { effectManifest, assetManifest } = await source();
    const report = await validateExpressionEffects({ effectManifest, assetManifest });
    expect(report.total).toBe(24);
    expect(report.findings).toEqual([]);
    expect(report.assets[0]).toMatchObject({
      id: "EFX001",
      declaredStatus: "planned",
      expectedFrames: Array.from({ length: 16 }, (_, index) => `assets/effects/expression/efx001/frame_${String(index).padStart(3, "0")}.png`),
      physicalFramesChecked: 0,
    });
    expect(effectManifest.assets[0].status).toBe("planned");
  });

  it("reports duplicate IDs, bad timing, invalid anchors, and broken canonical references", async () => {
    const { effectManifest, assetManifest } = await source();
    const bad = structuredClone(effectManifest);
    bad.assets[1].id = "EFX025";
    bad.assets[2].id = bad.assets[0].id;
    bad.assets[0].animation.frame_rate = 1;
    bad.assets[0].attachment.anchor_type = "screen_center";
    bad.statusDefinitions.push("complete");
    bad.assets[0].status = "complete";
    const canonical = structuredClone(assetManifest);
    canonical.assets = canonical.assets.filter((asset: { id: string }) => asset.id !== "EFX002");
    const report = await validateExpressionEffects({ effectManifest: bad, assetManifest: canonical });
    expect(report.findings.map((item) => item.code)).toEqual(expect.arrayContaining([
      "duplicate_effect_id", "frame_timing_mismatch", "invalid_attachment", "missing_canonical_asset",
      "invalid_status_definition", "invalid_status", "unexpected_effect_id",
    ]));
  });

  it("checks real frame sequences for PNG integrity, canvas size, and RGBA alpha without writing sources", async () => {
    const { effectManifest, assetManifest } = await source();
    const root = await mkdtemp(path.join(os.tmpdir(), "efx-validation-"));
    try {
      const directory = path.join(root, "assets/effects/expression/efx001");
      await mkdir(directory, { recursive: true });
      for (let frame = 0; frame < 16; frame += 1) {
        await writeFile(path.join(directory, `frame_${String(frame).padStart(3, "0")}.png`), rgbaPng(512, 512));
      }
      const report = await validateExpressionEffects({ effectManifest, assetManifest, repositoryRoot: root });
      expect(report.assets[0]!.physicalFramesChecked).toBe(16);
      expect(report.assets[0]!.issues).toEqual([]);

      await writeFile(path.join(directory, "frame_000.png"), rgbaPng(256, 256, 2));
      const badFrameReport = await validateExpressionEffects({ effectManifest, assetManifest, repositoryRoot: root });
      expect(badFrameReport.assets[0]!.issues).toEqual(expect.arrayContaining(["frame_dimensions_mismatch", "frame_not_rgba_png"]));
      await writeFile(path.join(directory, "frame_002.png"), Buffer.from("not a png"));
      const corruptPngReport = await validateExpressionEffects({ effectManifest, assetManifest, repositoryRoot: root });
      expect(corruptPngReport.assets[0]!.issues).toContain("invalid_png");
      await rm(path.join(directory, "frame_003.png"));
      await mkdir(path.join(directory, "frame_003.png"));
      const wrongFileTypeReport = await validateExpressionEffects({ effectManifest, assetManifest, repositoryRoot: root });
      expect(wrongFileTypeReport.assets[0]!.issues).toContain("invalid_frame_file");
      expect(effectManifest.assets[0].status).toBe("planned");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
