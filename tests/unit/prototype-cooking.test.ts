import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyTechniqueToTarget, evaluateRecipe, validateRecipe, validateRecipeUnlocks, type EvaluationResult, type PrototypeCatalogue, type PrototypeRules, type PrototypeRecipe } from "../../src/systems/cooking/prototype/index.js";
const load = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as any;
describe("prototype cooking evaluator", () => {
  it("executes the independent exact-score cooking contract cases", () => {
    const catalogue = { ingredients: load("../../data/ingredients/catalog.prototype.json").ingredients, techniques: load("../../data/techniques/catalog.prototype.json").techniques } as PrototypeCatalogue;
    const rules = load("../../data/balance/cooking-prototype-rules.json") as PrototypeRules;
    const recipes = load("../../data/recipes/examples.prototype.json").recipes as PrototypeRecipe[];
    const cases = load("../../data/tests/cooking-prototype-cases.json").testCases as Array<{
      id: string;
      kind: string;
      recipeId: string;
      expectedScores: EvaluationResult["scores"];
      expectedFlavor: EvaluationResult["flavor"];
      expectedCostCoins: number;
    }>;

    const exactScoreCases = cases.filter((entry) => entry.kind === "exact_score");
    expect(exactScoreCases.map((entry) => entry.id).sort()).toEqual([
      "score_clear_chicken",
      "score_roasted_onion",
      "score_sea_breeze",
    ]);

    for (const testCase of exactScoreCases) {
      const recipe = recipes.find((entry) => entry.id === testCase.recipeId);
      expect(recipe, `${testCase.id} recipe`).toBeDefined();
      const result = evaluateRecipe(recipe!, catalogue, rules);
      expect(result.scores, `${testCase.id} scores`).toEqual(testCase.expectedScores);
      expect(result.flavor, `${testCase.id} flavor`).toEqual(testCase.expectedFlavor);
      expect(result.totalIngredientCostCoins, `${testCase.id} cost`).toBe(testCase.expectedCostCoins);
    }
  });

  it("matches all three JSON fixtures", () => {
    const catalogue = { ingredients: load("../../data/ingredients/catalog.prototype.json").ingredients, techniques: load("../../data/techniques/catalog.prototype.json").techniques } as PrototypeCatalogue;
    const rules = load("../../data/balance/cooking-prototype-rules.json") as PrototypeRules;
    for (const recipe of load("../../data/recipes/examples.prototype.json").recipes as PrototypeRecipe[]) expect(evaluateRecipe(recipe, catalogue, rules)).toEqual((recipe as any).expectedPrototypeEvaluation);
  });

  it("applies stock, seasoning and topping methods to independent recipe parts", () => {
    const ingredients = load("../../data/ingredients/catalog.prototype.json").ingredients;
    const techniques = load("../../data/techniques/catalog.prototype.json").techniques;
    const catalogue = { ingredients, techniques } as PrototypeCatalogue;
    const source = structuredClone(load("../../data/recipes/examples.prototype.json").recipes[2]) as PrototypeRecipe;
    source.broth.visualAssetId = "BRO-placeholder";
    source.broth.sourceItems[0]!.techniqueId = "";
    const unlocked = new Set(["PRO002", "AW001", "HA001"]);
    const stock = applyTechniqueToTarget(source, { kind: "broth", sourceIndex: 0 }, "tech.clear_stock", catalogue, unlocked);
    const seasoning = applyTechniqueToTarget(source, { kind: "seasoning", index: 0 }, "tech.salt_balance", catalogue, unlocked);
    const topping = applyTechniqueToTarget(source, { kind: "topping", slotId: 0 }, "tech.roast_onion", catalogue, unlocked);
    expect(stock.broth.sourceItems[0]?.techniqueId).toBe("tech.clear_stock");
    expect(stock.broth.visualAssetId).toBe("BRO001");
    expect(source.broth.sourceItems[0]?.techniqueId).toBe("");
    expect(source.broth.visualAssetId).toBe("BRO-placeholder");
    expect(seasoning.seasonings[0]?.techniqueId).toBe("tech.salt_balance");
    expect(topping.slots[0]?.techniqueId).toBe("tech.roast_onion");
    expect(source.slots[0]?.techniqueId).toBe("tech.roast_onion");
    expect(() => applyTechniqueToTarget(source, { kind: "topping", slotId: 1 }, "tech.roast_onion", catalogue)).toThrow("technique_locked:tech.roast_onion");
  });

  it("checks progress unlocks before a player confirms the recipe", () => {
    const ingredients = load("../../data/ingredients/catalog.prototype.json").ingredients;
    const techniques = load("../../data/techniques/catalog.prototype.json").techniques;
    const catalogue = { ingredients, techniques } as PrototypeCatalogue;
    const recipe = load("../../data/recipes/examples.prototype.json").recipes[2] as PrototypeRecipe;
    expect(() => validateRecipeUnlocks(recipe, catalogue, new Set())).toThrow("ingredient_locked:ingredient.chicken_bones");
    expect(() => validateRecipeUnlocks(recipe, catalogue, new Set(["PRO001", "PRO002", "AW001", "AW002"]))).toThrow("ingredient_locked:ingredient.salt");
    expect(() => validateRecipeUnlocks(recipe, catalogue, new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]))).not.toThrow();
  });

  it("rejects non-boolean saved placement locks", () => {
    const catalogue = { ingredients: load("../../data/ingredients/catalog.prototype.json").ingredients, techniques: load("../../data/techniques/catalog.prototype.json").techniques } as PrototypeCatalogue;
    const rules = load("../../data/balance/cooking-prototype-rules.json") as PrototypeRules;
    const recipe = structuredClone(load("../../data/recipes/examples.prototype.json").recipes[0]) as PrototypeRecipe;
    (recipe.slots[0]!.placement as unknown as { locked: unknown }).locked = "true";
    expect(() => validateRecipe(recipe, catalogue, rules)).toThrow("invalid_topping_placement");
  });

  it("requires a non-empty vessel id without coupling scoring to renderer support", () => {
    const catalogue = { ingredients: load("../../data/ingredients/catalog.prototype.json").ingredients, techniques: load("../../data/techniques/catalog.prototype.json").techniques } as PrototypeCatalogue;
    const rules = load("../../data/balance/cooking-prototype-rules.json") as PrototypeRules;
    const recipe = structuredClone(load("../../data/recipes/examples.prototype.json").recipes[0]) as PrototypeRecipe;
    recipe.vesselId = "  ";
    expect(() => validateRecipe(recipe, catalogue, rules)).toThrow("invalid_vessel_id");
  });

  it("rejects ingredients assigned to the wrong recipe component", () => {
    const catalogue = { ingredients: load("../../data/ingredients/catalog.prototype.json").ingredients, techniques: load("../../data/techniques/catalog.prototype.json").techniques } as PrototypeCatalogue;
    const rules = load("../../data/balance/cooking-prototype-rules.json") as PrototypeRules;
    const source = load("../../data/recipes/examples.prototype.json").recipes[2] as PrototypeRecipe;

    const wrongBrothSource = structuredClone(source);
    wrongBrothSource.broth.sourceItems[0]!.ingredientId = "ingredient.octopus";
    expect(() => evaluateRecipe(wrongBrothSource, catalogue, rules)).toThrow("ingredient_category_mismatch:broth_source");

    const wrongSeasoning = structuredClone(source);
    wrongSeasoning.seasonings[0]!.ingredientId = "ingredient.chicken_bones";
    expect(() => evaluateRecipe(wrongSeasoning, catalogue, rules)).toThrow("ingredient_category_mismatch:seasoning");

    const wrongNoodle = structuredClone(source);
    wrongNoodle.noodles.ingredientId = "ingredient.onion";
    expect(() => evaluateRecipe(wrongNoodle, catalogue, rules)).toThrow("ingredient_category_mismatch:noodle");
  });

  it("rejects technique targets that violate the fixed 12-slot topping invariant", () => {
    const catalogue = { ingredients: load("../../data/ingredients/catalog.prototype.json").ingredients, techniques: load("../../data/techniques/catalog.prototype.json").techniques } as PrototypeCatalogue;
    const recipe = structuredClone(load("../../data/recipes/examples.prototype.json").recipes[2]) as PrototypeRecipe;
    const shortened = structuredClone(recipe);
    shortened.slots.pop();
    expect(() => applyTechniqueToTarget(shortened, { kind: "topping", slotId: 0 }, "tech.roast_onion", catalogue, new Set(["AW001"]))).toThrow("topping_slots_must_be_exactly_12");

    const mismatchedSlot = structuredClone(recipe);
    mismatchedSlot.slots[0]!.slotId = 1;
    expect(() => applyTechniqueToTarget(mismatchedSlot, { kind: "topping", slotId: 0 }, "tech.roast_onion", catalogue, new Set(["AW001"]))).toThrow("slot_id_mismatch");
  });

  it("derives flavor changes from the applied technique and actual quantity", () => {
    const catalogue = { ingredients: load("../../data/ingredients/catalog.prototype.json").ingredients, techniques: load("../../data/techniques/catalog.prototype.json").techniques } as PrototypeCatalogue;
    const rules = load("../../data/balance/cooking-prototype-rules.json") as PrototypeRules;
    const source = structuredClone(load("../../data/recipes/examples.prototype.json").recipes[2]) as PrototypeRecipe;

    const roasted = evaluateRecipe(source, catalogue, rules);
    const sliced = structuredClone(source);
    sliced.slots[0]!.techniqueId = null;
    const unroasted = evaluateRecipe(sliced, catalogue, rules);
    expect(roasted.flavor.sweet - unroasted.flavor.sweet).toBe(4);
    expect(roasted.flavor.umami - unroasted.flavor.umami).toBe(1);
    expect(roasted.flavor.aroma - unroasted.flavor.aroma).toBe(3);

    const stockCooked = structuredClone(source);
    stockCooked.broth.sourceItems[0]!.techniqueId = "";
    const rawStock = evaluateRecipe(stockCooked, catalogue, rules);
    expect(roasted.flavor.umami - rawStock.flavor.umami).toBe(15);
    expect(roasted.flavor.bitter - rawStock.flavor.bitter).toBe(-1);
    expect(roasted.flavor.fat - rawStock.flavor.fat).toBe(-2);

    const lessOnion = structuredClone(source);
    lessOnion.slots[0]!.quantityGrams = 10;
    lessOnion.slots[0]!.portion = 0.25;
    const adjusted = evaluateRecipe(lessOnion, catalogue, rules);
    expect(adjusted.flavor.sweet).not.toBe(roasted.flavor.sweet);
    expect(adjusted.totalIngredientCostCoins).toBeLessThanOrEqual(roasted.totalIngredientCostCoins);
  });
});
