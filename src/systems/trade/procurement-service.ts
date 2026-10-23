import { buyIngredients, type IngredientOffer } from "../ingredients/inventory.js";
import type { GameState } from "../../core/state/types.js";

export interface ShopOffer {
  offerId: string;
  vendorId: string;
  ingredientId: string;
  unitPrice: number;
  stock: number | null;
  available: boolean;
  reasonKey?: string;
}

export interface PurchaseRequest { transactionId: string; offerId: string; quantity: number }
export interface PurchaseQuote {
  offerId: string;
  ingredientId: string;
  ownedQuantity: number;
  stock: number | null;
  unitPrice: number;
  quantity: number;
  totalCost: number | null;
  available: boolean;
  reasonKey?: string;
}
export type PurchaseResult =
  | { ok: true; receipt: { transactionId: string; cost: number; items: { id: string; quantity: number }[] } }
  | { ok: false; reason: "insufficient_funds" | "out_of_stock" | "locked" | "invalid_quantity" | "invalid_transaction_id" | "conflict" };

export interface ProcurementService {
  offers(vendorId: string, state: GameState): ShopOffer[];
  quote(offerId: string, quantity: number, state: GameState): PurchaseQuote | undefined;
  purchase(state: GameState, request: PurchaseRequest): { state: GameState; result: PurchaseResult };
}

const fail = (state: GameState, reason: Extract<PurchaseResult, { ok: false }>["reason"]) => ({ state, result: { ok: false as const, reason } });

/** Pure procurement rules over catalog data; no vendor prices or stock are invented here. */
export class CatalogProcurementService implements ProcurementService {
  offers(vendorId: string, state: GameState): ShopOffer[] {
    return Object.values(state.catalog.offers).filter((offer) => offer.vendorId === vendorId).map((offer) => ({
      offerId: offer.id,
      vendorId,
      ingredientId: offer.ingredientId,
      unitPrice: offer.unitPrice,
      stock: state.shopStocks && Object.hasOwn(state.shopStocks, offer.id) ? state.shopStocks[offer.id]! : (offer.stock ?? null),
      available: this.isAvailable(offer, state),
      ...((offer.reasonKey ?? (offer.requiresUnlock && !this.isUnlocked(offer, state) ? "trade.offer.locked" : undefined)) ? { reasonKey: offer.reasonKey ?? "trade.offer.locked" } : {}),
    }));
  }

  private isUnlocked(offer: IngredientOffer, state: GameState): boolean {
    return (state.storyProgress?.unlockedIngredientIds ?? []).includes(offer.ingredientId);
  }

  private isAvailable(offer: IngredientOffer, state: GameState): boolean {
    return offer.available !== false && (!offer.requiresUnlock || this.isUnlocked(offer, state));
  }

  quote(offerId: string, quantity: number, state: GameState): PurchaseQuote | undefined {
    const offer = Object.hasOwn(state.catalog.offers, offerId) ? state.catalog.offers[offerId] : undefined;
    if (!offer) return undefined;
    const stock = state.shopStocks && Object.hasOwn(state.shopStocks, offerId) ? state.shopStocks[offerId]! : (offer.stock ?? null);
    const totalCost = Number.isSafeInteger(quantity) && quantity > 0 && Number.isSafeInteger(offer.unitPrice) && offer.unitPrice >= 0 && Number.isSafeInteger(offer.unitPrice * quantity)
      ? offer.unitPrice * quantity
      : null;
    let reasonKey: string | undefined;
    if (totalCost === null) reasonKey = "trade.purchase.invalid_amount";
    else if (!this.isAvailable(offer, state)) reasonKey = offer.reasonKey ?? "trade.offer.locked";
    else if (stock !== null && (!Number.isSafeInteger(stock) || stock < quantity)) reasonKey = "trade.purchase.out_of_stock";
    else if (!Number.isSafeInteger(state.inventory.money) || state.inventory.money < 0) reasonKey = "trade.purchase.invalid_state";
    else if (state.inventory.money < totalCost) reasonKey = "trade.purchase.insufficient_funds";
    else if (!Number.isSafeInteger(state.inventory.quantities[offer.ingredientId] ?? 0) || (state.inventory.quantities[offer.ingredientId] ?? 0) < 0 || !Number.isSafeInteger((state.inventory.quantities[offer.ingredientId] ?? 0) + quantity)) reasonKey = "trade.purchase.invalid_state";
    return {
      offerId,
      ingredientId: offer.ingredientId,
      ownedQuantity: state.inventory.quantities[offer.ingredientId] ?? 0,
      stock,
      unitPrice: offer.unitPrice,
      quantity,
      totalCost,
      available: reasonKey === undefined,
      ...(reasonKey ? { reasonKey } : {}),
    };
  }

  purchase(state: GameState, request: PurchaseRequest): { state: GameState; result: PurchaseResult } {
    const { transactionId, offerId, quantity } = request;
    if (typeof transactionId !== "string" || transactionId.length === 0 || transactionId.trim() !== transactionId) return fail(state, "invalid_transaction_id");
    const previous = Object.hasOwn(state.inventory.appliedTransactions, transactionId)
      ? state.inventory.appliedTransactions[transactionId]
      : undefined;
    if (previous) {
      if (previous.kind !== "purchase" || previous.offerId !== offerId || previous.quantity !== quantity) return fail(state, "conflict");
      const currentOffer: IngredientOffer | undefined = Object.hasOwn(state.catalog.offers, offerId) ? state.catalog.offers[offerId] : undefined;
      const ingredientId = previous.ingredientId ?? currentOffer?.ingredientId;
      if (!ingredientId) return fail(state, "conflict");
      return { state, result: { ok: true, receipt: { transactionId, cost: previous.cost, items: [{ id: ingredientId, quantity }] } } };
    }

    const offer: IngredientOffer | undefined = Object.hasOwn(state.catalog.offers, offerId) ? state.catalog.offers[offerId] : undefined;
    if (!offer) return fail(state, "conflict");
    if (!Number.isSafeInteger(quantity) || quantity <= 0) return fail(state, "invalid_quantity");
    const cost = offer.unitPrice * quantity;
    if (!Number.isSafeInteger(offer.unitPrice) || offer.unitPrice < 0 || !Number.isSafeInteger(cost)) return fail(state, "conflict");
    if (!this.isAvailable(offer, state)) return fail(state, "locked");

    const stock = state.shopStocks && Object.hasOwn(state.shopStocks, offerId) ? state.shopStocks[offerId]! : (offer.stock ?? null);
    if (stock !== null && (!Number.isSafeInteger(stock) || stock < quantity)) return fail(state, "out_of_stock");
    if (state.inventory.money < cost) return fail(state, "insufficient_funds");
    try {
      const next = structuredClone(state);
      next.inventory = buyIngredients(state.inventory, transactionId, offer, quantity);
      if (stock !== null) next.shopStocks = { ...state.shopStocks, [offerId]: stock - quantity };
      return { state: next, result: { ok: true, receipt: { transactionId, cost, items: [{ id: offer.ingredientId, quantity }] } } };
    } catch (error) {
      const reason = error instanceof Error && error.message === "insufficient_money" ? "insufficient_funds" : "conflict";
      return fail(state, reason);
    }
  }
}
