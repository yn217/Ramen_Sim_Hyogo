/**
 * Bridge between GameState and the pure economy domain (ShopState).
 *
 * Ownership rule: money and ingredient stock are owned ONLY by GameState.inventory.
 * ShopState.money / ShopState.quantities are derived views built here for the
 * duration of one commit and written back to inventory. The optional
 * shopOperations field holds only what inventory does not own (fame, reputation,
 * the served-day ledger). Never persist a second money or quantities copy.
 */
import type { ShopState, ServiceDayResult } from "../../systems/economy/customer-service.js";
import type { GameState } from "./types.js";

export interface ShopOperationsState {
  fame: number;
  reputation: number;
  serviceDays: Record<number, ServiceDayResult>;
}

export const emptyShopOperations = (): ShopOperationsState => ({ fame: 0, reputation: 0, serviceDays: {} });

/** Read-only projection of GameState into the domain's ShopState. Does not mutate input. */
export function toShopView(state: GameState): ShopState {
  const operations = state.shopOperations ?? emptyShopOperations();
  return {
    money: state.inventory.money,
    quantities: { ...state.inventory.quantities },
    fame: operations.fame,
    reputation: operations.reputation,
    serviceDays: structuredClone(operations.serviceDays),
  };
}

/**
 * Returns the inventory and shopOperations that result from a committed ShopState.
 * Non-tradeable quantities are reduced by the amount consumed, never below zero,
 * mirroring consumeRecipe so that nonTradeable <= owned still holds.
 */
export function fromShopView(state: GameState, shop: ShopState): Pick<GameState, "inventory" | "shopOperations"> {
  const nonTradeable: Record<string, number> = { ...(state.inventory.nonTradeableQuantities ?? {}) };
  for (const [id, before] of Object.entries(state.inventory.quantities)) {
    const after = shop.quantities[id] ?? 0;
    const used = Math.max(0, before - after);
    if (used > 0) nonTradeable[id] = Math.max(0, (nonTradeable[id] ?? 0) - used);
  }
  return {
    inventory: {
      ...state.inventory,
      money: shop.money,
      quantities: { ...shop.quantities },
      nonTradeableQuantities: nonTradeable,
    },
    shopOperations: {
      fame: shop.fame,
      reputation: shop.reputation,
      serviceDays: structuredClone(shop.serviceDays),
    },
  };
}
