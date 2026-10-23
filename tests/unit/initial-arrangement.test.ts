import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { differsFromInitialArrangement, resetToInitialArrangement } from "../../src/systems/cooking/prototype/initial-arrangement.js";
import { type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const rules = json("data/balance/cooking-prototype-rules.json") as PrototypeRules;
const base = (json("data/recipes/examples.prototype.json").recipes as PrototypeRecipe[])[0]!;
const unlocked = new Set(catalogue.ingredients.map((item) => item.unlockEventId));
const stock = { "ingredient.chicken_bones": 900, "ingredient.noodles": 900, "ingredient.scallion": 90, "ingredient.onion": 90, "ingredient.octopus": 90, "ingredient.salt": 9 };

describe("reset to initial arrangement", () => {
  it("moves only unlocked placements, keeps everything else, and is one undo step", () => {
    const session = new PrototypeCookingSession(base, stock, catalogue, rules, unlocked, "unlimited");
    session.addTopping("ingredient.scallion", 8, { x: 0.3, y: 0.3 });
    session.addTopping("ingredient.onion", 8, { x: 0.7, y: 0.7 });
    session.setToppingLocked(1, true);
    session.setToppingPlacement(0, { x: 0.4, y: 0.6, rotationDeg: 0, scale: 1, locked: false });
    const before = session.snapshot.recipe;
    const depth = session.snapshot.undoRecipes.length;

    const reset = resetToInitialArrangement(before, base);
    session.setRecipe(reset);
    const after = session.snapshot;
    expect(after.undoRecipes.length).toBe(depth + 1);
    expect(after.recipe.slots[1]).toEqual(before.slots[1]); // locked topping untouched
    expect(after.recipe.slots[0]!.placement).not.toEqual(before.slots[0]!.placement);
    for (const [i, slot] of after.recipe.slots.entries()) {
      if (!slot) continue;
      const { placement: _p, ...rest } = slot; const { placement: _q, ...was } = before.slots[i]!;
      expect(rest).toEqual(was);
    }
    expect({ ...after.recipe, slots: [] }).toEqual({ ...before, slots: [] });
    expect(differsFromInitialArrangement(after.recipe, base)).toBe(false);
    session.undo();
    expect(session.snapshot.recipe).toEqual(before);
  });
});
