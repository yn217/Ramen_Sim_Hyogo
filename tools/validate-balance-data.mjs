import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BalanceLoader, validateBalanceAssetReferences, validateStoryUnlockCoverage } from "../dist/src/systems/balance/catalog.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (relativePath) => JSON.parse(readFileSync(`${root}/${relativePath}`, "utf8"));

/** Validate all implemented BAL01 data while surfacing intentionally incomplete narrative coverage. */
export function validateBalanceData(data = {
  catalog: read("data/balance/catalog.json"),
  ingredients: read("data/ingredients/story-unlock-ingredients.json"),
  techniques: read("data/techniques/story-unlock-techniques.json"),
  assets: read("data/assets/asset-manifest.json"),
}) {
  const catalog = new BalanceLoader(data.catalog).loadValidated();
  const ingredients = data.ingredients?.items;
  const techniques = data.techniques?.techniques;
  if (!Array.isArray(ingredients) || !Array.isArray(techniques)) throw new Error("BAL01 story unlock seeds are invalid");

  const issues = [
    ...validateStoryUnlockCoverage(catalog, {
      ingredients: ingredients.map((item) => ({ id: item.id, visualAssetId: item.visualAssetId })),
      techniques: techniques.map((item) => ({ id: item.id })),
    }),
    ...validateBalanceAssetReferences(catalog, new Set((data.assets?.assets ?? []).map((asset) => asset.id))),
  ];
  const fatalIssues = issues.filter((issue) => !issue.startsWith("missing_catalog_ingredient:") && !issue.startsWith("missing_catalog_technique:"));
  if (fatalIssues.length) throw new Error(`BAL01 data validation failed (${fatalIssues.length}):\n${fatalIssues.join("\n")}`);

  const ingredientsCovered = ingredients.filter((item) => Object.hasOwn(catalog.ingredients, item.id)).length;
  const techniquesCovered = techniques.filter((item) => Object.hasOwn(catalog.techniques, item.id)).length;
  return {
    ingredientsCovered,
    ingredientsTotal: ingredients.length,
    techniquesCovered,
    techniquesTotal: techniques.length,
    unresolved: issues.length,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(`Validated BAL01 coverage: ${JSON.stringify(validateBalanceData())}`);
}
