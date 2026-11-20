import { expect, it } from "vitest";
import { comparePrototypeTastings } from "../../src/systems/journal/prototype-recipe-comparison.js";
import type { PrototypeTastingHistoryEntry } from "../../src/systems/cooking/prototype/session-state.js";

const entry = (transactionId: string, rulesVersion: string, taste: number, changesFromPrevious: string[] = []): PrototypeTastingHistoryEntry => ({
  transactionId,
  recipeId: "recipe.prototype.test",
  recipeRevision: transactionId === "before" ? 1 : 2,
  recipeFingerprint: transactionId,
  recipe: { id: "recipe.prototype.test", style: "ramen", broth: { sourceItems: [], volumeMl: 350, visualAssetId: "BRO001" }, noodles: { ingredientId: "ingredient.noodles", quantityGrams: 100, visualAssetId: "NDL001" }, seasonings: [], slots: Array(12).fill(null), vesselId: "vessel.test" },
  rulesVersion,
  evaluation: { rulesVersion, flavor: { sweet: 0, salty: 0, sour: 0, bitter: 0, umami: 0, aroma: 0, fat: 0 }, scores: { taste, texture: 60, visual: 60, novelty: 20, regionalIdentity: 20, costEfficiency: 70 }, totalIngredientCostCoins: 20, topDiagnostic: { axis: "umami", direction: "low" } },
  changesFromPrevious,
});

it("compares saved recipe revisions and derives score deltas only for the same rules version", () => {
  const before = entry("before", "rules-1", 55);
  const after = entry("after", "rules-1", 72, ["noodles"]);
  after.recipe.noodles.quantityGrams = 120;
  const comparison = comparePrototypeTastings([before, after], "before", "after");

  expect(comparison.sameRulesVersion).toBe(true);
  expect(comparison.scoreDeltas?.taste).toBe(17);
  expect(comparison.changes).toEqual(["noodles"]);
  comparison.before.recipe.slots.push(null);
  expect(before.recipe.slots).toHaveLength(12);
});

it("compares the selected snapshots across an intermediate tasting and omits reverted changes", () => {
  const a = entry("a", "rules-1", 50);
  const b = entry("b", "rules-1", 60, ["noodles"]);
  b.recipe.noodles.quantityGrams = 120;
  const c = entry("c", "rules-1", 70, ["broth", "noodles"]);
  c.recipe.broth.volumeMl = 400;
  const history = [a, b, c];
  const original = structuredClone(history);

  expect(comparePrototypeTastings(history, "a", "c")).toMatchObject({ changes: ["broth"], scoreDeltas: { taste: 20 } });
  expect(comparePrototypeTastings(history, "c", "a")).toMatchObject({ changes: ["broth"], scoreDeltas: { taste: -20 } });
  expect(history).toEqual(original);
});

it("does not report intermediate edits when the selected recipe snapshots are identical", () => {
  const a = entry("a", "rules-1", 50);
  const b = entry("b", "rules-1", 60, ["noodles"]);
  b.recipe.noodles.quantityGrams = 120;
  const c = entry("c", "rules-1", 50, ["noodles"]);

  expect(comparePrototypeTastings([a, b, c], "a", "c").changes).toEqual([]);
});

it("makes rule-version differences explicit and omits misleading score deltas", () => {
  const comparison = comparePrototypeTastings([entry("before", "rules-1", 55), entry("after", "rules-2", 72)], "before", "after");
  expect(comparison.sameRulesVersion).toBe(false);
  expect(comparison).not.toHaveProperty("scoreDeltas");
});

it("rejects missing, identical, or cross-recipe revision references", () => {
  const before = entry("before", "rules-1", 55);
  expect(() => comparePrototypeTastings([before], "before", "missing")).toThrow("tasting_revision_not_found");
  expect(() => comparePrototypeTastings([before], "before", "before")).toThrow("invalid_recipe_comparison");
  expect(() => comparePrototypeTastings([before, { ...entry("other", "rules-1", 70), recipeId: "recipe.other" }], "before", "other")).toThrow("recipe_id_mismatch");
});
