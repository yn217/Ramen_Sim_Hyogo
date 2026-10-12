#!/usr/bin/env node
// BUILD01: distribution pre-check (engine-independent).
// Pure evaluation lives in evaluateRelease(); the CLI in this file only gathers
// inputs from the repository and writes reports. A "releasable" verdict is never
// inferred from a partial check: any failing check blocks the release.
import { readdir, readFile, lstat, mkdir, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { auditManifest } from "../assets/audit-manifest.mjs";

export const REPORT_SCHEMA_VERSION = 1;
export const RELEASE_ASSET_STATUSES = new Set(["approved", "integrated"]);
export const REQUIRED_RELEASE_DOCUMENTS = [
  "README.md",
  "docs/implementation/technology.md",
  "docs/assets/voice-cast-licensing.md",
  "data/assets/asset-manifest.json",
  "data/voices/casting.json",
];
export const LICENSE_NOTICE_CANDIDATES = ["LICENSE", "LICENSE.md", "licenses/THIRD_PARTY_NOTICES.md", "THIRD_PARTY_NOTICES.md"];
const RIGHTS_GATED_PATTERN = /rights_gated/;
const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const MAX_LISTED_IDS = 200;

/** Flattens a nested locale object into dotted keys. Non-string leaves are reported as their JSON text. */
export function flattenLocale(value, prefix = "") {
  const result = {};
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    if (prefix) result[prefix] = typeof value === "string" ? value : JSON.stringify(value);
    return result;
  }
  for (const [key, child] of Object.entries(value)) {
    Object.assign(result, flattenLocale(child, prefix ? `${prefix}.${key}` : key));
  }
  return result;
}

/**
 * Groups asset blockers by code. Every asset that is not releaseEligible contributes,
 * and assets whose rights are gated but whose license is not explicitly approved are
 * blocked even when the manifest omits licenseStatus entirely.
 */
