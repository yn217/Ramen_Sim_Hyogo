import { emptyRecipe } from "../../systems/cooking/domain.js";
import { createInventory } from "../../systems/ingredients/inventory.js";
import type { GameState } from "../../core/state/types.js";
import type { SavePort } from "../save/save.js";
import { loadGame } from "../save/save.js";

export type TitleAction = "new_game" | "continue";

export function createNewGame(catalog: GameState["catalog"], money = 100): GameState {
  return {
    schemaVersion: 1,
    contentVersion: "phase-1",
    gameDay: 1,
    inventory: createInventory(money),
    recipe: emptyRecipe(),
    recipeRevision: 0,
    catalog,
    shopStocks: Object.fromEntries(Object.values(catalog.offers).map((offer) => [offer.id, offer.stock ?? null])),
    tasting: {},
    appliedCommands: {},
  };
}

export function startFromTitle(action: TitleAction, catalog: GameState["catalog"], savePort: SavePort, slotId = "slot-1"): GameState {
  if (action === "new_game") return createNewGame(catalog);
  const state = loadGame(savePort, slotId, 1);
  if (!state) throw new Error("save_not_found");
  return state;
}
