import { describe, expect, it } from "vitest";
import { GameSession } from "../../src/core/application/game-session.js";
import { dispatch, type GameCommand } from "../../src/core/state/commands.js";
import type { GameState } from "../../src/core/state/types.js";
import { DEFAULT_CUSTOMER_RULES, type CustomerArchetype, type MenuItem } from "../../src/systems/economy/customer-service.js";
import { ShopSimulation } from "../../src/systems/economy/shop-simulation.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort, loadGame, saveGame } from "../../src/systems/save/save.js";
import type { TasteScore } from "../../src/systems/cooking/domain.js";

const score = (total: number): TasteScore => ({ total, umami: 7, salt: 4, aroma: 6, texture: 6, diagnostics: [] });
const archetypes: CustomerArchetype[] = [
  { id: "local", nameKey: "customer.local", weights: { umami: 1 }, priceSensitivity: 0.5, regionPreferences: [] },
];
const menu: MenuItem[] = [{ recipeId: "shoyu", price: 800, score: score(80), requirements: { noodle: 1, broth: 1 } }];
const unitCosts: Record<string, number> = { noodle: 100, broth: 150 };
const simulation = () => new ShopSimulation({
  menu,
  archetypes,
  ingredientUnitCosts: unitCosts,
  customerRules: { ...DEFAULT_CUSTOMER_RULES, baseCustomers: 6 },
});

const catalog = { offers: {}, ingredients: {}, techniques: {} };
const stockedGame = (noodle = 10, broth = 10): GameState => {
  const game = createNewGame(catalog, 1000);
  return { ...game, inventory: { ...game.inventory, quantities: { noodle, broth } } };
};
const commit = (transactionId: string, seed = "seed-a"): GameCommand => ({ type: "COMMIT_SERVICE_DAY", transactionId, menuRevision: 0, seed });
const close = (transactionId: string, gameDay: number): GameCommand => ({ type: "CLOSE_DAY", transactionId, gameDay });
const FORBIDDEN_MONEY_KEYS = ["money", "moneyBefore", "moneyAfter"];

describe("CLOSE_DAY after a service day", () => {
  it("summarizes the committed service, advances the day, and never stores money", () => {
    const sim = simulation();
    const served = dispatch(stockedGame(), commit("service-1"), undefined, sim);
    const moneyAfterService = served.state.inventory.money;
    const sales = served.state.shopOperations!.serviceDays[1]!;

    const closed = dispatch(served.state, close("close-1", 1), undefined, sim);
    expect(closed.result).toMatchObject({ ok: true, code: "applied", events: [expect.objectContaining({ type: "DayClosed", gameDay: 1, serviceStatus: "committed" })] });
    expect(closed.state.gameDay).toBe(2);
    expect(closed.state.inventory.money).toBe(moneyAfterService);

    const summary = closed.state.shopOperations!.dayRecords![1]!;
    const servedCount = sales.served.reduce((sum, order) => sum + order.quantity, 0);
    const unservedCount = sales.unserved.reduce((sum, order) => sum + order.quantity, 0);
    const costOfGoods = Object.entries(sales.ingredientConsumed).reduce((sum, [id, used]) => sum + used * unitCosts[id]!, 0);
    expect(summary).toMatchObject({
      gameDay: 1,
      serviceStatus: "committed",
      salesTransactionId: sales.transactionId,
      closeTransactionId: "close-1",
      revenue: sales.revenue,
      servedCount,
      unservedCount,
      costOfGoods,
      profit: sales.revenue - costOfGoods,
      fameBefore: 0,
      fameAfter: sales.fameDelta,
      // The domain clamps reputation at 0; the sales delta is negative here, so the prior value is unrecoverable.
      reputationBefore: null,
      reputationAfter: 0,
      reputationDelta: sales.reputationDelta,
      stockDelta: Object.fromEntries(Object.entries(sales.ingredientConsumed).map(([id, used]) => [id, -used])),
    });
  });

  it("keeps dayRecords across a later COMMIT_SERVICE_DAY", () => {
    const sim = simulation();
    const day1 = dispatch(stockedGame(), commit("service-1"), undefined, sim);
    const day1Closed = dispatch(day1.state, close("close-1", 1), undefined, sim);
    const day2 = dispatch(day1Closed.state, commit("service-2", "seed-b"), undefined, sim);
    expect(day2.result).toMatchObject({ ok: true, code: "applied" });
    expect(day2.state.shopOperations!.dayRecords![1]).toEqual(day1Closed.state.shopOperations!.dayRecords![1]);
  });
});

