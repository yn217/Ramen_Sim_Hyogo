import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { decodeRgbaPng } from "../../tools/assets/png-alpha.mjs";
import { buildExpressionAtlas, buildExpressionAtlasesFromManifest, encodeRgbaPng, resizeRgbaPremultiplied } from "../../tools/assets-pipeline/expression-atlas.mjs";

const temporaryRoots: string[] = [];
afterEach(async () => Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true }))));

function frame(index: number, rgba: number[], width = 2, height = 2) {
  return { index, width, height, rgba: Uint8Array.from(rgba), path: `frame_${String(index).padStart(3, "0")}.png`, sha256: `hash-${index}` };
}

describe("expression frame atlas builder", () => {
  it("sorts numbered frames and emits deterministic master/runtime/static artifacts", () => {
    const first = frame(0, [255, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 255, 255]);
    const second = frame(1, [0, 255, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const options = { id: "EFX001", frames: [second, first], runtimeWidth: 1, runtimeHeight: 1, columns: 2, gutter: 1, frameRate: 12 };
    const generated = buildExpressionAtlas(options);
    const generatedAgain = buildExpressionAtlas(options);
    expect(Object.keys(generated.outputs)).toEqual(["atlas.png", "runtime-atlas.png", "reduced-motion.png", "metadata.json"]);
    for (const name of Object.keys(generated.outputs)) expect(generated.outputs[name]).toEqual(generatedAgain.outputs[name]);
    expect(generated.metadata.master.frames.map(({ index }) => index)).toEqual([0, 1]);
    expect(generated.metadata.runtime.frames).toHaveLength(2);
    expect(generated.metadata.reducedMotion.frameIndex).toBe(0);
    expect(generated.metadata.status).toBe("generated_unreviewed");
    const atlasBytes = generated.outputs["atlas.png"];
    if (!atlasBytes) throw new Error("master_atlas_missing");
    const atlas = decodeRgbaPng(atlasBytes);
    expect([atlas.width, atlas.height]).toEqual([8, 4]);
    expect([...atlas.rgba.slice((1 * atlas.width + 1) * 4, (1 * atlas.width + 1) * 4 + 4)]).toEqual([255, 0, 0, 255]);
  });

  it("rejects gaps and inconsistent frame geometry instead of silently reordering around them", () => {
    expect(() => buildExpressionAtlas({ id: "EFX002", frames: [frame(0, Array(16).fill(0)), frame(2, Array(16).fill(0))] })).toThrow("frame_sequence_gap:001");
    expect(() => buildExpressionAtlas({ id: "EFX002", frames: [frame(0, Array(16).fill(0)), frame(1, Array(36).fill(0), 3, 3)] })).toThrow("frame_geometry_mismatch:1");
  });

  it("resizes in premultiplied-alpha space to avoid white RGB fringes", () => {
    const resized = resizeRgbaPremultiplied({
      width: 2, height: 1,
      rgba: Uint8Array.from([255, 0, 0, 255, 255, 255, 255, 0]),
    }, 1, 1);
    expect([...resized.rgba]).toEqual([255, 0, 0, 128]);
  });

  it("encodes valid transparent RGBA PNG without changing the master pixel input", () => {
    const pixels = Uint8Array.from([20, 40, 60, 0]);
    const png = encodeRgbaPng({ width: 1, height: 1, rgba: pixels });
    expect([...decodeRgbaPng(png).rgba]).toEqual([...pixels]);
    expect(pixels).toEqual(Uint8Array.from([20, 40, 60, 0]));
  });

  it("builds files from a manifest into build/ without changing source frames", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "expression-atlas-"));
    temporaryRoots.push(root);
    const deliverable = "assets/effects/expression/efx001";
    const framesDirectory = path.join(root, deliverable);
    await mkdir(framesDirectory, { recursive: true });
    const sourcePng = encodeRgbaPng({ width: 2, height: 2, rgba: Uint8Array.from([1, 2, 3, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]) });
    await writeFile(path.join(framesDirectory, "frame_000.png"), sourcePng);
    const manifestPath = path.join(root, "data/assets/expression-effects-manifest.json");
    await mkdir(path.dirname(manifestPath), { recursive: true });
    await writeFile(manifestPath, JSON.stringify({
      defaultProduction: { masterFrame: "2x2 RGBA", runtimeFrame: "1x1 RGBA" },
      assets: [{ id: "EFX001", deliverable, animation: { frame_count: 1, frame_rate: 12, duration_seconds: 1, playback: "loop", default_hold: "last_frame" } }],
    }));
    await writeFile(path.join(root, "data/assets/asset-manifest.json"), JSON.stringify({ assets: [{ id: "EFX001", deliverable }] }));

    const result = await buildExpressionAtlasesFromManifest({ root, outDir: "build/effects" });
    expect(result).toHaveLength(4);
    expect(result.every((file) => file.startsWith("build/effects/EFX001/"))).toBe(true);
    const metadata = JSON.parse(await readFile(path.join(root, "build/effects/EFX001/metadata.json"), "utf8"));
    expect(metadata).toMatchObject({ frameRate: 12, durationSeconds: 1, playback: "loop", defaultHold: "last_frame", status: "generated_unreviewed" });
    expect(decodeRgbaPng(await readFile(path.join(root, "build/effects/EFX001/reduced-motion.png"))).width).toBe(1);
    expect(await readFile(path.join(framesDirectory, "frame_000.png"))).toEqual(sourcePng);
    await expect(buildExpressionAtlasesFromManifest({ root, outDir: "assets/overwritten" })).rejects.toThrow("output_must_be_inside_build_directory");
  });
});
