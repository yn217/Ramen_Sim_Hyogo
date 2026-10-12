import { readFileSync } from "node:fs";
import { evaluateRecipe, type PrototypeRecipe, type PrototypeRules } from "../systems/cooking/prototype/index.js";
import { loadPrototypeCatalog } from "../systems/cooking/prototype/node-loader.js";

const catalog = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const rules = JSON.parse(readFileSync("data/balance/cooking-prototype-rules.json", "utf8")) as PrototypeRules;
const examples = JSON.parse(readFileSync("data/recipes/examples.prototype.json", "utf8")) as { recipes: PrototypeRecipe[] };

// Runnable domain demonstration; preview only, so no wallet or inventory is consumed.
for (const recipe of examples.recipes) {
  const result = evaluateRecipe(recipe, catalog, rules);
  console.log(JSON.stringify({ recipeId: recipe.id, ...result }));
}
