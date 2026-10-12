#!/usr/bin/env node
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const validStatuses = new Set(["planned", "draft", "review", "approved", "integrated"]);
const anchors = new Set(["head_top", "temple_left", "temple_right", "eye_corners", "around_head", "shoulder_right", "dish_top"]);

function finding(list, assetIndex, assetId, code, details = undefined) {
  list.push({ assetIndex, assetId: typeof assetId === "string" ? assetId : null, code, ...(details ? { details } : {}) });
}

function framePath(deliverable, index) {
  const file = `frame_${String(index).padStart(3, "0")}.png`;
  return path.posix.join(deliverable.replaceAll("\\", "/"), file);
}

function parsePngHeader(buffer) {
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(pngSignature)) return null;
  let offset = 8;
  let header;
  let hasImageData = false;
  let hasEnd = false;
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const chunkEnd = dataEnd + 4;
    if (chunkEnd > buffer.length) return null;
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const expectedCrc = buffer.readUInt32BE(dataEnd);
    if (crc32(buffer.subarray(offset + 4, dataEnd)) !== expectedCrc) return null;
    if (!header) {
      if (type !== "IHDR" || length !== 13) return null;
      header = { width: buffer.readUInt32BE(dataStart), height: buffer.readUInt32BE(dataStart + 4), bitDepth: buffer[dataStart + 8], colorType: buffer[dataStart + 9] };
      const validDepths = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
      if (!header.width || !header.height || !validDepths[header.colorType]?.includes(header.bitDepth)) return null;
    } else if (type === "IHDR") return null;
    if (type === "IDAT") hasImageData = true;
    if (type === "IEND") {
      if (length !== 0 || !hasImageData || chunkEnd !== buffer.length) return null;
      hasEnd = true;
      break;
    }
    offset = chunkEnd;
  }
  return header && hasEnd ? header : null;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Read-only validation. No source manifest, frame, or asset status is written. */