describe("CLOSE_DAY without a service result", () => {
  it("closes a zero-customer day as serviceStatus none without touching money or stock", () => {
    const game = stockedGame();
    const { state, result } = dispatch(game, close("close-1", 1), undefined, simulation());
    expect(result).toMatchObject({ ok: true, code: "applied" });
    expect(state.gameDay).toBe(2);
    expect(state.inventory.money).toBe(1000);
    expect(state.inventory.quantities).toEqual(game.inventory.quantities);
    expect(state.shopOperations!.dayRecords![1]).toEqual({
      gameDay: 1,
      serviceStatus: "none",
      closeTransactionId: "close-1",
      servedCount: 0,
      unservedCount: 0,
      revenue: 0,
      costOfGoods: 0,
      profit: 0,
      fameBefore: 0,
      fameAfter: 0,
      reputationBefore: 0,
      reputationAfter: 0,
      reputationDelta: 0,
      stockDelta: {},
      feedbackKeys: [],
    });
  });

  it("reports an exact reputation before-value when the result does not clamp at zero", () => {
    const sim = simulation();
    const start = stockedGame();
    start.shopOperations = { fame: 0, reputation: 50, serviceDays: {} };
    const served = dispatch(start, commit("service-1"), undefined, sim);
    const closed = dispatch(served.state, close("close-1", 1), undefined, sim);
    const summary = closed.state.shopOperations!.dayRecords![1]!;
    expect(summary.reputationBefore).toBe(50);
    expect(summary.reputationAfter).toBe(50 + summary.reputationDelta);
  });

  it("closes without a simulator when there is no service result", () => {
    const { state, result } = dispatch(stockedGame(), close("close-1", 1));
    expect(result).toMatchObject({ ok: true, code: "applied" });
    expect(state.gameDay).toBe(2);
  });
});

describe("CLOSE_DAY idempotency and invalid days", () => {
  it("returns already_applied for a resent commandId without a second day advance", () => {
    const first = dispatch(stockedGame(), close("close-1", 1), undefined, simulation());
    const replay = dispatch(first.state, close("close-1", 1), undefined, simulation());
    expect(replay.result).toMatchObject({ ok: true, code: "already_applied", events: [] });
    expect(replay.state).toEqual(first.state);
    expect(replay.state.gameDay).toBe(2);
  });

  it("returns already_applied for a second close of the same day under a new commandId", () => {
    const first = dispatch(stockedGame(), close("close-1", 1), undefined, simulation());
    const second = dispatch(first.state, close("close-2", 1), undefined, simulation());
    expect(second.result).toMatchObject({ ok: true, code: "already_applied", events: [] });
    expect(second.state).toBe(first.state);
    expect(second.state.gameDay).toBe(2);
  });

  it("rejects a future day and leaves state untouched", () => {
    const game = stockedGame();
    const { state, result } = dispatch(game, close("close-future", 2), undefined, simulation());
    expect(result).toMatchObject({ ok: false, code: "wrong_day" });
    expect(state).toBe(game);
  });

  it("rejects a past day with no record and leaves state untouched", () => {
    const game = { ...stockedGame(), gameDay: 3 };
    const { state, result } = dispatch(game, close("close-old", 1), undefined, simulation());
    expect(result).toMatchObject({ ok: false, code: "wrong_day" });
    expect(state).toBe(game);
  });

  it("rejects zero, negative, fractional and unsafe day numbers", () => {
    const game = stockedGame();
    for (const gameDay of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN]) {
      const { state, result } = dispatch(game, close(`close-${String(gameDay)}`, gameDay), undefined, simulation());
      expect(result).toMatchObject({ ok: false, code: "invalid_day" });
      expect(state).toBe(game);
    }
  });

  it("rejects a reused commandId with a different day", () => {
    const first = dispatch(stockedGame(), close("close-1", 1), undefined, simulation());
    const other = dispatch(first.state, close("close-1", 2), undefined, simulation());
    expect(other.result).toMatchObject({ ok: false, code: "transaction_mismatch" });
    expect(other.state).toBe(first.state);
  });
});

