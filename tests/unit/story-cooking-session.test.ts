import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { MemoryPrototypeCookingSavePort, type PrototypeCookingSavePort, type PrototypeCookingSaveRecord } from "../../src/systems/save/prototype-cooking-save.js";
import type { ContestDefinition } from "../../src/systems/economy/contest-judge.js";
import regionFile from "../../data/regions/story-regions.json" with { type: "json" };
import eventFile from "../../data/events/story-events.json" with { type: "json" };
import { StoryMapSession, createLocalStoragePort, type StoryMapSessionEvent } from "../../src/ui/screens/story-map-session.js";
import { StoryCookingSession, STORY_COOKING_SLOT_ID, type StoryCookingDeps } from "../../src/ui/screens/story-cooking-session.js";

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const rules = readJson("data/balance/cooking-prototype-rules.json") as PrototypeRules;
const startingRecipe = readJson("data/recipes/examples.prototype.json").recipes[0] as PrototypeRecipe;
const ALL_UNLOCKED = ["PRO001", "PRO002", "AW001", "AW002", "HA001"];
const contest: ContestDefinition = { id: "contest.five_land", rulesVersion: "test-rules-1", weights: { taste: 2, visual: 1, novelty: 1, regionalIdentity: 1, costEfficiency: 1 }, tiers: { finalistMinScore: 40, championMinScore: 80 } };

const deps = (port: PrototypeCookingSavePort, completed: string[] = ALL_UNLOCKED, extra: Partial<StoryCookingDeps> = {}): StoryCookingDeps => ({ port, catalogue, rules, startingRecipe, completedEventIds: () => completed, ...extra });
const open = (d: StoryCookingDeps) => { const r = StoryCookingSession.open(d); if (!r.ok) throw new Error(r.reason); return r.value; };

