import { describe, expect, it, vi } from "vitest";
import { GameSession } from "../../src/core/application/game-session.js";
import type { GameCommand } from "../../src/core/state/commands.js";
import type { GameState, CommandResult } from "../../src/core/state/types.js";
import { DEFAULT_CUSTOMER_RULES, type CustomerArchetype, type MenuItem } from "../../src/systems/economy/customer-service.js";
import { ShopSimulation } from "../../src/systems/economy/shop-simulation.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import type { TasteScore } from "../../src/systems/cooking/domain.js";
import { ShopScreenController, type ShopScreenDeps } from "../../src/ui/screens/shop-screens.js";

const score = (total: number): TasteScore => ({ total, umami: 7, salt: 4, aroma: 6, texture: 6, diagnostics: [] });
const archetypes: CustomerArchetype[] = [
  { id: "local", nameKey: "customer.local", weights: { umami: 1 }, priceSensitivity: 0.5, regionPreferences: [] },
];
const menu: MenuItem[] = [{ recipeId: "shoyu", price: 800, score: score(80), requirements: { noodle: 1, broth: 1 } }];

const simulation = (): ShopSimulation => new ShopSimulation({
  menu,
  archetypes,
  ingredientUnitCosts: { noodle: 100, broth: 150 },
  customerRules: { ...DEFAULT_CUSTOMER_RULES, baseCustomers: 6 },
});

const catalog = { offers: {}, ingredients: {}, techniques: {} };

/** New game with stock and no shopOperations.phase set (legacy shape). */
const freshGame = (): GameState => {
  const game = createNewGame(catalog, 1000);
  return { ...game, inventory: { ...game.inventory, quantities: { noodle: 10, broth: 10 } } };
};

const advance = (session: GameSession, transactionId: string, from: "explore" | "research", to: "research" | "service"): CommandResult =>
  session.dispatch({ type: "ADVANCE_PHASE", transactionId, from, to });

/** Session with phase set to service through the real ADVANCE_PHASE command. */
const serviceSession = (port = new MemorySavePort(), sim = simulation()): GameSession => {
  const session = new GameSession(freshGame(), port, undefined, undefined, undefined, sim);
  advance(session, "phase-1", "explore", "research");
  advance(session, "phase-2", "research", "service");
  return session;
};

/** Controller wired to a GameSession through the injected dispatch only. */
const controllerFor = (session: GameSession, sim: ShopSimulation, dispatch?: ShopScreenDeps["dispatch"]): ShopScreenController =>
  new ShopScreenController({
    readState: () => session.snapshot,
    dispatch: dispatch ?? ((command: GameCommand) => session.dispatch(command)),
    menu,
    simulation: sim,
  });

