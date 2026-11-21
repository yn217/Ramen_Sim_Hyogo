import { GameSession } from "../../src/core/application/game-session.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort } from "../../src/systems/save/save.js";
import { applyInput, completeSession, createSession, startSession, type MiniGameDefinition } from "../../src/systems/minigames/domain.js";
import type { GameEvent } from "../../src/systems/events/event-engine.js";
import storyEvents from "../../data/events/story-events.json" with { type: "json" };
import { STORY_ACQUISITIONS } from "../../src/core/application/story-acquisition-catalog.js";

const catalog = { offers: {}, ingredients: {}, techniques: {} };
const definition: MiniGameDefinition<number> = {
  gameId: "ingredient-catch",
  inputKinds: ["catch"],
  maxInputs: 1,
  initialState: () => 0,
  reduce: (state) => state + 1,
  isComplete: (state) => state === 1,
  score: (state) => state * 10,
};
const context = { eventId: "PRO001", ingredientId: "ingredient.onion", gameId: definition.gameId };
const event: GameEvent = {
  id: context.eventId,
  dialogueId: "dialogue.PRO001",
  objective: { type: "dialogue_complete" },
  rewards: [
    { kind: "unlockIngredient", id: context.ingredientId },
    { kind: "money", amount: 4 },
  ],
};

it("keeps optional-acquisition unlock mappings aligned with actual Story event rewards", () => {
  const catalog = (storyEvents as { events: GameEvent[] }).events;
  const acquisitionEventIds = STORY_ACQUISITIONS.map((entry) => entry.eventId);
  expect(new Set(acquisitionEventIds).size).toBe(acquisitionEventIds.length);
  for (const acquisition of STORY_ACQUISITIONS) {
    const source = catalog.find((candidate) => candidate.id === acquisition.eventId);
    expect(source, `missing Story event ${acquisition.eventId}`).toBeDefined();
    const rewards = new Set((source?.rewards ?? [])
      .filter((reward) => reward.kind === "unlockIngredient")
      .map((reward) => reward.id));
    for (const ingredientId of Object.keys(acquisition.initialStock)) {
      expect(rewards.has(ingredientId), `${acquisition.eventId} does not unlock ${ingredientId}`).toBe(true);
    }
    expect(Object.keys(acquisition.initialStock).sort()).toEqual([...rewards].sort());
  }
  for (const source of catalog) {
    const unlocked = (source.rewards ?? []).filter((reward) => reward.kind === "unlockIngredient").map((reward) => reward.id);
    if (unlocked.length) {
      const acquisition = STORY_ACQUISITIONS.find((entry) => entry.eventId === source.id);
      expect(acquisition, `missing optional acquisition mapping for ${source.id}`).toBeDefined();
      expect(Object.keys(acquisition?.initialStock ?? {}).sort()).toEqual([...unlocked].sort());
    }
  }
});

function completedSession(sessionId = "session-1") {
  const created = createSession(definition, sessionId, context);
  if (!created.ok) throw new Error(created.code);
  const started = startSession(created.value);
  if (!started.ok) throw new Error(started.code);
  const input = applyInput(definition, started.value, { seq: 1, kind: "catch" });
  if (!input.ok) throw new Error(input.code);
  const completed = completeSession(definition, input.value);
  if (!completed.ok) throw new Error(completed.code);
  return completed.value;
}

