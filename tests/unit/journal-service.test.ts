import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JournalService, type JournalDefinition } from "../../src/systems/journal/journal-service.js";
import { emptyRecipe } from "../../src/systems/cooking/domain.js";
import { createInventory } from "../../src/systems/ingredients/inventory.js";
import type { GameState } from "../../src/core/state/types.js";

const state = (): GameState => {
  const recipe = emptyRecipe();
  recipe.toppings[0] = "ingredient.onion";
  recipe.appliedTechniques[0] = "tech.roast_onion";
  return ({
  schemaVersion: 1,
  contentVersion: "test",
  gameDay: 4,
  inventory: createInventory(10),
  recipe: emptyRecipe(),
  recipeRevision: 0,
  catalog: { offers: { onionOffer: { id: "onionOffer", vendorId: "vendor.harbor", ingredientId: "ingredient.onion", unitPrice: 2 }, crabOffer: { id: "crabOffer", vendorId: "vendor.harbor", ingredientId: "ingredient.crab", unitPrice: 6 } }, ingredients: {}, techniques: {} },
  tasting: {},
  appliedCommands: {},
  recipeHistory: [{
    id: "draft@1", recipeId: "draft", name: "recipe.draft", gameDay: 3, revision: 1,
    recipeFingerprint: "fingerprint", recipe,
    score: { total: 40, umami: 1, salt: 0, aroma: 2, texture: 3, diagnostics: ["improve_umami"] },
    diagnostics: ["improve_umami"], changes: [],
  }],
  storyProgress: { completedEventIds: [], unlockedIngredientIds: ["ingredient.onion"], unlockedTechniqueIds: ["tech.roast_onion"], flags: [], occurrenceHistory: [], ingredientUnlockGameDays: { "ingredient.onion": 2 }, techniqueUnlockGameDays: { "tech.roast_onion": 3 }, visitedRegions: { "region.aoko": { firstVisitedGameDay: 1, visitIds: ["first-visit"] } } },
  });
};

const definitions = {
  ingredients: [
    { id: "ingredient.onion", nameKey: "story.item.ingredient.onion", bodyKey: "journal.ingredient.onion", tags: ["vegetable"], relatedRegionId: "region.shionagi" },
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
  const locked = service.list(snapshot, { kind: "ingredient" }).find((entry) => !entry.unlocked)!;
  expect(locked.unlocked).toBe(false);
  expect(locked.id).toBe("ingredient:undiscovered:1");
  expect(locked.sourceId).toBe("undiscovered:1");
  expect(locked.titleKey).toBe("journal.undiscovered");
  expect(locked.bodyKey).toBeUndefined();
  expect(locked.tags).toEqual([]);
  expect(service.list(snapshot, { query: "ingredient.crab" })).toEqual([]);
  expect(JSON.stringify(locked)).not.toContain("ingredient.crab");
  expect(JSON.stringify(locked)).not.toContain("journal.ingredient.crab");
  expect(service.list(snapshot, { query: "journal.ingredient.onion" })).toHaveLength(1);
  const regions = service.list(snapshot, { kind: "region" });
  expect(regions.find((entry) => entry.sourceId === "region.aoko")).toMatchObject({ unlocked: true, discoveredAtGameDay: 1, bodyKey: "journal.region.aoko" });
  const undiscoveredRegion = regions.find((entry) => !entry.unlocked)!;
  expect(undiscoveredRegion).toMatchObject({ unlocked: false, titleKey: "journal.undiscovered" });
  expect(undiscoveredRegion).not.toHaveProperty("bodyKey");
  expect(service.list(snapshot, { kind: "ingredient" }).find((entry) => entry.sourceId === "ingredient.onion")?.discoveredAtGameDay).toBe(2);
  expect(service.list(snapshot, { kind: "ingredient" }).find((entry) => entry.sourceId === "ingredient.onion")?.relatedLinks).toEqual([
    { kind: "region", targetId: "region.shionagi", labelKey: "journal.link.region" },
    { kind: "shop", targetId: "vendor.harbor", offerId: "onionOffer", labelKey: "journal.link.shop" },
    { kind: "recipe", targetId: "draft@1", labelKey: "journal.link.recipe" },
  ]);
  expect(service.list(snapshot, { kind: "technique" }).find((entry) => entry.sourceId === "tech.roast_onion")?.relatedLinks).toContainEqual({ kind: "recipe", targetId: "draft@1", labelKey: "journal.link.recipe" });
  expect(service.list(snapshot, { kind: "ingredient" }).find((entry) => entry.sourceId === "ingredient.onion")?.relatedLinks).toContainEqual({ kind: "shop", targetId: "vendor.harbor", offerId: "onionOffer", labelKey: "journal.link.shop" });
  expect(locked.relatedLinks).toEqual([]);
});

