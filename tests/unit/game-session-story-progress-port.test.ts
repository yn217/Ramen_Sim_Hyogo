import { GameSessionStoryProgressPort, STORY_GAME_SAVE_SLOT } from "../../src/ui/screens/game-session-story-progress-port.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort, type SavePort } from "../../src/systems/save/save.js";
import type { StoryProgress } from "../../src/ui/screens/story-map-session.js";

const emptyCatalog = { offers: {}, ingredients: {}, techniques: {} };
const progress = (money = 125, legacyOnionUnlock = false): StoryProgress => ({
  completedEventIds: ["PRO001"], unlockedIngredientIds: legacyOnionUnlock ? ["ingredient.onion"] : [], unlockedTechniqueIds: [], flags: ["story.prologue"], money,
  occurrenceHistory: ["PRO001:once"], ingredientUnlockGameDays: legacyOnionUnlock ? { "ingredient.onion": 1 } : {}, techniqueUnlockGameDays: {}, visitedRegions: { "region.suishin": { firstVisitedGameDay: 1, visitIds: ["visit:region.suishin"] } },
});

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

function adapter(savePort: SavePort, storage = memoryStorage()) {
  return new GameSessionStoryProgressPort({ savePortFactory: () => savePort, legacyStorageFactory: () => storage });
}

it("stores story progress and money together in the GameSession SavePort and reloads it", () => {
  const savePort = new MemorySavePort();
  const story = adapter(savePort);
  expect(story.load()).toEqual({ status: "empty" });
  expect(story.money).toBe(100);
  expect(story.save(progress())).toEqual({ ok: true });

  const record = savePort.read(STORY_GAME_SAVE_SLOT)!;
  expect(record.state.inventory.money).toBe(125);
  expect(record.state.storyProgress).toMatchObject({ completedEventIds: ["PRO001"], visitedRegions: { "region.suishin": { visitIds: ["visit:region.suishin"] } } });
  expect(record.state.storyProgress).not.toHaveProperty("money");

  const resumed = adapter(savePort);
  expect(resumed.load()).toEqual({ status: "ok", state: progress() });
  expect(resumed.money).toBe(125);
});

it("replaces only the story slot on new game and preserves the free-cooking save", () => {
  const savePort = new MemorySavePort();
  const free = createNewGame(emptyCatalog, 777);
  free.gameDay = 9;
  savePort.write("free-slot", { schemaVersion: 1, contentVersion: "phase-1", savedAt: new Date(0).toISOString(), state: free });
  const story = adapter(savePort);
  story.load();
  story.save(progress());

  expect(story.reset({ completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 100 })).toEqual({ ok: true });
  expect(savePort.read(STORY_GAME_SAVE_SLOT)?.state).toMatchObject({ inventory: { money: 100 }, storyProgress: { completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [] } });
  expect(savePort.read("free-slot")?.state).toMatchObject({ inventory: { money: 777 }, gameDay: 9 });
});

it("copies a valid legacy story save into the canonical game slot without deleting the source", () => {
  const savePort = new MemorySavePort();
  const oldKey = "ramen-sim.story-map.v1:slot1";
  const legacy = memoryStorage({ [oldKey]: JSON.stringify({ schemaVersion: 1, state: progress(77, true) }) });
  const story = adapter(savePort, legacy);

  expect(story.load()).toEqual({ status: "ok", state: progress(77, true) });
  expect(savePort.read(STORY_GAME_SAVE_SLOT)?.state.inventory.money).toBe(77);
  expect(legacy.getItem(oldKey)).not.toBeNull();
});

it("requires explicit quarantine before replacing corrupt GameSession story data", () => {
  const savePort = new MemorySavePort();
  const invalidGame = createNewGame(emptyCatalog);
  invalidGame.storyProgress = { completedEventIds: "bad" } as never;
  const badRecord = { schemaVersion: 1, contentVersion: "phase-1", savedAt: new Date(0).toISOString(), state: invalidGame };
  savePort.write(STORY_GAME_SAVE_SLOT, badRecord);
  const story = adapter(savePort);

  expect(story.load()).toMatchObject({ status: "corrupt", reason: "invalid_lists" });
  expect(story.save(progress())).toEqual({ ok: false, reason: "save_corrupt_requires_recovery" });
  story.quarantine();
  expect(savePort.quarantined.get(STORY_GAME_SAVE_SLOT)).toEqual(badRecord);
  expect(story.save(progress())).toEqual({ ok: true });
  expect(savePort.read(STORY_GAME_SAVE_SLOT)?.state.inventory.money).toBe(125);
});

it("does not mutate a GameSession when the atomic story-slot write fails", async () => {
  const { GameSession } = await import("../../src/core/application/game-session.js");
  const savePort: SavePort = { read: () => undefined, write: () => { throw new Error("disk_full"); }, listSlots: () => [] };
  const session = new GameSession(createNewGame(emptyCatalog, 50), savePort);
  const before = session.snapshot;

  expect(session.commitStoryProgress(progress(99), STORY_GAME_SAVE_SLOT)).toEqual({ ok: false, reason: "disk_full" });
  expect(session.snapshot).toEqual(before);
});

it("quarantines legacy corrupt JSON only when explicit recovery is requested", () => {
  const savePort = new MemorySavePort();
  const oldKey = "ramen-sim.story-map.v1:slot1";
  const legacy = memoryStorage({ [oldKey]: "{broken" });
  const story = adapter(savePort, legacy);
  expect(story.load()).toMatchObject({ status: "corrupt", reason: "invalid_json" });
  expect(legacy.getItem(`${oldKey}.corrupt`)).toBeNull();
  story.quarantine();
  expect(legacy.getItem(`${oldKey}.corrupt`)).toBe("{broken");
  expect(story.save(progress())).toEqual({ ok: true });
});