describe("StoryCookingSession", () => {
  it("starts with no objective facts and previewing creates none", () => {
    const kitchen = open(deps(new MemoryPrototypeCookingSavePort()));
    kitchen.preview();
    expect(kitchen.objectiveFacts()).toEqual({ completedRecipeExperiments: [], completedContestEntries: [] });
  });

  it("records a technique only once a recipe containing it was actually tasted, and keeps it after reload", () => {
    const port = new MemoryPrototypeCookingSavePort();
    const kitchen = open(deps(port));
    expect(kitchen.edit((s) => s.addTopping("ingredient.onion", 20)).ok).toBe(true);
    const slotId = kitchen.snapshot.recipe.slots.find((slot) => slot?.ingredientId === "ingredient.onion")!.slotId;
    expect(kitchen.edit((s) => s.applyTechnique({ kind: "topping", slotId }, "tech.roast_onion")).ok).toBe(true);
    // applied to the draft but not tasted yet -> not a fact
    expect(kitchen.objectiveFacts().completedRecipeExperiments).toEqual([]);

    expect(kitchen.confirmTasting("story-taste-1").ok).toBe(true);
    // the recipe already used tech.clear_stock in its broth, so tasting it counts that too
    expect(kitchen.objectiveFacts().completedRecipeExperiments).toEqual(expect.arrayContaining(["tech.roast_onion"]));

    const resumed = open(deps(port));
    expect(resumed.objectiveFacts().completedRecipeExperiments).toEqual(kitchen.objectiveFacts().completedRecipeExperiments);
  });

  it("tasting twice with the same transaction id is applied once", () => {
    const kitchen = open(deps(new MemoryPrototypeCookingSavePort()));
    kitchen.confirmTasting("story-taste-1");
    kitchen.confirmTasting("story-taste-1");
    expect(kitchen.snapshot.tastingHistory).toHaveLength(1);
  });

  it("uses its own slot and never touches the free-cooking slot", () => {
    const port = new MemoryPrototypeCookingSavePort();
    const free = open(deps(port, ALL_UNLOCKED, { slotId: "free-slot" }));
    free.confirmTasting("free-taste-1");
    const freeBefore = JSON.stringify(port.read("free-slot"));
    const story = open(deps(port));
    story.edit((s) => s.addTopping("ingredient.onion", 20));
    story.confirmTasting("story-taste-1");
    expect(port.read(STORY_COOKING_SLOT_ID)).toBeDefined();
    expect(JSON.stringify(port.read("free-slot"))).toBe(freeBefore);
    expect(story.objectiveFacts().completedContestEntries).toEqual([]);
  });

  it("a failed save changes nothing and creates no fact", () => {
    const inner = new MemoryPrototypeCookingSavePort();
    let failing = false;
    const port: PrototypeCookingSavePort = { read: (s) => inner.read(s), write: (s: string, r: PrototypeCookingSaveRecord) => { if (failing) throw new Error("disk_full"); inner.write(s, r); } };
    const kitchen = open(deps(port));
    kitchen.edit((s) => s.addTopping("ingredient.onion", 20));
    const slotId = kitchen.snapshot.recipe.slots.find((slot) => slot?.ingredientId === "ingredient.onion")!.slotId;
    kitchen.edit((s) => s.applyTechnique({ kind: "topping", slotId }, "tech.roast_onion"));
    const before = JSON.stringify(kitchen.snapshot);
    failing = true;
    expect(kitchen.confirmTasting("story-taste-1")).toEqual({ ok: false, reason: "disk_full" });
    expect(JSON.stringify(kitchen.snapshot)).toBe(before);
    expect(kitchen.objectiveFacts().completedRecipeExperiments).toEqual([]);
    failing = false;
    expect(kitchen.confirmTasting("story-taste-1").ok).toBe(true);
    expect(kitchen.objectiveFacts().completedRecipeExperiments).toEqual(expect.arrayContaining(["tech.roast_onion"]));
  });

  it("only offers ingredients unlocked by completed story events", () => {
    const kitchen = open(deps(new MemoryPrototypeCookingSavePort(), ["PRO001"]));
    const onion = catalogue.ingredients.find((item) => item.id === "ingredient.onion")!;
    expect(onion.unlockEventId).not.toBe("PRO001");
    const result = kitchen.edit((s) => s.addTopping("ingredient.onion", 20));
    expect(result.ok).toBe(false);
  });

  it("counts a contest entry only after the dish was actually entered, and scores it from the real tasting", () => {
    const port = new MemoryPrototypeCookingSavePort();
    const kitchen = open(deps(port));
    kitchen.confirmTasting("story-taste-1"); // an ordinary tasting is not a contest entry
    expect(kitchen.objectiveFacts().completedContestEntries).toEqual([]);
    expect(kitchen.contestResult(contest, "entry-1")).toEqual({ ok: true, value: null });

    expect(kitchen.submitContestEntry("contest.five_land", "entry-1").ok).toBe(true);
    expect(kitchen.objectiveFacts().completedContestEntries).toEqual(["contest.five_land"]);
    const result = kitchen.contestResult(contest, "entry-1");
    expect(result.ok && result.value?.canProceed).toBe(true);

    // same entry again: one history row, identical result; reload keeps both
    kitchen.submitContestEntry("contest.five_land", "entry-1");
    expect((kitchen.snapshot.tastingHistory ?? []).filter((entry) => entry.transactionId.startsWith("contest:"))).toHaveLength(1);
    const resumed = open(deps(port));
    expect(resumed.objectiveFacts().completedContestEntries).toEqual(["contest.five_land"]);
    expect(resumed.contestResult(contest, "entry-1")).toEqual(result);
  });

  it("does not let an ordinary tasting pose as a contest entry", () => {
    const kitchen = open(deps(new MemoryPrototypeCookingSavePort()));
    expect(kitchen.confirmTasting("contest:contest.five_land:fake")).toEqual({ ok: false, reason: "reserved_transaction_prefix" });
    expect(kitchen.objectiveFacts().completedContestEntries).toEqual([]);
  });
});

describe("story event + story kitchen together", () => {
  it("an experiment event completes only after the real tasting, and its reward is granted once", () => {
    const storage = new Map<string, string>();
    const port = new MemoryPrototypeCookingSavePort();
    let kitchen: StoryCookingSession | undefined;
    const story: StoryMapSession = new StoryMapSession((eventFile as { events: StoryMapSessionEvent[] }).events, (regionFile as { regions: { id: string }[] }).regions,
      createLocalStoragePort({ getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => void storage.set(k, v) }),
      { gameDay: 1, objectiveFacts: () => kitchen?.objectiveFacts() ?? { completedRecipeExperiments: [], completedContestEntries: [] } });
    kitchen = open(deps(port, ALL_UNLOCKED, { completedEventIds: () => [...story.state().completedEventIds, ...ALL_UNLOCKED] })); // the example recipe uses later unlocks; an early-story starter recipe is still to be authored
    story.playEvent("PRO001");
    story.playEvent("PRO002");

    expect(story.playEvent("COOK005")).toMatchObject({ applied: false, reason: "objective_not_met" });
    kitchen.preview();
    expect(story.playEvent("COOK005")).toMatchObject({ applied: false, reason: "objective_not_met" });

    expect(kitchen.confirmTasting("story-taste-1").ok).toBe(true);
    expect(story.playEvent("COOK005").applied).toBe(true);
    const flags = story.state().flags.filter((flag) => flag === "flag.lesson_cook005");
    expect(flags).toHaveLength(1);
    expect(story.playEvent("COOK005").applied).toBe(false);
    expect(story.state().flags.filter((flag) => flag === "flag.lesson_cook005")).toHaveLength(1);
  });
});
