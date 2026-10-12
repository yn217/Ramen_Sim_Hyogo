import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const failures = [];
const readJson = (file) => {
  try { return JSON.parse(fs.readFileSync(path.join(root, file), "utf8")); }
  catch (error) { failures.push(`${file}: invalid JSON (${error.message})`); return null; }
};

const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
  const relative = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(relative) : relative.endsWith(".json") ? [relative] : [];
});

const jsonFiles = walk("data");
jsonFiles.forEach(readJson);

const flattenKeys = (value, prefix = "") => Object.entries(value ?? {}).flatMap(([key, child]) => {
  const full = prefix ? `${prefix}.${key}` : key;
  return child && typeof child === "object" && !Array.isArray(child) ? flattenKeys(child, full) : [full];
});
const jaFiles = fs.existsSync(path.join(root, "locales/ja")) ? fs.readdirSync(path.join(root, "locales/ja")).filter((f) => f.endsWith(".json")) : [];
for (const file of jaFiles) {
  const ja = flattenKeys(readJson(`locales/ja/${file}`));
  const en = flattenKeys(readJson(`locales/en/${file}`));
  for (const key of ja) if (!en.includes(key)) failures.push(`locales/${file}: missing en key ${key}`);
  for (const key of en) if (!ja.includes(key)) failures.push(`locales/${file}: missing ja key ${key}`);
}

const registry = readJson("data/implementation/module-registry.json");
const ids = new Set((registry?.modules ?? []).map((module) => module.id));
for (const module of registry?.modules ?? []) for (const dependency of module.depends_on ?? []) {
  if (!ids.has(dependency)) failures.push(`module ${module.id}: missing dependency ${dependency}`);
}

let arrangementSummary;
let balanceCoverageSummary;
try {
  execFileSync(process.execPath, ["node_modules/typescript/bin/tsc", "--project", "tsconfig.json", "--outDir", "dist"], { cwd: root, stdio: "pipe" });
  const { validatePrototypeData } = await import("../validate-prototype-data.mjs");
  const { validateArrangementData } = await import("../validate-arrangement-data.mjs");
  const { validateBalanceData } = await import("../validate-balance-data.mjs");
  validatePrototypeData();
  arrangementSummary = validateArrangementData();
  balanceCoverageSummary = validateBalanceData();
}
catch (error) { failures.push(error.message); }

if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`Validated ${jsonFiles.length} data JSON files, ${jaFiles.length} locale pairs, ${registry?.modules?.length ?? 0} module dependencies, ${arrangementSummary.templates} draft arrangement templates across ${arrangementSummary.vessels} vessels, and BAL01 story-seed coverage (${balanceCoverageSummary.ingredientsCovered}/${balanceCoverageSummary.ingredientsTotal} ingredients, ${balanceCoverageSummary.techniquesCovered}/${balanceCoverageSummary.techniquesTotal} techniques; ${balanceCoverageSummary.unresolved} planned entries unresolved).`);
