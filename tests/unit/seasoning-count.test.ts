import { describe, expect, it } from "vitest";
import { SEASONING_MAX_COUNT, planSeasoningCount, seasoningCount, seasoningCountState } from "../../src/ui/cooking/seasoning-count.js";

const recipe = (grams?: number) => ({ seasonings: grams === undefined ? [] : [{ ingredientId: "ingredient.salt", quantityGrams: grams, techniqueId: "" }] });

describe("seasoning count adapter", () => {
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
    const lines = { seasonings: [
      { ingredientId: "ingredient.salt", quantityGrams: 0.5, techniqueId: "" },
      { ingredientId: "ingredient.salt", quantityGrams: 0.5, techniqueId: "" },
    ] };
    expect(seasoningCount(lines, "ingredient.salt")).toBe(1);
    expect(seasoningCountState({ seasonings: lines.seasonings.map((line) => ({ ...line, quantityGrams: 0.45 })) }, "ingredient.salt"))
      .toMatchObject({ kind: "legacy-quantity", quantityGrams: 0.9 });
    expect(planSeasoningCount(lines, "ingredient.salt", 1)).toEqual({ kind: "none" });
    expect(planSeasoningCount(lines, "ingredient.salt", 2)).toEqual({ kind: "set", index: 0, quantityGrams: 2 });
  });

  it("rejects counts outside 0..3 without a command", () => {
    expect(planSeasoningCount(recipe(1), "ingredient.salt", 4)).toEqual({ kind: "none" });
    expect(planSeasoningCount(recipe(1), "ingredient.salt", -1)).toEqual({ kind: "none" });
    expect(planSeasoningCount(recipe(1), "ingredient.salt", 1.5)).toEqual({ kind: "none" });
  });
});
