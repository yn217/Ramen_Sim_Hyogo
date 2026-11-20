import { describe, expect, it } from "vitest";
import { SEASONING_MAX_COUNT, planSeasoningCount, seasoningCount, seasoningCountLimits, seasoningCountState } from "../../src/ui/cooking/seasoning-count.js";
import { createSeasoningDoseMaster, type SeasoningDoseMasterSource } from "../../src/systems/cooking/seasoning-dose.js";
import { prototypeCatalog, prototypeRules } from "../../src/ui/cooking/prototype-data.js";
import doseSource from "../../data/ingredients/seasoning-doses.prototype.json" with { type: "json" };

const recipe = (grams?: number, seasoningDoseMasterVersion = "seasoning-dose-0.1.0") => ({
  seasoningDoseMasterVersion,
  seasonings: grams === undefined ? [] : [{ ingredientId: "ingredient.salt", quantityGrams: grams, techniqueId: "" }],
});

describe("seasoning count adapter", () => {
  it("exposes ingredient-specific count limits and hides unregistered seasonings", () => {
    expect(seasoningCountLimits("ingredient.salt")).toEqual({ minCount: 0, maxCount: 3 });
    expect(seasoningCountLimits("ingredient.pepper")).toBeNull();
  });
  it("reads exact configured gram multiples as counts", () => {
    expect(seasoningCount(recipe(), "ingredient.salt")).toBe(0);
    expect(seasoningCount(recipe(1), "ingredient.salt")).toBe(1);
    expect(seasoningCount(recipe(2), "ingredient.salt")).toBe(2);
    expect(seasoningCount(recipe(3), "ingredient.salt")).toBe(SEASONING_MAX_COUNT);
    expect(seasoningCount(recipe(4), "ingredient.salt")).toBe(-1);
  });

  it("plans one command per change and nothing when the shown count is re-selected", () => {
    expect(planSeasoningCount(recipe(), "ingredient.salt", 2)).toEqual({ kind: "add", quantityGrams: 2 });
    expect(planSeasoningCount(recipe(1), "ingredient.salt", 3)).toEqual({ kind: "set", index: 0, quantityGrams: 3 });
    expect(planSeasoningCount(recipe(2), "ingredient.salt", 0)).toEqual({ kind: "remove", index: 0 });
    expect(planSeasoningCount(recipe(0.9), "ingredient.salt", 1)).toEqual({ kind: "set", index: 0, quantityGrams: 1 });
    expect(planSeasoningCount(recipe(), "ingredient.salt", 0)).toEqual({ kind: "none" });
  });

  it("identifies fractional legacy saves without changing them until the player chooses a count", () => {
    expect(seasoningCountState(recipe(0.9), "ingredient.salt")).toEqual({ kind: "legacy-quantity", quantityGrams: 0.9, masterVersion: "seasoning-dose-0.1.0" });
    expect(seasoningCountState(recipe(), "ingredient.pepper")).toEqual({ kind: "unsupported" });
    expect(seasoningCountState(recipe(1), "ingredient.salt", "future-rules")).toEqual({ kind: "unsupported" });
  });

  it("aggregates multiple lines before deciding whether the saved amount is exact", () => {
    const lines = { seasoningDoseMasterVersion: "seasoning-dose-0.1.0", seasonings: [
      { ingredientId: "ingredient.salt", quantityGrams: 0.5, techniqueId: "" },
      { ingredientId: "ingredient.salt", quantityGrams: 0.5, techniqueId: "" },
    ] };
    expect(seasoningCount(lines, "ingredient.salt")).toBe(1);
    expect(seasoningCountState({ seasonings: lines.seasonings.map((line) => ({ ...line, quantityGrams: 0.45 })) }, "ingredient.salt"))
      .toMatchObject({ kind: "legacy-quantity", quantityGrams: 0.9 });
    expect(planSeasoningCount(lines, "ingredient.salt", 1)).toEqual({ kind: "none" });
    expect(planSeasoningCount(lines, "ingredient.salt", 2)).toEqual({ kind: "set", index: 0, quantityGrams: 2 });
  });

  it("binds displayed counts to the recipe's saved dose-master version", () => {
    const updatedMaster = createSeasoningDoseMaster({
      ...(doseSource as SeasoningDoseMasterSource),
      masterVersion: "seasoning-dose-0.2.0",
      entries: [{ ingredientId: "ingredient.salt", doseGramsPerUse: 0.5, minCount: 0, maxCount: 6 }],
    }, prototypeCatalog.ingredients);
    const updatedRecipe = recipe(1, "seasoning-dose-0.2.0");
    expect(seasoningCountLimits("ingredient.salt", prototypeRules.rulesVersion, updatedMaster)).toEqual({ minCount: 0, maxCount: 6 });
    expect(seasoningCountState(updatedRecipe, "ingredient.salt", prototypeRules.rulesVersion, updatedMaster))
      .toEqual({ kind: "count", count: 2, masterVersion: "seasoning-dose-0.2.0" });
    expect(planSeasoningCount(updatedRecipe, "ingredient.salt", 3, prototypeRules.rulesVersion, updatedMaster))
      .toEqual({ kind: "set", index: 0, quantityGrams: 1.5 });
    expect(seasoningCountState(recipe(1), "ingredient.salt", prototypeRules.rulesVersion, updatedMaster))
      .toEqual({ kind: "legacy-quantity", quantityGrams: 1, masterVersion: "seasoning-dose-0.1.0" });
  });

  it("treats lines with different saved dose-master versions as a legacy quantity", () => {
    const mixed = {
      seasonings: [
        { ingredientId: "ingredient.salt", quantityGrams: 0.5, techniqueId: "", doseMasterVersion: "seasoning-dose-0.1.0" },
        { ingredientId: "ingredient.salt", quantityGrams: 0.5, techniqueId: "", doseMasterVersion: "seasoning-dose-0.2.0" },
      ],
    };
    expect(seasoningCountState(mixed, "ingredient.salt")).toEqual({ kind: "legacy-quantity", quantityGrams: 1, masterVersion: "mixed" });
  });

  it("rejects counts outside 0..3 without a command", () => {
    expect(planSeasoningCount(recipe(1), "ingredient.salt", 4)).toEqual({ kind: "none" });
    expect(planSeasoningCount(recipe(1), "ingredient.salt", -1)).toEqual({ kind: "none" });
    expect(planSeasoningCount(recipe(1), "ingredient.salt", 1.5)).toEqual({ kind: "none" });
  });
});
