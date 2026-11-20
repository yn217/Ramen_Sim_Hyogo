#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { buildAssetReport } from "./report-manifest.mjs";

const execFileAsync = promisify(execFile);
const columns = ["asset_id", "group", "manifest_status", "report_category", "deliverable", "file_count", "total_bytes", "single_file_sha256", "file_set_sha256", "declared_runtime_use", "license_status", "release_allowed", "vessel_id", "surface_region", "soup_visual_asset_id", "noodle_visual_asset_id", "report_issues", "release_blockers", "declared_sha256", "hash_status", "png_width", "png_height", "png_bit_depth", "png_color_type", "alpha_channel_header", "alpha_coverage", "pixi_review_status", "user_approval", "geometry_review", "runtime_reference_trace", "tracking_issues", "integration_status", "source_commit"];
const notDeclared = "NOT_DECLARED";

export async function exportReviewInventory({ repositoryRoot, manifestPath, sourceCommit, trackingIssues = "#141;#13" }) {
  if (!/^[0-9a-f]{40}$/i.test(sourceCommit ?? "")) throw new Error("--source-commit must be a full 40-character commit SHA");
  const root = path.resolve(repositoryRoot);
  const manifestRelative = path.relative(root, path.resolve(manifestPath)).split(path.sep).join("/");
  if (!manifestRelative || manifestRelative.startsWith("../") || path.isAbsolute(manifestRelative)) throw new Error("Manifest must be inside repository root");

  const tree = await gitTree(root, sourceCommit);
  const manifestEntry = tree.get(manifestRelative);
  if (!manifestEntry || manifestEntry.mode !== "100644" || await gitBlobHash(root, manifestRelative) !== manifestEntry.oid) {
    throw new Error(`Manifest is missing, untracked, or differs from source commit ${sourceCommit}: ${manifestRelative}`);
  }

  const report = await buildAssetReport({ manifestPath: path.resolve(manifestPath), repositoryRoot: root });
  const manifest = JSON.parse(await readFile(path.resolve(manifestPath), "utf8"));
  const definitions = new Map((manifest.assets ?? []).map((asset) => [asset.id, asset]));
  const worktreeHashes = await gitBlobHashes(root, report.assets.flatMap((asset) => asset.files.map((file) => file.path)));
  for (const asset of report.assets) {
    const definition = definitions.get(asset.id);
    if (!definition) throw new Error(`Manifest/report mismatch for ${asset.id}`);
    const deliverable = String(definition.deliverable ?? "").replaceAll("\\", "/");
    const directory = deliverable.endsWith("/");
    const prefix = directory ? deliverable : null;
    const expected = [...tree.keys()].filter((file) => directory ? file.startsWith(prefix) : file === deliverable).sort();
    const actual = asset.files.map((file) => file.path).sort();
    if (expected.length !== actual.length || expected.some((file, index) => file !== actual[index])) {
      throw new Error(`${asset.id} deliverable differs from tracked files at ${sourceCommit}; refusing local/untracked or missing files`);
    }
    for (const file of asset.files) {
      const entry = tree.get(file.path);
      if (!entry || entry.mode !== "100644" && entry.mode !== "100755" || worktreeHashes.get(file.path) !== entry.oid) {
        throw new Error(`${asset.id} contains a file that is untracked or differs from source commit: ${file.path}`);
      }
    }
  }

  const rows = await Promise.all(report.assets.map(async (asset) => {
    const entry = definitions.get(asset.id);
    const files = asset.files;
    const singleHash = files.length === 1 ? files[0].sha256 : notDeclared;
    const fileSetHash = files.length ? sha256(JSON.stringify(files)) : notDeclared;
    const png = asset.deliverable?.toLowerCase().endsWith(".png") && files.length === 1 ? await readPngHeader(path.resolve(root, files[0].path)) : null;
    const declaredHash = typeof entry.sha256 === "string" ? entry.sha256 : notDeclared;
    const hashStatus = files.length === 0 ? "MISSING" : declaredHash === notDeclared ? "NOT_DECLARED" : files.length === 1 && declaredHash.toLowerCase() === singleHash ? "MATCH" : "MISMATCH";
    const value = (candidate) => candidate == null || candidate === "" ? notDeclared : String(candidate);
    const row = {
      asset_id: asset.id, group: value(entry.group), manifest_status: value(entry.status), report_category: asset.category,
      deliverable: asset.deliverable ?? notDeclared, file_count: String(files.length), total_bytes: String(asset.bytes),
      single_file_sha256: singleHash, file_set_sha256: fileSetHash, declared_runtime_use: entry.runtimeUse === true ? "true" : entry.runtimeUse === false ? "false" : notDeclared,
      license_status: value(entry.licenseStatus), release_allowed: typeof entry.releaseAllowed === "boolean" ? String(entry.releaseAllowed) : notDeclared,
      vessel_id: value(entry.vesselId), surface_region: value(entry.surfaceRegion), soup_visual_asset_id: value(entry.soupVisualAssetId), noodle_visual_asset_id: value(entry.noodleVisualAssetId),
      report_issues: asset.issues.join(";"), release_blockers: asset.releaseBlockers.join(";"), declared_sha256: declaredHash, hash_status: hashStatus,
      png_width: png?.width ?? "NOT_INSPECTED", png_height: png?.height ?? "NOT_INSPECTED", png_bit_depth: png?.bitDepth ?? "NOT_INSPECTED", png_color_type: png?.colorType ?? "NOT_INSPECTED",
      alpha_channel_header: png ? png.alpha ? "PRESENT" : "NO_EXPLICIT_ALPHA_CHANNEL_TRNS_UNINSPECTED" : "NOT_INSPECTED", alpha_coverage: "NOT_INSPECTED", pixi_review_status: "UNKNOWN", user_approval: "NOT_RECORDED",
      geometry_review: "UNKNOWN", runtime_reference_trace: "NOT_TRACED", tracking_issues: asset.id.startsWith("NSC") ? "#141;#112;#119" : trackingIssues, integration_status: `MAIN_AT_SOURCE_COMMIT`, source_commit: sourceCommit,
    };
    return columns.map((column) => csvCell(row[column])).join(",");
  }));
  return `${columns.map(csvCell).join(",")}\n${rows.join("\n")}\n`;
}

