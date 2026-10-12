import { describe, expect, it } from "vitest";
import { GameSession } from "../../src/core/application/game-session.js";
import { dispatch, type GameCommand } from "../../src/core/state/commands.js";
import type { GameState } from "../../src/core/state/types.js";
import { emptyShopOperations } from "../../src/core/state/shop-operations.js";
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
const simulation = () => new ShopSimulation({
  menu,
  archetypes,
  ingredientUnitCosts: { noodle: 100, broth: 150 },
  customerRules: { ...DEFAULT_CUSTOMER_RULES, baseCustomers: 6 },
});

const catalog = { offers: {}, ingredients: {}, techniques: {} };
const stockedGame = (noodle = 10, broth = 10): GameState => {
  const game = createNewGame(catalog, 1000);
  return { ...game, inventory: { ...game.inventory, quantities: { noodle, broth } } };
};
const commit = (transactionId: string, seed = "seed-a"): GameCommand => ({ type: "COMMIT_SERVICE_DAY", transactionId, menuRevision: 0, seed });

describe("COMMIT_SERVICE_DAY through the command layer", () => {
  it("writes revenue and consumed stock back to inventory and records the day once", () => {
    const before = stockedGame();
    const { state, result } = dispatch(before, commit("service-1"), undefined, simulation());
    expect(result).toMatchObject({ ok: true, code: "applied" });
    const day = state.shopOperations!.serviceDays[1]!;
    expect(day.transactionId).toBe("service:1:0:seed-a");
    expect(state.inventory.money).toBe(1000 + day.revenue);
    expect(state.inventory.quantities.noodle).toBe(10 - (day.ingredientConsumed.noodle ?? 0));
    expect(state.inventory.quantities.broth).toBe(10 - (day.ingredientConsumed.broth ?? 0));
    expect(result.events).toEqual([expect.objectContaining({ type: "ServiceDayCommitted", revenue: day.revenue })]);
    // Single owner of money and stock: the ledger must not carry a second copy.
    expect(Object.keys(state.shopOperations!).sort()).toEqual(["fame", "reputation", "serviceDays"]);
    expect(before.inventory.money).toBe(1000);
  });

  it("returns already_applied with no events and no state change when the same commandId is resent", () => {
    const first = dispatch(stockedGame(), commit("service-1"), undefined, simulation());
    const replay = dispatch(first.state, commit("service-1"), undefined, simulation());
    expect(replay.result).toMatchObject({ ok: true, code: "already_applied", events: [] });
    expect(replay.state).toEqual(first.state);
  });

  it("does not double-commit the same day under a new commandId", () => {
    const first = dispatch(stockedGame(), commit("service-1"), undefined, simulation());
    const second = dispatch(first.state, commit("service-2"), undefined, simulation());
    expect(second.result).toMatchObject({ ok: true, code: "already_applied", events: [] });
    expect(second.state.inventory.money).toBe(first.state.inventory.money);
    expect(second.state.inventory.quantities).toEqual(first.state.inventory.quantities);
  });

  it("rejects a commandId reused with different input and a second seed for a committed day", () => {
    const first = dispatch(stockedGame(), commit("service-1"), undefined, simulation());
    expect(dispatch(first.state, commit("service-1", "seed-b"), undefined, simulation()).result).toMatchObject({ ok: false, code: "transaction_mismatch" });
    const other = dispatch(first.state, commit("service-3", "seed-b"), undefined, simulation());
    expect(other.result).toMatchObject({ ok: false, code: "day_already_committed" });
    expect(other.state).toBe(first.state);
  });

  it("never drives stock or money negative when ingredients run short", () => {
    const { state, result } = dispatch(stockedGame(0, 1), commit("service-1"), undefined, simulation());
    expect(result).toMatchObject({ ok: true, code: "applied" });
    expect(state.inventory.quantities.noodle).toBe(0);
    expect(state.inventory.quantities.broth).toBeGreaterThanOrEqual(0);
    expect(state.inventory.money).toBeGreaterThanOrEqual(1000);
    expect(state.shopOperations!.serviceDays[1]!.served).toEqual([]);
  });

  it("fails cleanly without a simulator or with an invalid seed, leaving state untouched", () => {
    const game = stockedGame();
    expect(dispatch(game, commit("a")).result).toMatchObject({ ok: false, code: "service_simulation_unavailable" });
    expect(dispatch(game, commit("b", "   "), undefined, simulation()).result).toMatchObject({ ok: false, code: "invalid_service_seed" });
    expect(dispatch(game, { type: "COMMIT_SERVICE_DAY", transactionId: "c", menuRevision: -1, seed: "seed-a" }, undefined, simulation()).result).toMatchObject({ ok: false, code: "invalid_menu_revision" });
  });
});

describe("service day through save, load and resend", () => {
  it("resending after save and load returns already_applied without a second payout", () => {
    const port = new MemorySavePort();
    const session = new GameSession(stockedGame(), port, undefined, undefined, undefined, simulation());
    const first = session.dispatch(commit("service-1"));
    expect(first.code).toBe("applied");
    const moneyAfterCommit = session.snapshot.inventory.money;
    session.save();

    const loaded = GameSession.load(port, "slot-1", undefined, undefined, undefined, simulation());
    expect(loaded.snapshot.inventory.money).toBe(moneyAfterCommit);
    expect(loaded.dispatch(commit("service-1"))).toMatchObject({ ok: true, code: "already_applied", events: [] });
    expect(loaded.snapshot.inventory.money).toBe(moneyAfterCommit);
    expect(loaded.snapshot.shopOperations!.serviceDays[1]).toBeDefined();
  });

  it("loads a legacy save with no shopOperations field and defaults it without inventing money", () => {
    const port = new MemorySavePort();
    const legacy = stockedGame();
    delete (legacy as Partial<GameState>).shopOperations;
    saveGame(port, "legacy", legacy, new Date("2026-10-01T00:00:00.000Z"));
    const loaded = loadGame(port, "legacy", 1)!;
    expect(loaded.shopOperations).toEqual(emptyShopOperations());
    expect(loaded.inventory.money).toBe(1000);

    const session = GameSession.load(port, "legacy", undefined, undefined, undefined, simulation());
    expect(session.dispatch(commit("service-1"))).toMatchObject({ ok: true, code: "applied" });
    expect(session.snapshot.inventory.money).toBeGreaterThan(1000);
  });

  it("loads a schema 0 legacy save and rejects malformed shop operations", () => {
    const port = new MemorySavePort();
    const legacy = stockedGame();
    delete (legacy as Partial<GameState>).shopOperations;
    legacy.schemaVersion = 0;
    port.write("old", { schemaVersion: 0, contentVersion: legacy.contentVersion, savedAt: "2026-10-01T00:00:00.000Z", state: legacy });
    expect(loadGame(port, "old", 1)!.shopOperations).toEqual(emptyShopOperations());

    const broken = { ...stockedGame(), shopOperations: { fame: -1, reputation: 0, serviceDays: {} } };
    port.write("broken", { schemaVersion: 1, contentVersion: "phase-1", savedAt: "2026-10-01T00:00:00.000Z", state: broken as GameState });
    expect(() => loadGame(port, "broken", 1)).toThrow("invalid_save_record");
  });
});