describe("shop and day-result screens over GameSession", () => {
  it("does not double-commit when the start button is pressed twice concurrently or in sequence", async () => {
    const sim = simulation();
    const session = serviceSession(undefined, sim);
    const dispatch = vi.fn((command: GameCommand) => session.dispatch(command));
    const controller = controllerFor(session, sim, dispatch);
    expect((controller.enter("shop") as { ok: boolean }).ok).toBe(true);

    const [first, second] = await Promise.all([
      controller.submit("shop.startService", undefined),
      controller.submit("shop.startService", undefined),
    ]);
    expect(first).toMatchObject({ ok: true, code: "applied" });
    expect(second).toEqual(first);
    expect(dispatch).toHaveBeenCalledTimes(1);

    const money = session.snapshot.inventory.money;
    const day = session.snapshot.shopOperations!.serviceDays[1]!;
    expect(money).toBe(1000 + day.revenue);

    const third = await controller.submit("shop.startService", undefined);
    expect(third).toMatchObject({ ok: true, code: "already_applied" });
    expect(session.snapshot.inventory.money).toBe(money);
    expect(session.snapshot.inventory.quantities.noodle).toBe(10 - (day.ingredientConsumed.noodle ?? 0));
  });

  it("discards a response that arrives after the user left the screen, without moving the new screen", async () => {
    const sim = simulation();
    const session = serviceSession(undefined, sim);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const controller = controllerFor(session, sim, async (command) => {
      await gate;
      return session.dispatch(command);
    });
    controller.enter("shop");
    const pendingAdvance = controller.submit("shop.goToResult", undefined);
    await expect(controller.submit("shop.back", undefined)).resolves.toMatchObject({ ok: true, nextSceneId: "map" });
    expect(controller.enter("shop")).toMatchObject({ ok: true });

    release();
    await expect(pendingAdvance).resolves.toEqual({ ok: false, reasonKey: "screen.error.staleResponse" });
    expect(controller.activeScene).toBe("shop");
    // The domain command still ran once; the screen simply did not follow the stale response.
    expect(session.snapshot.shopOperations!.phase).toBe("result");
  });

  it("leaves domain state unchanged on back/close and issues no command", async () => {
    const sim = simulation();
    const session = serviceSession(undefined, sim);
    const dispatch = vi.fn((command: GameCommand) => session.dispatch(command));
    const controller = controllerFor(session, sim, dispatch);
    const before = JSON.stringify(session.snapshot);

    controller.enter("shop");
    await expect(controller.submit("shop.back", undefined)).resolves.toMatchObject({ ok: true, nextSceneId: "map" });
    expect(JSON.stringify(session.snapshot)).toBe(before);
    expect(dispatch).not.toHaveBeenCalled();

    // The result screen is closed while the phase is service.
    expect(controller.enter("result")).toEqual({ ok: false, reasonKey: "screen.reason.wrongPhase" });
    expect(JSON.stringify(session.snapshot)).toBe(before);
  });

  it("lets a zero-customer day move to the result screen and close", async () => {
    const sim = simulation();
    const session = serviceSession(undefined, sim);
    const controller = controllerFor(session, sim);
    controller.enter("shop");

    await expect(controller.submit("shop.goToResult", undefined)).resolves.toMatchObject({ ok: true, nextSceneId: "result" });
    expect(controller.activeScene).toBe("result");
    expect(session.snapshot.shopOperations!.phase).toBe("result");

    await expect(controller.submit("result.endDay", undefined)).resolves.toMatchObject({ ok: true, code: "applied", nextSceneId: "map" });
    expect(session.snapshot.gameDay).toBe(2);
    expect(session.snapshot.shopOperations!.dayRecords![1]).toMatchObject({ serviceStatus: "none", servedCount: 0, unservedCount: 0 });
    expect(session.snapshot.shopOperations!.phase).toBe("explore");
  });

  it("reaches both screens in a legacy save with no phase set", async () => {
    const sim = simulation();
    const port = new MemorySavePort();
    const legacy = new GameSession(freshGame(), port, undefined, undefined, undefined, sim);
    legacy.save("slot-1");
    const session = GameSession.load(port, "slot-1", undefined, undefined, undefined, sim);
    const dispatch = vi.fn((command: GameCommand) => session.dispatch(command));
    const controller = controllerFor(session, sim, dispatch);

    expect(controller.enter("shop")).toMatchObject({ ok: true });
    await expect(controller.submit("shop.startService", undefined)).resolves.toMatchObject({ ok: true, code: "applied" });
    await expect(controller.submit("shop.goToResult", undefined)).resolves.toMatchObject({ ok: true, nextSceneId: "result" });
    // No phase exists to advance, so only navigation happened.
    expect(dispatch.mock.calls.map(([command]) => command.type)).toEqual(["COMMIT_SERVICE_DAY"]);
    await expect(controller.submit("result.endDay", undefined)).resolves.toMatchObject({ ok: true, code: "applied", nextSceneId: "map" });
    expect(session.snapshot.shopOperations!.dayRecords![1]).toMatchObject({ serviceStatus: "committed" });
    expect(session.snapshot.gameDay).toBe(2);
  });

  it("replays already_applied after save and load without counting money twice", async () => {
    const sim = simulation();
    const port = new MemorySavePort();
    const session = serviceSession(port, sim);
    const controller = controllerFor(session, sim);
    controller.enter("shop");
    await expect(controller.submit("shop.startService", undefined)).resolves.toMatchObject({ ok: true, code: "applied" });
    const money = session.snapshot.inventory.money;
    session.save("slot-1");

    const loaded = GameSession.load(port, "slot-1", undefined, undefined, undefined, sim);
    const reloaded = controllerFor(loaded, sim);
    expect(reloaded.enter("shop")).toMatchObject({ ok: true });
    await expect(reloaded.submit("shop.startService", undefined)).resolves.toMatchObject({ ok: true, code: "already_applied" });
    expect(loaded.snapshot.inventory.money).toBe(money);
  });

  it("rejects unknown actions, payloads, and actions outside the current scene without dispatching", async () => {
    const sim = simulation();
    const session = serviceSession(undefined, sim);
    const dispatch = vi.fn((command: GameCommand) => session.dispatch(command));
    const controller = controllerFor(session, sim, dispatch);

    await expect(controller.submit("shop.startService", undefined)).resolves.toEqual({ ok: false, reasonKey: "screen.error.actionNotInScene" });
    controller.enter("shop");
    await expect(controller.submit("shop.startService", { amount: 1 })).resolves.toEqual({ ok: false, reasonKey: "screen.error.invalidPayload" });
    await expect(controller.submit("shop.unknown", undefined)).resolves.toEqual({ ok: false, reasonKey: "screen.error.unknownAction" });
    await expect(controller.submit("result.endDay", undefined)).resolves.toEqual({ ok: false, reasonKey: "screen.error.actionNotInScene" });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("exposes the expected view actions and forecast for the shop scene", () => {
    const sim = simulation();
    const session = serviceSession(undefined, sim);
    const controller = controllerFor(session, sim);
    controller.enter("shop");
    const view = controller.getView("shop", session.snapshot);
    if (view.id !== "shop") throw new Error("expected shop view");
    expect(view.actions.map((item) => [item.actionId, item.enabled])).toEqual([
      ["shop.startService", true],
      ["shop.goToResult", true],
      ["shop.back", true],
    ]);
    expect(view.body.forecast).toMatchObject({ status: "planned" });
  });
});
