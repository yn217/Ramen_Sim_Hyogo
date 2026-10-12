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
const stockedGame = (): GameState => {
  const game = createNewGame(catalog, 1000);
  return { ...game, inventory: { ...game.inventory, quantities: { noodle: 10, broth: 10 } } };
};
const withPhase = (game: GameState, phase: "explore" | "research" | "service" | "result"): GameState => ({
  ...game,
  shopOperations: { fame: 0, reputation: 0, serviceDays: {}, phase },
});
const advance = (transactionId: string, from: string, to: string): GameCommand =>
  ({ type: "ADVANCE_PHASE", transactionId, from, to }) as unknown as GameCommand;
const commit = (transactionId: string, seed = "seed-a"): GameCommand => ({ type: "COMMIT_SERVICE_DAY", transactionId, menuRevision: 0, seed });
const close = (transactionId: string, gameDay: number): GameCommand => ({ type: "CLOSE_DAY", transactionId, gameDay });

/** Runs explore -> research -> service and returns the resulting state. */
const toService = (state: GameState, sim: ShopSimulation, prefix: string): GameState => {
  const r = dispatch(state, advance(`${prefix}-r`, "explore", "research"), undefined, sim);
  const s = dispatch(r.state, advance(`${prefix}-s`, "research", "service"), undefined, sim);
  expect(s.result).toMatchObject({ ok: true, code: "applied" });
  return s.state;
};

describe("ADVANCE_PHASE transitions", () => {
  it("walks explore -> research -> service -> result with one applied event per step", () => {
    const sim = simulation();
    const r = dispatch(stockedGame(), advance("a-1", "explore", "research"), undefined, sim);
    expect(r.result).toMatchObject({ ok: true, code: "applied", events: [expect.objectContaining({ type: "PhaseAdvanced", from: "explore", to: "research" })] });
    const s = dispatch(r.state, advance("a-2", "research", "service"), undefined, sim);
    const res = dispatch(s.state, advance("a-3", "service", "result"), undefined, sim);
    expect(res.result).toMatchObject({ ok: true, code: "applied" });
    expect(res.state.shopOperations!.phase).toBe("result");
    expect(res.state.gameDay).toBe(1);
  });

  it("rejects a wrong 'from' and leaves the state untouched", () => {
    const game = stockedGame();
    const { state, result } = dispatch(game, advance("a-1", "research", "service"), undefined, simulation());
    expect(result).toMatchObject({ ok: false, code: "wrong_phase" });
    expect(state).toBe(game);
  });

  it("rejects skipped and backward steps from the matching phase without changing state", () => {
    const sim = simulation();
    const cases: [GameState, string, string][] = [
      [stockedGame(), "explore", "service"],
      [stockedGame(), "explore", "result"],
      [stockedGame(), "explore", "explore"],
      [withPhase(stockedGame(), "research"), "research", "result"],
      [withPhase(stockedGame(), "result"), "result", "explore"],
    ];
    for (const [game, from, to] of cases) {
      const { state, result } = dispatch(game, advance(`bad-${from}-${to}`, from, to), undefined, sim);
      expect(result).toMatchObject({ ok: false, code: "invalid_phase_transition" });
      expect(state).toBe(game);
    }
  });

  it("rejects unknown phase names as invalid_phase", () => {
    const game = stockedGame();
    const { state, result } = dispatch(game, advance("bad", "explore", "dinner"), undefined, simulation());
    expect(result).toMatchObject({ ok: false, code: "invalid_phase" });
    expect(state).toBe(game);
  });

  it("returns already_applied for a resent commandId and does not advance twice", () => {
    const sim = simulation();
    const first = dispatch(stockedGame(), advance("a-1", "explore", "research"), undefined, sim);
    const replay = dispatch(first.state, advance("a-1", "explore", "research"), undefined, sim);
    expect(replay.result).toMatchObject({ ok: true, code: "already_applied", events: [] });
    expect(replay.state).toBe(first.state);
  });

  it("treats an omitted phase as explore for legacy games", () => {
    const game = stockedGame();
    expect(game.shopOperations).toBeUndefined();
    const { state, result } = dispatch(game, advance("a-1", "explore", "research"), undefined, simulation());
    expect(result).toMatchObject({ ok: true, code: "applied" });
    expect(state.shopOperations!.phase).toBe("research");
  });
});

