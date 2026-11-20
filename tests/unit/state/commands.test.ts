import { describe, expect, it } from "vitest";
import { dispatch, type GameState } from "../../../src/core/state/index.js";
import { emptyRecipe } from "../../../src/systems/cooking/domain.js";
import { createInventory } from "../../../src/systems/ingredients/inventory.js";
import { loadGame, MemorySavePort, saveGame } from "../../../src/systems/save/save.js";

const state = (): GameState => ({ schemaVersion: 1, contentVersion: "test", gameDay: 1, inventory: { ...createInventory(100), quantities: { pork: 1 } }, recipe: { ...emptyRecipe(), toppings: ["pork", ...Array(11).fill(null)] }, recipeRevision: 1, catalog: { offers: { pork: { id: "pork", ingredientId: "pork", unitPrice: 10 } }, ingredients: {}, techniques: {} }, tasting: {}, appliedCommands: {} });

describe("core state commands", () => {
  it("applies a purchase once and returns the prior result on retry", () => {
    const s = state();
    const applied = dispatch(s, { type: "BUY_INGREDIENTS", transactionId: "tx-1", offerId: "pork", quantity: 2 });
    const retry = dispatch(applied.state, { type: "BUY_INGREDIENTS", transactionId: "tx-1", offerId: "pork", quantity: 2 });
    expect(applied.result.ok).toBe(true);
    expect(applied.state.inventory.money).toBe(80);
    expect(retry.result).toMatchObject({ ok: true, code: "already_applied" });
    expect(retry.state.inventory.money).toBe(80);
  });

  it("replays a persisted purchase after its offer is retired even without a command cache entry", () => {
    const s = state();
    s.inventory.money = 80;
    s.inventory.quantities.pork = 3;
    s.inventory.appliedTransactions["tx-retired"] = {
      kind: "purchase", offerId: "pork", ingredientId: "pork", quantity: 2, cost: 20,
    };
    delete s.catalog.offers.pork;
    const inventoryBefore = structuredClone(s.inventory);
    const port = new MemorySavePort();
    saveGame(port, "retired-offer", s);
    const loaded = loadGame(port, "retired-offer", s.schemaVersion)!;

    const replay = dispatch(loaded, { type: "BUY_INGREDIENTS", transactionId: "tx-retired", offerId: "pork", quantity: 2 });

    expect(replay.result).toMatchObject({
      ok: true,
      code: "already_applied",
      events: [],
      receipt: { transactionId: "tx-retired", cost: 20, items: [{ id: "pork", quantity: 2 }] },
    });
    expect(replay.state.inventory).toEqual(inventoryBefore);
  });

  it("accepts inherited object property names as command transaction IDs", () => {
    const s = state();
    const applied = dispatch(s, { type: "BUY_INGREDIENTS", transactionId: "toString", offerId: "pork", quantity: 2 });
    const retry = dispatch(applied.state, { type: "BUY_INGREDIENTS", transactionId: "toString", offerId: "pork", quantity: 2 });

    expect(applied.result).toMatchObject({ ok: true, code: "applied" });
    expect(applied.state.inventory.money).toBe(80);
    expect(Object.hasOwn(applied.state.appliedCommands, "toString")).toBe(true);
    expect(Object.hasOwn(applied.state.commandInputs ?? {}, "toString")).toBe(true);
    expect(retry.result).toMatchObject({ ok: true, code: "already_applied" });
    expect(retry.state.inventory.money).toBe(80);
  });

  it("does not treat inherited object properties as purchase offers", () => {
    const before = state();
    const result = dispatch(before, { type: "BUY_INGREDIENTS", transactionId: "unknown-offer", offerId: "toString", quantity: 1 });

    expect(result.result).toMatchObject({ ok: false, code: "offer_not_found" });
    expect(result.state).toBe(before);
  });

  it("does not mutate state when tasting cannot consume ingredients", () => {
    const before = state(); before.inventory.quantities = {};
    const result = dispatch(before, { type: "CONFIRM_TASTING", transactionId: "taste-1", recipeId: "r1", recipeRevision: 1 });
    expect(result.result).toMatchObject({ ok: false, code: "insufficient_inventory:pork" });
    expect(result.state).toEqual(before);
  });

  it("rejects padded transaction IDs before they can create an unsaveable purchase", () => {
    const before = state();
    const result = dispatch(before, { type: "BUY_INGREDIENTS", transactionId: " padded-tx ", offerId: "pork", quantity: 1 });

    expect(result.result).toEqual({ ok: false, code: "invalid_transaction_id", events: [] });
    expect(result.state).toBe(before);
    expect(before.inventory.money).toBe(100);
    expect(Object.keys(before.inventory.appliedTransactions)).toEqual([]);
  });
});