function checkAssets(manifest, audit) {
  const declared = Array.isArray(manifest?.assets) ? manifest.assets : [];
  const groups = new Map();
  const add = (code, id) => {
    if (!groups.has(code)) groups.set(code, []);
    groups.get(code).push(id ?? "(no id)");
  };
  for (const entry of audit.assets) {
    // missing_deliverable is reported once, as the blocker deliverable_not_present below.
    for (const code of entry.issues) if (code !== "missing_deliverable") add(`integrity:${code}`, entry.id);
    for (const code of entry.releaseBlockers) add(`blocker:${code}`, entry.id);
  }
  for (const asset of declared) {
    const rightsGated = RIGHTS_GATED_PATTERN.test(String(asset?.production_method ?? "")) || asset?.characterId != null;
    if (rightsGated && asset?.licenseStatus !== "approved") add("rights:third_party_unverified", asset?.id ?? null);
  }
  const checks = [];
  for (const [code, ids] of [...groups.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const unique = [...new Set(ids)].sort();
    checks.push({
      id: `asset:${code}`,
      title: `Asset release gate: ${code}`,
      status: "fail",
      count: unique.length,
      items: unique.slice(0, MAX_LISTED_IDS),
    });
  }
  if (checks.length === 0) {
    checks.push({ id: "asset:release-gate", title: "Asset release gate", status: "pass", count: 0, items: [] });
  }
  return checks;
}

function checkVoices(casting) {
  const voices = Array.isArray(casting?.voices) ? casting.voices : [];
  const unverified = voices.filter((voice) => voice?.rightsStatus !== "approved").map((voice) => voice?.id ?? "(no id)");
  const unrecorded = voices.filter((voice) => voice?.softwareProductName == null).map((voice) => voice?.id ?? "(no id)");
  const notGenerated = voices.filter((voice) => voice?.assetState === "not_generated").map((voice) => voice?.id ?? "(no id)");
  return [
    {
      id: "voice:rights",
      title: "Voice rights approved for distribution",
      status: unverified.length === 0 ? "pass" : "fail",
      count: unverified.length,
      items: unverified,
    },
    {
      id: "voice:product-recorded",
      title: "Voice software product, version and license recorded",
      status: unrecorded.length === 0 ? "pass" : "fail",
      count: unrecorded.length,
      items: unrecorded,
    },
    {
      id: "voice:generated",
      title: "Generated voice files present (informational; the game can ship silent)",
      status: "info",
      count: notGenerated.length,
      items: notGenerated,
    },
  ];
}

function checkDocuments(existingPaths, requiredPaths) {
  const existing = new Set(existingPaths);
  const missing = requiredPaths.filter((file) => !existing.has(file));
  return {
    id: "docs:required",
    title: "Required release documents present",
    status: missing.length === 0 ? "pass" : "fail",
    count: missing.length,
    items: missing,
  };
}

function checkLicenseNotice(noticeFiles) {
  const present = noticeFiles.filter((file) => typeof file.content === "string" && file.content.trim().length > 0).map((file) => file.path);
  return {
    id: "license:notice",
    title: "Third-party license notice file present and non-empty",
    status: present.length > 0 ? "pass" : "fail",
    count: present.length > 0 ? 0 : 1,
    items: present.length > 0 ? present : [`none of: ${LICENSE_NOTICE_CANDIDATES.join(", ")}`],
  };
}

function checkVersion(packageJson) {
  const version = packageJson?.version;
  const valid = typeof version === "string" && VERSION_PATTERN.test(version);
  return {
    id: "version:package",
    title: "Build version string in package.json",
    status: valid ? "pass" : "fail",
    count: valid ? 0 : 1,
    items: valid ? [version] : [`package.json version is ${version === undefined ? "missing" : JSON.stringify(version)}`],
  };
}

/** locales: [{ file, ja: flat-map, en: flat-map }] where a null side means the file is absent. */
function checkLocales(locales) {
  const items = [];
  for (const pair of locales) {
    if (pair.ja === null || pair.en === null) {
      items.push(`${pair.file}: missing ${pair.ja === null ? "ja" : "en"} file`);
      continue;
    }
    for (const key of Object.keys(pair.ja)) {
      if (!(key in pair.en)) items.push(`${pair.file}: ${key} missing en`);
      else if (pair.en[key].trim() === "") items.push(`${pair.file}: ${key} empty en`);
      if (pair.ja[key].trim() === "") items.push(`${pair.file}: ${key} empty ja`);
    }
    for (const key of Object.keys(pair.en)) {
      if (!(key in pair.ja)) items.push(`${pair.file}: ${key} missing ja`);
    }
  }
  return {
    id: "locale:symmetry",
    title: "Japanese and English locale keys are symmetric and non-empty",
    status: items.length === 0 && locales.length > 0 ? "pass" : "fail",
    count: items.length,
    items: items.slice(0, MAX_LISTED_IDS),
  };
}

/**
 * Pure release evaluation.
 * @param {{
 *   manifest: object, audit: object, casting: object, existingPaths: string[],
 *   licenseNotices: Array<{path: string, content: string | null}>,
 *   packageJson: object | null,
 *   locales: Array<{file: string, ja: Record<string,string> | null, en: Record<string,string> | null}>,
 * }} input
 */
export function evaluateRelease(input) {
  const checks = [
    ...checkAssets(input.manifest, input.audit),
    ...checkVoices(input.casting),
    checkDocuments(input.existingPaths, REQUIRED_RELEASE_DOCUMENTS),
    checkLicenseNotice(input.licenseNotices),
    checkVersion(input.packageJson),
    checkLocales(input.locales),
  ];
  const failing = checks.filter((check) => check.status === "fail");
  return {
    schemaVersion: REPORT_SCHEMA_VERSION,
    verdict: failing.length === 0 ? "releasable" : "blocked",
    releasable: failing.length === 0,
    failingChecks: failing.length,
    checks,
  };
}

export function renderReleaseMarkdown(report) {
  const lines = [
    "# Release check",
    "",
    `Verdict: **${report.verdict}** (${report.failingChecks} failing checks)`,
    "",
    "| Check | Status | Count |",
    "| --- | --- | ---: |",
    ...report.checks.map((check) => `| ${check.id} | ${check.status} | ${check.count} |`),
    "",
  ];
  for (const check of report.checks.filter((item) => item.status === "fail")) {
    lines.push(`## ${check.id}`, "", check.title, "");
    for (const item of check.items) lines.push(`- ${item}`);
    if (check.count > check.items.length) lines.push(`- ... ${check.count - check.items.length} more`);
    lines.push("");
  }
  return `${lines.join("\n")}`;
}

async function readText(absolute) {
  try {
    return await readFile(absolute, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

async function listRelativeFiles(root, directory) {
  const absolute = path.join(root, directory);
  try {
    const entries = await readdir(absolute, { withFileTypes: true });
    return entries.filter((entry) => entry.isFile()).map((entry) => `${directory}/${entry.name}`);
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
}

/** Collects repository inputs for evaluateRelease without writing anything. */
export async function collectReleaseInputs({ repositoryRoot, manifestPath, castingPath }) {
  const root = await realpath(repositoryRoot);
  const manifestAbsolute = path.resolve(root, manifestPath);
  const audit = await auditManifest({ manifestPath: manifestAbsolute, repositoryRoot: root });
  const manifest = JSON.parse(await readFile(manifestAbsolute, "utf8"));
  const casting = JSON.parse(await readFile(path.resolve(root, castingPath), "utf8"));
  const existingPaths = [];
  for (const file of REQUIRED_RELEASE_DOCUMENTS) if ((await readText(path.join(root, file))) !== null) existingPaths.push(file);
  const licenseNotices = [];
  for (const candidate of LICENSE_NOTICE_CANDIDATES) {
    licenseNotices.push({ path: candidate, content: await readText(path.join(root, candidate)) });
  }
  const packageText = await readText(path.join(root, "package.json"));
  const packageJson = packageText === null ? null : JSON.parse(packageText);
  const locales = [];
  const jaFiles = new Set(await listJsonNames(root, "locales/ja"));
  const enFiles = new Set(await listJsonNames(root, "locales/en"));
  for (const file of new Set([...jaFiles, ...enFiles])) {
    const ja = jaFiles.has(file) ? flattenStrings(JSON.parse(await readFile(path.join(root, "locales/ja", file), "utf8"))) : null;
    const en = enFiles.has(file) ? flattenStrings(JSON.parse(await readFile(path.join(root, "locales/en", file), "utf8"))) : null;
    locales.push({ file, ja, en });
  }
  locales.sort((left, right) => (left.file < right.file ? -1 : left.file > right.file ? 1 : 0));
  return { manifest, audit, casting, existingPaths, licenseNotices, packageJson, locales };
}

function flattenStrings(value) {
  return flattenLocale(value);
}

async function listJsonNames(root, directory) {
  return (await listRelativeFiles(root, directory)).map((file) => path.posix.basename(file)).filter((name) => name.endsWith(".json"));
}

/** Writes release-check.json and release-check.md inside the repository only. */
export async function writeReleaseReports({ repositoryRoot, outputDirectory, report }) {
  const root = await realpath(repositoryRoot);
  const target = path.resolve(root, outputDirectory);
  if (target !== root && !target.startsWith(`${root}${path.sep}`)) throw new Error("Output directory must be inside the repository");
  await mkdir(target, { recursive: true });
  const realTarget = await realpath(target);
  if (realTarget !== root && !realTarget.startsWith(`${root}${path.sep}`)) throw new Error("Output directory must be inside the repository");
  const written = [];
  for (const name of ["release-check.json", "release-check.md"]) {
    const file = path.join(realTarget, name);
    try {
      const stats = await lstat(file);
      if (stats.isSymbolicLink() || !stats.isFile()) throw new Error(`Refusing to overwrite non-regular file: ${name}`);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    const content = name.endsWith(".json") ? `${JSON.stringify(report, null, 2)}\n` : `${renderReleaseMarkdown(report)}\n`;
    await writeFile(file, content, "utf8");
    written.push(path.relative(root, file).split(path.sep).join("/"));
  }
  return written;
}

export const BuildReleasePipeline = {
  evaluateRelease,
  renderReleaseMarkdown,
  collectReleaseInputs,
  writeReleaseReports,
  flattenLocale,
};

function parseArgs(args) {
  const result = { manifestPath: "data/assets/asset-manifest.json", castingPath: "data/voices/casting.json", outputDirectory: null };
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--root" && args[index + 1]) result.repositoryRoot = args[++index];
    else if (args[index] === "--manifest" && args[index + 1]) result.manifestPath = args[++index];
    else if (args[index] === "--casting" && args[index + 1]) result.castingPath = args[++index];
    else if (args[index] === "--out-dir" && args[index + 1]) result.outputDirectory = args[++index];
    else throw new Error(`Unknown or incomplete argument: ${args[index]}`);
  }
  if (!result.repositoryRoot) result.repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const inputs = await collectReleaseInputs(options);
    const report = evaluateRelease(inputs);
    if (options.outputDirectory) {
      const written = await writeReleaseReports({ repositoryRoot: options.repositoryRoot, outputDirectory: options.outputDirectory, report });
      process.stdout.write(`${written.join("\n")}\n`);
    } else {
      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    }
    process.stderr.write(`${renderReleaseMarkdown(report).split("\n").slice(0, 3).join("\n")}\n`);
    process.exitCode = report.releasable ? 0 : 1;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
