import { createNewGame, startFromTitle } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort, saveGame } from "../../src/systems/save/save.js";

const catalog = { offers: {}, ingredients: {}, techniques: {} };
it("starts a new game with an editable recipe and independent inventory", () => {
  const state = createNewGame(catalog, 50);
  expect(state.gameDay).toBe(1);
  expect(state.inventory.money).toBe(50);
  expect(state.recipe.toppings).toHaveLength(12);
});

it("continues from a save slot", () => {
  const port = new MemorySavePort();
  const state = createNewGame(catalog);
  saveGame(port, "slot-1", state);
  expect(startFromTitle("continue", catalog, port).gameDay).toBe(1);
  expect(() => startFromTitle("continue", catalog, new MemorySavePort())).toThrow("save_not_found");
});
