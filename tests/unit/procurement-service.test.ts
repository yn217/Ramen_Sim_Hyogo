import { expect, it } from "vitest";
import { dispatch } from "../../src/core/state/commands.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { CatalogProcurementService } from "../../src/systems/trade/procurement-service.js";
import { GameSession } from "../../src/core/application/game-session.js";
import { MemorySavePort } from "../../src/systems/save/save.js";

const game = (overrides: Record<string, unknown> = {}) => createNewGame({
  ingredients: {}, techniques: {}, offers: {
    onion: { id: "onion", vendorId: "harbor", ingredientId: "ingredient.onion", unitPrice: 3, stock: 4, ...overrides },
  },
}, 10);

it("lists vendor offers and atomically returns a receipt while decrementing finite stock", () => {
  const service = new CatalogProcurementService();
  const initial = game();
  expect(service.offers("harbor", initial)).toMatchObject([{ offerId: "onion", stock: 4, available: true }]);
  expect(service.offers("other", initial)).toEqual([]);
  const bought = service.purchase(initial, { transactionId: "buy-1", offerId: "onion", quantity: 2 });
  expect(bought.result).toEqual({ ok: true, receipt: { transactionId: "buy-1", cost: 6, items: [{ id: "ingredient.onion", quantity: 2 }] } });
  expect(bought.state.inventory).toMatchObject({ money: 4, quantities: { "ingredient.onion": 2 } });
  expect(bought.state.shopStocks?.onion).toBe(2);
  expect(bought.state.catalog.offers.onion?.stock).toBe(4);
  expect(initial.catalog.offers.onion?.stock).toBe(4);
});

it("quotes owned quantity, finite stock, total and failure reasons without mutating the game", () => {
  const service = new CatalogProcurementService();
  const initial = game();
  initial.inventory.quantities["ingredient.onion"] = 2;
  expect(service.quote("onion", 2, initial)).toMatchObject({
    offerId: "onion", ingredientId: "ingredient.onion", ownedQuantity: 2, stock: 4,
    unitPrice: 3, quantity: 2, totalCost: 6, available: true,
  });
  expect(service.quote("onion", 5, initial)).toMatchObject({ available: false, reasonKey: "trade.purchase.out_of_stock" });
  expect(service.quote("onion", 4, { ...initial, inventory: { ...initial.inventory, money: 1 } })).toMatchObject({ available: false, reasonKey: "trade.purchase.insufficient_funds", totalCost: 12 });
  expect(service.quote("onion", Number.NaN, initial)).toMatchObject({ available: false, reasonKey: "trade.purchase.invalid_amount", totalCost: null });
  expect(service.quote("missing", 1, initial)).toBeUndefined();
  expect(initial.shopStocks?.onion).toBe(4);
  expect(initial.inventory.money).toBe(10);
});

it("does not resolve inherited object properties as catalog offers", () => {
  const initial = game();
  const service = new CatalogProcurementService();

  for (const offerId of ["toString", "constructor", "__proto__"]) {
    expect(service.quote(offerId, 1, initial)).toBeUndefined();
    const result = service.purchase(initial, { transactionId: `unknown-${offerId}`, offerId, quantity: 1 });
    expect(result.result).toEqual({ ok: false, reason: "conflict" });
    expect(result.state).toBe(initial);
  }
});

it.each([
  [{ stock: 1 }, 2, "out_of_stock"],
  [{ available: false }, 1, "locked"],
  [{ unitPrice: 6 }, 2, "insufficient_funds"],
  [{ unitPrice: Number.MAX_SAFE_INTEGER }, 2, "conflict"],
] as const)("rejects purchases atomically", (overrides, quantity, reason) => {
  const initial = game(overrides);
  const before = structuredClone(initial);
  const result = new CatalogProcurementService().purchase(initial, { transactionId: "bad", offerId: "onion", quantity });
  expect(result.result).toEqual({ ok: false, reason });
  expect(result.state).toEqual(before);
});

it("rejects unsafe wallet or resulting inventory totals without partial updates", () => {
  const service = new CatalogProcurementService();
  const invalidWallet = game();
  invalidWallet.inventory.money = Number.NaN;
  const walletBefore = structuredClone(invalidWallet);
  expect(service.purchase(invalidWallet, { transactionId: "nan-wallet", offerId: "onion", quantity: 1 }).result).toEqual({ ok: false, reason: "conflict" });
  expect(invalidWallet).toEqual(walletBefore);

  const overflow = game({ stock: null });
  overflow.inventory.quantities["ingredient.onion"] = Number.MAX_SAFE_INTEGER;
  const inventoryBefore = structuredClone(overflow);
  expect(service.purchase(overflow, { transactionId: "overflow-stock", offerId: "onion", quantity: 1 }).result).toEqual({ ok: false, reason: "conflict" });
  expect(overflow).toEqual(inventoryBefore);
});

