import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type PrototypeRecipe } from "../../src/systems/cooking/prototype/index.js";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { missingPacks, packsRequired, recipeGramsByIngredient } from "../../src/ui/screens/story-pack-inventory.js";

const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const recipe = JSON.parse(readFileSync("data/recipes/examples.prototype.json", "utf8")).recipes[0] as PrototypeRecipe;
const slot = (slotId: number, ingredientId: string, quantityGrams: number) => ({ slotId, ingredientId, quantityGrams, portion: 0.5, techniqueId: null, variantState: "sliced", visualAssetId: null, placement: { x: 0.5, y: 0.3, rotationDeg: 0, scale: 1, locked: false } });

describe("story pack rule (1 piece = 1 pack = referenceQuantityGrams, summed per ingredient, rounded up, no carry-over)", () => {
  it("prices the starter recipe in whole packs", () => {
    expect(packsRequired(recipe, catalogue)).toEqual({ "ingredient.chicken_bones": 1, "ingredient.noodles": 1, "ingredient.scallion": 1 });
  });
  it("sums the same ingredient across places before rounding up", () => {
    const twice = { ...recipe, slots: [slot(0, "ingredient.onion", 15), slot(1, "ingredient.onion", 15), ...recipe.slots.slice(2)] } as PrototypeRecipe;
    expect(recipeGramsByIngredient(twice)["ingredient.onion"]).toBe(30);
    expect(packsRequired(twice, catalogue)["ingredient.onion"]).toBe(1);
    const more = { ...recipe, slots: [slot(0, "ingredient.onion", 30), slot(1, "ingredient.onion", 30), ...recipe.slots.slice(2)] } as PrototypeRecipe;
    expect(packsRequired(more, catalogue)["ingredient.onion"]).toBe(2);
  });
  it("reports only what is short", () => {
    expect(missingPacks({ "ingredient.noodles": 1 }, { "ingredient.noodles": 1, "ingredient.chicken_bones": 2 })).toEqual({ "ingredient.chicken_bones": 2 });
  });
  it("refuses an ingredient that has no numeric catalogue entry", () => {
    const bad = { ...recipe, slots: [slot(0, "ingredient.crab", 10), ...recipe.slots.slice(1)] } as PrototypeRecipe;
    expect(() => packsRequired(bad, catalogue)).toThrow("unknown_ingredient:ingredient.crab");
  });
});
