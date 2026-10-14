import { describe, expect, it } from "vitest";
import data from "../../../data/balance/catalog.json" with { type: "json" };
import ingredientSeeds from "../../../data/ingredients/story-unlock-ingredients.json" with { type: "json" };
import techniqueSeeds from "../../../data/techniques/story-unlock-techniques.json" with { type: "json" };
import { BalanceLoader, validateBalanceAssetReferences, validateStoryUnlockCoverage, type BalanceCatalog, type StoryUnlockSeeds } from "../../../src/systems/balance/catalog.js";
describe("BAL01 catalog", () => { it("loads the six draft ingredients and three techniques", () => { const c = new BalanceLoader(data as BalanceCatalog).loadValidated(); expect(Object.keys(c.ingredients)).toHaveLength(6); expect(Object.keys(c.techniques)).toHaveLength(3); expect(c.limits.toppingSlots).toBe(12); }); });

describe("BAL01 malformed catalog validation", () => {
  const valid = data as BalanceCatalog;
  const clone = (): Record<string, any> => structuredClone(valid);
  const rejects = (catalog: unknown) => expect(() => new BalanceLoader(catalog as BalanceCatalog).loadValidated()).toThrow();

  it("requires the catalog object, required sections, rules version, and exact limits", () => {
    rejects(null);
    for (const key of ["rulesVersion", "ingredients", "techniques", "limits"] as const) {
      const catalog = clone();
      delete catalog[key];
      rejects(catalog);
    }
    for (const rulesVersion of ["", "   ", 1]) {
      const catalog = clone();
      catalog.rulesVersion = rulesVersion;
      rejects(catalog);
    }
    for (const [key, value] of [["toppingSlots", 11], ["scoreMin", 1], ["scoreMax", 99]] as const) {
      const catalog = clone();
      catalog.limits[key] = value;
      rejects(catalog);
    }
  });

  it("checks ingredient units, integer costs, complete bounded flavors, tags, assets, and draft status", () => {
    const cases: Array<(catalog: ReturnType<typeof clone>) => void> = [
      (c) => { c.ingredients.test.unit = "kg"; },
      (c) => { c.ingredients.test.costPerUnit = 1.5; },
      (c) => { c.ingredients.test.costPerUnit = -1; },
      (c) => { delete c.ingredients.test.baseFlavor.aroma; },
      (c) => { c.ingredients.test.baseFlavor.sweet = 101; },
      (c) => { c.ingredients.test.baseFlavor.sweet = Number.NaN; },
      (c) => { c.ingredients.test.tags = [""]; },
      (c) => { c.ingredients.test.imageId = " "; },
      (c) => { c.ingredients.test.status = "approved"; },
    ];
    for (const mutate of cases) {
      const catalog = clone();
      catalog.ingredients.test = structuredClone(catalog.ingredients["ingredient.onion"]);
      mutate(catalog);
      rejects(catalog);
    }
  });

  it("checks technique tags, non-empty valid steps, known targets, values, and draft status", () => {
    const cases: Array<(catalog: ReturnType<typeof clone>) => void> = [
      (c) => { c.techniques.test.allowedTags = []; },
      (c) => { c.techniques.test.allowedTags = [""]; },
      (c) => { c.techniques.test.steps = []; },
      (c) => { c.techniques.test.steps[0].kind = "boil"; },
      (c) => { c.techniques.test.steps[0].target = "texture"; },
      (c) => { c.techniques.test.steps[0].value = Number.POSITIVE_INFINITY; },
      (c) => { c.techniques.test.status = "approved"; },
    ];
    for (const mutate of cases) {
      const catalog = clone();
      catalog.techniques.test = structuredClone(catalog.techniques["tech.roast_onion"]);
      mutate(catalog);
      rejects(catalog);
    }
  });
});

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

describe("balance catalog asset references", () => {
  const catalog = data as BalanceCatalog;
  const assets = new Set(["NDL001", "ING006", "ING003", "ING001", "ING002", "ING025"]);

  it("accepts the current ingredient image IDs when registered", () => {
    expect(validateBalanceAssetReferences(catalog, assets)).toEqual([]);
  });

  it("reports missing asset IDs per catalog ingredient", () => {
    expect(validateBalanceAssetReferences(catalog, new Set(["ING006"]))).toEqual([
      "missing_balance_asset:ingredient.noodles:NDL001",
      "missing_balance_asset:ingredient.scallion:ING003",
      "missing_balance_asset:ingredient.onion:ING001",
      "missing_balance_asset:ingredient.octopus:ING002",
      "missing_balance_asset:ingredient.salt:ING025",
    ]);
  });
});