describe("CLOSE_DAY through save, load and resend", () => {
  it("keeps the record and the day after load, and resending after load is already_applied", () => {
    const port = new MemorySavePort();
    const session = new GameSession(stockedGame(), port, undefined, undefined, undefined, simulation());
    session.dispatch(commit("service-1"));
    expect(session.dispatch(close("close-1", 1))).toMatchObject({ ok: true, code: "applied" });
    session.save();

    const loaded = GameSession.load(port, "slot-1", undefined, undefined, undefined, simulation());
    expect(loaded.snapshot.gameDay).toBe(2);
    expect(loaded.snapshot.shopOperations!.dayRecords![1]!.serviceStatus).toBe("committed");
    const money = loaded.snapshot.inventory.money;
    expect(loaded.dispatch(close("close-1", 1))).toMatchObject({ ok: true, code: "already_applied", events: [] });
    expect(loaded.dispatch(close("close-2", 1))).toMatchObject({ ok: true, code: "already_applied", events: [] });
    expect(loaded.snapshot.gameDay).toBe(2);
    expect(loaded.snapshot.inventory.money).toBe(money);
  });
});

describe("CLOSE_DAY and legacy saves", () => {
  it("loads a save without dayRecords and closes the day", () => {
    const port = new MemorySavePort();
    const legacy = stockedGame();
    legacy.shopOperations = { fame: 0, reputation: 0, serviceDays: {} };
    saveGame(port, "legacy", legacy, new Date("2026-10-01T00:00:00.000Z"));
    const loaded = loadGame(port, "legacy", 1)!;
    expect(loaded.shopOperations).not.toHaveProperty("dayRecords");

    const session = GameSession.load(port, "legacy", undefined, undefined, undefined, simulation());
    expect(session.dispatch(close("close-1", 1))).toMatchObject({ ok: true, code: "applied" });
    expect(session.snapshot.gameDay).toBe(2);
    expect(session.snapshot.shopOperations!.dayRecords![1]).toBeDefined();
  });

  it("rejects a malformed dayRecords value on load", () => {
    const port = new MemorySavePort();
    const broken = { ...stockedGame(), shopOperations: { fame: 0, reputation: 0, serviceDays: {}, dayRecords: [] } };
    port.write("broken", { schemaVersion: 1, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: broken as unknown as GameState });
    expect(() => loadGame(port, "broken", 1)).toThrow("invalid_save_record");
  });
});

describe("CLOSE_DAY money ownership", () => {
  it("writes no money fields into dayRecords", () => {
    const sim = simulation();
    const served = dispatch(stockedGame(), commit("service-1"), undefined, sim);
    const closed = dispatch(served.state, close("close-1", 1), undefined, sim);
    for (const summary of Object.values(closed.state.shopOperations!.dayRecords!)) {
      for (const key of FORBIDDEN_MONEY_KEYS) expect(summary).not.toHaveProperty(key);
    }
    expect(JSON.stringify(closed.state.shopOperations!.dayRecords)).not.toContain("money");
  });
});
