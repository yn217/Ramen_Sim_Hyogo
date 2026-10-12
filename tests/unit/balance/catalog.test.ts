import { describe, expect, it } from "vitest";
import data from "../../../data/balance/catalog.json" with { type: "json" };
import ingredientSeeds from "../../../data/ingredients/story-unlock-ingredients.json" with { type: "json" };
import techniqueSeeds from "../../../data/techniques/story-unlock-techniques.json" with { type: "json" };
import { BalanceLoader, validateStoryUnlockCoverage, type BalanceCatalog, type StoryUnlockSeeds } from "../../../src/systems/balance/catalog.js";
describe("BAL01 catalog", () => { it("loads the six draft ingredients and three techniques", () => { const c = new BalanceLoader(data as BalanceCatalog).loadValidated(); expect(Object.keys(c.ingredients)).toHaveLength(6); expect(Object.keys(c.techniques)).toHaveLength(3); expect(c.limits.toppingSlots).toBe(12); }); });

describe("story unlock catalog coverage", () => {
  const catalog = data as BalanceCatalog;
  const seeds = {
    ingredients: ingredientSeeds.items.map(({ id, visualAssetId }) => ({ id, visualAssetId })),
    techniques: techniqueSeeds.techniques.map(({ id }) => ({ id })),
  } satisfies StoryUnlockSeeds;

  it("reports narrative seeds that do not yet have mechanics without changing their status", () => {
    const issues = validateStoryUnlockCoverage(catalog, seeds);
    expect(issues).toContain("missing_catalog_ingredient:ingredient.egg");
    expect(issues).toContain("missing_catalog_technique:tech.sea_stock");
    expect(issues).toContain("missing_catalog_technique:tech.confit");
    expect(issues).toHaveLength(16);
  });

  it("accepts matching catalog IDs and image references", () => {
    expect(validateStoryUnlockCoverage(catalog, {
      ingredients: [{ id: "ingredient.onion", visualAssetId: "ING001" }],
      techniques: [{ id: "tech.roast_onion" }],
    })).toEqual([]);
  });

  it("identifies asset mismatches and duplicate narrative IDs", () => {
    expect(validateStoryUnlockCoverage(catalog, {
      ingredients: [
        { id: "ingredient.onion", visualAssetId: "ING001" },
        { id: "ingredient.onion", visualAssetId: "ING999" },
      ],
      techniques: [{ id: "tech.roast_onion" }, { id: "tech.roast_onion" }],
    })).toEqual([
      "duplicate_story_ingredient:ingredient.onion",
      "ingredient_asset_mismatch:ingredient.onion",
      "duplicate_story_technique:tech.roast_onion",
    ]);
  });
});
