import { expect, it } from "vitest";
import { GameFlowRouter } from "../../src/core/application/game-flow-router.js";
import { GameSessionFactory } from "../../src/core/application/game-session-factory.js";
import { TitleFlowCoordinator } from "../../src/core/application/title-flow-coordinator.js";
import { MemorySavePort, saveGame } from "../../src/systems/save/save.js";
import { TitleMenuService } from "../../src/systems/shell/title-menu-service.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";

const catalog = { offers: {}, ingredients: {}, techniques: {} };

it("connects title new/continue actions to the same application router and session owner", async () => {
  const saves = new MemorySavePort();
  const factory = new GameSessionFactory({ savePort: saves, initialMoney: 0 });
  const menu = new TitleMenuService(saves, factory, catalog);
  const router = new GameFlowRouter();
  const coordinator = new TitleFlowCoordinator(menu, router);

  expect(await coordinator.execute({ kind: "newGame", requestId: "start-new", confirmedOverwrite: false })).toEqual({ ok: true, scene: "game" });
  const startedSession = router.activeSession;
  expect(startedSession?.snapshot.inventory.money).toBe(0);
  expect(router.navigationStack).toEqual([]);
  expect(await coordinator.execute({ kind: "returnToTitle" })).toEqual({ ok: true, scene: "title" });

  const state = createNewGame(catalog, 7);
  state.gameDay = 4;
  saveGame(saves, "continue-slot", state, new Date("2026-10-12T00:00:00.000Z"));
  expect(await coordinator.execute({ kind: "continue", requestId: "start-continue", saveSlotId: "continue-slot" })).toEqual({ ok: true, scene: "game" });
  expect(router.activeSession?.snapshot.gameDay).toBe(4);
});

it("routes settings and credits back to their origin without losing the active session", async () => {
  const saves = new MemorySavePort();
  const router = new GameFlowRouter();
  const coordinator = new TitleFlowCoordinator(new TitleMenuService(saves, new GameSessionFactory({ savePort: saves }), catalog), router);
  expect(await coordinator.execute({ kind: "settings" })).toEqual({ ok: true, scene: "settings" });
  expect(router.back()).toEqual({ ok: true, scene: "title" });
  expect(await coordinator.execute({ kind: "credits" })).toEqual({ ok: true, scene: "credits" });
  expect(router.back()).toEqual({ ok: true, scene: "title" });
});

it("never exposes or invokes application quit on web, and requires a desktop exit capability", () => {
  const saves = new MemorySavePort();
  const coordinator = new TitleFlowCoordinator(new TitleMenuService(saves, new GameSessionFactory({ savePort: saves }), catalog), new GameFlowRouter());
  const web = { target: "web" as const, canExitApplication: false };
  const desktop = { target: "desktop" as const, canExitApplication: true };
  expect(coordinator.visibleActions(web)).not.toContain("quit");
  expect(coordinator.visibleActions(desktop)).toContain("quit");
  let exitCalls = 0;
  expect(coordinator.requestExit(web, () => { exitCalls++; })).toEqual({ ok: false, errorCode: "application_exit_unavailable" });
  expect(coordinator.requestExit(desktop, () => { exitCalls++; })).toEqual({ ok: true });
  expect(exitCalls).toBe(1);
});