export async function validateExpressionEffects({ effectManifest, assetManifest, repositoryRoot }) {
  const findings = [];
  if (effectManifest?.schemaVersion !== 1) finding(findings, -1, null, "unsupported_schema_version");
  if (effectManifest?.manifestType !== "expression-effects") finding(findings, -1, null, "invalid_manifest_type");
  const statusDefinitions = new Set(Array.isArray(effectManifest?.statusDefinitions) ? effectManifest.statusDefinitions : []);
  if ([...statusDefinitions].some((status) => !validStatuses.has(status))) finding(findings, -1, null, "invalid_status_definition");
  const allowedStatuses = statusDefinitions.size ? new Set([...statusDefinitions].filter((status) => validStatuses.has(status))) : validStatuses;
  const effects = Array.isArray(effectManifest?.assets) ? effectManifest.assets : [];
  const canonicalAssets = Array.isArray(assetManifest?.assets) ? assetManifest.assets : [];
  const canonicalById = new Map(canonicalAssets.filter((asset) => typeof asset?.id === "string").map((asset) => [asset.id, asset]));
  const effectIds = new Set();
  const entries = [];
  const masterMatch = typeof effectManifest?.defaultProduction?.masterFrame === "string"
    ? /^([1-9]\d*)x([1-9]\d*) RGBA$/.exec(effectManifest.defaultProduction.masterFrame)
    : null;
  if (!masterMatch) finding(findings, -1, null, "invalid_master_frame_spec");
  const expectedWidth = masterMatch ? Number(masterMatch[1]) : null;
  const expectedHeight = masterMatch ? Number(masterMatch[2]) : null;

  const absoluteRoot = repositoryRoot ? path.resolve(repositoryRoot) : null;
  const resolvedRoot = absoluteRoot ? await realpath(absoluteRoot) : null;
  for (const [assetIndex, asset] of effects.entries()) {
    const assetId = asset?.id;
    const localFindings = [];
    const add = (code, details) => {
      finding(findings, assetIndex, assetId, code, details);
      localFindings.push(code);
    };
    if (typeof assetId !== "string" || !/^EFX\d{3}$/.test(assetId)) add("invalid_effect_id");
    else if (Number(assetId.slice(3)) < 1 || Number(assetId.slice(3)) > 24) add("unexpected_effect_id");
    else if (effectIds.has(assetId)) add("duplicate_effect_id");
    else effectIds.add(assetId);
    if (!allowedStatuses.has(asset?.status)) add("invalid_status");
    const canonical = canonicalById.get(assetId);
    if (!canonical) add("missing_canonical_asset");
    else if (canonical.deliverable !== asset?.deliverable) add("deliverable_reference_mismatch");
    if (!Array.isArray(asset?.depends_on) || asset.depends_on.some((id) => typeof id !== "string" || !canonicalById.has(id))) add("invalid_asset_dependency");

    const animation = asset?.animation;
    if (!animation || !Number.isSafeInteger(animation.frame_count) || animation.frame_count <= 0 ||
      !Number.isFinite(animation.duration_seconds) || animation.duration_seconds <= 0 ||
      !Number.isFinite(animation.frame_rate) || animation.frame_rate <= 0 ||
      !["loop", "play_once"].includes(animation.playback) || typeof animation.default_hold !== "string" || !animation.default_hold.trim()) {
      add("invalid_animation_metadata");
    } else {
      const timingError = Math.abs(animation.frame_count / animation.frame_rate - animation.duration_seconds);
      // Manifest frame rates may be rounded to three decimals (e.g. 16 frames / 13.333 fps).
      const tolerance = Math.max(0.001, animation.duration_seconds * 0.001);
      if (timingError > tolerance) add("frame_timing_mismatch", { timingError, tolerance });
    }

    const attachment = asset?.attachment;
    if (!attachment || !anchors.has(attachment.anchor_type) || !anchors.has(attachment.position) ||
      !attachment.offset || !Number.isFinite(attachment.offset.x) || !Number.isFinite(attachment.offset.y) ||
      typeof attachment.mirrors_with_character !== "boolean") add("invalid_attachment");
    if (typeof asset?.static_fallback !== "string" || !asset.static_fallback.trim()) add("missing_static_fallback");

    const deliverable = asset?.deliverable;
    const relativeDirectory = typeof deliverable === "string" ? deliverable.replaceAll("\\", "/").replace(/\/$/, "") : "";
    const safeRelative = relativeDirectory && !path.posix.isAbsolute(relativeDirectory) && !relativeDirectory.split("/").includes("..") && !/^[A-Za-z]:/.test(relativeDirectory);
    if (!safeRelative) add("unsafe_or_missing_deliverable");
    const frameCount = Number.isSafeInteger(animation?.frame_count) && animation.frame_count > 0 ? animation.frame_count : 0;
    const expectedFrames = Array.from({ length: frameCount }, (_, index) => framePath(relativeDirectory, index));
    const frameHeaders = [];
    if (safeRelative && repositoryRoot) {
      for (const relativeFrame of expectedFrames) {
        const absolute = path.resolve(absoluteRoot, ...relativeFrame.split("/"));
        const root = absoluteRoot;
        if (absolute !== root && !absolute.startsWith(`${root}${path.sep}`)) {
          add("frame_path_traversal", relativeFrame);
          continue;
        }
        try {
          if (!(await stat(absolute)).isFile()) {
            add("invalid_frame_file", relativeFrame);
            continue;
          }
          const resolvedFrame = await realpath(absolute);
          if (resolvedFrame !== resolvedRoot && !resolvedFrame.startsWith(`${resolvedRoot}${path.sep}`)) {
            add("frame_path_traversal", relativeFrame);
            continue;
          }
          const header = parsePngHeader(await readFile(resolvedFrame));
          if (!header) add("invalid_png", relativeFrame);
          else {
            if (header.width !== expectedWidth || header.height !== expectedHeight) add("frame_dimensions_mismatch", { path: relativeFrame, width: header.width, height: header.height, expectedWidth, expectedHeight });
            if (header.colorType !== 6 || ![8, 16].includes(header.bitDepth)) add("frame_not_rgba_png", { path: relativeFrame, colorType: header.colorType, bitDepth: header.bitDepth });
            frameHeaders.push({ path: relativeFrame, ...header });
          }
        } catch (error) {
          if (error?.code === "ENOENT" || error?.code === "ENOTDIR") add("missing_frame", relativeFrame);
          else throw error;
        }
      }
      if (frameHeaders.length > 1) {
        const first = frameHeaders[0];
        if (frameHeaders.some((header) => header.width !== first.width || header.height !== first.height)) add("inconsistent_frame_canvas");
      }
    }
    entries.push({ assetIndex, id: assetId ?? null, declaredStatus: asset?.status ?? null, expectedFrames, physicalFramesChecked: frameHeaders.length, issues: localFindings });
  }

  for (let number = 1; number <= 24; number += 1) {
    const expectedId = `EFX${String(number).padStart(3, "0")}`;
    if (!effectIds.has(expectedId)) finding(findings, -1, expectedId, "missing_effect_id");
  }
  return { total: effects.length, findings, assets: entries };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--effects" && argv[i + 1]) args.effectsPath = argv[++i];
    else if (argv[i] === "--assets" && argv[i + 1]) args.assetsPath = argv[++i];
    else if (argv[i] === "--root" && argv[i + 1]) args.repositoryRoot = argv[++i];
    else throw new Error(`Unknown or incomplete argument: ${argv[i]}`);
  }
  if (!args.effectsPath || !args.assetsPath || !args.repositoryRoot) throw new Error("Usage: node tools/assets/validate-expression-effects.mjs --effects <expression-effects-manifest.json> --assets <asset-manifest.json> --root <repository-root>");
  return args;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const [effectManifest, assetManifest] = await Promise.all([
      readFile(options.effectsPath, "utf8").then(JSON.parse),
      readFile(options.assetsPath, "utf8").then(JSON.parse),
    ]);
    const report = await validateExpressionEffects({ ...options, effectManifest, assetManifest });
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    if (report.findings.length) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
