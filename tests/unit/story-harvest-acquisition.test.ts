import { expect, it } from "vitest";
import events from "../../data/events/story-events.json" with { type: "json" };
import { GameSession } from "../../src/core/application/game-session.js";
import { createStoryHarvestAcquisition } from "../../src/core/application/story-harvest-acquisition.js";
import { findStoryAcquisition, pendingStoryAcquisitionStock, STORY_ACQUISITIONS } from "../../src/core/application/story-acquisition-catalog.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import type { GameEvent } from "../../src/systems/events/event-engine.js";
import config from "../../data/minigames/harvest-timing.json" with { type: "json" };
import acquisitionData from "../../data/minigames/story-acquisitions.json" with { type: "json" };
import { createHarvestTimingDefinition, loadHarvestTimingConfig } from "../../src/systems/minigames/harvest-timing.js";
import { TutorialService } from "../../src/systems/tutorial/tutorial-service.js";

const event = events.events.find((entry) => entry.id === "PRO001") as GameEvent;

it("maps every current ingredient unlock event to the approved three-pack harvest rules", () => {
  expect(STORY_ACQUISITIONS).toHaveLength(acquisitionData.events.length);
  expect(findStoryAcquisition("UNKNOWN_EVENT")).toBeUndefined();
  const unlockEvents = events.events.filter((entry) => entry.rewards.some((reward) => reward.kind === "unlockIngredient"));
  expect(acquisitionData.events.map((entry) => entry.eventId).sort()).toEqual(unlockEvents.map((entry) => entry.id).sort());
  for (const entry of unlockEvents) {
    const mapping = acquisitionData.events.find((candidate) => candidate.eventId === entry.id)!;
    const ids = entry.rewards.flatMap((reward) => reward.kind === "unlockIngredient" && "id" in reward ? [reward.id] : []);
    expect(Object.keys(mapping.initialStock).sort()).toEqual(ids.sort());
    expect(ids).toContain(mapping.contextIngredientId);
    expect(Object.values(mapping.initialStock)).toEqual(ids.map(() => 3));
    expect(mapping.gameId).toBe(config.gameId);
  }
  expect(acquisitionData.events.filter((entry) => entry.backgroundAssetId).map((entry) => entry.eventId)).toEqual(["AW001"]);
});

it("previews the full optional bonus regardless of event unlock state", () => {
  const mapping = findStoryAcquisition("PRO001")!;
  expect(pendingStoryAcquisitionStock(mapping, [])).toEqual([
    { id: "ingredient.chicken_bones", amount: 3 },
    { id: "ingredient.noodles", amount: 3 },
  ]);
  expect(pendingStoryAcquisitionStock(mapping, ["ingredient.chicken_bones"])).toEqual([
    { id: "ingredient.chicken_bones", amount: 3 },
    { id: "ingredient.noodles", amount: 3 },
  ]);
  expect(pendingStoryAcquisitionStock(mapping, Object.keys(mapping.initialStock))).toHaveLength(2);
});

it.each(acquisitionData.events)("commits the configured acquisition and every bundled reward for $eventId", (mapping) => {
  const configuredEvent = events.events.find((entry) => entry.id === mapping.eventId) as GameEvent;
  const port = new MemorySavePort();
  const state = createNewGame({ offers: {}, ingredients: {}, techniques: {} }, 100);
  state.storyProgress = {
    completedEventIds: [...(configuredEvent.requiresCompleted ?? [])], unlockedIngredientIds: [],
    unlockedTechniqueIds: [], flags: [], occurrenceHistory: [],
  };
  const game = new GameSession(state, port);
  const acquisition = createStoryHarvestAcquisition(game, configuredEvent, "story", {
    completedDialogues: configuredEvent.dialogueId ? [configuredEvent.dialogueId] : [],
  })!;

  expect(acquisition.start(`session-${mapping.eventId}`).ok).toBe(true);
  for (let seq = 1; seq <= 3; seq++) {
    expect(acquisition.submit({ seq, kind: "harvest", value: seq * 625 }).ok).toBe(true);
  }
  expect(acquisition.finish().ok).toBe(true);
  expect(acquisition.commit(`grant-${mapping.eventId}`)).toEqual({ ok: true, code: "applied" });

  expect(game.snapshot.storyProgress?.completedEventIds).toContain(mapping.eventId);
  expect(game.snapshot.storyProgress?.unlockedIngredientIds).toEqual(expect.arrayContaining(Object.keys(mapping.initialStock)));
  for (const [ingredientId, amount] of Object.entries(mapping.initialStock)) {
    expect(game.snapshot.inventory.quantities[ingredientId]).toBe(amount);
  }
  for (const reward of configuredEvent.rewards ?? []) {
    if (reward.kind === "unlockTechnique") expect(game.snapshot.storyProgress?.unlockedTechniqueIds).toContain(reward.id);
  }
});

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

