import { addTopping, emptyRecipe } from "../../src/systems/cooking/domain.js";
import { diffRecipes } from "../../src/systems/cooking/history/recipe-diff.js";
import { expect, it } from "vitest";

it("returns no changes for equivalent recipes and does not mutate either input", () => {
  const before = addTopping(emptyRecipe(), 2, "onion");
  const after = structuredClone(before);
  expect(diffRecipes(before, after)).toEqual([]);
  expect(before).toEqual(after);
});

it("reports component, topping and technique changes in stable order", () => {
  const before = addTopping(emptyRecipe(), 2, "onion");
  const after = {
    ...before,
    soup: "chicken" as const,
    oil: "scallion-oil" as const,
    toppings: [...before.toppings],
    appliedTechniques: { 2: "roast-onion" },
  };
  after.toppings[0] = "octopus";
  // Replaced (not emptied): a technique on slot 2 is only valid while the slot holds a topping.
  after.toppings[2] = "octopus";

  expect(diffRecipes(before, after)).toEqual([
    "component:soup",
    "component:oil",
    "topping:0",
    "topping:2",
    "technique:2",
  ]);
  expect(before.toppings[2]).toBe("onion");
});

it("reports technique removal and replacement by slot", () => {
  const base = addTopping(emptyRecipe(), 1, "onion");
  const before = { ...base, appliedTechniques: { 1: "roast" } };
  const after = { ...before, appliedTechniques: { 1: "char" } };
  expect(diffRecipes(before, after)).toEqual(["technique:1"]);
  expect(diffRecipes(before, { ...before, appliedTechniques: {} })).toEqual(["technique:1"]);
});