it("derives ingredient and technique region links from the checked-in story reward data", () => {
  const regionsFile = JSON.parse(readFileSync("data/regions/story-regions.json", "utf8")) as { regions: Array<{ id: string; nameKey: string }> };
  const eventsFile = JSON.parse(readFileSync("data/events/story-events.json", "utf8")) as { events: Array<{ id: string; regionId: string; rewards: Array<{ kind: string; id?: string }> }> };
  const service = new JournalService({
    ingredients: [{ id: "ingredient.onion", nameKey: "story.item.ingredient.onion" }],
    techniques: [{ id: "tech.roast_onion", nameKey: "story.technique.tech.roast_onion" }],
    regions: regionsFile.regions,
  }, eventsFile.events);
  const stateSnapshot = state();
  stateSnapshot.storyProgress!.visitedRegions!["region.shionagi"] = { firstVisitedGameDay: 5, visitIds: ["shionagi-visit"] };
  const onion = service.list(stateSnapshot, { kind: "ingredient" })[0]!;
  const roast = service.list(stateSnapshot, { kind: "technique" })[0]!;
  const shionagi = service.list(stateSnapshot, { kind: "region" }).find((entry) => entry.sourceId === "region.shionagi")!;
  expect(onion.relatedLinks).toContainEqual({ kind: "region", targetId: "region.shionagi", labelKey: "journal.link.region" });
  expect(roast.relatedLinks).toContainEqual({ kind: "region", targetId: "region.shionagi", labelKey: "journal.link.region" });
  expect(shionagi.relatedLinks).toContainEqual({ kind: "recipe", targetId: "draft@1", labelKey: "journal.link.recipe" });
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

it("compares the selected saved recipe snapshots and returns detached score data", () => {
  const service = new JournalService(definitions);
  const snapshot = state();
  const original = snapshot.recipeHistory![0]!;
  const intermediate = structuredClone(original.recipe);
  intermediate.toppings[1] = "ingredient.crab";
  const finalRecipe = structuredClone(original.recipe);
  snapshot.recipeHistory = [
    original,
    { ...original, id: "draft@2", revision: 2, recipe: intermediate, changes: ["topping:1"] },
    { ...original, id: "draft@3", revision: 3, recipe: finalRecipe, changes: ["topping:1"] },
  ];

  const comparison = service.compare(snapshot, "draft", 1, 3);
  expect(comparison).toMatchObject({ beforeRevision: 1, afterRevision: 3, changes: [], beforeScore: original.score, afterScore: original.score });
  comparison.beforeScore!.diagnostics.push("caller mutation");
  comparison.changes.push("caller mutation");
  expect(original.score!.diagnostics).toEqual(["improve_umami"]);
  expect(snapshot.recipeHistory![0]!.recipe.toppings[1]).toBeNull();
  expect(() => service.compare(snapshot, "draft", 1, 4)).toThrow("recipe_revision_not_found");
  expect(() => service.compare(snapshot, "draft", 0, 1)).toThrow("invalid_recipe_revision");
});

it("makes recipe evaluation-rule compatibility explicit instead of assuming legacy revisions match", () => {
  const service = new JournalService(definitions);
  const snapshot = state();
  const original = snapshot.recipeHistory![0]!;
  const withVersion = (id: string, revision: number, rulesVersion?: unknown) => Object.assign(
    { ...original, id, revision },
    rulesVersion === undefined ? {} : { rulesVersion },
  ) as NonNullable<GameState["recipeHistory"]>[number];

  snapshot.recipeHistory = [withVersion("draft@1", 1, "cook-rules-1"), withVersion("draft@2", 2, "cook-rules-1")];
  expect(service.compare(snapshot, "draft", 1, 2).rulesVersionStatus).toBe("same");

  snapshot.recipeHistory = [withVersion("draft@1", 1, "cook-rules-1"), withVersion("draft@2", 2, "cook-rules-2")];
  expect(service.compare(snapshot, "draft", 1, 2).rulesVersionStatus).toBe("different");

  snapshot.recipeHistory = [withVersion("draft@1", 1), withVersion("draft@2", 2, "cook-rules-2")];
  expect(service.compare(snapshot, "draft", 1, 2).rulesVersionStatus).toBe("unknown");

  snapshot.recipeHistory = [withVersion("draft@1", 1, "  "), withVersion("draft@2", 2, "cook-rules-2")];
  expect(service.compare(snapshot, "draft", 1, 2).rulesVersionStatus).toBe("unknown");
});

it("creates a fresh idempotent command for retrying a saved recipe revision", () => {
  const service = new JournalService(definitions);
  expect(service.retryRecipe("retry-command", "draft", 1)).toEqual({
    type: "RETRY_RECIPE",
    transactionId: "retry-command",
    recipeId: "draft",
    revision: 1,
  });
  expect(() => service.retryRecipe(" ", "draft", 1)).toThrow("invalid_transaction_id");
  expect(() => service.retryRecipe(" retry-command", "draft", 1)).toThrow("invalid_transaction_id");
  expect(() => service.retryRecipe("retry-command ", "draft", 1)).toThrow("invalid_transaction_id");
  expect(() => service.retryRecipe("retry-command", "draft", 0)).toThrow("invalid_recipe_revision");
});

it("rejects duplicate or incomplete knowledge definitions", () => {
  expect(() => new JournalService({ ingredients: [definitions.ingredients[0]!, definitions.ingredients[0]!], techniques: [] })).toThrow("invalid_journal_definition");
  expect(() => new JournalService({ ingredients: [{ id: "", nameKey: "" }], techniques: [] })).toThrow("invalid_journal_definition");
});
