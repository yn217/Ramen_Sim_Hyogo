import { expect, it } from "vitest";
import { GameSessionFactory } from "../../src/core/application/game-session-factory.js";
import { MemorySavePort } from "../../src/systems/save/save.js";

const policy = { schemaVersion: 1, requiredRecipeQuantities: { soup: 1, noodles: 1, tare: 1 } };
const catalog = { offers: {}, ingredients: {}, techniques: {} };

it("uses one validated recovery policy for new and continued sessions", () => {
  const savePort = new MemorySavePort();
  const factory = new GameSessionFactory({ savePort, basicStockRestockPolicy: policy, initialMoney: 0 });
  const session = factory.start("new_game", catalog);
  expect(session.dispatch({ type: "BASIC_STOCK_RESTOCK", transactionId: "new-game-restock" })).toMatchObject({ ok: true, code: "applied" });
  session.save();

  const continued = factory.start("continue", catalog);
  expect(continued.snapshot.inventory.nonTradeableQuantities).toEqual({ soup: 1, noodles: 1, tare: 1 });
  expect(continued.dispatch({ type: "BASIC_STOCK_RESTOCK", transactionId: "continue-restock" })).toMatchObject({ ok: true, code: "already_applied" });
});

it("does not silently enable or invent recovery policy when no policy is configured", () => {
  const session = new GameSessionFactory({ savePort: new MemorySavePort(), initialMoney: 0 }).start("new_game", catalog);
  expect(session.dispatch({ type: "BASIC_STOCK_RESTOCK", transactionId: "unconfigured" })).toMatchObject({ ok: false, code: "restock_policy_unavailable" });
});

it("rejects an invalid configured policy at the application composition boundary", () => {
  expect(() => new GameSessionFactory({ savePort: new MemorySavePort(), basicStockRestockPolicy: { schemaVersion: 1, requiredRecipeQuantities: {} } })).toThrow("invalid_restock_policy");
});
