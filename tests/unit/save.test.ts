import { MemorySavePort, loadGame, saveGame } from "../../src/systems/save/save.js";
import { emptyRecipe } from "../../src/systems/cooking/domain.js";
import { createInventory } from "../../src/systems/ingredients/inventory.js";
import type { GameState } from "../../src/core/state/types.js";

const state = (): GameState => ({ schemaVersion: 1, contentVersion: "phase-1", gameDay: 1, inventory: createInventory(100), recipe: emptyRecipe(), recipeRevision: 0, catalog: { offers: {}, ingredients: {}, techniques: {} }, tasting: {}, appliedCommands: {} });

it("round-trips a recipe draft without sharing mutable state", () => {
  const port = new MemorySavePort();
  const original = state();
  saveGame(port, "slot-1", original, new Date("2026-10-12T00:00:00.000Z"));
  original.inventory.money = 1;
  const loaded = loadGame(port, "slot-1", 1)!;
  expect(loaded.inventory.money).toBe(100);
  expect(port.read("slot-1")?.savedAt).toBe("2026-10-12T00:00:00.000Z");
});
