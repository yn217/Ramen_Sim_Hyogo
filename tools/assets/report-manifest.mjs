#!/usr/bin/env node
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, readFile, realpath, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { auditManifest } from "./audit-manifest.mjs";

const compare = (left, right) => left < right ? -1 : left > right ? 1 : 0;

export async function buildAssetReport({ manifestPath, repositoryRoot }) {
  const absoluteRoot = await realpath(repositoryRoot);
  const absoluteManifest = path.resolve(manifestPath);
  const source = JSON.parse(await readFile(absoluteManifest, "utf8"));
  const audited = await auditManifest({ manifestPath: absoluteManifest, repositoryRoot: absoluteRoot });
  const definitions = Array.isArray(source.assets) ? source.assets : [];
  const assets = [];

  for (const entry of audited.assets) {
    const declared = definitions[entry.index];
    const paths = entry.physical.kind === "directory"
      ? entry.physical.files
      : entry.physical.exists && typeof entry.physical.path === "string"
        ? [entry.physical.path]
        : [];
    const files = [];
    for (const relativePath of paths) {
      const absolutePath = path.resolve(absoluteRoot, relativePath);
      const fileStat = await stat(absolutePath);
      if (!fileStat.isFile()) continue;
      const normalizedPath = path.relative(absoluteRoot, absolutePath).split(path.sep).join("/");
      const audio = /\.(?:ogg|opus)$/i.test(normalizedPath) ? await inspectOggAudio(absolutePath) : null;
      files.push({
        path: normalizedPath,
        bytes: fileStat.size,
        sha256: await hashFile(absolutePath),
        ...(audio ? { audio } : {}),
      });
    }
    files.sort((left, right) => compare(left.path, right.path));
    const bytes = files.reduce((total, file) => total + file.bytes, 0);
    const category = classify(entry, declared, files.length);
    assets.push({
      id: entry.id,
      category,
      declaredStatus: entry.declaredStatus,
      declaredLicenseStatus: entry.declaredLicenseStatus,
      declaredReleaseAllowed: entry.declaredReleaseAllowed,
      deliverable: typeof declared?.deliverable === "string" ? declared.deliverable.replaceAll("\\", "/") : null,
      releaseEligible: entry.releaseEligible,
      releaseBlockers: [...entry.releaseBlockers],
      issues: [...entry.issues],
      bytes,
      files,
    });
  }
  assets.sort((left, right) => compare(left.id ?? "", right.id ?? "") || compare(left.deliverable ?? "", right.deliverable ?? ""));

  const summary = { total: assets.length, missing: 0, draft: 0, ready: 0, invalid: 0, placeholder: 0, bytes: 0 };
  for (const asset of assets) {
    summary[asset.category] += 1;
    summary.bytes += asset.bytes;
  }
  return {
    schemaVersion: 1,
    manifest: path.relative(absoluteRoot, absoluteManifest).split(path.sep).join("/"),
    summary,
    assets,
  };
}

/** Reads Ogg page headers without decoding audio; unknown codecs are reported, never guessed. */
export async function inspectOggAudio(filePath) {
  let pending = Buffer.alloc(0);
  let codec = null;
  let channelCount = null;
  let sampleRateHz = null;
  let maxGranule = 0n;
  let opusPreSkip = 0;
  let endGranule = null;
  let sawPage = false;
  let streamSerial = null;
  let previousSequence = null;
  let packetParts = [];
  let packetBytes = 0;

  const consumePage = (page) => {
    if (page.toString("ascii", 0, 4) !== "OggS" || page[4] !== 0) throw new Error("invalid_ogg_page");
    const serial = page.readUInt32LE(14);
    const sequence = page.readUInt32LE(18);
    if (streamSerial !== null && serial !== streamSerial) throw new Error("ogg_multiple_logical_streams_unsupported");
    if (previousSequence !== null && sequence !== ((previousSequence + 1) >>> 0)) throw new Error("ogg_page_sequence_gap");
    streamSerial = serial;
    previousSequence = sequence;
    sawPage = true;
    const granule = page.readBigUInt64LE(6);
    if (granule !== 0xffffffffffffffffn && granule > maxGranule) maxGranule = granule;
    if ((page[5] & 4) !== 0 && granule !== 0xffffffffffffffffn) endGranule = granule;

    if (codec) return;
    const segmentCount = page[26];
    let bodyOffset = 27 + segmentCount;
    for (let index = 0; index < segmentCount; index += 1) {
      const length = page[27 + index];
      if (packetBytes < 64) {
        const take = Math.min(length, 64 - packetBytes);
        if (take > 0) packetParts.push(page.subarray(bodyOffset, bodyOffset + take));
        packetBytes += take;
      }
      bodyOffset += length;
      if (length < 255) {
        const packet = Buffer.concat(packetParts, packetBytes);
        if (packet.length >= 30 && packet[0] === 1 && packet.toString("ascii", 1, 7) === "vorbis") {
          codec = "vorbis";
          channelCount = packet[11];
          sampleRateHz = packet.readUInt32LE(12);
        } else if (packet.length >= 19 && packet.toString("ascii", 0, 8) === "OpusHead") {
          codec = "opus";
          channelCount = packet[9];
          opusPreSkip = packet.readUInt16LE(10);
          sampleRateHz = 48000;
        } else {
          // Ogg Opus/Vorbis identification must be the first packet; don't infer from extension.
          codec = "unsupported";
        }
        packetParts = [];
        packetBytes = 0;
        break;
      }
      if (packetBytes >= 64) {
        codec = "unsupported";
        break;
      }
    }
  };

  try {
    for await (const chunk of createReadStream(filePath)) {
      pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
      while (pending.length >= 27) {
        if (pending.toString("ascii", 0, 4) !== "OggS" || pending[4] !== 0) throw new Error("invalid_ogg_page");
        const segmentCount = pending[26];
        if (pending.length < 27 + segmentCount) break;
        let bodyLength = 0;
        for (let index = 0; index < segmentCount; index += 1) bodyLength += pending[27 + index];
        const pageLength = 27 + segmentCount + bodyLength;
        if (pending.length < pageLength) break;
        consumePage(pending.subarray(0, pageLength));
        pending = pending.subarray(pageLength);
      }
    }
    if (pending.length !== 0 || !sawPage) throw new Error("truncated_ogg_stream");
    if (!codec || codec === "unsupported" || !channelCount || !sampleRateHz) {
      return { status: "unsupported", container: "ogg", codec: codec ?? "unknown", channelCount, sampleRateHz, durationSeconds: null };
    }
    // RFC 7845 section 4.3: zero-origin PCM position excludes encoder pre-skip.
    // Cropped/nonzero-origin streams need packet timing analysis (not performed here).
    const durationGranule = codec === "opus" ? (endGranule ?? maxGranule) : maxGranule;
    if (codec === "opus" && durationGranule < BigInt(opusPreSkip)) throw new Error("invalid_opus_granule_position");
    return {
      status: "inspected",
      container: "ogg",
      codec,
      channelCount,
      sampleRateHz,
      durationSeconds: Number(durationGranule - BigInt(codec === "opus" ? opusPreSkip : 0)) / sampleRateHz,
    };
  } catch (error) {
    const unsupportedLayout = error.message === "ogg_multiple_logical_streams_unsupported";
    return {
      status: unsupportedLayout ? "unsupported" : "invalid",
      container: "ogg",
      codec,
      channelCount,
      sampleRateHz,
      durationSeconds: null,
      issue: error.message,
    };
  }
}

