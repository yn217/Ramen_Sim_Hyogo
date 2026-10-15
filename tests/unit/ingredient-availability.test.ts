import { describe, expect, it } from "vitest";
import ingredientSeeds from "../../data/ingredients/story-unlock-ingredients.json" with { type: "json" };
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { listIngredientAvailability, type IngredientIdentitySeed } from "../../src/systems/cooking/prototype/ingredient-availability.js";

const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const seeds = ingredientSeeds.items as IngredientIdentitySeed[];

describe("ingredient availability catalog", () => {
  it("lists every narrative seed and separates playable data from identity-only entries", () => {
    const available = listIngredientAvailability(catalogue, seeds);
    expect(available).toHaveLength(seeds.length);
    expect(available.filter((entry) => entry.status === "ready").map((entry) => entry.identity.id).sort())
      .toEqual(catalogue.ingredients.map((entry) => entry.id).sort());
    expect(available.filter((entry) => entry.status === "data_pending").map((entry) => entry.identity.id).sort())
      .toEqual(["ingredient.beef", "ingredient.blackbean", "ingredient.crab", "ingredient.chestnut", "ingredient.egg", "ingredient.leek", "ingredient.soy"].sort());
    expect(available.filter((entry) => entry.status === "data_pending").every((entry) => entry.ingredient === null)).toBe(true);
  });

  it("includes playable catalog entries even before narrative labels are authored", () => {
    const extra = { ...catalogue.ingredients[0]!, id: "ingredient.catalog_only" };
    const available = listIngredientAvailability({ ...catalogue, ingredients: [...catalogue.ingredients, extra] }, seeds);
    expect(available.at(-1)).toMatchObject({
      status: "ready",
      identity: { id: "ingredient.catalog_only", nameKey: "ingredient.catalog_only", visualAssetId: extra.visualAssetId },
      ingredient: extra,
    });
  });

  it("rejects ambiguous IDs instead of silently hiding catalog entries", () => {
    expect(() => listIngredientAvailability(catalogue, [seeds[0]!, seeds[0]!]))
      .toThrow(`duplicate_ingredient_identity:${seeds[0]!.id}`);
    expect(() => listIngredientAvailability({ ...catalogue, ingredients: [catalogue.ingredients[0]!, catalogue.ingredients[0]!] }, []))
      .toThrow("duplicate_ingredient_catalog_id");
  });
});
