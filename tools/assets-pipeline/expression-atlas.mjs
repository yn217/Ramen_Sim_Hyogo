#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFile, realpath, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { decodeRgbaPng } from "../assets/png-alpha.mjs";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
  return value >>> 0;
});
const crc32 = (bytes) => {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  typeBytes.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + data.length)), 8 + data.length);
  return chunk;
}

/** Deterministic non-interlaced RGBA PNG encoder using filter type 0 and fixed compression. */
export function encodeRgbaPng({ width, height, rgba }) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width * height > 16 * 1024 * 1024) {
    throw new Error("png_dimensions_out_of_range");
  }
  if (!(rgba instanceof Uint8Array) || rgba.length !== width * height * 4) throw new Error("invalid_rgba_buffer");
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const scanlines = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(scanlines, y * (width * 4 + 1) + 1);
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines, { level: 9, strategy: 0, memLevel: 8 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Bilinear resize in premultiplied-alpha space, preventing bright fringes around transparent artwork. */
export function resizeRgbaPremultiplied({ width, height, rgba }, targetWidth, targetHeight) {
  if (!Number.isSafeInteger(targetWidth) || !Number.isSafeInteger(targetHeight) || targetWidth < 1 || targetHeight < 1) throw new Error("invalid_resize_dimensions");
  if (!(rgba instanceof Uint8Array) || rgba.length !== width * height * 4) throw new Error("invalid_rgba_buffer");
  const result = new Uint8Array(targetWidth * targetHeight * 4);
  for (let y = 0; y < targetHeight; y += 1) {
    const sourceY = (y + 0.5) * height / targetHeight - 0.5;
    const y0 = Math.max(0, Math.floor(sourceY));
    const y1 = Math.min(height - 1, y0 + 1);
    const fy = Math.max(0, Math.min(1, sourceY - y0));
    for (let x = 0; x < targetWidth; x += 1) {
      const sourceX = (x + 0.5) * width / targetWidth - 0.5;
      const x0 = Math.max(0, Math.floor(sourceX));
      const x1 = Math.min(width - 1, x0 + 1);
      const fx = Math.max(0, Math.min(1, sourceX - x0));
      const weights = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      const offsets = [(y0 * width + x0) * 4, (y0 * width + x1) * 4, (y1 * width + x0) * 4, (y1 * width + x1) * 4];
      let alpha = 0;
      const premultiplied = [0, 0, 0];
      for (let sample = 0; sample < 4; sample += 1) {
        const sampleAlpha = rgba[offsets[sample] + 3] / 255;
        const weight = weights[sample];
        alpha += sampleAlpha * weight;
        for (let channel = 0; channel < 3; channel += 1) premultiplied[channel] += rgba[offsets[sample] + channel] / 255 * sampleAlpha * weight;
      }
      const targetOffset = (y * targetWidth + x) * 4;
      result[targetOffset + 3] = Math.round(alpha * 255);
      for (let channel = 0; channel < 3; channel += 1) result[targetOffset + channel] = alpha > 0 ? Math.round(premultiplied[channel] / alpha * 255) : 0;
    }
  }
  return { width: targetWidth, height: targetHeight, rgba: result };
}

function alphaCoverage(frame) {
  let coverage = 0;
  for (let offset = 3; offset < frame.rgba.length; offset += 4) coverage += frame.rgba[offset];
  return coverage;
}

function packFrames(frames, { columns, gutter }) {
  const frameWidth = frames[0].width;
  const frameHeight = frames[0].height;
  const cellWidth = frameWidth + gutter * 2;
  const cellHeight = frameHeight + gutter * 2;
  const rows = Math.ceil(frames.length / columns);
  const width = columns * cellWidth;
  const height = rows * cellHeight;
  if (width * height > 16 * 1024 * 1024) throw new Error("atlas_pixel_limit_exceeded");
  const rgba = new Uint8Array(width * height * 4);
  const rects = frames.map((frame, position) => {
    const column = position % columns;
    const row = Math.floor(position / columns);
    const x = column * cellWidth + gutter;
    const y = row * cellHeight + gutter;
    for (let localY = -gutter; localY < frameHeight + gutter; localY += 1) {
      const sourceY = Math.max(0, Math.min(frameHeight - 1, localY));
      for (let localX = -gutter; localX < frameWidth + gutter; localX += 1) {
        const sourceX = Math.max(0, Math.min(frameWidth - 1, localX));
        const source = (sourceY * frameWidth + sourceX) * 4;
        const target = ((y + localY) * width + x + localX) * 4;
        rgba.set(frame.rgba.subarray(source, source + 4), target);
      }
    }
    return { index: frame.index, x, y, width: frameWidth, height: frameHeight };
  });
  return { image: { width, height, rgba }, rects };
}

/** Build reproducible master/runtime atlases and a static fallback without modifying inputs. */
export function buildExpressionAtlas({ id, frames, runtimeWidth = 256, runtimeHeight = runtimeWidth, frameRate = null, playback = null, durationSeconds = null, defaultHold = null, columns = 4, gutter = 1 }) {
  if (!/^EFX\d{3}$/.test(id)) throw new Error("invalid_effect_id");
  if (!Array.isArray(frames) || frames.length === 0) throw new Error("no_effect_frames");
  if (!Number.isSafeInteger(columns) || columns < 1 || !Number.isSafeInteger(gutter) || gutter < 0) throw new Error("invalid_atlas_layout");
  const sorted = [...frames].sort((left, right) => left.index - right.index);
  const first = sorted[0];
  if (!Number.isSafeInteger(first.index) || first.index !== 0 || !Number.isSafeInteger(first.width) || !Number.isSafeInteger(first.height) || first.width < 1 || first.height < 1) throw new Error("invalid_first_frame");
  for (let index = 0; index < sorted.length; index += 1) {
    const frame = sorted[index];
    if (!Number.isSafeInteger(frame.index) || frame.index !== index) throw new Error(`frame_sequence_gap:${String(index).padStart(3, "0")}`);
    if (frame.width !== first.width || frame.height !== first.height || !(frame.rgba instanceof Uint8Array) || frame.rgba.length !== frame.width * frame.height * 4) throw new Error(`frame_geometry_mismatch:${frame.index}`);
  }

  const master = packFrames(sorted, { columns, gutter });
  const resized = sorted.map((frame) => ({ ...resizeRgbaPremultiplied(frame, runtimeWidth, runtimeHeight), index: frame.index }));
  const runtime = packFrames(resized, { columns, gutter });
  // Highest alpha coverage is a deterministic fallback heuristic; art review remains required.
  const fallback = sorted.reduce((best, frame) => alphaCoverage(frame) > alphaCoverage(best) ? frame : best, sorted[0]);
  const fallbackRuntime = resizeRgbaPremultiplied(fallback, runtimeWidth, runtimeHeight);
  const masterPng = encodeRgbaPng(master.image);
  const runtimePng = encodeRgbaPng(runtime.image);
  const fallbackPng = encodeRgbaPng(fallbackRuntime);
  const metadata = {
    schemaVersion: 1,
    id,
    status: "generated_unreviewed",
    frameCount: sorted.length,
    frameRate,
    playback,
    durationSeconds,
    defaultHold,
    master: { width: master.image.width, height: master.image.height, frameWidth: first.width, frameHeight: first.height, gutter, frames: master.rects },
    runtime: { width: runtime.image.width, height: runtime.image.height, frameWidth: runtimeWidth, frameHeight: runtimeHeight, gutter, frames: runtime.rects },
    reducedMotion: { frameIndex: fallback.index, selection: "maximum_alpha_coverage_heuristic_requires_visual_review", width: runtimeWidth, height: runtimeHeight },
    outputs: {
      atlas: { file: "atlas.png", sha256: sha256(masterPng) },
      runtimeAtlas: { file: "runtime-atlas.png", sha256: sha256(runtimePng) },
      reducedMotion: { file: "reduced-motion.png", sha256: sha256(fallbackPng) },
    },
    sources: sorted.map(({ index, path: sourcePath, sha256: sourceHash }) => ({ index, path: sourcePath ?? null, sha256: sourceHash ?? null })),
  };
  return { metadata, outputs: { "atlas.png": masterPng, "runtime-atlas.png": runtimePng, "reduced-motion.png": fallbackPng, "metadata.json": Buffer.from(`${JSON.stringify(metadata, null, 2)}\n`) } };
}

async function buildEffectFromManifest({ root, asset, masterWidth, masterHeight, runtimeWidth, runtimeHeight }) {
  if (typeof asset?.id !== "string" || !/^EFX\d{3}$/.test(asset.id)) throw new Error("invalid_effect_id");
  if (!Number.isSafeInteger(asset.animation?.frame_count) || asset.animation.frame_count < 1) throw new Error(`invalid_frame_count:${asset.id}`);
  const deliverable = String(asset.deliverable ?? "").replaceAll("\\", "/");
  if (!deliverable || path.posix.isAbsolute(deliverable) || deliverable.split("/").includes("..")) throw new Error(`unsafe_deliverable:${asset.id}`);
  const frames = [];
  for (let index = 0; index < asset.animation.frame_count; index += 1) {
    const relative = path.posix.join(deliverable, `frame_${String(index).padStart(3, "0")}.png`);
    const absolute = path.resolve(root, ...relative.split("/"));
    if (!absolute.startsWith(`${root}${path.sep}`)) throw new Error(`unsafe_frame_path:${relative}`);
    let bytes;
    try { bytes = await readFile(absolute); } catch (error) {
      if (error?.code === "ENOENT" || error?.code === "ENOTDIR") throw new Error(`missing_frame:${relative}`);
      throw error;
    }
    const resolved = await realpath(absolute);
    if (!resolved.startsWith(`${root}${path.sep}`)) throw new Error(`unsafe_frame_path:${relative}`);
    const decoded = decodeRgbaPng(bytes);
    if (decoded.width !== masterWidth || decoded.height !== masterHeight) throw new Error(`frame_dimensions_mismatch:${relative}:${decoded.width}x${decoded.height}`);
    frames.push({ ...decoded, index, path: relative, sha256: sha256(bytes) });
  }
  return buildExpressionAtlas({
    id: asset.id, frames, runtimeWidth, runtimeHeight,
    frameRate: asset.animation.frame_rate,
    playback: asset.animation.playback,
    durationSeconds: asset.animation.duration_seconds,
    defaultHold: asset.animation.default_hold,
  });
}

function parseArgs(argv) {
  const options = { root: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), outDir: "build/effects" };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--root" && argv[index + 1]) options.root = path.resolve(argv[++index]);
    else if (argv[index] === "--effects" && argv[index + 1]) options.effects = argv[++index];
    else if (argv[index] === "--assets" && argv[index + 1]) options.assets = argv[++index];
    else if (argv[index] === "--out-dir" && argv[index + 1]) options.outDir = argv[++index];
    else if (argv[index] === "--effect" && argv[index + 1]) options.effectId = argv[++index];
    else throw new Error(`Unknown or incomplete argument: ${argv[index]}`);
  }
  return options;
}

