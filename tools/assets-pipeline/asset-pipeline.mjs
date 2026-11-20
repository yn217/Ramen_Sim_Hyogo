#!/usr/bin/env node
// ASSET03: read-only asset conversion/verification pipeline (thin layer).
// It reuses the existing ledger audit (tools/assets/audit-manifest.mjs), the deterministic
// deliverable report with SHA-256 (tools/assets/report-manifest.mjs) and the PNG alpha decoder
// (tools/assets/png-alpha.mjs). Anything that needs pixel decoding goes through an injected port.
// Engine-specific packaging (atlases, runtime encodes, audio transcodes) is NOT implemented here.
import { readFile, realpath, mkdir, lstat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildAssetReport } from "../assets/report-manifest.mjs";
import { decodeRgbaPngAlpha } from "../assets/png-alpha.mjs";

export const PIPELINE_SCHEMA_VERSION = 1;
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const FRAME_PATTERN = /^frame_(\d{3})\.png$/;
const FILE_NAME_PATTERN = /^[a-z0-9][a-z0-9_.-]*$/;
const DELIVERABLE_PATH_PATTERN = /^[a-z0-9_./-]+$/;

/**
 * Reads the IHDR header (and the presence of a tRNS chunk) of a PNG without decoding pixels.
 * @returns {{width:number,height:number,bitDepth:number,colorType:number,hasAlpha:boolean,hasTransparencyChunk:boolean,interlace:number}}
 */
