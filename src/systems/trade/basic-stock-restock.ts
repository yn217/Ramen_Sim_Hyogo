import type { IngredientId } from "../cooking/domain.js";
import type { GameState } from "../../core/state/types.js";

export interface BasicStockRestockPolicy {
  schemaVersion: 1;
  /** Minimum quantities needed to produce one configured recovery recipe; values come from BAL01. */
  requiredRecipeQuantities: Readonly<Record<IngredientId, number>>;
}

export function loadBasicStockRestockPolicy(source: unknown): BasicStockRestockPolicy {
  if (!source || typeof source !== "object" || Array.isArray(source)) throw new Error("invalid_restock_policy");
  const value = source as Partial<BasicStockRestockPolicy>;
  if (value.schemaVersion !== 1 || !value.requiredRecipeQuantities || typeof value.requiredRecipeQuantities !== "object" || Array.isArray(value.requiredRecipeQuantities)) {
    throw new Error("invalid_restock_policy");
  }
  const entries = Object.entries(value.requiredRecipeQuantities);
  if (entries.length === 0 || entries.some(([id, quantity]) => id.length === 0 || id.trim() !== id || id === "__proto__" || !Number.isSafeInteger(quantity) || (quantity ?? 0) <= 0)) {
    throw new Error("invalid_restock_policy");
  }
  return { schemaVersion: 1, requiredRecipeQuantities: Object.fromEntries(entries) as Record<IngredientId, number> };
}

export type RestockResult =
  | { ok: true; code: "restocked" | "already_restocked" | "not_needed"; quantities: Record<IngredientId, number> }
  | { ok: false; code: "invalid_game_day" | "invalid_policy" | "invalid_inventory" | "quantity_overflow" };

/** Policy-driven, once-per-day rescue supply; it never grants money or tradeable stock. */
export class BasicStockRestockService {
  private readonly policy: BasicStockRestockPolicy;
  constructor(policy: unknown) { this.policy = loadBasicStockRestockPolicy(policy); }

  apply(state: GameState, gameDay: number): { state: GameState; result: RestockResult } {
    if (!Number.isSafeInteger(gameDay) || gameDay < 1) return { state, result: { ok: false, code: "invalid_game_day" } };
    const requirements = Object.entries(this.policy.requiredRecipeQuantities);
    const dailyKey = `basic-stock-restock:${gameDay}`;
    const prior = Object.hasOwn(state.inventory.appliedTransactions, dailyKey) ? state.inventory.appliedTransactions[dailyKey] : undefined;
    if (prior) {
      if (prior.kind !== "basic-stock-restock" || prior.gameDay !== gameDay) return { state, result: { ok: false, code: "invalid_inventory" } };
      return { state, result: { ok: true, code: "already_restocked", quantities: {} } };
    }
    if (!Number.isSafeInteger(state.inventory.money) || state.inventory.money < 0) return { state, result: { ok: false, code: "invalid_inventory" } };

    const deficits: Record<IngredientId, number> = {};
    let isMissingMaterial = false;
    for (const [id, required] of requirements) {
      const owned = state.inventory.quantities[id] ?? 0;
      const nonTradeable = state.inventory.nonTradeableQuantities?.[id] ?? 0;
      if (!Number.isSafeInteger(owned) || owned < 0 || !Number.isSafeInteger(nonTradeable) || nonTradeable < 0 || nonTradeable > owned) {
        return { state, result: { ok: false, code: "invalid_inventory" } };
      }
      if (owned < required) isMissingMaterial = true;
      deficits[id] = Math.max(0, required - owned);
    }
    if (!isMissingMaterial) return { state, result: { ok: true, code: "not_needed", quantities: {} } };

    for (const [id, amount] of Object.entries(deficits)) {
      if (!Number.isSafeInteger((state.inventory.quantities[id] ?? 0) + amount) || !Number.isSafeInteger((state.inventory.nonTradeableQuantities?.[id] ?? 0) + amount)) {
        return { state, result: { ok: false, code: "quantity_overflow" } };
      }
    }
    const next = structuredClone(state);
    next.inventory.nonTradeableQuantities ??= {};
    for (const [id, amount] of Object.entries(deficits)) {
      if (amount === 0) continue;
      next.inventory.quantities[id] = (next.inventory.quantities[id] ?? 0) + amount;
      next.inventory.nonTradeableQuantities[id] = (next.inventory.nonTradeableQuantities[id] ?? 0) + amount;
    }
    next.inventory.appliedTransactions = {
      ...next.inventory.appliedTransactions,
      [dailyKey]: { kind: "basic-stock-restock", gameDay, quantities: { ...deficits } },
    };
    return { state: next, result: { ok: true, code: "restocked", quantities: deficits } };
  }
}
