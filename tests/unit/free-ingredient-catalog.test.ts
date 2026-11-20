import { describe, expect, it } from "vitest";
import ingredientSeeds from "../../data/ingredients/story-unlock-ingredients.json" with { type: "json" };
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { buildFreeIngredientCatalog, type IngredientSeed } from "../../src/systems/cooking/prototype/free-ingredient-catalog.js";
import { prototypeFreeIngredientCatalog } from "../../src/ui/cooking/prototype-data.js";

const cookingCatalog = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const freeItems = buildFreeIngredientCatalog(ingredientSeeds.items, cookingCatalog);

describe("Free ingredient catalog projection", () => {
  it("publishes all narrative entries through the browser cooking data entrypoint", () => {
    expect(prototypeFreeIngredientCatalog.map((item) => item.id)).toEqual(ingredientSeeds.items.map((item) => item.id));
    expect(prototypeFreeIngredientCatalog.filter((item) => item.availability === "usable")).toHaveLength(6);
    expect(prototypeFreeIngredientCatalog.filter((item) => item.availability === "cooking_data_pending")).toHaveLength(7);
  });

  it("exposes every named seed while marking only mastered ingredients usable", () => {
    expect(freeItems.map((item) => item.id)).toEqual(ingredientSeeds.items.map((item) => item.id));
    expect(freeItems.filter((item) => item.availability === "usable").map((item) => item.id).sort())
      .toEqual(cookingCatalog.ingredients.map((item) => item.id).sort());
    expect(freeItems.filter((item) => item.availability === "cooking_data_pending")).toHaveLength(7);
    expect(freeItems.filter((item) => item.availability === "cooking_data_pending")
      .every((item) => item.availabilityReasonKey === "proto.palette.pending.cooking_data_missing")).toBe(true);
    expect(freeItems.filter((item) => item.availability === "usable")
      .every((item) => item.availabilityReasonKey === undefined)).toBe(true);
    expect(freeItems.filter((item) => item.availability === "usable").every((item) => item.category && item.cookingData)).toBe(true);
  });

  it("does not invent category, cost, or flavor data for a pending ingredient", () => {
    const item = freeItems.find((entry) => entry.id === "ingredient.crab");
    expect(item).toMatchObject({
      availability: "cooking_data_pending",
      availabilityReasonKey: "proto.palette.pending.cooking_data_missing",
      category: null,
      visualAssetId: "ING019",
      cookingData: null,
    });
    expect(item).not.toHaveProperty("costCoinsPerReference");
    expect(item).not.toHaveProperty("baseFlavor");
  });

  it("rejects duplicate or incomplete narrative seed records", () => {
    const seed = ingredientSeeds.items[0] as IngredientSeed;
    expect(() => buildFreeIngredientCatalog([seed, seed], cookingCatalog)).toThrow("invalid_or_duplicate_ingredient_seed");
    expect(() => buildFreeIngredientCatalog([{ ...seed, nameEn: " " }], cookingCatalog)).toThrow("invalid_or_duplicate_ingredient_seed");
  });

  it("does not expose mutable cooking-master objects through the projection", () => {
    const item = freeItems.find((entry) => entry.availability === "usable")!;
    const original = cookingCatalog.ingredients.find((entry) => entry.id === item.id)!.baseFlavor.umami;
    item.cookingData!.baseFlavor.umami = original + 100;
    expect(cookingCatalog.ingredients.find((entry) => entry.id === item.id)!.baseFlavor.umami).toBe(original);
  });

  it("includes cookable master entries even when no narrative name seed exists", () => {
    const extra = { ...cookingCatalog.ingredients[0]!, id: "ingredient.catalog_only" };
    const expanded = buildFreeIngredientCatalog(ingredientSeeds.items, {
      ...cookingCatalog,
      ingredients: [...cookingCatalog.ingredients, extra],
    });

    expect(expanded.at(-1)).toMatchObject({
      id: extra.id,
      nameKey: extra.id,
      nameJa: extra.id,
      nameEn: extra.id,
      visualAssetId: extra.visualAssetId,
      availability: "usable",
      category: extra.category,
      cookingData: extra,
    });
  });

  it("rejects duplicate cooking master IDs instead of silently hiding an entry", () => {
    const duplicate = cookingCatalog.ingredients[0]!;
    expect(() => buildFreeIngredientCatalog(ingredientSeeds.items, {
      ...cookingCatalog,
      ingredients: [...cookingCatalog.ingredients, duplicate],
    })).toThrow("duplicate_cooking_ingredient_id");
  });
});
