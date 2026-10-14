import { describe, expect, it } from "vitest";
import { SEASONING_MAX_COUNT, planSeasoningCount, seasoningCount } from "../../src/ui/cooking/seasoning-count.js";

const recipe = (grams?: number) => ({ seasonings: grams === undefined ? [] : [{ ingredientId: "ingredient.salt", quantityGrams: grams, techniqueId: "" }] });

describe("seasoning count adapter", () => {
  it("reads grams as a whole count, capped", () => {
    expect(seasoningCount(recipe(), "ingredient.salt")).toBe(0);
    expect(seasoningCount(recipe(0.9), "ingredient.salt")).toBe(1);
    expect(seasoningCount(recipe(2), "ingredient.salt")).toBe(2);
    expect(seasoningCount(recipe(5), "ingredient.salt")).toBe(SEASONING_MAX_COUNT);
  });

  it("plans one command per change and nothing when the shown count is re-selected", () => {
    expect(planSeasoningCount(recipe(), "ingredient.salt", 2)).toEqual({ kind: "add", quantityGrams: 2 });
    expect(planSeasoningCount(recipe(1), "ingredient.salt", 3)).toEqual({ kind: "set", index: 0, quantityGrams: 3 });
    expect(planSeasoningCount(recipe(2), "ingredient.salt", 0)).toEqual({ kind: "remove", index: 0 });
    expect(planSeasoningCount(recipe(0.9), "ingredient.salt", 1)).toEqual({ kind: "none" });
    expect(planSeasoningCount(recipe(), "ingredient.salt", 0)).toEqual({ kind: "none" });
  });

  it("rejects counts outside 0..3 without a command", () => {
    expect(planSeasoningCount(recipe(1), "ingredient.salt", 4)).toEqual({ kind: "none" });
    expect(planSeasoningCount(recipe(1), "ingredient.salt", -1)).toEqual({ kind: "none" });
    expect(planSeasoningCount(recipe(1), "ingredient.salt", 1.5)).toEqual({ kind: "none" });
  });
});
