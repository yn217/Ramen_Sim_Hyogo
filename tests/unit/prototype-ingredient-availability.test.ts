import { expect, it } from "vitest";
import ingredientSource from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import ingredientSeeds from "../../data/ingredients/story-unlock-ingredients.json" with { type: "json" };
import techniqueSource from "../../data/techniques/catalog.prototype.json" with { type: "json" };
import { createPrototypeCatalog } from "../../src/systems/cooking/prototype/index.js";
import { buildPrototypeIngredientAvailabilityIndex } from "../../src/systems/ingredients/prototype-ingredient-availability.js";

const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);

it("indexes every named seed and distinguishes cooked prototype data from pending data", () => {
  const index = buildPrototypeIngredientAvailabilityIndex(catalogue, ingredientSeeds.items);
  expect(index).toHaveLength(13);
  expect(index.filter((entry) => entry.status === "prototype_playable")).toHaveLength(6);
  expect(index.filter((entry) => entry.status === "cooking_data_pending")).toHaveLength(7);
  expect(new Set(index.map((entry) => entry.id))).toEqual(new Set(ingredientSeeds.items.map((entry) => entry.id)));
  expect(index.filter((entry) => entry.status === "cooking_data_pending").every((entry) =>
    entry.category === null && entry.ingredient === null && !!entry.nameKey && !!entry.visualAssetId,
  )).toBe(true);
});

it("keeps catalog-only playable ingredients discoverable without inventing display names", () => {
  const expanded = structuredClone(catalogue);
  expanded.ingredients.push({
    ...structuredClone(expanded.ingredients[0]!),
    id: "ingredient.catalog_only_test",
    visualAssetId: "ING900",
  });
  const index = buildPrototypeIngredientAvailabilityIndex(expanded, ingredientSeeds.items);
  expect(index.at(-1)).toMatchObject({
    id: "ingredient.catalog_only_test",
    nameKey: null,
    visualAssetId: "ING900",
    status: "prototype_playable",
    category: expanded.ingredients.at(-1)!.category,
  });
});

it("rejects duplicate seeds and mismatched seed image IDs", () => {
  const seed = ingredientSeeds.items[0]!;
  expect(() => buildPrototypeIngredientAvailabilityIndex(catalogue, [seed, seed])).toThrow("duplicate_named_ingredient_seed");
  expect(() => buildPrototypeIngredientAvailabilityIndex(catalogue, [{ ...seed, visualAssetId: "ING999" }])).toThrow("ingredient_seed_asset_mismatch");
});

it("returns defensive copies of playable cooking data", () => {
  const entry = buildPrototypeIngredientAvailabilityIndex(catalogue, ingredientSeeds.items)
    .find((candidate) => candidate.id === "ingredient.onion");
  if (!entry || entry.status !== "prototype_playable") throw new Error("missing_playable_onion");
  entry.ingredient.costCoinsPerReference = 999;
  expect(catalogue.ingredients.find((ingredient) => ingredient.id === entry.id)?.costCoinsPerReference).not.toBe(999);
});