it("adds optional bonus stock after normal event unlocks without replaying event rewards, once after reload", () => {
  const port = new MemorySavePort();
  const initial = createNewGame(catalog, 10);
  initial.storyPendingAcquisitionEventIds = ["PRO001"];
  const session = new GameSession(initial, port);
  expect(session.completeEvent(event, "once", { completedDialogues: ["dialogue.PRO001"] }).applied).toBe(true);
  expect(session.snapshot.inventory.money).toBe(14);
  expect(session.snapshot.storyProgress?.unlockedIngredientIds).toContain(context.ingredientId);
  const completed = completedSession();
  const input = {
    transactionId: "acquire:PRO001:ingredient.onion",
    slotId: "story",
    definition,
    session: completed.session,
    result: completed.result,
    expected: context,
    event,
    occurrenceId: "acquisition",
    eventContext: { completedDialogues: ["dialogue.PRO001"] },
    rewardPolicy: () => [{ kind: `ingredient:${context.ingredientId}`, amount: 3 }],
  };

  expect(session.commitStoryAcquisition(input)).toEqual({ ok: true, code: "applied" });
  expect(session.snapshot.inventory.quantities[context.ingredientId]).toBe(3);
  expect(session.snapshot.inventory.nonTradeableQuantities?.[context.ingredientId]).toBe(3);
  expect(session.snapshot.storyProgress?.unlockedIngredientIds).toContain(context.ingredientId);
  expect(session.snapshot.inventory.money).toBe(14);
  expect(session.snapshot.storyProgress?.completedEventIds).toEqual(["PRO001"]);
  expect(session.snapshot.storyPendingAcquisitionEventIds).toEqual([]);
  expect(session.commitStoryAcquisition(input)).toEqual({ ok: true, code: "already_applied" });
  expect(session.snapshot.inventory.quantities[context.ingredientId]).toBe(3);

  const loaded = GameSession.load(port, "story");
  expect(loaded.snapshot.inventory.quantities[context.ingredientId]).toBe(3);
  expect(loaded.snapshot.storyPendingAcquisitionEventIds).toEqual([]);
  expect(loaded.commitStoryAcquisition(input)).toEqual({ ok: true, code: "already_applied" });
  expect(loaded.snapshot.inventory.quantities[context.ingredientId]).toBe(3);
});

it("does not mutate memory or the existing save when the atomic save write fails", () => {
  class FailingPort extends MemorySavePort {
    fail = false;
    override write(slotId: string, record: Parameters<MemorySavePort["write"]>[1]): void {
      if (this.fail) throw new Error("disk_full");
      super.write(slotId, record);
    }
  }
  const port = new FailingPort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  session.save("story");
  const before = session.snapshot;
  port.fail = true;
  const completed = completedSession();
  expect(session.commitStoryAcquisition({
    transactionId: "acquire-once",
    slotId: "story",
    definition,
    session: completed.session,
    result: completed.result,
    expected: context,
    event,
    occurrenceId: "acquisition",
    eventContext: { completedDialogues: ["dialogue.PRO001"] },
    rewardPolicy: () => [{ kind: `ingredient:${context.ingredientId}`, amount: 2 }],
  })).toEqual({ ok: false, reason: "disk_full" });
  expect(session.snapshot).toEqual(before);
  expect(port.read("story")?.state).toEqual(before);
});

it("does not commit the event when its dialogue objective is incomplete", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  const completed = completedSession();
  expect(session.commitStoryAcquisition({
    transactionId: "acquire-uncommitted",
    slotId: "story",
    definition,
    session: completed.session,
    result: completed.result,
    expected: context,
    event,
    occurrenceId: "acquisition",
    rewardPolicy: () => [{ kind: `ingredient:${context.ingredientId}`, amount: 1 }],
  })).toEqual({ ok: false, reason: "acquisition_event_objective_not_met" });
  expect(session.snapshot.inventory.quantities[context.ingredientId]).toBeUndefined();
  expect(port.read("story")).toBeUndefined();
});

it("rejects invented, fractional, or unrelated acquisition stock grants", () => {
  const port = new MemorySavePort();
  const session = new GameSession(createNewGame(catalog, 10), port);
  const completed = completedSession();
  const base = {
    transactionId: "acquire-invalid-grant",
    slotId: "story",
    definition,
    session: completed.session,
    result: completed.result,
    expected: context,
    event,
    occurrenceId: "acquisition",
    eventContext: { completedDialogues: ["dialogue.PRO001"] },
  };
  const invalidPolicies = [
    () => [{ kind: `ingredient:${context.ingredientId}`, amount: 0.5 }],
    () => [{ kind: "money", amount: 100 }],
    () => [
      { kind: `ingredient:${context.ingredientId}`, amount: 2 },
      { kind: `ingredient:${context.ingredientId}`, amount: 3 },
    ],
  ];
  for (const rewardPolicy of invalidPolicies) {
    expect(session.commitStoryAcquisition({ ...base, rewardPolicy })).toEqual({
      ok: false,
      reason: "invalid_initial_ingredient_stock_grant",
    });
  }
  expect(session.snapshot.inventory.quantities[context.ingredientId]).toBeUndefined();
  expect(port.read("story")).toBeUndefined();
});