async function gitTree(root, commit) {
  const { stdout } = await execFileAsync("git", ["-C", root, "ls-tree", "-r", "-z", "--full-tree", commit], { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 });
  const tree = new Map();
  for (const record of stdout.toString("utf8").split("\0")) {
    if (!record) continue;
    const separator = record.indexOf("\t");
    const [mode, type, oid] = record.slice(0, separator).split(" ");
    if (type === "blob") tree.set(record.slice(separator + 1), { mode, oid });
  }
  return tree;
}

async function gitBlobHash(root, relativePath) {
  const { stdout } = await execFileAsync("git", ["-C", root, "hash-object", "--", relativePath], { encoding: "utf8" });
  return stdout.trim();
}

async function gitBlobHashes(root, relativePaths) {
  const result = new Map();
  for (let index = 0; index < relativePaths.length; index += 100) {
    const paths = relativePaths.slice(index, index + 100);
    const { stdout } = await execFileAsync("git", ["-C", root, "hash-object", "--", ...paths], { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
    const hashes = stdout.trim().split(/\r?\n/);
    if (hashes.length !== paths.length) throw new Error("Could not verify every reported asset against the source tree");
    paths.forEach((file, offset) => result.set(file, hashes[offset]));
  }
  return result;
}

async function readPngHeader(file) {
  const { open } = await import("node:fs/promises");
  const handle = await open(file, "r");
  try {
    const bytes = Buffer.alloc(26);
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    if (bytesRead < 26 || !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) || bytes.toString("ascii", 12, 16) !== "IHDR") return null;
    const colorType = bytes[25];
    return { width: String(bytes.readUInt32BE(16)), height: String(bytes.readUInt32BE(20)), bitDepth: String(bytes[24]), colorType: String(colorType), alpha: colorType === 4 || colorType === 6 };
  } finally {
    await handle.close();
  }
}

function sha256(text) { return createHash("sha256").update(text, "utf8").digest("hex"); }
function csvCell(value) { const text = String(value ?? ""); return `"${text.replaceAll('"', '""')}"`; }

function parseArgs(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    if (["--root", "--manifest", "--source-commit", "--tracking-issues"].includes(args[index]) && args[index + 1]) options[{ "--root": "repositoryRoot", "--manifest": "manifestPath", "--source-commit": "sourceCommit", "--tracking-issues": "trackingIssues" }[args[index]]] = args[++index];
    else throw new Error(`Unknown or incomplete argument: ${args[index]}`);
  }
  if (!options.repositoryRoot || !options.manifestPath || !options.sourceCommit) throw new Error("Usage: node tools/assets/export-review-inventory.mjs --root <repo> --manifest <path> --source-commit <full-sha> [--tracking-issues <text>]");
  return options;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const csv = await exportReviewInventory(parseArgs(process.argv.slice(2)));
    process.stdout.write(csv);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
