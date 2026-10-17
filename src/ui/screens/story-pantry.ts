import { GameSession } from "../../core/application/game-session.js";
import type { GameCommand } from "../../core/state/commands.js";
import type { PrototypeCatalogue } from "../../systems/cooking/prototype/index.js";
import type { IngredientOffer } from "../../systems/ingredients/inventory.js";
import type { SavePort } from "../../systems/save/save.js";
import { BasicStockRestockService } from "../../systems/trade/basic-stock-restock.js";

/**
 * How story stock (packs) is obtained, using the EXISTING purchase and rescue-restock commands only:
 *  - buy: BUY_INGREDIENTS against offers generated from the numeric catalogue (one pack costs `costCoinsPerReference`,
 *    unlimited shop stock, only ingredients whose catalogue unlock event is completed, the same rule the kitchen uses). No vendor prices are invented; a real vendor list can
 *    replace `buildStoryOffers` later.
 *  - rescue: BASIC_STOCK_RESTOCK (once per game day, untradeable) so a player with no money and no packs can always cook the
 *    starter recipe; the policy is the starter recipe's own pack requirement.
 * Every call works on a trial copy of the session, saves it, and returns the copy only if the save succeeded.
 */
export const STORY_VENDOR_ID = "vendor.story_pantry";

export function buildStoryOffers(catalogue: PrototypeCatalogue, completedEventIds: readonly string[], unlockedIngredientIds: readonly string[]): Record<string, IngredientOffer> {
  const offers: Record<string, IngredientOffer> = {};
  const unlocked = new Set(unlockedIngredientIds);
  for (const item of catalogue.ingredients) {
    if (!Number.isSafeInteger(item.costCoinsPerReference) || item.costCoinsPerReference < 0) throw new Error(`invalid_pack_price:${item.id}`);
    const id = storyOfferId(item.id);
    // Event completion alone is not proof of acquisition: the Story mini-game transaction must also have unlocked it.
    offers[id] = { id, ingredientId: item.id, unitPrice: item.costCoinsPerReference, vendorId: STORY_VENDOR_ID, stock: null, available: completedEventIds.includes(item.unlockEventId) && unlocked.has(item.id), reasonKey: "trade.offer.locked" };
  }
  return offers;
}

export const storyOfferId = (ingredientId: string): string => `offer.story.${ingredientId}`;

export type PantryResult = { ok: true; session: GameSession; code: "applied" | "already_applied" } | { ok: false; reason: string };

function runOnTrial(session: GameSession, savePort: SavePort, slotId: string, catalogue: PrototypeCatalogue, command: GameCommand, restock?: BasicStockRestockService): PantryResult {
  let offers: Record<string, IngredientOffer>;
  try {
    offers = buildStoryOffers(catalogue, session.snapshot.storyProgress?.completedEventIds ?? [], session.snapshot.storyProgress?.unlockedIngredientIds ?? []);
  } catch (error) { return { ok: false, reason: error instanceof Error ? error.message : "invalid_catalogue" }; }
  const before = session.snapshot;
  const trial = new GameSession({ ...before, catalog: { ...before.catalog, offers } }, savePort, undefined, restock);
  const result = trial.dispatch(command);
  if (!result.ok) return { ok: false, reason: result.code };
  if (result.code === "already_applied") return { ok: true, session, code: "already_applied" };
  try { trial.save(slotId); } catch (error) { return { ok: false, reason: error instanceof Error ? error.message : "save_write_failed" }; }
  return { ok: true, session: trial, code: "applied" };
}

export function buyStoryPacks(session: GameSession, savePort: SavePort, slotId: string, catalogue: PrototypeCatalogue, request: { ingredientId: string; quantity: number; transactionId: string }): PantryResult {
  return runOnTrial(session, savePort, slotId, catalogue, { type: "BUY_INGREDIENTS", transactionId: request.transactionId, offerId: storyOfferId(request.ingredientId), quantity: request.quantity });
}

/** Once per game day; only grants what the starter recipe is short of, and only when it is actually short. */
export function rescueStoryPacks(session: GameSession, savePort: SavePort, slotId: string, catalogue: PrototypeCatalogue, starterPacks: Record<string, number>): PantryResult {
  const unlocked = new Set(session.snapshot.storyProgress?.unlockedIngredientIds ?? []);
  // Recovery is replenishment, never a substitute for the first acquisition mini-game.
  if (Object.keys(starterPacks).some((id) => !unlocked.has(id))) return { ok: false, reason: "locked" };
  const restock = new BasicStockRestockService({ schemaVersion: 1, requiredRecipeQuantities: starterPacks });
  return runOnTrial(session, savePort, slotId, catalogue, { type: "BASIC_STOCK_RESTOCK", transactionId: `story-rescue:day-${session.snapshot.gameDay}` }, restock);
}