export function readPngHeader(input) {
  const png = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (png.length < 33 || !png.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error("invalid_png");
  if (png.toString("ascii", 12, 16) !== "IHDR" || png.readUInt32BE(8) !== 13) throw new Error("invalid_png");
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const bitDepth = png[24];
  const colorType = png[25];
  const interlace = png[28];
  if (width === 0 || height === 0) throw new Error("invalid_png");
  let hasTransparencyChunk = false;
  let offset = 8;
  while (offset + 8 <= png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString("ascii", offset + 4, offset + 8);
    if (type === "tRNS") hasTransparencyChunk = true;
    if (type === "IEND") break;
    offset += 12 + length;
  }
  const hasAlpha = colorType === 4 || colorType === 6;
  return { width, height, bitDepth, colorType, hasAlpha, hasTransparencyChunk, interlace };
}

/** Parses declared pixel size and alpha expectation from a free-text ledger format string. */
export function parseDeclaredFormat(format) {
  if (typeof format !== "string") return null;
  const sized = format.match(/PNG RGBA? (\d+)x(\d+)/) ?? format.match(/(\d+)x(\d+) RGBA? PNG/);
  const declaresRgba = /\bRGBA\b/.test(format);
  const declaresOpaqueRgb = !declaresRgba && /PNG RGB\b/.test(format);
  if (!sized && !declaresRgba && !declaresOpaqueRgb) return null;
  return {
    width: sized ? Number(sized[1]) : null,
    height: sized ? Number(sized[2]) : null,
    alpha: declaresRgba ? "required" : declaresOpaqueRgb ? "forbidden" : null,
  };
}

/** Pure per-asset inspection. `files` are already-read inspections; no I/O happens here. */
export function inspectAssetFiles({ id, deliverable, declaredFormat, files }) {
  const findings = [];
  const add = (severity, code, filePath, detail) => findings.push({ id, path: filePath ?? null, severity, code, detail });
  const frames = new Map();

  if (typeof deliverable === "string" && !DELIVERABLE_PATH_PATTERN.test(deliverable.replaceAll("\\", "/"))) {
    add("warning", "deliverable_naming", deliverable, "deliverable path should use lowercase letters, digits, '_', '-', '.' and '/'");
  }
  for (const file of files) {
    const base = path.posix.basename(file.path);
    if (!FILE_NAME_PATTERN.test(base)) add("warning", "naming_convention", file.path, "file name should be lowercase ASCII");
    if (/\.(?:ogg|opus)$/i.test(file.path)) {
      if (!file.audio) add("error", "audio_metadata_missing", file.path, "Ogg audio metadata was not inspected");
      else if (file.audio.status === "invalid") add("error", "invalid_ogg_stream", file.path, file.audio.issue ?? "invalid Ogg stream");
      else if (file.audio.status === "unsupported") {
        const unsupportedLayout = file.audio.issue === "ogg_multiple_logical_streams_unsupported";
        add("error", unsupportedLayout ? "unsupported_ogg_layout" : "unsupported_ogg_codec", file.path,
          unsupportedLayout ? "multiple logical Ogg streams are not inspected" : `unsupported codec: ${file.audio.codec}`);
      }
      else add("info", "audio_metadata", file.path, `${file.audio.codec}, ${file.audio.channelCount} channel(s), ${file.audio.sampleRateHz} Hz, ${file.audio.durationSeconds}s`);
      continue;
    }
    if (!file.path.toLowerCase().endsWith(".png")) continue;
    if (file.header === undefined) {
      add("error", "invalid_png", file.path, file.error ?? "unreadable PNG header");
      continue;
    }
    const { header } = file;
    if (declaredFormat?.width != null && (header.width !== declaredFormat.width || header.height !== declaredFormat.height)) {
      add("error", "dimension_mismatch", file.path, `expected ${declaredFormat.width}x${declaredFormat.height}, found ${header.width}x${header.height}`);
    }
    if (declaredFormat?.alpha === "required" && !header.hasAlpha && !header.hasTransparencyChunk) {
      add("error", "missing_alpha_channel", file.path, `format declares RGBA but color type is ${header.colorType}`);
    }
    if (declaredFormat?.alpha === "forbidden" && header.hasAlpha) {
      add("warning", "unexpected_alpha_channel", file.path, `format declares opaque RGB but color type is ${header.colorType}`);
    }
    if (file.alpha) {
      add("info", "alpha_occupancy", file.path, `transparent ${file.alpha.transparentRatio.toFixed(4)}, opaque ${file.alpha.opaqueRatio.toFixed(4)}`);
    }
    const frame = path.posix.basename(file.path).match(FRAME_PATTERN);
    if (frame) {
      const directory = path.posix.dirname(file.path);
      if (!frames.has(directory)) frames.set(directory, []);
      frames.get(directory).push({ index: Number(frame[1]), path: file.path, width: header.width, height: header.height });
    }
  }
  for (const [directory, entries] of frames) {
    entries.sort((left, right) => left.index - right.index);
    for (const [position, entry] of entries.entries()) {
      if (entry.index !== position) {
        add("error", "frame_sequence_gap", directory, `expected frame_${String(position).padStart(3, "0")}.png, found ${path.posix.basename(entry.path)}`);
        break;
      }
    }
    const first = entries[0];
    for (const entry of entries) {
      if (first && (entry.width !== first.width || entry.height !== first.height)) {
        add("error", "frame_size_mismatch", entry.path, `frame is ${entry.width}x${entry.height}, first frame is ${first.width}x${first.height}`);
      }
    }
  }
  return findings;
}

/**
 * Finds duplicate vessel × surface × broth × noodle × camera composites.
 * Explicitly superseded, non-runtime records are treated as history; unresolved
 * duplicates are warnings, while multiple runtime candidates are errors.
 */
export function inspectCompositeTuples(assets) {
  if (!Array.isArray(assets)) return [];
  const byId = new Map(assets.filter((asset) => typeof asset?.id === "string").map((asset) => [asset.id, asset]));
  const cyclicSupersessionIds = findCyclicSupersessionIds(assets, byId);
  const groups = new Map();
  for (const asset of assets) {
    if (typeof asset?.id !== "string" ||
        typeof asset.vesselId !== "string" ||
        typeof asset.soupVisualAssetId !== "string" ||
        typeof asset.noodleVisualAssetId !== "string") continue;
    const tuple = compositeTuple(asset);
    const key = compositeTupleKey(tuple);
    if (!groups.has(key)) groups.set(key, { tuple, assets: [] });
    groups.get(key).assets.push(asset);
  }

  const findings = [...cyclicSupersessionIds].sort(compare).map((id) => ({
    id,
    path: null,
    severity: "error",
    code: "cyclic_composite_supersession",
    detail: `composite supersession chain for ${id} contains a cycle`,
  }));
  for (const { tuple, assets: candidates } of groups.values()) {
    const key = compositeTupleKey(tuple);
    const current = candidates.filter((asset) => {
      const replacement = typeof asset.supersededByAssetId === "string" ? byId.get(asset.supersededByAssetId) : undefined;
      return asset.runtimeUse === true || cyclicSupersessionIds.has(asset.id) || !replacement || compositeTupleKey(compositeTuple(replacement)) !== key;
    });
    if (current.length < 2) continue;
    const runtimeCandidates = current.filter((asset) => asset.runtimeUse === true);
    const ids = current.map((asset) => asset.id).sort(compare);
    findings.push({
      id: ids[0],
      path: null,
      severity: runtimeCandidates.length > 1 ? "error" : "warning",
      code: runtimeCandidates.length > 1 ? "duplicate_runtime_composite_tuple" : "duplicate_composite_tuple",
      detail: `${JSON.stringify(tuple)} has unresolved candidates ${ids.join(", ")}${runtimeCandidates.length > 1 ? `; runtime candidates: ${runtimeCandidates.map((asset) => asset.id).sort(compare).join(", ")}` : ""}`,
    });
  }
  return findings.sort((left, right) => compare(left.id ?? "", right.id ?? ""));
}

function findCyclicSupersessionIds(assets, byId) {
  const cyclicIds = new Set();
  for (const start of assets) {
    if (typeof start?.id !== "string" || typeof start.vesselId !== "string" ||
        typeof start.soupVisualAssetId !== "string" || typeof start.noodleVisualAssetId !== "string") continue;
    const path = [];
    const pathIndex = new Map();
    let current = start;
    while (current && typeof current.id === "string") {
      const cycleStart = pathIndex.get(current.id);
      if (cycleStart !== undefined) {
        for (const id of path.slice(cycleStart)) cyclicIds.add(id);
        break;
      }
      pathIndex.set(current.id, path.length);
      path.push(current.id);
      if (typeof current.supersededByAssetId !== "string") break;
      const replacement = byId.get(current.supersededByAssetId);
      if (!replacement || compositeTupleKey(compositeTuple(replacement)) !== compositeTupleKey(compositeTuple(current))) break;
      current = replacement;
    }
  }
  return cyclicIds;
}

/** Checks manifest-declared content identity against the bytes already hashed by the report. */
export function inspectDeclaredIntegrity({ id, declared, files }) {
  const findings = [];
  const add = (code, detail) => findings.push({ id: id ?? null, path: files.length === 1 ? files[0].path : null, severity: "error", code, detail });
  if (!declared || !Array.isArray(files) || files.length === 0) return findings;
  if (declared.sha256 != null) {
    if (typeof declared.sha256 !== "string" || !/^[a-f\d]{64}$/i.test(declared.sha256)) {
      add("invalid_declared_sha256", "manifest sha256 must be a 64-character hexadecimal digest");
    } else if (files.length !== 1) {
      add("ambiguous_declared_sha256_scope", `manifest sha256 applies to one file, but the deliverable contains ${files.length}; no aggregate-hash contract is defined`);
    } else if (files[0].sha256.toLowerCase() !== declared.sha256.toLowerCase()) {
      add("declared_sha256_mismatch", `manifest declares ${declared.sha256.toLowerCase()}, file hashes to ${files[0].sha256.toLowerCase()}`);
    }
  }
  if (declared.bytes != null) {
    if (!Number.isSafeInteger(declared.bytes) || declared.bytes < 0) {
      add("invalid_declared_bytes", "manifest bytes must be a non-negative safe integer");
    } else {
      const actualBytes = files.reduce((sum, file) => sum + file.bytes, 0);
      if (actualBytes !== declared.bytes) add("declared_bytes_mismatch", `manifest declares ${declared.bytes} bytes, deliverables total ${actualBytes}`);
    }
  }
  return findings;
}

function compositeTuple(asset) {
  return {
    vesselId: asset.vesselId,
    surfaceRegion: typeof asset.surfaceRegion === "string" ? asset.surfaceRegion : "main",
    soupVisualAssetId: asset.soupVisualAssetId,
    noodleVisualAssetId: asset.noodleVisualAssetId,
    cameraVersion: typeof asset.cameraVersion === "string" ? asset.cameraVersion : "unspecified",
  };
}

function compositeTupleKey(tuple) {
  return tuple ? JSON.stringify([tuple.vesselId, tuple.surfaceRegion, tuple.soupVisualAssetId, tuple.noodleVisualAssetId, tuple.cameraVersion]) : "";
}

/**
 * Runs the verification pipeline. Ports:
 * - decodeAlpha(bytes) -> {width,height,alpha}: pixel decoder (default: RGBA 8-bit PNG decoder)
 * - deriveMask(alpha,width,height) -> mask | null: optional occupancy-mask derivation
 * - includeAlphaStats=false: validate PNG headers and dimensions without alpha statistics; an injected deriveMask still decodes pixels
 */
export async function runAssetPipeline({ manifestPath, repositoryRoot, decodeAlpha = decodeRgbaPngAlpha, deriveMask = null, includeAlphaStats = true }) {
  const root = await realpath(repositoryRoot);
  const manifestAbsolute = path.resolve(root, manifestPath);
  const manifest = JSON.parse(await readFile(manifestAbsolute, "utf8"));
  const declaredById = new Map();
  for (const asset of Array.isArray(manifest.assets) ? manifest.assets : []) {
    if (typeof asset?.id === "string" && !declaredById.has(asset.id)) declaredById.set(asset.id, asset);
  }
  const report = await buildAssetReport({ manifestPath: manifestAbsolute, repositoryRoot: root });
  const findings = [];
  const assets = [];
  findings.push(...inspectCompositeTuples(Array.isArray(manifest.assets) ? manifest.assets : []));

  for (const entry of report.assets) {
    const declared = entry.id ? declaredById.get(entry.id) : undefined;
    const declaredFormat = parseDeclaredFormat(declared?.format);
    const inspections = [];
    for (const file of entry.files) {
      const inspection = { path: file.path, sha256: file.sha256, bytes: file.bytes, ...(file.audio ? { audio: file.audio } : {}) };
      if (file.path.toLowerCase().endsWith(".png")) {
        const absolute = path.resolve(root, file.path);
        const bytes = await readFile(absolute);
        try {
          inspection.header = readPngHeader(bytes);
        } catch (error) {
          inspection.error = error.message;
        }
        if ((includeAlphaStats || deriveMask) && inspection.header?.colorType === 6 && inspection.header.interlace === 0) {
          try {
            const decoded = decodeAlpha(bytes);
            if (includeAlphaStats) inspection.alpha = alphaStats(decoded.alpha);
            if (deriveMask) inspection.mask = deriveMask(decoded.alpha, decoded.width, decoded.height);
          } catch (error) {
            findings.push({ id: entry.id, path: file.path, severity: "warning", code: "alpha_decode_failed", detail: error.message });
          }
        }
      }
      inspections.push(inspection);
    }
    const assetFindings = inspectAssetFiles({ id: entry.id, deliverable: entry.deliverable, declaredFormat, files: inspections });
    findings.push(...assetFindings);
    findings.push(...inspectDeclaredIntegrity({ id: entry.id, declared, files: inspections }));
    assets.push({
      id: entry.id,
      category: entry.category,
      declaredStatus: entry.declaredStatus,
      releaseEligible: entry.releaseEligible,
      bytes: entry.bytes,
      files: inspections.map(({ header, alpha, mask, ...rest }) => ({
        ...rest,
        ...(header ? { width: header.width, height: header.height, colorType: header.colorType, hasAlpha: header.hasAlpha } : {}),
        ...(alpha ? { alpha } : {}),
        ...(mask ? { mask } : {}),
      })),
    });
  }

  const sortedFindings = findings
    .map((finding) => ({ ...finding, id: finding.id ?? null }))
    .sort((left, right) => compare(left.id ?? "", right.id ?? "") || compare(left.path ?? "", right.path ?? "") || compare(left.code, right.code));
  const errors = sortedFindings.filter((finding) => finding.severity === "error").length;
  const warnings = sortedFindings.filter((finding) => finding.severity === "warning").length;
  return {
    schemaVersion: PIPELINE_SCHEMA_VERSION,
    manifest: path.relative(root, manifestAbsolute).split(path.sep).join("/"),
    ok: errors === 0,
    summary: { ...report.summary, errors, warnings, releaseEligible: report.assets.filter((asset) => asset.releaseEligible).length },
    packaging: { status: "not_implemented", reason: "engine-specific atlas/runtime encoding is not selected; see docs/implementation/technology.md" },
    findings: sortedFindings,
    assets,
  };
}

function alphaStats(alpha) {
  let transparent = 0;
  let opaque = 0;
  for (const value of alpha) {
    if (value === 0) transparent += 1;
    else if (value === 255) opaque += 1;
  }
  const total = alpha.length || 1;
  return { transparentRatio: transparent / total, opaqueRatio: opaque / total };
}

const compare = (left, right) => (left < right ? -1 : left > right ? 1 : 0);

export function renderPipelineMarkdown(result) {
  const lines = [
    "# Asset pipeline check",
    "",
    `Result: **${result.ok ? "no errors" : "errors found"}** (errors ${result.summary.errors}, warnings ${result.summary.warnings})`,
    `Packaging: ${result.packaging.status} (${result.packaging.reason})`,
    "",
    `Assets: ${result.summary.total} total; missing ${result.summary.missing}, draft ${result.summary.draft}, ready ${result.summary.ready}, invalid ${result.summary.invalid}, placeholder ${result.summary.placeholder}; release-eligible ${result.summary.releaseEligible}.`,
    "",
  ];
  const problems = result.findings.filter((finding) => finding.severity !== "info");
  if (problems.length === 0) lines.push("No error or warning findings.");
  for (const finding of problems) {
    lines.push(`- [${finding.severity}] ${finding.id ?? "-"} ${finding.code}${finding.path ? ` (${finding.path})` : ""}: ${finding.detail}`);
  }
  return `${lines.join("\n")}\n`;
}

export const AssetTool = {
  runAssetPipeline,
  readPngHeader,
  parseDeclaredFormat,
  inspectAssetFiles,
  inspectCompositeTuples,
  inspectDeclaredIntegrity,
  renderPipelineMarkdown,
};

async function writeReports(root, outputDirectory, result) {
  const target = path.resolve(root, outputDirectory);
  if (target !== root && !target.startsWith(`${root}${path.sep}`)) throw new Error("Output directory must be inside the repository");
  await mkdir(target, { recursive: true });
  const realTarget = await realpath(target);
  if (realTarget !== root && !realTarget.startsWith(`${root}${path.sep}`)) throw new Error("Output directory must be inside the repository");
  const written = [];
  for (const [name, content] of [["asset-pipeline-report.json", `${JSON.stringify(result, null, 2)}\n`], ["asset-pipeline-report.md", renderPipelineMarkdown(result)]]) {
    const file = path.join(realTarget, name);
    try {
      const stats = await lstat(file);
      if (stats.isSymbolicLink() || !stats.isFile()) throw new Error(`Refusing to overwrite non-regular file: ${name}`);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    await writeFile(file, content, "utf8");
    written.push(path.relative(root, file).split(path.sep).join("/"));
  }
  return written;
}

export function parsePipelineArgs(args) {
  const result = { manifestPath: "data/assets/asset-manifest.json", outputDirectory: null, includeAlphaStats: true };
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--root" && args[index + 1]) result.repositoryRoot = args[++index];
    else if (args[index] === "--manifest" && args[index + 1]) result.manifestPath = args[++index];
    else if (args[index] === "--out-dir" && args[index + 1]) result.outputDirectory = args[++index];
    else if (args[index] === "--headers-only") result.includeAlphaStats = false;
    else throw new Error(`Unknown or incomplete argument: ${args[index]}`);
  }
  if (!result.repositoryRoot) result.repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parsePipelineArgs(process.argv.slice(2));
    const root = await realpath(options.repositoryRoot);
    const result = await runAssetPipeline({ manifestPath: options.manifestPath, repositoryRoot: root, includeAlphaStats: options.includeAlphaStats });
    if (options.outputDirectory) {
      process.stdout.write(`${(await writeReports(root, options.outputDirectory, result)).join("\n")}\n`);
    } else {
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    }
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
