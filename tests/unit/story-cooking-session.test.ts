import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import contestFile from "../../data/contests/contests.json" with { type: "json" };
import eventFile from "../../data/events/story-events.json" with { type: "json" };
import regionFile from "../../data/regions/story-regions.json" with { type: "json" };
import { GameSession } from "../../src/core/application/game-session.js";
import { type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { loadContestDefinitions } from "../../src/systems/economy/contest-data.js";
import { MemorySavePort, type SavePort, type SaveRecord } from "../../src/systems/save/save.js";
import { createNewGame } from "../../src/systems/shell/title-menu.js";
import { GameSessionStoryProgressPort, STORY_GAME_SAVE_SLOT } from "../../src/ui/screens/game-session-story-progress-port.js";
import { StoryCookingSession, isStoryKitchenUnlocked, type StoryCookingDeps } from "../../src/ui/screens/story-cooking-session.js";
import { StoryMapSession, createLocalStoragePort, type StoryMapSessionEvent } from "../../src/ui/screens/story-map-session.js";

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const rules = readJson("data/balance/cooking-prototype-rules.json") as PrototypeRules;
const startingRecipe = readJson("data/recipes/examples.prototype.json").recipes[0] as PrototypeRecipe; // recipe.prototype.clear_chicken
const PROLOGUE = ["PRO001", "PRO002"];
const ALL_UNLOCKED = ["PRO001", "PRO002", "AW001", "AW002", "HA001"];
const contests = loadContestDefinitions(contestFile);
const emptyCatalog = { offers: {}, ingredients: {}, techniques: {} };
const noStorage = { getItem: () => null, setItem: () => undefined };
const STOCK = { "ingredient.chicken_bones": 5, "ingredient.noodles": 5, "ingredient.scallion": 5, "ingredient.onion": 5, "ingredient.octopus": 5, "ingredient.salt": 5 };

/** A story save slot that already holds some stock (acquiring stock in-game is a separate, unconnected feature). */
function seededPort(savePort: SavePort, stock: Record<string, number> = STOCK) {
  const state = createNewGame(emptyCatalog, 100);
  state.inventory.quantities = { ...stock };
  new GameSession(state, savePort).save(STORY_GAME_SAVE_SLOT);
  const port = new GameSessionStoryProgressPort({ savePortFactory: () => savePort, legacyStorageFactory: () => noStorage });
  expect(port.load().status).toBe("ok");
  return port;
}
const deps = (port: GameSessionStoryProgressPort, completed: string[] = ALL_UNLOCKED): StoryCookingDeps => ({ host: port, catalogue, rules, startingRecipe, completedEventIds: () => completed });
const open = (d: StoryCookingDeps) => { const r = StoryCookingSession.open(d); if (!r.ok) throw new Error(r.reason); return r.value; };
const record = (savePort: SavePort) => savePort.read(STORY_GAME_SAVE_SLOT)!.state;

describe("StoryCookingSession (single story save, finite stock)", () => {
  it("opens only after PRO002 and then uses recipe.prototype.clear_chicken as it is", () => {
    const savePort = new MemorySavePort();
    const port = seededPort(savePort);
    expect(isStoryKitchenUnlocked(["PRO001"])).toBe(false);
    expect(StoryCookingSession.open(deps(port, ["PRO001"]))).toEqual({ ok: false, reason: "story_kitchen_locked" });
    const kitchen = open(deps(port, PROLOGUE));
    expect(kitchen.snapshot.recipe.id).toBe("recipe.prototype.clear_chicken");
    expect(kitchen.confirmTasting("story-taste-1").ok).toBe(true);
  });

  it("commits the dish and its consumed packs in ONE save record, once", () => {
    const savePort = new MemorySavePort();
    const port = seededPort(savePort);
    const kitchen = open(deps(port, PROLOGUE));
    expect(kitchen.packStatus()).toEqual({ required: { "ingredient.chicken_bones": 1, "ingredient.noodles": 1, "ingredient.scallion": 1 }, missing: {} });

    expect(kitchen.confirmTasting("story-taste-1").ok).toBe(true);
    const saved = record(savePort);
    expect(saved.storyCooking?.tastingHistory).toHaveLength(1);
    expect(saved.inventory.quantities).toMatchObject({ "ingredient.chicken_bones": 4, "ingredient.noodles": 4, "ingredient.scallion": 4 });
    expect(saved.storyKitchenApplied?.["story-taste-1"]).toEqual({ "ingredient.chicken_bones": 1, "ingredient.noodles": 1, "ingredient.scallion": 1 });

    // Replaying an old transaction cannot consume again or overwrite a newer kitchen draft.
    expect(kitchen.confirmTasting("story-taste-1").ok).toBe(true);
    const latestKitchen = structuredClone(kitchen.snapshot);
    latestKitchen.recipe.slots[0]!.placement.x = 0.61;
    expect(port.commitKitchen({ cooking: latestKitchen, consume: {}, transactionId: null })).toEqual({ ok: true, code: "applied" });
    expect(port.commitKitchen({ cooking: saved.storyCooking!, consume: { "ingredient.noodles": 1 }, transactionId: "story-taste-1" })).toEqual({ ok: true, code: "already_applied" });
    expect(record(savePort).inventory.quantities["ingredient.noodles"]).toBe(4);
    expect(record(savePort).storyCooking?.tastingHistory).toHaveLength(1);
    expect(record(savePort).storyCooking?.recipe.slots[0]?.placement.x).toBe(0.61);

    // The in-memory wrapper also resynchronizes to the authoritative committed kitchen after replay.
    expect(kitchen.confirmTasting("story-taste-1").ok).toBe(true);
    expect(kitchen.snapshot).toEqual(record(savePort).storyCooking);
  });

  it("requires a transaction id whenever story cooking consumes packs", () => {
    const savePort = new MemorySavePort();
    const port = seededPort(savePort);
    const kitchen = open(deps(port, PROLOGUE));
    const cooking = kitchen.snapshot;
    const before = JSON.stringify(record(savePort));

    expect(port.commitKitchen({ cooking, consume: { "ingredient.noodles": 1 }, transactionId: null }))
      .toEqual({ ok: false, reason: "transaction_id_required" });
    expect(port.commitKitchen({ cooking, consume: {}, transactionId: "   " }))
      .toEqual({ ok: false, reason: "transaction_id_required" });
    expect(JSON.stringify(record(savePort))).toBe(before);
    expect(port.stock()["ingredient.noodles"]).toBe(5);
  });

  it("does not commit or consume stock when a padded story-tasting ID fails save validation", () => {
    const savePort = new MemorySavePort();
    const port = seededPort(savePort);
    const kitchen = open(deps(port, PROLOGUE));
    const beforeRecord = JSON.stringify(record(savePort));
    const beforeKitchen = structuredClone(kitchen.snapshot);

    expect(kitchen.confirmTasting(" padded-story-taste ")).toEqual({ ok: false, reason: "invalid_save_record" });
    expect(JSON.stringify(record(savePort))).toBe(beforeRecord);
    expect(port.stock()["ingredient.noodles"]).toBe(5);
    expect(kitchen.snapshot).toEqual(beforeKitchen);
  });

  it("refuses to taste without enough packs and changes nothing", () => {
    const savePort = new MemorySavePort();
    const port = seededPort(savePort, { "ingredient.chicken_bones": 1, "ingredient.noodles": 0, "ingredient.scallion": 1 });
    const kitchen = open(deps(port, PROLOGUE));
    expect(kitchen.packStatus().missing).toEqual({ "ingredient.noodles": 1 });
    expect(kitchen.preview().inventory).toMatchObject({
      sufficient: false,
      missing: { "ingredient.noodles": catalogue.ingredients.find((item) => item.id === "ingredient.noodles")!.referenceQuantityGrams },
    });
    const before = JSON.stringify(record(savePort));
    expect(kitchen.confirmTasting("story-taste-1")).toEqual({ ok: false, reason: "insufficient_inventory:ingredient.noodles" });
    expect(JSON.stringify(record(savePort))).toBe(before);
    expect(kitchen.objectiveFacts()).toEqual({ completedRecipeExperiments: [], completedContestEntries: [] });
  });

  it("a failed write leaves the kitchen, the stock and the facts as they were", () => {
    const inner = new MemorySavePort();
    let failing = false;
    const savePort: SavePort = { read: (s) => inner.read(s), write: (s: string, r: SaveRecord) => { if (failing) throw new Error("disk_full"); inner.write(s, r); }, listSlots: () => inner.listSlots() };
    const port = seededPort(savePort);
    const kitchen = open(deps(port, PROLOGUE));
    const before = JSON.stringify(record(inner));
    failing = true;
    expect(kitchen.confirmTasting("story-taste-1")).toEqual({ ok: false, reason: "disk_full" });
    expect(JSON.stringify(record(inner))).toBe(before);
    expect(port.stock()["ingredient.noodles"]).toBe(5);
    expect(kitchen.objectiveFacts().completedRecipeExperiments).toEqual([]);
    failing = false;
    expect(kitchen.confirmTasting("story-taste-1").ok).toBe(true);
    expect(port.stock()["ingredient.noodles"]).toBe(4);
  });

  it("records a technique only once a recipe containing it was tasted, and keeps it after reload", () => {
    const savePort = new MemorySavePort();
    const port = seededPort(savePort);
    const kitchen = open(deps(port));
    expect(kitchen.edit((s) => s.addTopping("ingredient.onion", 20)).ok).toBe(true);
    const slotId = kitchen.snapshot.recipe.slots.find((slot) => slot?.ingredientId === "ingredient.onion")!.slotId;
    expect(kitchen.edit((s) => s.applyTechnique({ kind: "topping", slotId }, "tech.roast_onion")).ok).toBe(true);
    kitchen.preview();
    expect(kitchen.objectiveFacts().completedRecipeExperiments).toEqual([]);
    expect(port.stock()["ingredient.onion"]).toBe(5); // editing consumed nothing

    expect(kitchen.confirmTasting("story-taste-1").ok).toBe(true);
    expect(kitchen.objectiveFacts().completedRecipeExperiments).toEqual(expect.arrayContaining(["tech.roast_onion"]));
    expect(port.stock()["ingredient.onion"]).toBe(4);

    const resumedPort = new GameSessionStoryProgressPort({ savePortFactory: () => savePort, legacyStorageFactory: () => noStorage });
    resumedPort.load();
    const resumed = open(deps(resumedPort));
    expect(resumed.objectiveFacts().completedRecipeExperiments).toEqual(kitchen.objectiveFacts().completedRecipeExperiments);
    expect(resumedPort.stock()["ingredient.onion"]).toBe(4);
  });

  it("keeps the free-cooking slot and the day record untouched", () => {
    const savePort = new MemorySavePort();
    const free = createNewGame(emptyCatalog, 7);
    new GameSession(free, savePort).save("slot-1");
    const freeBefore = JSON.stringify(savePort.read("slot-1"));
    const port = seededPort(savePort);
    open(deps(port, PROLOGUE)).confirmTasting("story-taste-1");
    expect(JSON.stringify(savePort.read("slot-1"))).toBe(freeBefore);
  });

  it("only offers ingredients unlocked by completed story events", () => {
    const kitchen = open(deps(seededPort(new MemorySavePort()), PROLOGUE));
    expect(kitchen.edit((s) => s.addTopping("ingredient.onion", 20)).ok).toBe(false);
  });

  it("the contest entry (dish served) is separate from its score, and neither can be faked", () => {
    const savePort = new MemorySavePort();
    const port = seededPort(savePort);
    const kitchen = open(deps(port, PROLOGUE));
    const definition = contests["contest.five_land"]!;
    kitchen.confirmTasting("story-taste-1"); // an ordinary tasting is not a contest entry
    expect(kitchen.objectiveFacts().completedContestEntries).toEqual([]);
    expect(kitchen.contestResult(definition, "entry-1")).toEqual({ ok: true, value: null });
    expect(kitchen.confirmTasting("contest:contest.five_land:fake")).toEqual({ ok: false, reason: "reserved_transaction_prefix" });

    const stockBefore = port.stock()["ingredient.noodles"]!;
    expect(kitchen.submitContestEntry("contest.five_land", "entry-1").ok).toBe(true);
    expect(port.stock()["ingredient.noodles"]).toBe(stockBefore - 1);
    expect(kitchen.objectiveFacts().completedContestEntries).toEqual(["contest.five_land"]);
    const result = kitchen.contestResult(definition, "entry-1");
    expect(result.ok && result.value).toMatchObject({ contestId: "contest.five_land", rulesVersion: "contest-five-land-0.1.0", canProceed: true, retryable: true });

    kitchen.submitContestEntry("contest.five_land", "entry-1"); // repeated: no second consumption, same result
    expect(port.stock()["ingredient.noodles"]).toBe(stockBefore - 1);
    expect(kitchen.contestResult(definition, "entry-1")).toEqual(result);
  });
});

describe("contest data", () => {
  it("loads the provisional contest.five_land rules from data", () => {
    expect(contests["contest.five_land"]).toEqual({
      id: "contest.five_land",
      rulesVersion: "contest-five-land-0.1.0",
      weights: { taste: 40, visual: 20, novelty: 15, regionalIdentity: 20, costEfficiency: 5 },
      tiers: { finalistMinScore: 70, championMinScore: 85 },
    });
  });
});

describe("story event + story kitchen together", () => {
  it("an experiment event completes only after the real tasting, and its reward is granted once", () => {
    const storage = new Map<string, string>();
    const savePort = new MemorySavePort();
    const port = seededPort(savePort);
    let kitchen: StoryCookingSession | undefined;
    const story: StoryMapSession = new StoryMapSession((eventFile as { events: StoryMapSessionEvent[] }).events, (regionFile as { regions: { id: string }[] }).regions,
      createLocalStoragePort({ getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => void storage.set(k, v) }),
      { gameDay: 1, objectiveFacts: () => kitchen?.objectiveFacts() ?? { completedRecipeExperiments: [], completedContestEntries: [] } });
    // Seed the state as if the real acquisition transactions had already committed.
    story.adopt({ ...story.state(), completedEventIds: PROLOGUE, unlockedIngredientIds: [
      "ingredient.chicken_bones", "ingredient.noodles", "ingredient.egg", "ingredient.scallion",
    ] });
    kitchen = open(deps(port, story.state().completedEventIds as string[]));

    expect(story.playEvent("COOK005")).toMatchObject({ applied: false, reason: "objective_not_met" });
    kitchen.preview();
    expect(story.playEvent("COOK005")).toMatchObject({ applied: false, reason: "objective_not_met" });

    expect(kitchen.confirmTasting("story-taste-1").ok).toBe(true);
    expect(story.playEvent("COOK005").applied).toBe(true);
    expect(story.state().flags.filter((flag) => flag === "flag.lesson_cook005")).toHaveLength(1);
    expect(story.playEvent("COOK005").applied).toBe(false);
    expect(story.state().flags.filter((flag) => flag === "flag.lesson_cook005")).toHaveLength(1);
  });
});
