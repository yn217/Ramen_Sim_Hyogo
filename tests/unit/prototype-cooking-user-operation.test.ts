import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const rules = readJson("data/balance/cooking-prototype-rules.json") as PrototypeRules;
const startingRecipe = readJson("data/recipes/examples.prototype.json").recipes[0] as PrototypeRecipe;
const stock = {
  "ingredient.chicken_bones": 300,
  "ingredient.noodles": 360,
  "ingredient.scallion": 40,
  "ingredient.onion": 60,
  "ingredient.octopus": 30,
  "ingredient.salt": 2,
};
const unlocked = new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]);

it("lets a cook replace toppings, adjust quantity and placement, undo/redo, while broth and noodles stay separate", () => {
  const session = new PrototypeCookingSession(startingRecipe, stock, catalogue, rules, unlocked);
  const brothBefore = structuredClone(session.snapshot.recipe.broth);
  const noodlesBefore = structuredClone(session.snapshot.recipe.noodles);

  // Choose onion and octopus for the next two topping slots.
  let view = session.addTopping("ingredient.onion", 20);
  expect(view.recipe.slots[1]?.ingredientId).toBe("ingredient.onion");
  view = session.addTopping("ingredient.octopus", 15);
  expect(view.recipe.slots[2]?.ingredientId).toBe("ingredient.octopus");

  // Change the first choice to scallion; the freed slot is reused.
  view = session.removeTopping(1);
  expect(view.recipe.slots[1]).toBeNull();
  view = session.addTopping("ingredient.scallion", 8);
  expect(view.recipe.slots[1]?.ingredientId).toBe("ingredient.scallion");
  expect(view.recipe.slots[2]?.ingredientId).toBe("ingredient.octopus");

  // Adjust the selected topping's amount and drag/rotate/scale its placement.
  view = session.setToppingQuantity(1, 12);
  expect(view.recipe.slots[1]?.quantityGrams).toBe(12);
  expect(view.recipe.slots[1]?.portion).toBe(0.6);
  const originalPlacement = structuredClone(view.recipe.slots[1]!.placement);
  const movedPlacement = { x: 0.2, y: 0.75, rotationDeg: 30, scale: 1.25, locked: false };
  view = session.setToppingPlacement(1, movedPlacement);
  expect(view.recipe.slots[1]?.placement).toEqual(movedPlacement);

  // Undo placement, then quantity; redo both and verify the chosen values return.
  view = session.undo();
  expect(view.recipe.slots[1]?.placement).toEqual(originalPlacement);
  expect(view.recipe.slots[1]?.quantityGrams).toBe(12);
  view = session.undo();
  expect(view.recipe.slots[1]?.quantityGrams).toBe(8);
  view = session.redo();
  expect(view.recipe.slots[1]?.quantityGrams).toBe(12);
  view = session.redo();
  expect(view.recipe.slots[1]?.placement).toEqual(movedPlacement);

  // Topping edits never move broth, noodles, or the fixed 12-slot boundary.
  expect(view.recipe.slots).toHaveLength(12);
  expect(view.recipe.broth).toEqual(brothBefore);
  expect(view.recipe.noodles).toEqual(noodlesBefore);
});

it("supports an undoable topping lock and avoids revisions for repeated no-op edits", () => {
  const session = new PrototypeCookingSession(startingRecipe, stock, catalogue, rules, unlocked);
  const initialPlacement = structuredClone(session.snapshot.recipe.slots[0]!.placement);
  session.setToppingLocked(0, true);
  const lockedRevision = session.snapshot.revision;
  expect(session.snapshot.recipe.slots[0]?.placement.locked).toBe(true);
  expect(session.setToppingLocked(0, true).revision).toBe(lockedRevision);
  expect(session.setToppingPlacement(0, session.snapshot.recipe.slots[0]!.placement).revision).toBe(lockedRevision);

  session.setToppingQuantity(0, 9);
  const quantityRevision = session.snapshot.revision;
  expect(session.setToppingQuantity(0, 9).revision).toBe(quantityRevision);
  expect(() => session.setToppingQuantity(1.5, 8)).toThrow("topping_slot_out_of_range");

  expect(session.undo().recipe.slots[0]?.quantityGrams).toBe(8);
  expect(session.undo().recipe.slots[0]?.placement).toEqual(initialPlacement);
  expect(session.redo().recipe.slots[0]?.placement.locked).toBe(true);
  expect(session.redo().recipe.slots[0]?.quantityGrams).toBe(9);
});
