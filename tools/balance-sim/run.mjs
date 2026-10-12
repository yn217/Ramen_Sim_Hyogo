// BALSIM01 headless runner. Requires a prior `npm run build:domain` (emits dist/).
// Usage: node tools/balance-sim/run.mjs [--scenario <id>] [--out <dir>]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const read = (relativePath) => JSON.parse(readFileSync(`${root}/${relativePath}`, "utf8"));

const args = process.argv.slice(2);
const flag = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

const simulator = await import(pathToFileURL(`${root}/dist/src/systems/balance/simulator.js`).href);
const prototype = await import(pathToFileURL(`${root}/dist/src/systems/cooking/prototype/index.js`).href);

const catalogue = prototype.createPrototypeCatalog(read("data/ingredients/catalog.prototype.json"), read("data/techniques/catalog.prototype.json"));
const rules = read("data/balance/cooking-prototype-rules.json");
const config = read("data/balance/simulation-config.json");
const only = flag("--scenario");
const scenarios = config.scenarios.filter((scenario) => !only || scenario.id === only);
if (scenarios.length === 0) throw new Error(`no scenario matches ${only}`);

const reports = scenarios.map((scenario) => simulator.runBalanceSimulation({ catalogue, rules, config, scenario }));

const outDir = flag("--out");
if (outDir) {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(`${outDir}/balsim-report.json`, `${JSON.stringify(reports, null, 2)}\n`);
  writeFileSync(`${outDir}/balsim-report.md`, simulator.formatReportMarkdown(reports));
  console.log(`Wrote ${outDir}/balsim-report.json and balsim-report.md`);
} else {
  console.log(simulator.formatReportMarkdown(reports));
}
