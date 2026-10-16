import { describe, expect, it } from "vitest";
import ingredientDefinitions from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import ingredientSeeds from "../../data/ingredients/story-unlock-ingredients.json" with { type: "json" };
import { buildIngredientAvailabilityCatalog } from "../../src/systems/ingredients/ingredient-availability.js";

describe("buildIngredientAvailabilityCatalog", () => {
  const catalog = buildIngredientAvailabilityCatalog(ingredientSeeds.items, ingredientDefinitions.ingredients);

  it("lists every named seed and marks only numerically defined items as ready", () => {
    expect(catalog).toHaveLength(13);
    expect(catalog.filter((entry) => entry.status === "ready")).toHaveLength(6);
    expect(catalog.filter((entry) => entry.status === "preparing").map((entry) => entry.id)).toEqual([
      "ingredient.egg",
      "ingredient.soy",
      "ingredient.beef",
      "ingredient.crab",
      "ingredient.leek",
      "ingredient.chestnut",
      "ingredient.blackbean",
    ]);
  });

  it("does not invent gameplay fields for items that are still preparing", () => {
    const egg = catalog.find((entry) => entry.id === "ingredient.egg");
    expect(egg).toMatchObject({ nameJa: "卵", visualAssetId: "ING004", status: "preparing" });
    expect(egg).not.toHaveProperty("definition");
  });

  it("includes future numeric entries without requiring duplicate narrative seeds", () => {
    const extended = buildIngredientAvailabilityCatalog(
      [{ id: "ingredient.onion", nameKey: "onion", nameJa: "玉ねぎ", nameEn: "Onion", visualAssetId: "ING001" }],
      [
        { id: "ingredient.onion", visualAssetId: "ING001" },
        { id: "ingredient.new_numeric_item", visualAssetId: "ING099" },
      ],
    );
    expect(extended.map(({ id, status }) => [id, status])).toEqual([
      ["ingredient.onion", "ready"],
      ["ingredient.new_numeric_item", "ready"],
    ]);
    expect(extended[1]).not.toHaveProperty("nameJa");
  });

  it("rejects duplicate IDs instead of hiding catalog entries", () => {
    const seed = { id: "ingredient.onion", nameKey: "onion", nameJa: "玉ねぎ", nameEn: "Onion", visualAssetId: "ING001" };
    expect(() => buildIngredientAvailabilityCatalog([seed, seed], [])).toThrow("duplicate_ingredient_name_seed");
    expect(() => buildIngredientAvailabilityCatalog([], [{ id: "ingredient.onion" }, { id: "ingredient.onion" }])).toThrow("duplicate_ingredient_definition");
  });
});
