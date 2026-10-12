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
      files.push({
        path: path.relative(absoluteRoot, absolutePath).split(path.sep).join("/"),
        bytes: fileStat.size,
        sha256: await hashFile(absolutePath),
      });
    }
    files.sort((left, right) => compare(left.path, right.path));
    const bytes = files.reduce((total, file) => total + file.bytes, 0);
    const category = classify(entry, declared, files.length);
    assets.push({
      id: entry.id,
      category,
      declaredStatus: entry.declaredStatus,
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

export async function writeAssetReport({ manifestPath, repositoryRoot, outputPath }) {
  const root = await realpath(repositoryRoot);
  const absoluteOutput = path.resolve(outputPath);
  if (!isWithin(root, absoluteOutput) || absoluteOutput === root) throw new Error("Report output must be inside repository root");
  const absoluteManifest = path.resolve(manifestPath);
  const report = await buildAssetReport({ manifestPath: absoluteManifest, repositoryRoot: root });
  const sourcePaths = new Set([absoluteManifest]);
  for (const asset of report.assets) for (const file of asset.files) sourcePaths.add(path.resolve(root, file.path));
  if (sourcePaths.has(absoluteOutput)) throw new Error("Report output cannot overwrite the manifest or a delivered source file");

  await mkdir(path.dirname(absoluteOutput), { recursive: true });
  const parent = await realpath(path.dirname(absoluteOutput));
  if (!isWithin(root, parent)) throw new Error("Report output must be inside repository root");
  try {
    const outputStat = await lstat(absoluteOutput);
    if (outputStat.isSymbolicLink() || !outputStat.isFile()) throw new Error("Report output must be a regular non-symlink file");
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
