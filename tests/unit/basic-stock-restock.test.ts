import { expect, it } from "vitest";
import { GameSession } from "../../src/core/application/game-session.js";
import { dispatch } from "../../src/core/state/commands.js";
import { consumeRecipe } from "../../src/systems/ingredients/inventory.js";
import { BasicStockRestockService, loadBasicStockRestockPolicy } from "../../src/systems/trade/basic-stock-restock.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort } from "../../src/systems/save/save.js";

const policy = { schemaVersion: 1 as const, requiredRecipeQuantities: { soup: 1, noodles: 1, tare: 1 } };
const newGame = () => createNewGame({ offers: {}, ingredients: {}, techniques: {} }, 0);
const recipe = { soup: "soup", noodles: "noodles", tare: "tare", toppings: Array.from({ length: 12 }, () => null), appliedTechniques: {} };

it("restocks only actual recipe deficits, marks supply non-tradeable, and caps application at once per day", () => {
  const service = new BasicStockRestockService(policy);
  const initial = newGame();
  const applied = service.apply(initial, 1);
  expect(applied.result).toEqual({ ok: true, code: "restocked", quantities: { soup: 1, noodles: 1, tare: 1 } });
  expect(applied.state.inventory).toMatchObject({
    money: 0,
    quantities: { soup: 1, noodles: 1, tare: 1 },
    nonTradeableQuantities: { soup: 1, noodles: 1, tare: 1 },
  });
  expect(applied.state.inventory.appliedTransactions["basic-stock-restock:1"]?.kind).toBe("basic-stock-restock");
  expect(service.apply(applied.state, 1).result).toMatchObject({ ok: true, code: "already_restocked" });
  expect(service.apply(applied.state, 2).result).toMatchObject({ ok: true, code: "not_needed" });
  expect(initial.inventory.quantities).toEqual({});
});

it("does not restock when requirements are met", () => {
  const service = new BasicStockRestockService(policy);
  const initial = newGame();
  initial.inventory.quantities = { soup: 1, noodles: 1, tare: 1 };
  expect(service.apply(initial, 1).result).toMatchObject({ ok: true, code: "not_needed" });
});

it.each([
  null,
  {},
  { schemaVersion: 2, requiredRecipeQuantities: { soup: 1 } },
  { schemaVersion: 1, requiredRecipeQuantities: {} },
  { schemaVersion: 1, requiredRecipeQuantities: { "": 1 } },
  { schemaVersion: 1, requiredRecipeQuantities: { " ": 1 } },
  { schemaVersion: 1, requiredRecipeQuantities: { " soup ": 1 } },
  JSON.parse('{"schemaVersion":1,"requiredRecipeQuantities":{"__proto__":1}}'),
  { schemaVersion: 1, requiredRecipeQuantities: { soup: 0 } },
  { schemaVersion: 1, requiredRecipeQuantities: { soup: 1.5 } },
  { schemaVersion: 1, requiredRecipeQuantities: { soup: Number.MAX_SAFE_INTEGER + 1 } },
])("rejects malformed external rescue policy %#", (source) => {
  expect(() => loadBasicStockRestockPolicy(source)).toThrow("invalid_restock_policy");
});

it("decrements non-tradeable rescue quantities when a recipe consumes the supplied stock", () => {
  const service = new BasicStockRestockService(policy);
  const restocked = service.apply(newGame(), 1).state;
  const inventory = consumeRecipe(restocked.inventory, "taste-rescue", recipe);
  expect(inventory.quantities).toMatchObject({ soup: 0, noodles: 0, tare: 0 });
  expect(inventory.nonTradeableQuantities).toMatchObject({ soup: 0, noodles: 0, tare: 0 });
  expect(service.apply({ ...restocked, inventory }, 2).result).toMatchObject({ ok: true, code: "restocked" });
});

it("does not alter a malformed inventory during tasting consumption", () => {
  const state = newGame().inventory;
  state.quantities.soup = Number.NaN;
  const before = structuredClone(state);
  expect(() => consumeRecipe(state, "bad-inventory-taste", recipe)).toThrow("invalid_inventory:soup");
  expect(state).toEqual(before);
});

it("routes the daily recovery through GameCommand and preserves the result across save/load", () => {
  const port = new MemorySavePort();
  const service = new BasicStockRestockService(policy);
  const initial = newGame();
  initial.recipe = recipe;
  const session = new GameSession(initial, port, undefined, service);
  const command = { type: "BASIC_STOCK_RESTOCK" as const, transactionId: "recovery-click" };
  expect(session.dispatch(command)).toMatchObject({ ok: true, code: "applied", events: [{ type: "BasicStockRestocked" }] });
  expect(session.dispatch({ type: "CONFIRM_TASTING", transactionId: "recovery-taste", recipeId: "recovery-draft", recipeRevision: 0 })).toMatchObject({ ok: true, code: "applied" });
  expect(session.snapshot.inventory.quantities).toMatchObject({ soup: 0, noodles: 0, tare: 0 });
  expect(session.snapshot.inventory.nonTradeableQuantities).toMatchObject({ soup: 0, noodles: 0, tare: 0 });
  expect(session.dispatch(command)).toMatchObject({ ok: true, code: "already_applied", events: [] });
  session.save();
  const loaded = GameSession.load(port, "slot-1", undefined, service);
  expect(loaded.snapshot.inventory.nonTradeableQuantities).toEqual(session.snapshot.inventory.nonTradeableQuantities);
  expect(loaded.dispatch({ type: "BASIC_STOCK_RESTOCK", transactionId: "recovery-retry" })).toMatchObject({ ok: true, code: "already_applied", events: [] });
});

it("rejects empty command idempotency keys without applying rescue", () => {
  const state = newGame();
  const result = dispatch(state, { type: "BASIC_STOCK_RESTOCK", transactionId: " " }, new BasicStockRestockService(policy));
  expect(result.result).toEqual({ ok: false, code: "invalid_transaction_id", events: [] });
  expect(result.state).toBe(state);
  expect(state.inventory.quantities).toEqual({});
});
