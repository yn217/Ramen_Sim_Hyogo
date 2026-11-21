#!/usr/bin/env node
import { readFile, readdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const validStatuses = new Set(["planned", "draft", "review", "approved", "integrated"]);
const releaseStatuses = new Set(["approved", "integrated"]);

export async function auditManifest({ manifestPath, repositoryRoot }) {
  const absoluteRoot = path.resolve(repositoryRoot);
  const source = JSON.parse(await readFile(manifestPath, "utf8"));
  const definitions = new Set(Array.isArray(source.statusDefinitions) ? source.statusDefinitions : []);
  const assets = Array.isArray(source.assets) ? source.assets : [];
  const counts = new Map();
  for (const asset of assets) {
    if (asset && typeof asset.id === "string") counts.set(asset.id, (counts.get(asset.id) ?? 0) + 1);
  }

  const findings = [];
  const entries = [];
  for (const [index, asset] of assets.entries()) {
    const issues = [];
    const id = typeof asset?.id === "string" ? asset.id : null;
    if (!id) issues.push("invalid_id");
    else if (counts.get(id) > 1) issues.push("duplicate_id");
    const statusValid = typeof asset?.status === "string" && validStatuses.has(asset.status) &&
      (definitions.size === 0 || definitions.has(asset.status));
    if (!statusValid) issues.push("invalid_status");

    const deliverable = typeof asset?.deliverable === "string" ? asset.deliverable : "";
    const normalized = deliverable.replaceAll("\\", "/");
    const directory = normalized.endsWith("/");
    const relative = directory ? normalized.slice(0, -1) : normalized;
    const hasTraversal = relative.split("/").includes("..") || path.isAbsolute(deliverable) || /^[A-Za-z]:/.test(deliverable);
    let physical = { path: deliverable || null, kind: directory ? "directory" : "file", exists: false, files: [] };
    if (!relative || hasTraversal) {
      issues.push(hasTraversal ? "path_traversal" : "missing_deliverable_path");
    } else {
      const absolute = path.resolve(absoluteRoot, relative);
      const insideRoot = absolute === absoluteRoot || absolute.startsWith(`${absoluteRoot}${path.sep}`);
      if (!insideRoot) {
        issues.push("path_traversal");
      } else {
        try {
          const [resolvedRoot, resolvedTarget, targetStat] = await Promise.all([realpath(absoluteRoot), realpath(absolute), stat(absolute)]);
          if (resolvedTarget !== resolvedRoot && !resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`)) {
            issues.push("path_traversal");
          } else {
          physical.exists = directory ? targetStat.isDirectory() : targetStat.isFile();
          if (!physical.exists) issues.push("deliverable_type_mismatch");
          if (physical.exists && directory) {
            physical.files = await listFiles(absolute, absoluteRoot);
          }
          }
        } catch (error) {
          if (error?.code === "ENOENT" || error?.code === "ENOTDIR") issues.push("missing_deliverable");
          else throw error;
        }
      }
    }
    const releaseBlockers = [];
    if (!statusValid || !releaseStatuses.has(asset?.status)) releaseBlockers.push("status_not_release_ready");
    if (!physical.exists || (directory && physical.files.length === 0)) releaseBlockers.push("deliverable_not_present");
    if (asset?.releaseAllowed === false) releaseBlockers.push("manifest_release_prohibited");
    else if (asset?.releaseAllowed !== true) releaseBlockers.push("manifest_release_not_explicit");
    if (asset?.licenseStatus !== "approved") {
      const licenseStatusIsMissing = typeof asset?.licenseStatus !== "string" || asset.licenseStatus.trim().length === 0;
      releaseBlockers.push(licenseStatusIsMissing ? "license_status_not_explicit" : "license_not_approved");
    }
    if (asset?.placeholder === true) releaseBlockers.push("placeholder_not_release_ready");
    const eligible = releaseBlockers.length === 0 && issues.length === 0;
    const entry = {
      index,
      id,
      declaredStatus: asset?.status ?? null,
      statusValid,
      physical,
      releaseEligible: eligible,
      declaredReleaseAllowed: typeof asset?.releaseAllowed === "boolean" ? asset.releaseAllowed : null,
      declaredLicenseStatus: asset?.licenseStatus ?? null,
      releaseBlockers,
      issues,
    };
    entries.push(entry);
    for (const code of issues) findings.push({ index, id, code });
  }
  return { manifest: path.resolve(manifestPath), repositoryRoot: absoluteRoot, total: assets.length, findings, assets: entries };
}

async function listFiles(directory, root) {
  const files = [];
  async function visit(current) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) await visit(full);
      else if (entry.isFile()) files.push(path.relative(root, full).split(path.sep).join("/"));
    }
  }
  await visit(directory);
  return files.sort();
}

function parseArgs(args) {
  const result = {};
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--manifest" && args[i + 1]) result.manifestPath = args[++i];
    else if (args[i] === "--root" && args[i + 1]) result.repositoryRoot = args[++i];
    else if (args[i] === "--release") result.release = true;
    else throw new Error(`Unknown or incomplete argument: ${args[i]}`);
  }
  if (!result.manifestPath || !result.repositoryRoot) throw new Error("Usage: node tools/assets/audit-manifest.mjs --manifest <path> --root <repository-root> [--release]");
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const report = await auditManifest(options);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    if (report.findings.length || (options.release && report.assets.some((asset) => !asset.releaseEligible))) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