describe("COMMIT_SERVICE_DAY and CLOSE_DAY gates when a phase is set", () => {
  it("rejects COMMIT_SERVICE_DAY outside service and leaves state untouched", () => {
    const game = withPhase(stockedGame(), "explore");
    const { state, result } = dispatch(game, commit("c-1"), undefined, simulation());
    expect(result).toMatchObject({ ok: false, code: "wrong_phase" });
    expect(state).toBe(game);
  });

  it("allows COMMIT_SERVICE_DAY in service; a second commit after result is rejected", () => {
    const sim = simulation();
    const committed = dispatch(toService(stockedGame(), sim, "p1"), commit("c-1"), undefined, sim);
    expect(committed.result).toMatchObject({ ok: true, code: "applied" });
    const toResult = dispatch(committed.state, advance("a-res", "service", "result"), undefined, sim);
    expect(toResult.result).toMatchObject({ ok: true, code: "applied" });
    const again = dispatch(toResult.state, commit("c-2", "seed-b"), undefined, sim);
    expect(again.result).toMatchObject({ ok: false, code: "wrong_phase" });
  });

  it("rejects CLOSE_DAY before result and leaves state untouched", () => {
    const sim = simulation();
    const inService = toService(stockedGame(), sim, "p2");
    const { state, result } = dispatch(inService, close("close-1", 1), undefined, sim);
    expect(result).toMatchObject({ ok: false, code: "wrong_phase" });
    expect(state).toBe(inService);
  });

  it("closes from result, returns the phase to explore, and the next day can advance again", () => {
    const sim = simulation();
    const committed = dispatch(toService(stockedGame(), sim, "p3"), commit("c-1"), undefined, sim);
    const toResult = dispatch(committed.state, advance("a-res", "service", "result"), undefined, sim);
    const closed = dispatch(toResult.state, close("close-1", 1), undefined, sim);
    expect(closed.result).toMatchObject({ ok: true, code: "applied" });
    expect(closed.state.gameDay).toBe(2);
    expect(closed.state.shopOperations!.phase).toBe("explore");
    const day2 = dispatch(closed.state, advance("a-day2", "explore", "research"), undefined, sim);
    expect(day2.result).toMatchObject({ ok: true, code: "applied" });
  });
});

describe("zero-customer route (service without commit)", () => {
  it("lets a day with no COMMIT_SERVICE_DAY move service -> result -> close without soft-locking", () => {
    const sim = simulation();
    const toRes = dispatch(toService(stockedGame(), sim, "z"), advance("z-res", "service", "result"), undefined, sim);
    expect(toRes.result).toMatchObject({ ok: true, code: "applied" });
    const closed = dispatch(toRes.state, close("z-close", 1), undefined, sim);
    expect(closed.result).toMatchObject({ ok: true, code: "applied" });
    expect(closed.state.shopOperations!.dayRecords![1]).toMatchObject({ serviceStatus: "none", servedCount: 0 });
    expect(closed.state.gameDay).toBe(2);
    expect(closed.state.shopOperations!.phase).toBe("explore");
    expect(closed.state.inventory.money).toBe(1000);
  });

  it("keeps phase-free CLOSE_DAY behaviour for legacy games unchanged", () => {
    const { state, result } = dispatch(stockedGame(), close("legacy-close", 1), undefined, simulation());
    expect(result).toMatchObject({ ok: true, code: "applied" });
    expect(state.shopOperations).not.toHaveProperty("phase");
  });
});

describe("phase through save, load and resend", () => {
  it("keeps the phase after load and treats resent ADVANCE_PHASE as already_applied", () => {
    const port = new MemorySavePort();
    const session = new GameSession(stockedGame(), port, undefined, undefined, undefined, simulation());
    session.dispatch(advance("a-1", "explore", "research"));
    session.dispatch(advance("a-2", "research", "service"));
    session.save();

    const loaded = GameSession.load(port, "slot-1", undefined, undefined, undefined, simulation());
    expect(loaded.snapshot.shopOperations!.phase).toBe("service");
    expect(loaded.dispatch(advance("a-1", "explore", "research"))).toMatchObject({ ok: true, code: "already_applied", events: [] });
    expect(loaded.dispatch(advance("a-2", "research", "service"))).toMatchObject({ ok: true, code: "already_applied", events: [] });
    expect(loaded.snapshot.shopOperations!.phase).toBe("service");
    expect(loaded.dispatch(commit("c-1"))).toMatchObject({ ok: true, code: "applied" });
  });

  it("loads a legacy save with no phase and starts from explore", () => {
    const port = new MemorySavePort();
    const legacy = stockedGame();
    legacy.shopOperations = { fame: 0, reputation: 0, serviceDays: {} };
    saveGame(port, "legacy", legacy, new Date("2026-10-01T00:00:00.000Z"));
    const session = GameSession.load(port, "legacy", undefined, undefined, undefined, simulation());
    expect(session.snapshot.shopOperations).not.toHaveProperty("phase");
    expect(session.dispatch(advance("a-1", "explore", "research"))).toMatchObject({ ok: true, code: "applied" });
  });

  it("rejects a save with an unknown phase value", () => {
    const port = new MemorySavePort();
    const broken = { ...stockedGame(), shopOperations: { fame: 0, reputation: 0, serviceDays: {}, phase: "dinner" } };
    saveGame(port, "broken", broken as unknown as GameState, new Date("2026-10-01T00:00:00.000Z"));
    expect(() => loadGame(port, "broken", 1)).toThrow("invalid_save_record");
  });
});
