import { addTopping, emptyRecipe, type TasteScore } from "../../src/systems/cooking/domain.js";
import { RecipeHistory, recipeFingerprint } from "../../src/systems/cooking/history/index.js";
import { expect, it } from "vitest";

const score: TasteScore = { total: 70, umami: 3, salt: 2, aroma: 5, texture: 5, diagnostics: ["improve_umami"] };

it("stores immutable recipe revisions with fingerprints and tasting diagnostics", () => {
  const recipe = addTopping(emptyRecipe(), 0, "onion");
  const history = new RecipeHistory().record({ recipeId: "r1", name: "試作", gameDay: 2, recipe, score });
  const entry = history.get("r1", 1)!;
  expect(entry.recipeFingerprint).toBe(recipeFingerprint(recipe));
  expect(entry.diagnostics).toEqual(["improve_umami"]);
  expect(history.list()).toHaveLength(1);
  (entry.diagnostics as string[]).push("changed");
  expect(history.get("r1", 1)?.diagnostics).toEqual(["improve_umami"]);
});

it("creates a new immutable revision and compares improvement changes", () => {
  const first = emptyRecipe();
  const second = addTopping(first, 0, "onion");
  const history = new RecipeHistory()
    .record({ recipeId: "r1", name: "試作", gameDay: 1, recipe: first })
    .record({ recipeId: "r1", name: "試作", gameDay: 2, recipe: second, improvementReason: "香りを足す", changes: ["topping:0"] });
  const comparison = history.compare("r1", 1, 2);
  expect(comparison.after.revision).toBe(2);
  expect(comparison.changes).toEqual(["topping:0"]);
  expect(comparison.after.improvementReason).toBe("香りを足す");
});

it("compares selected revisions directly, including reversed and reverted changes", () => {
  const a = emptyRecipe();
  const b = addTopping(a, 0, "onion");
  const c = addTopping(a, 1, "pork");
  const history = new RecipeHistory()
    .record({ recipeId: "r1", name: "draft", gameDay: 1, recipe: a })
    .record({ recipeId: "r1", name: "draft", gameDay: 2, recipe: b })
    .record({ recipeId: "r1", name: "draft", gameDay: 3, recipe: c })
    .record({ recipeId: "r1", name: "draft", gameDay: 4, recipe: a });
  const original = history.list();

  expect(history.compare("r1", 1, 3).changes).toEqual(["topping:1"]);
  expect(history.compare("r1", 3, 1).changes).toEqual(["topping:1"]);
  expect(history.compare("r1", 1, 4).changes).toEqual([]);
  expect(history.compare("r1", 3, 3).changes).toEqual([]);
  expect(history.list()).toEqual(original);
});