it("preserves a legacy partial unlock and grants the full optional bonus bundle", () => {
  const port = new MemorySavePort();
  const state = createNewGame({ offers: {}, ingredients: {}, techniques: {} }, 100);
  state.storyProgress = {
    completedEventIds: [], unlockedIngredientIds: ["ingredient.chicken_bones"],
    unlockedTechniqueIds: [], flags: [], occurrenceHistory: [],
  };
  const game = new GameSession(state, port);
  const acquisition = createStoryHarvestAcquisition(game, event, "story", { completedDialogues: ["dialogue.PRO001"] })!;
  acquisition.start("legacy-save");
  for (let seq = 1; seq <= 3; seq++) acquisition.submit({ seq, kind: "harvest", value: seq * 625 });
  acquisition.finish();
  expect(acquisition.commit("legacy-reward")).toEqual({ ok: true, code: "applied" });
  expect(game.snapshot.inventory.quantities["ingredient.chicken_bones"]).toBe(3);
  expect(game.snapshot.inventory.quantities["ingredient.noodles"]).toBe(3);
  expect(game.snapshot.storyProgress?.unlockedIngredientIds).toContain("ingredient.chicken_bones");
  expect(game.snapshot.storyProgress?.unlockedIngredientIds).toContain("ingredient.noodles");
});

it("records the event-completed tutorial fact after an acquisition is committed", () => {
  const port = new MemorySavePort();
  const step = {
    id: "tutorial.after-acquisition", version: 1, contextScene: "story-map", promptTextKey: "tutorial.test",
    completion: { type: "event_completed" as const, key: "PRO001" }, skippable: true, prerequisites: [],
  };
  const tutorial = new TutorialService([step]);
  const game = new GameSession(createNewGame({ offers: {}, ingredients: {}, techniques: {} }, 100), port, undefined, undefined, tutorial);
  const acquisition = createStoryHarvestAcquisition(game, event, "story", { completedDialogues: ["dialogue.PRO001"] })!;
  acquisition.start("tutorial-event");
  for (let seq = 1; seq <= 3; seq++) acquisition.submit({ seq, kind: "harvest", value: seq * 625 });
  acquisition.finish();

  expect(acquisition.commit("tutorial-grant")).toEqual({ ok: true, code: "applied" });
  expect(game.snapshot.tutorialProgress?.observedFacts).toContain("event_completed\0PRO001");
  expect(game.hasUnsavedChanges).toBe(false);
  expect(port.read("story")?.state.tutorialProgress?.observedFacts).toContain("event_completed\0PRO001");
  expect(GameSession.load(port, "story").snapshot.tutorialProgress?.observedFacts).toContain("event_completed\0PRO001");
});

it("does not advance tutorial progress when the acquisition save fails", () => {
  const memory = new MemorySavePort();
  let failWrites = true;
  const port = {
    read: (slotId: string) => memory.read(slotId),
    write: (slotId: string, record: Parameters<typeof memory.write>[1]) => {
      if (failWrites) throw new Error("quota_exceeded");
      memory.write(slotId, record);
    },
    listSlots: () => memory.listSlots(),
  };
  const step = {
    id: "tutorial.after-acquisition", version: 1, contextScene: "story-map", promptTextKey: "tutorial.test",
    completion: { type: "event_completed" as const, key: "PRO001" }, skippable: true, prerequisites: [],
  };
  const tutorial = new TutorialService([step]);
  const game = new GameSession(createNewGame({ offers: {}, ingredients: {}, techniques: {} }, 100), port, undefined, undefined, tutorial);
  const acquisition = createStoryHarvestAcquisition(game, event, "story", { completedDialogues: ["dialogue.PRO001"] })!;
  acquisition.start("tutorial-save-failure");
  for (let seq = 1; seq <= 3; seq++) acquisition.submit({ seq, kind: "harvest", value: seq * 625 });
  acquisition.finish();

  expect(acquisition.commit("tutorial-failed-grant")).toEqual({ ok: false, reason: "quota_exceeded" });
  expect(game.snapshot.storyProgress?.completedEventIds ?? []).not.toContain("PRO001");
  expect(game.snapshot.tutorialProgress?.observedFacts ?? []).not.toContain("event_completed\0PRO001");
  expect(tutorial.serialize().observedFacts ?? []).not.toContain("event_completed\0PRO001");
  failWrites = false;
  expect(acquisition.commit("tutorial-failed-grant")).toEqual({ ok: true, code: "applied" });
  expect(tutorial.serialize().observedFacts).toContain("event_completed\0PRO001");
});
