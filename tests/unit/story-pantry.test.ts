import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { MemorySavePort, type SavePort, type SaveRecord } from "../../src/systems/save/save.js";
import { GameSessionStoryProgressPort, STORY_GAME_SAVE_SLOT } from "../../src/ui/screens/game-session-story-progress-port.js";
import { StoryCookingSession } from "../../src/ui/screens/story-cooking-session.js";
import { packsRequired } from "../../src/ui/screens/story-pack-inventory.js";
import type { StoryProgress } from "../../src/ui/screens/story-map-session.js";

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const rules = readJson("data/balance/cooking-prototype-rules.json") as PrototypeRules;
const startingRecipe = readJson("data/recipes/examples.prototype.json").recipes[0] as PrototypeRecipe;
const noStorage = { getItem: () => null, setItem: () => undefined };
const progress = (unlocked: string[], money = 100): StoryProgress => ({
  completedEventIds: ["PRO001", "PRO002"], unlockedIngredientIds: unlocked, unlockedTechniqueIds: [], flags: [], money,
  occurrenceHistory: [], ingredientUnlockGameDays: {}, techniqueUnlockGameDays: {}, visitedRegions: {},
});
const openPort = (savePort: SavePort, unlocked = ["ingredient.chicken_bones", "ingredient.noodles", "ingredient.scallion"]) => {
  // Unlocks reach a story save through acquisition. These fixtures start from an already-acquired legacy save so that
  // the pantry commands are tested without bypassing the acquisition guard.
  const items: Record<string, string> = { "ramen-sim.story-map.v1:slot1": JSON.stringify({ schemaVersion: 1, state: progress(unlocked) }) };
  const legacyStorage = { getItem: (key: string) => items[key] ?? null, setItem: () => undefined };
  const port = new GameSessionStoryProgressPort({ savePortFactory: () => savePort, legacyStorageFactory: () => legacyStorage });
  port.load();
  expect(port.save(progress(unlocked))).toEqual({ ok: true });
  return port;
};
const stateOf = (savePort: SavePort) => savePort.read(STORY_GAME_SAVE_SLOT)!.state;

describe("story pantry (existing purchase / rescue commands)", () => {
  it("cannot use rescue to bypass first acquisition, including a partly unlocked starter recipe", () => {
    const savePort = new MemorySavePort();
    const port = openPort(savePort, ["ingredient.chicken_bones"]);
    const before = stateOf(savePort);
    expect(port.rescuePacks(catalogue, packsRequired(startingRecipe, catalogue))).toEqual({ ok: false, reason: "locked" });
    expect(stateOf(savePort)).toEqual(before);
    expect(port.stock()).toEqual({});
  });
  it("buys packs for the catalogue price with story money, once per transaction id", () => {
    const savePort = new MemorySavePort();
    const port = openPort(savePort);
    expect(port.buyPacks(catalogue, { ingredientId: "ingredient.noodles", quantity: 2, transactionId: "buy-1" })).toEqual({ ok: true, code: "applied" });
    const noodles = catalogue.ingredients.find((item) => item.id === "ingredient.noodles")!;
    expect(stateOf(savePort).inventory.quantities["ingredient.noodles"]).toBe(2);
    expect(stateOf(savePort).inventory.money).toBe(100 - 2 * noodles.costCoinsPerReference);
    expect(port.money).toBe(100 - 2 * noodles.costCoinsPerReference);

    expect(port.buyPacks(catalogue, { ingredientId: "ingredient.noodles", quantity: 2, transactionId: "buy-1" })).toEqual({ ok: true, code: "already_applied" });
    expect(stateOf(savePort).inventory.quantities["ingredient.noodles"]).toBe(2);
    expect(stateOf(savePort).inventory.money).toBe(100 - 2 * noodles.costCoinsPerReference);
  });

  it("refuses locked ingredients and missing funds without changing anything", () => {
    const savePort = new MemorySavePort();
    const port = openPort(savePort);
    const before = JSON.stringify(stateOf(savePort));
    expect(port.buyPacks(catalogue, { ingredientId: "ingredient.onion", quantity: 1, transactionId: "buy-locked" })).toEqual({ ok: false, reason: "locked" });
    expect(port.buyPacks(catalogue, { ingredientId: "ingredient.noodles", quantity: 1000, transactionId: "buy-rich" }).ok).toBe(false);
    expect(JSON.stringify(stateOf(savePort))).toBe(before);
  });

  it("does not allow an event-complete but still-locked ingredient to bypass its acquisition game", () => {
    const savePort = new MemorySavePort();
    // A partial/legacy record can contain the event ID without the atomic acquisition unlock.
    const port = openPort(savePort, []);
    const before = JSON.stringify(stateOf(savePort));
    expect(port.buyPacks(catalogue, { ingredientId: "ingredient.noodles", quantity: 1, transactionId: "buy-without-acquisition" }))
      .toEqual({ ok: false, reason: "locked" });
    expect(JSON.stringify(stateOf(savePort))).toBe(before);
    expect(port.money).toBe(100);
  });

  it("a failed save neither charges money nor adds packs", () => {
    const inner = new MemorySavePort();
    let failing = false;
    const savePort: SavePort = { read: (s) => inner.read(s), write: (s: string, r: SaveRecord) => { if (failing) throw new Error("disk_full"); inner.write(s, r); }, listSlots: () => inner.listSlots() };
    const port = openPort(savePort);
    failing = true;
    expect(port.buyPacks(catalogue, { ingredientId: "ingredient.noodles", quantity: 1, transactionId: "buy-1" })).toEqual({ ok: false, reason: "disk_full" });
    expect(port.stock()["ingredient.noodles"] ?? 0).toBe(0);
    expect(port.money).toBe(100);
    failing = false;
    expect(port.buyPacks(catalogue, { ingredientId: "ingredient.noodles", quantity: 1, transactionId: "buy-1" }).ok).toBe(true);
  });

  it("rescue packs let a player with no packs taste the starter recipe, once per day", () => {
    const savePort = new MemorySavePort();
    const port = openPort(savePort);
    const starter = packsRequired(startingRecipe, catalogue);
    expect(port.rescuePacks(catalogue, starter)).toEqual({ ok: true, code: "applied" });
    expect(port.stock()).toMatchObject(starter);
    expect(port.rescuePacks(catalogue, starter)).toEqual({ ok: true, code: "already_applied" });
    expect(port.stock()).toMatchObject(starter);

    const kitchen = StoryCookingSession.open({ host: port, catalogue, rules, startingRecipe, completedEventIds: () => ["PRO001", "PRO002"] });
    if (!kitchen.ok) throw new Error(kitchen.reason);
    expect(kitchen.value.confirmTasting("story-taste-1").ok).toBe(true);
    expect(port.stock()["ingredient.noodles"]).toBe(0);
    // stock is gone and the rescue was already used today
    expect(port.rescuePacks(catalogue, starter)).toEqual({ ok: true, code: "already_applied" });
    expect(kitchen.value.confirmTasting("story-taste-2").ok).toBe(false);
  });

  it("does not hand out rescue packs when the starter recipe can already be cooked", () => {
    const savePort = new MemorySavePort();
    const port = openPort(savePort);
    const starter = packsRequired(startingRecipe, catalogue);
    port.rescuePacks(catalogue, starter);
    const day2 = port.advanceDay(1);
    expect(day2.ok).toBe(true);
    expect(port.rescuePacks(catalogue, starter)).toEqual({ ok: false, reason: "restock_not_needed" });
  });
});
