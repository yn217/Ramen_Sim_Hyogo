import type { IngredientId, Recipe } from "../cooking/domain.js";

export interface InventoryState {
  money: number;
  quantities: Record<IngredientId, number>;
  /** Quantities supplied by rescue restock and therefore never eligible for resale. */
  nonTradeableQuantities?: Record<IngredientId, number>;
  appliedTransactions: Record<string, TransactionRecord>;
}

export type TransactionRecord =
  | { kind: "purchase"; offerId: string; quantity: number; cost: number; ingredientId?: IngredientId }
  | { kind: "basic-stock-restock"; gameDay: number; quantities: Record<IngredientId, number> }
  | { kind: "tasting"; recipeFingerprint: string; ingredientIds: IngredientId[] };

export interface IngredientOffer { id: string; ingredientId: IngredientId; unitPrice: number; vendorId?: string; stock?: number | null; available?: boolean; requiresUnlock?: boolean; reasonKey?: string; }

export const createInventory = (money = 0): InventoryState => ({ money, quantities: {}, appliedTransactions: {} });

const clone = (state: InventoryState): InventoryState => ({
  money: state.money,
  quantities: { ...state.quantities },
  nonTradeableQuantities: { ...(state.nonTradeableQuantities ?? {}) },
  appliedTransactions: { ...state.appliedTransactions },
});

export function buyIngredients(state: InventoryState, transactionId: string, offer: IngredientOffer, quantity: number): InventoryState {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new Error("invalid_quantity");
  if (typeof transactionId !== "string" || transactionId.length === 0 || transactionId.trim() !== transactionId) throw new Error("invalid_transaction_id");
  if (!Number.isSafeInteger(state.money) || state.money < 0) throw new Error("invalid_inventory_money");
  const previous = Object.hasOwn(state.appliedTransactions, transactionId) ? state.appliedTransactions[transactionId] : undefined;
  if (previous) {
    if (previous.kind !== "purchase" || previous.offerId !== offer.id || previous.quantity !== quantity) throw new Error("transaction_mismatch");
    return state;
  }
  const cost = offer.unitPrice * quantity;
  if (!Number.isSafeInteger(offer.unitPrice) || offer.unitPrice < 0 || !Number.isSafeInteger(cost) || cost < 0) throw new Error("invalid_cost");
  if (state.money < cost) throw new Error("insufficient_money");
  const owned = state.quantities[offer.ingredientId] ?? 0;
  if (!Number.isSafeInteger(owned) || owned < 0 || !Number.isSafeInteger(owned + quantity)) throw new Error("invalid_inventory_quantity");
  const next = clone(state);
  next.money -= cost;
  next.quantities[offer.ingredientId] = owned + quantity;
  next.appliedTransactions = { ...next.appliedTransactions, [transactionId]: { kind: "purchase", offerId: offer.id, quantity, cost, ingredientId: offer.ingredientId } };
  return next;
}

export function consumeRecipe(state: InventoryState, transactionId: string, recipe: Recipe): InventoryState {
  if (typeof transactionId !== "string" || transactionId.length === 0 || transactionId.trim() !== transactionId) throw new Error("invalid_transaction_id");
  const ingredientIds = [recipe.soup, recipe.noodles, recipe.tare, recipe.oil, ...recipe.toppings].filter((id): id is string => Boolean(id));
  const recipeFingerprint = JSON.stringify(recipe);
  const previous = Object.hasOwn(state.appliedTransactions, transactionId) ? state.appliedTransactions[transactionId] : undefined;
  if (previous) {
    if (previous.kind !== "tasting" || previous.recipeFingerprint !== recipeFingerprint) throw new Error("transaction_mismatch");
    return state;
  }
  const required = ingredientIds.reduce<Record<string, number>>((counts, id) => ({ ...counts, [id]: (counts[id] ?? 0) + 1 }), {});
  for (const [id, count] of Object.entries(required)) {
    const owned = state.quantities[id] ?? 0;
    const nonTradeable = state.nonTradeableQuantities?.[id] ?? 0;
    if (!Number.isSafeInteger(owned) || owned < 0 || !Number.isSafeInteger(nonTradeable) || nonTradeable < 0 || nonTradeable > owned) throw new Error(`invalid_inventory:${id}`);
    if (owned < count) throw new Error(`insufficient_inventory:${id}`);
  }
  const next = clone(state);
  for (const [id, count] of Object.entries(required)) {
    next.quantities[id] = (next.quantities[id] ?? 0) - count;
    next.nonTradeableQuantities![id] = Math.max(0, (next.nonTradeableQuantities![id] ?? 0) - count);
  }
  next.appliedTransactions = { ...next.appliedTransactions, [transactionId]: { kind: "tasting", recipeFingerprint, ingredientIds } };
  return next;
}