export async function buildExpressionAtlasesFromManifest(options) {
  const root = await realpath(options.root);
  const effectsPath = path.resolve(root, options.effects ?? "data/assets/expression-effects-manifest.json");
  if (!effectsPath.startsWith(`${root}${path.sep}`)) throw new Error("effects_manifest_must_be_inside_repository");
  const realEffectsPath = await realpath(effectsPath);
  if (!realEffectsPath.startsWith(`${root}${path.sep}`)) throw new Error("effects_manifest_must_be_inside_repository");
  const manifest = JSON.parse(await readFile(realEffectsPath, "utf8"));
  const assetsPath = path.resolve(root, options.assets ?? "data/assets/asset-manifest.json");
  if (!assetsPath.startsWith(`${root}${path.sep}`)) throw new Error("asset_manifest_must_be_inside_repository");
  const realAssetsPath = await realpath(assetsPath);
  if (!realAssetsPath.startsWith(`${root}${path.sep}`)) throw new Error("asset_manifest_must_be_inside_repository");
  const assetManifest = JSON.parse(await readFile(realAssetsPath, "utf8"));
  const master = /^([1-9]\d*)x([1-9]\d*) RGBA$/.exec(manifest.defaultProduction?.masterFrame ?? "");
  const runtime = /^([1-9]\d*)x([1-9]\d*) RGBA$/.exec(manifest.defaultProduction?.runtimeFrame ?? "");
  if (!master || !runtime || !Array.isArray(manifest.assets)) throw new Error("invalid_effect_manifest");
  const ids = manifest.assets.map((asset) => asset?.id);
  if (new Set(ids).size !== ids.length) throw new Error("duplicate_effect_id");
  const selected = options.effectId ? manifest.assets.filter((asset) => asset.id === options.effectId) : [...manifest.assets].sort((a, b) => a.id.localeCompare(b.id));
  if (!selected.length) throw new Error(`effect_not_found:${options.effectId ?? "all"}`);
  const canonicalById = new Map((Array.isArray(assetManifest.assets) ? assetManifest.assets : []).map((asset) => [asset.id, asset]));
  for (const asset of selected) {
    const canonical = canonicalById.get(asset.id);
    if (!canonical) throw new Error(`missing_canonical_asset:${asset.id}`);
    if (canonical.deliverable !== asset.deliverable) throw new Error(`deliverable_reference_mismatch:${asset.id}`);
  }
  const outAbsolute = path.resolve(root, options.outDir);
  if (!outAbsolute.startsWith(`${path.join(root, "build")}${path.sep}`)) throw new Error("output_must_be_inside_build_directory");
  await mkdir(outAbsolute, { recursive: true });
  const outRoot = await realpath(outAbsolute);
  if (!outRoot.startsWith(`${path.join(root, "build")}${path.sep}`)) throw new Error("unsafe_output_directory");
  const written = [];
  for (const asset of selected) {
    const built = await buildEffectFromManifest({
      root, asset,
      masterWidth: Number(master[1]), masterHeight: Number(master[2]),
      runtimeWidth: Number(runtime[1]), runtimeHeight: Number(runtime[2]),
    });
    const effectDirectory = path.join(outRoot, asset.id);
    await mkdir(effectDirectory, { recursive: true });
    const safeDirectory = await realpath(effectDirectory);
    if (!safeDirectory.startsWith(`${outRoot}${path.sep}`)) throw new Error(`unsafe_output_path:${asset.id}`);
    for (const [name, bytes] of Object.entries(built.outputs)) {
      await writeFile(path.join(safeDirectory, name), bytes);
      written.push(path.relative(root, path.join(safeDirectory, name)).split(path.sep).join("/"));
    }
  }
  return written;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const written = await buildExpressionAtlasesFromManifest(parseArgs(process.argv.slice(2)));
    process.stdout.write(`${written.join("\n")}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
