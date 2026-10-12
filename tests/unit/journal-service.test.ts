import { expect, it } from "vitest";
import { JournalService, type JournalDefinition } from "../../src/systems/journal/journal-service.js";
import { emptyRecipe } from "../../src/systems/cooking/domain.js";
import { createInventory } from "../../src/systems/ingredients/inventory.js";
import type { GameState } from "../../src/core/state/types.js";

const state = (): GameState => ({
  schemaVersion: 1,
  contentVersion: "test",
  gameDay: 4,
  inventory: createInventory(10),
  recipe: emptyRecipe(),
  recipeRevision: 0,
  catalog: { offers: {}, ingredients: {}, techniques: {} },
  tasting: {},
  appliedCommands: {},
  recipeHistory: [{
    id: "draft@1", recipeId: "draft", name: "recipe.draft", gameDay: 3, revision: 1,
    recipeFingerprint: "fingerprint", recipe: emptyRecipe(),
    score: { total: 40, umami: 1, salt: 0, aroma: 2, texture: 3, diagnostics: ["improve_umami"] },
    diagnostics: ["improve_umami"], changes: [],
  }],
  storyProgress: { completedEventIds: [], unlockedIngredientIds: ["ingredient.onion"], unlockedTechniqueIds: ["tech.roast_onion"], flags: [], occurrenceHistory: [], ingredientUnlockGameDays: { "ingredient.onion": 2 }, techniqueUnlockGameDays: { "tech.roast_onion": 3 }, visitedRegions: { "region.aoko": { firstVisitedGameDay: 1, visitIds: ["first-visit"] } } },
});

const definitions = {
  ingredients: [
    { id: "ingredient.onion", nameKey: "story.item.ingredient.onion", bodyKey: "journal.ingredient.onion", tags: ["vegetable"] },
    { id: "ingredient.crab", nameKey: "story.item.ingredient.crab", bodyKey: "journal.ingredient.crab", tags: ["seafood"] },
  ] satisfies JournalDefinition[],
  techniques: [
    { id: "tech.roast_onion", nameKey: "story.technique.tech.roast_onion", tags: ["onion"] },
    { id: "tech.crab_stock", nameKey: "story.technique.tech.crab_stock", tags: ["crab"] },
  ] satisfies JournalDefinition[],
  regions: [
    { id: "region.aoko", nameKey: "story.region.region.aoko", bodyKey: "journal.region.aoko" },
    { id: "region.shionagi", nameKey: "story.region.region.shionagi", bodyKey: "journal.region.shionagi" },
  ] satisfies JournalDefinition[],
};

it("shows explanations only after unlock and does not expose locked knowledge through search", () => {
  const service = new JournalService(definitions);
  const snapshot = state();
  const locked = service.list(snapshot).find((entry) => entry.sourceId === "ingredient.crab")!;
  expect(locked.unlocked).toBe(false);
  expect(locked.titleKey).toBe("journal.undiscovered");
  expect(locked.bodyKey).toBeUndefined();
  expect(locked.tags).toEqual([]);
  expect(service.list(snapshot, { query: "crab" })).toEqual([]);
  expect(service.list(snapshot, { query: "journal.ingredient.onion" })).toHaveLength(1);
  const regions = service.list(snapshot, { kind: "region" });
  expect(regions.find((entry) => entry.sourceId === "region.aoko")).toMatchObject({ unlocked: true, discoveredAtGameDay: 1, bodyKey: "journal.region.aoko" });
  const undiscoveredRegion = regions.find((entry) => entry.sourceId === "region.shionagi")!;
  expect(undiscoveredRegion).toMatchObject({ unlocked: false, titleKey: "journal.undiscovered" });
  expect(undiscoveredRegion).not.toHaveProperty("bodyKey");
  expect(service.list(snapshot, { kind: "ingredient" }).find((entry) => entry.sourceId === "ingredient.onion")?.discoveredAtGameDay).toBe(2);
});

it("projects saved recipes and tasting diagnostics into searchable entries without mutating GameState", () => {
  const service = new JournalService(definitions);
  const snapshot = state();
  const before = structuredClone(snapshot);
  const recipe = service.list(snapshot, { kind: "recipe" });
  const tips = service.list(snapshot, { kind: "tip" });

  expect(recipe[0]).toMatchObject({ sourceId: "draft", discoveredAtGameDay: 3, unlocked: true, titleKey: "recipe.draft" });
  expect(tips[0]).toMatchObject({ sourceId: "draft", bodyKey: "journal.diagnostic.improve_umami", discoveredAtGameDay: 3 });
  expect(service.list(snapshot, { kind: "tip", query: "umami" })).toEqual(tips);
  expect(snapshot).toEqual(before);
});

it("rejects duplicate or incomplete knowledge definitions", () => {
  expect(() => new JournalService({ ingredients: [definitions.ingredients[0]!, definitions.ingredients[0]!], techniques: [] })).toThrow("invalid_journal_definition");
  expect(() => new JournalService({ ingredients: [{ id: "", nameKey: "" }], techniques: [] })).toThrow("invalid_journal_definition");
});
