import { expect, it } from "vitest";
import { GameFlowRouter } from "../../src/core/application/game-flow-router.js";
import { GameSession } from "../../src/core/application/game-session.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import type { SavePort, SaveRecord } from "../../src/systems/save/save.js";

const makeSession = () => new GameSession(createNewGame({ offers: {}, ingredients: {}, techniques: {} }), new MemorySavePort());

it("opens and closes settings without replacing the active session or editor draft/undo state", () => {
  const router = new GameFlowRouter();
  const session = makeSession();
  session.editRecipe({ type: "ADD_TOPPING", slot: 3, ingredientId: "ingredient.onion" });
  session.editRecipe({ type: "UNDO" });
  session.editRecipe({ type: "REDO" });
  router.startGame(session);
  const before = session.snapshot;
  expect(router.openSettings()).toEqual({ ok: true, scene: "settings" });
  expect(router.activeSession).toBe(session);
  expect(router.navigationStack).toEqual(["game"]);
  expect(router.back()).toEqual({ ok: true, scene: "game" });
  expect(router.activeSession).toBe(session);
  expect(session.snapshot).toEqual(before);
  expect(session.snapshot.recipeEditorState?.undoStack).toHaveLength(1);
  expect(session.snapshot.recipeEditorState?.redoStack).toHaveLength(0);
});

it("asks before abandoning unsaved edits, restores the same game on cancel, and clears cleanly on confirm", () => {
  const router = new GameFlowRouter();
  const session = makeSession();
  router.startGame(session);
  session.editRecipe({ type: "SET_COMPONENT", component: "soup", value: "ingredient.stock" });
  expect(router.requestReturnToTitle()).toEqual({ ok: true, scene: "returnConfirm", confirmationRequired: true });
  expect(router.resolveReturnToTitle(false)).toEqual({ ok: true, scene: "game" });
  expect(router.activeSession).toBe(session);
  expect(session.snapshot.recipe.soup).toBe("ingredient.stock");
  expect(router.requestReturnToTitle()).toMatchObject({ ok: true, confirmationRequired: true });
  expect(router.resolveReturnToTitle(true)).toEqual({ ok: true, scene: "title" });
  expect(router.activeSession).toBeUndefined();
  expect(router.navigationStack).toEqual([]);
});

it("does not ask to discard a clean saved session and keeps navigation history bounded", () => {
  const router = new GameFlowRouter();
  const session = makeSession();
  router.startGame(session);
  session.save();
  expect(session.hasUnsavedChanges).toBe(false);
  expect(router.requestReturnToTitle()).toEqual({ ok: true, scene: "title" });
  expect(router.navigationStack).toEqual([]);
  expect(router.back()).toEqual({ ok: false, code: "invalid_transition" });
});

it("routes pause, settings, resume and save through the same active session", () => {
  const router = new GameFlowRouter();
  const session = makeSession();
  router.startGame(session);
  expect(router.openPauseMenu()).toEqual({ ok: true, scene: "pauseMenu" });
  session.editRecipe({ type: "SET_COMPONENT", component: "noodles", value: "ingredient.noodles" });
  expect(router.saveProgress()).toMatchObject({ ok: true, scene: "pauseMenu" });
  expect(session.hasUnsavedChanges).toBe(false);
  expect(router.openSettings()).toEqual({ ok: true, scene: "settings" });
  expect(router.back()).toEqual({ ok: true, scene: "pauseMenu" });
  expect(router.activeSession).toBe(session);
  expect(router.resume()).toEqual({ ok: true, scene: "game" });
  expect(router.requestReturnToTitle()).toEqual({ ok: true, scene: "title" });
});

it("keeps the pause menu as the return target when title-leave confirmation is canceled", () => {
  const router = new GameFlowRouter();
  const session = makeSession();
  router.startGame(session);
  router.openPauseMenu();
  session.editRecipe({ type: "ADD_TOPPING", slot: 0, ingredientId: "ingredient.onion" });
  expect(router.requestReturnToTitle()).toMatchObject({ ok: true, scene: "returnConfirm", confirmationRequired: true });
  expect(router.back()).toEqual({ ok: true, scene: "pauseMenu" });
  expect(router.activeSession).toBe(session);
  expect(router.resume()).toEqual({ ok: true, scene: "game" });
});

it("keeps the session dirty when the save adapter fails", () => {
  const failingPort: SavePort = {
    listSlots: () => [],
    read: () => undefined,
    write: (_slotId: string, _record: SaveRecord) => { throw new Error("storage_unavailable"); },
  };
  const session = new GameSession(createNewGame({ offers: {}, ingredients: {}, techniques: {} }), failingPort);
  const router = new GameFlowRouter();
  router.startGame(session);
  session.editRecipe({ type: "SET_COMPONENT", component: "soup", value: "ingredient.stock" });
  router.openPauseMenu();
  expect(router.saveProgress()).toEqual({ ok: false, code: "storage_unavailable" });
  expect(session.hasUnsavedChanges).toBe(true);
});
