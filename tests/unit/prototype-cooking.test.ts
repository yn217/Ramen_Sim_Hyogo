import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluateRecipe, type PrototypeCatalogue, type PrototypeRules, type PrototypeRecipe } from "../../src/systems/cooking/prototype/index.js";
const load = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as any;
describe("prototype cooking evaluator", () => {
  it("matches all three JSON fixtures", () => {
    const catalogue = { ingredients: load("../../data/ingredients/catalog.prototype.json").ingredients, techniques: load("../../data/techniques/catalog.prototype.json").techniques } as PrototypeCatalogue;
    const rules = load("../../data/balance/cooking-prototype-rules.json") as PrototypeRules;
    for (const recipe of load("../../data/recipes/examples.prototype.json").recipes as PrototypeRecipe[]) expect(evaluateRecipe(recipe, catalogue, rules)).toEqual((recipe as any).expectedPrototypeEvaluation);
  });
});