it("rejects invalid quantities and replays a persisted purchase without a second stock or wallet change", () => {
  const initial = game();
  const service = new CatalogProcurementService();
  for (const quantity of [0, -1, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
    expect(service.purchase(initial, { transactionId: "bad", offerId: "onion", quantity }).result).toEqual({ ok: false, reason: "invalid_quantity" });
  }
  const first = dispatch(initial, { type: "BUY_INGREDIENTS", transactionId: "once", offerId: "onion", quantity: 2 });
  const replay = dispatch(first.state, { type: "BUY_INGREDIENTS", transactionId: "once", offerId: "onion", quantity: 2 });
  expect(first.result).toMatchObject({ ok: true, receipt: { cost: 6 } });
  expect(replay.result).toMatchObject({ ok: true, code: "already_applied", events: [], receipt: { cost: 6 } });
  expect(replay.state.inventory).toEqual(first.state.inventory);
  expect(replay.state.shopStocks?.onion).toBe(2);
});

it("replays an idempotent receipt after its offer is retired without charging or granting stock again", () => {
  const initial = game();
  const service = new CatalogProcurementService();
  const request = { transactionId: "retired-offer-buy", offerId: "onion", quantity: 2 };
  const first = service.purchase(initial, request);
  expect(first.result).toMatchObject({ ok: true, receipt: { cost: 6, items: [{ id: "ingredient.onion", quantity: 2 }] } });

  const retired = structuredClone(first.state);
  delete retired.catalog.offers.onion;
  const replay = service.purchase(retired, request);

  expect(replay.result).toMatchObject({ ok: true, receipt: { transactionId: request.transactionId, cost: 6, items: [{ id: "ingredient.onion", quantity: 2 }] } });
  expect(replay.state).toBe(retired);
  expect(replay.state.inventory).toEqual(first.state.inventory);
  expect(replay.state.shopStocks?.onion).toBe(first.state.shopStocks?.onion);
});

it("replays a saved purchase after load when the catalog no longer contains its offer", () => {
  const port = new MemorySavePort();
  const session = new GameSession(game(), port);
  const command = { type: "BUY_INGREDIENTS" as const, transactionId: "saved-retired-offer", offerId: "onion", quantity: 2 };

  expect(session.dispatch(command)).toMatchObject({ ok: true, receipt: { cost: 6 } });
  session.save();

  const persisted = port.read("slot-1")!;
  delete persisted.state.catalog.offers.onion;
  port.write("slot-1", persisted);
  const loaded = GameSession.load(port);
  const beforeReplay = structuredClone(loaded.snapshot);

  expect(loaded.dispatch(command)).toMatchObject({ ok: true, code: "already_applied", receipt: { cost: 6 } });
  expect(loaded.snapshot.inventory).toEqual(beforeReplay.inventory);
  expect(loaded.snapshot.shopStocks).toEqual(beforeReplay.shopStocks);
});

it.each(["", "   ", "\t\n", " padded "]) ("rejects an empty or padded transaction ID (%j) before idempotency lookup without mutating state", (transactionId) => {
  const initial = game();
  const service = new CatalogProcurementService();
  // Even a matching persisted key must not turn an invalid ID into a replay.
  initial.inventory.appliedTransactions[transactionId] = {
    kind: "purchase",
    offerId: "onion",
    ingredientId: "ingredient.onion",
    quantity: 1,
    cost: 3,
  };
  const before = structuredClone(initial);

  const result = service.purchase(initial, { transactionId, offerId: "onion", quantity: 1 });

  expect(result.result).toEqual({ ok: false, reason: "invalid_transaction_id" });
  expect(result.state).toBe(initial);
  expect(initial).toEqual(before);
});

it("preserves finite stock and the purchase receipt across save/load", () => {
  const port = new MemorySavePort();
  const session = new GameSession(game(), port);
  const command = { type: "BUY_INGREDIENTS" as const, transactionId: "saved-buy", offerId: "onion", quantity: 1 };
  expect(session.dispatch(command)).toMatchObject({ ok: true, receipt: { cost: 3 } });
  session.save();
  const loaded = GameSession.load(port);
  expect(loaded.snapshot.shopStocks?.onion).toBe(3);
  expect(loaded.dispatch(command)).toMatchObject({ ok: true, code: "already_applied", receipt: { transactionId: "saved-buy", cost: 3 } });
  expect(loaded.snapshot.inventory).toEqual(session.snapshot.inventory);
  expect(loaded.snapshot.shopStocks?.onion).toBe(3);
});

it("allows only one competing purchase when two requests start from the same finite-stock state", () => {
  const initial = game({ stock: 1 });
  const service = new CatalogProcurementService();
  const first = service.purchase(initial, { transactionId: "race-a", offerId: "onion", quantity: 1 });
  const staleCompeting = service.purchase(initial, { transactionId: "race-b", offerId: "onion", quantity: 1 });
  expect(first.result.ok).toBe(true);
  // Pure commands cannot mutate their shared input. A serialized state owner must commit
  // one result before accepting the next request; the committed state then rejects it.
  const afterCommit = service.purchase(first.state, { transactionId: "race-b", offerId: "onion", quantity: 1 });
  expect(staleCompeting.result.ok).toBe(true);
  expect(afterCommit.result).toEqual({ ok: false, reason: "out_of_stock" });
  expect(afterCommit.state).toBe(first.state);
});

it("hides purchase availability until the ingredient unlock reward is present in story progress", () => {
  const initial = game({ requiresUnlock: true, reasonKey: undefined });
  const service = new CatalogProcurementService();
  expect(service.offers("harbor", initial)).toMatchObject([{ available: false, reasonKey: "trade.offer.locked" }]);
  expect(service.purchase(initial, { transactionId: "locked-buy", offerId: "onion", quantity: 1 }).result).toEqual({ ok: false, reason: "locked" });
  const unlocked = { ...initial, storyProgress: { completedEventIds: ["unlock-onion"], unlockedIngredientIds: ["ingredient.onion"], unlockedTechniqueIds: [], flags: [], occurrenceHistory: [] } };
  expect(service.offers("harbor", unlocked)).toMatchObject([{ available: true }]);
  expect(service.purchase(unlocked, { transactionId: "unlocked-buy", offerId: "onion", quantity: 1 }).result.ok).toBe(true);
});
