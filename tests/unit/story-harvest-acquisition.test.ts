import { expect, it } from "vitest";
import events from "../../data/events/story-events.json" with { type: "json" };
import { GameSession } from "../../src/core/application/game-session.js";
import { createStoryHarvestAcquisition } from "../../src/core/application/story-harvest-acquisition.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import type { GameEvent } from "../../src/systems/events/event-engine.js";
import config from "../../data/minigames/harvest-timing.json" with { type: "json" };
import { createHarvestTimingDefinition, loadHarvestTimingConfig } from "../../src/systems/minigames/harvest-timing.js";

const event = events.events.find((entry) => entry.id === "PRO001") as GameEvent;

it("real PRO001 harvest grants chicken bones and noodles three each atomically, once after reload", () => {
  const port = new MemorySavePort();
  const game = new GameSession(createNewGame({ offers: {}, ingredients: {}, techniques: {} }, 100), port);
  const acquisition = createStoryHarvestAcquisition(game, event, "story", { completedDialogues: ["dialogue.PRO001"] })!;
  acquisition.start("miss");
  acquisition.submit({ seq: 1, kind: "harvest", value: 0 });
  acquisition.finish();
  expect(acquisition.commit("PRO001")).toEqual({ ok: false, reason: "not_completed_result" });
  expect(port.read("story")).toBeUndefined();
  acquisition.retry("success");
  for (let seq = 1; seq <= 3; seq++) acquisition.submit({ seq, kind: "harvest", value: seq * 625 });
  expect(acquisition.finish().ok).toBe(true);
  expect(acquisition.commit("PRO001")).toEqual({ ok: true, code: "applied" });
  expect(acquisition.commit("PRO001")).toEqual({ ok: true, code: "already_applied" });
  const loaded = GameSession.load(port, "story");
  for (const id of ["ingredient.chicken_bones", "ingredient.noodles"]) {
    expect(loaded.snapshot.inventory.quantities[id]).toBe(3);
    expect(loaded.snapshot.inventory.nonTradeableQuantities?.[id]).toBe(3);
    expect(loaded.snapshot.storyProgress?.unlockedIngredientIds).toContain(id);
  }
  expect(loaded.snapshot.storyProgress?.completedEventIds).toContain("PRO001");
  expect(loaded.snapshot.inventory.money).toBe(100);
});

it("rejects unlocking two ingredients with only one initial stock grant", () => {
  const port = new MemorySavePort();
  const game = new GameSession(createNewGame({ offers: {}, ingredients: {}, techniques: {} }, 100), port);
  const acquisition = createStoryHarvestAcquisition(game, event, "story", { completedDialogues: ["dialogue.PRO001"] })!;
  acquisition.start("success");
  for (let seq = 1; seq <= 3; seq++) acquisition.submit({ seq, kind: "harvest", value: seq * 625 });
  acquisition.finish();
  const { session, result } = acquisition.snapshot;
  expect(game.commitStoryAcquisition({
    session: session!, result: result!, definition: createHarvestTimingDefinition(loadHarvestTimingConfig(config)),
    expected: { eventId: "PRO001", ingredientId: "ingredient.chicken_bones", gameId: config.gameId },
    event, slotId: "story", occurrenceId: "once", transactionId: "incomplete-grant",
    eventContext: { completedDialogues: ["dialogue.PRO001"] },
    rewardPolicy: () => [{ kind: "ingredient:ingredient.chicken_bones", amount: 3 }],
  })).toEqual({ ok: false, reason: "invalid_initial_ingredient_stock_grant" });
  expect(game.snapshot.storyProgress?.completedEventIds ?? []).not.toContain("PRO001");
  expect(port.read("story")).toBeUndefined();
});