export async function writeAssetReport({ manifestPath, repositoryRoot, outputPath }) {
  const root = await realpath(repositoryRoot);
  const absoluteOutput = path.resolve(outputPath);
  if (!isWithin(root, absoluteOutput) || absoluteOutput === root) throw new Error("Report output must be inside repository root");
  const absoluteManifest = path.resolve(manifestPath);
  const report = await buildAssetReport({ manifestPath: absoluteManifest, repositoryRoot: root });
  const sourcePaths = new Set([absoluteManifest]);
  for (const asset of report.assets) for (const file of asset.files) sourcePaths.add(path.resolve(root, file.path));
  if (sourcePaths.has(absoluteOutput)) throw new Error("Report output cannot overwrite the manifest or a delivered source file");
  const canonicalSourcePaths = new Set(await Promise.all([...sourcePaths].map((source) => realpath(source))));

  await mkdir(path.dirname(absoluteOutput), { recursive: true });
  const parent = await realpath(path.dirname(absoluteOutput));
  if (!isWithin(root, parent)) throw new Error("Report output must be inside repository root");
  try {
    const outputStat = await lstat(absoluteOutput);
    if (outputStat.isSymbolicLink() || !outputStat.isFile()) throw new Error("Report output must be a regular non-symlink file");
    if (canonicalSourcePaths.has(await realpath(absoluteOutput))) throw new Error("Report output cannot overwrite the manifest or a delivered source file");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }

  await writeFile(absoluteOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  return report;
}

async function hashFile(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

function classify(entry, declared, fileCount) {
  if (declared?.placeholder === true && fileCount > 0) return "placeholder";
  if (entry.issues.some((issue) => issue !== "missing_deliverable")) return "invalid";
  if (fileCount === 0) return "missing";
  if (entry.releaseEligible) return "ready";
  return "draft";
}

function isWithin(root, candidate) {
  return candidate === root || candidate.startsWith(`${root}${path.sep}`);
}

function parseArgs(args) {
  const result = {};
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--manifest" && args[index + 1]) result.manifestPath = args[++index];
    else if (args[index] === "--root" && args[index + 1]) result.repositoryRoot = args[++index];
    else if (args[index] === "--format" && args[index + 1]) result.format = args[++index];
    else if (args[index] === "--out" && args[index + 1]) result.output = args[++index];
    else throw new Error(`Unknown or incomplete argument: ${args[index]}`);
  }
  if (!result.manifestPath || !result.repositoryRoot || result.format !== "json") {
    throw new Error("Usage: node tools/assets/report-manifest.mjs --manifest <path> --root <repository-root> --format json [--out <relative-path>]");
  }
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.output) {
      const outputPath = path.isAbsolute(options.output) ? options.output : path.resolve(options.repositoryRoot, options.output);
      const report = await writeAssetReport({ ...options, outputPath });
      process.stdout.write(`${JSON.stringify(report.summary)}\n`);
    } else {
      const report = await buildAssetReport(options);
      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    }
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
