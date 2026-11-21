import { GameSessionStoryProgressPort, STORY_GAME_SAVE_SLOT } from "../../src/ui/screens/game-session-story-progress-port.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { MemorySavePort, type SavePort } from "../../src/systems/save/save.js";
import type { StoryProgress } from "../../src/ui/screens/story-map-session.js";
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { prototypeCatalog, prototypeRecipes, prototypeRules } from "../../src/ui/cooking/prototype-data.js";

const emptyCatalog = { offers: {}, ingredients: {}, techniques: {} };
const progress = (money = 125, legacyUnlocks = false): StoryProgress => ({
  completedEventIds: ["PRO001"], unlockedIngredientIds: legacyUnlocks ? ["ingredient.chicken_bones", "ingredient.noodles", "ingredient.onion"] : [], unlockedTechniqueIds: [], flags: ["story.prologue"], money,
  occurrenceHistory: ["PRO001:once"], ingredientUnlockGameDays: legacyUnlocks ? { "ingredient.chicken_bones": 1, "ingredient.noodles": 1, "ingredient.onion": 1 } : {}, techniqueUnlockGameDays: {}, visitedRegions: { "region.suishin": { firstVisitedGameDay: 1, visitIds: ["visit:region.suishin"] } },
});

const acquiredLegacy = (money = 125): StoryProgress => progress(money, true);
const acquiredBeforePrologueCompletion = (): StoryProgress => ({
  ...acquiredLegacy(), completedEventIds: [], flags: [], occurrenceHistory: [], visitedRegions: {},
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

it("changes save identity on reload while keeping it stable during ordinary progress", () => {
  const story = adapter(new MemorySavePort());
  expect(story.load()).toEqual({ status: "empty" });
  const firstIdentity = story.saveIdentity;
  expect(firstIdentity).toBe("story-slot-1:1");
  expect(story.save(progress())).toEqual({ ok: true });
  expect(story.saveIdentity).toBe(firstIdentity);

  expect(story.load()).toEqual({ status: "ok", state: progress() });
  expect(story.saveIdentity).toBe("story-slot-1:2");
  expect(story.saveIdentity).not.toBe(firstIdentity);
});

it("stores story progress and money together in the GameSession SavePort and reloads it", () => {
  const savePort = new MemorySavePort();
  const legacyKey = "ramen-sim.story-map.v1:slot1";
  const legacy = memoryStorage({ [legacyKey]: JSON.stringify({ schemaVersion: 1, state: acquiredLegacy() }) });
  const story = adapter(savePort, legacy);
  expect(story.load()).toEqual({ status: "ok", state: acquiredLegacy() });
  expect(story.save(acquiredLegacy())).toEqual({ ok: true });

  const record = savePort.read(STORY_GAME_SAVE_SLOT)!;
  expect(record.state.inventory.money).toBe(125);
  expect(record.state.storyProgress).toMatchObject({ completedEventIds: ["PRO001"], unlockedIngredientIds: ["ingredient.chicken_bones", "ingredient.noodles", "ingredient.onion"], visitedRegions: { "region.suishin": { visitIds: ["visit:region.suishin"] } } });
  expect(record.state.storyProgress).not.toHaveProperty("money");

  const resumed = adapter(savePort);
  expect(resumed.load()).toEqual({ status: "ok", state: acquiredLegacy() });
  expect(resumed.money).toBe(125);
});

it("persists prologue story progress when the optional acquisition bonus is unclaimed", () => {
  const savePort = new MemorySavePort();
  const story = adapter(savePort);
  expect(story.load()).toEqual({ status: "empty" });
  expect(story.save(progress())).toEqual({ ok: true });
  expect(savePort.read(STORY_GAME_SAVE_SLOT)?.state.storyProgress).toMatchObject({
    completedEventIds: ["PRO001"], unlockedIngredientIds: [], flags: ["story.prologue"],
  });
});

it("rejects new ingredient unlocks submitted through the generic story progress save", () => {
  const savePort = new MemorySavePort();
  const story = adapter(savePort);
  expect(story.load()).toEqual({ status: "empty" });
  expect(story.save(progress(125, true))).toEqual({ ok: false, reason: "acquisition_required" });
  expect(savePort.read(STORY_GAME_SAVE_SLOT)).toBeUndefined();
  expect(story.completedEventIds).toEqual([]);
});

it("persists the prologue tutorial milestone and skip in the same story SAVE01 slot", () => {
  const savePort = new MemorySavePort();
  const key = "ramen-sim.story-map.v1:slot1";
  const story = adapter(savePort, memoryStorage({ [key]: JSON.stringify({ schemaVersion: 1, state: acquiredBeforePrologueCompletion() }) }));
  story.load();
  expect(story.save(acquiredLegacy())).toEqual({ ok: true });
  expect(savePort.read(STORY_GAME_SAVE_SLOT)?.state.tutorialProgress?.completedStepIds).toContain("TUT01_PROLOGUE");

  story.setTutorialScene("cooking");
  expect(story.nextTutorialStep()?.id).toBe("TUT01_SELECT_SOUP");
  expect(story.skipTutorialStep("TUT01_SELECT_SOUP")).toEqual({ ok: true });
  expect(savePort.read(STORY_GAME_SAVE_SLOT)?.state.tutorialProgress?.skippedStepIds).toContain("TUT01_SELECT_SOUP");

  const resumed = adapter(savePort);
  expect(resumed.load().status).toBe("ok");
  resumed.setTutorialScene("cooking");
  expect(resumed.nextTutorialStep()?.id).toBe("TUT01_ADD_TOPPING");
  expect(resumed.skipTutorialStep("TUT01_ADD_TOPPING")).toEqual({ ok: true });
  expect(resumed.skipTutorialStep("TUT01_TASTE")).toEqual({ ok: true });
  expect(savePort.read(STORY_GAME_SAVE_SLOT)?.state.tutorialProgress?.completedStepIds).toContain("TUT01_EXPLORE");
});

it("records only committed story-kitchen commands and unlocks the saved map milestone after tasting", () => {
  const savePort = new MemorySavePort();
  const key = "ramen-sim.story-map.v1:slot1";
  const story = adapter(savePort, memoryStorage({ [key]: JSON.stringify({ schemaVersion: 1, state: acquiredBeforePrologueCompletion() }) }));
  story.load();
  expect(story.save(acquiredLegacy())).toEqual({ ok: true });
  story.setTutorialScene("cooking");
  const cooking = new PrototypeCookingSession(prototypeRecipes.find((recipe) => recipe.id === "recipe.prototype.clear_chicken")!, {}, prototypeCatalog, prototypeRules, new Set(), "unlimited");

  expect(story.nextTutorialStep()?.id).toBe("TUT01_SELECT_SOUP");
  expect(story.commitKitchen({ cooking: cooking.snapshot, consume: {}, transactionId: null, tutorialCommand: { type: "SET_COMPONENT", component: "soup", value: "ingredient.chicken_bones" } }).ok).toBe(true);
  expect(story.completeTutorialStep("TUT01_SELECT_SOUP")).toEqual({ ok: true });
  expect(story.nextTutorialStep()?.id).toBe("TUT01_ADD_TOPPING");

  expect(story.commitKitchen({ cooking: cooking.snapshot, consume: {}, transactionId: null, tutorialCommand: { type: "ADD_TOPPING", slot: 0, ingredientId: "ingredient.scallion" } }).ok).toBe(true);
  expect(story.completeTutorialStep("TUT01_ADD_TOPPING")).toEqual({ ok: true });
  expect(story.commitKitchen({ cooking: cooking.snapshot, consume: {}, transactionId: null, tutorialCommand: { type: "CONFIRM_TASTING", transactionId: "taste-1", recipeId: cooking.snapshot.recipe.id, recipeRevision: cooking.snapshot.revision } }).ok).toBe(true);
  expect(story.completeTutorialStep("TUT01_TASTE")).toEqual({ ok: true });

  expect(savePort.read(STORY_GAME_SAVE_SLOT)?.state.tutorialProgress?.completedStepIds).toEqual([
    "TUT01_PROLOGUE", "TUT01_SELECT_SOUP", "TUT01_ADD_TOPPING", "TUT01_TASTE", "TUT01_EXPLORE",
  ]);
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
  const legacy = memoryStorage({ [oldKey]: JSON.stringify({ schemaVersion: 1, state: acquiredLegacy(77) }) });
  const story = adapter(savePort, legacy);

  expect(story.load()).toEqual({ status: "ok", state: acquiredLegacy(77) });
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
  expect(story.save({ completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 125 })).toEqual({ ok: true });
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
  expect(story.save({ completedEventIds: [], unlockedIngredientIds: [], unlockedTechniqueIds: [], flags: [], money: 125 })).toEqual({ ok: true });
});
