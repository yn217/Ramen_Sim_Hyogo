import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { createArrangementGeometryScore, createFootprintContainmentTester } from "../../src/systems/plating/geometry/arrangement-geometry.js";
import { prototypeArrangementFootprintsFor, prototypePlatingFootprintFor, prototypeVesselMaskFor } from "../../src/systems/plating/geometry/prototype-footprints.js";
import { MemoryPrototypeCookingSavePort, loadPrototypeCooking, savePrototypeCooking } from "../../src/systems/save/prototype-cooking-save.js";
import { prototypeArrangementCatalog, prototypeFootprintCatalog, prototypeVesselForId } from "../../src/ui/cooking/prototype-data.js";

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const rules = json("data/balance/cooking-prototype-rules.json") as PrototypeRules;
const recipes = json("data/recipes/examples.prototype.json").recipes as PrototypeRecipe[];
const stock = { "ingredient.chicken_bones": 300, "ingredient.noodles": 360, "ingredient.scallion": 20, "ingredient.onion": 60, "ingredient.octopus": 30, "ingredient.salt": 2 };

it("keeps the session unlock policy stable when the caller later mutates its source set", () => {
  const unlockedEvents = new Set(["PRO001", "PRO002"]);
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, unlockedEvents);

  unlockedEvents.add("AW001");

  expect(() => session.addTopping("ingredient.onion", 15)).toThrow("ingredient_locked:ingredient.onion");
  expect(session.snapshot.recipe.slots[1]).toBeNull();
});

it("rejects whitespace-only prototype save slots at the shared save boundary", () => {
  const port = new MemoryPrototypeCookingSavePort();
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));

  expect(() => savePrototypeCooking(port, "  ", session.snapshot, catalogue, rules)).toThrow("save_slot_required");
  expect(() => loadPrototypeCooking(port, "  ", rules.rulesVersion)).toThrow("save_slot_required");
});

it("reflows toppings on an incompatible bowl switch as one undoable recipe edit", () => {
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const original = session.snapshot.recipe;
  const slot = original.slots[0]!;
  const vesselId = "vessel.french_soup_plate";
  const vessel = prototypeVesselForId(vesselId)!;
  const fitsTarget = createFootprintContainmentTester(prototypePlatingFootprintFor(slot, vesselId), prototypeVesselMaskFor(vesselId)!);
  expect(fitsTarget(slot.placement)).toBe(false);

  const result = session.setVessel(vesselId, {
    layoutVersion: prototypeArrangementCatalog.layoutVersion,
    mask: vessel.placementMask,
    templates: prototypeArrangementCatalog.vessels[vesselId]!,
    score: createArrangementGeometryScore({
      footprints: prototypeArrangementFootprintsFor(vesselId),
      vesselMask: vessel.placementMask,
      resolution: 48,
      weights: prototypeFootprintCatalog.geometryLossWeights,
    }),
  });

  expect(result.snapshot.recipe.vesselId).toBe(vesselId);
  expect(result.templateId).not.toBeNull();
  const arranged = result.snapshot.recipe.slots[0]!;
  expect(fitsTarget(arranged.placement)).toBe(true);
  expect(session.undo().recipe).toEqual(original);
  expect(session.redo().recipe).toEqual(result.snapshot.recipe);
});

it("rejects a bowl switch atomically when a locked topping cannot fit", () => {
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const locked = session.snapshot.recipe.slots[0]!;
  session.setToppingLocked(locked.slotId, true);
  const before = session.snapshot;
  const vesselId = "vessel.french_soup_plate";
  const vessel = prototypeVesselForId(vesselId)!;

  expect(() => session.setVessel(vesselId, {
    layoutVersion: prototypeArrangementCatalog.layoutVersion,
    mask: vessel.placementMask,
    templates: prototypeArrangementCatalog.vessels[vesselId]!,
    score: createArrangementGeometryScore({
      footprints: prototypeArrangementFootprintsFor(vesselId),
      vesselMask: vessel.placementMask,
      resolution: 48,
      weights: prototypeFootprintCatalog.geometryLossWeights,
    }),
  })).toThrow("no_valid_auto_arrangement");
  expect(session.snapshot).toEqual(before);
  expect(session.undo().recipe.slots[locked.slotId]?.placement.locked).toBe(false);
  expect(session.snapshot.recipe.vesselId).toBe(before.recipe.vesselId);
  expect(session.redo().recipe).toEqual(before.recipe);
});

it("rejects a null persisted prototype save record with the stable invalid-save error", () => {
  const port = {
    read: () => null as never,
    write: () => undefined,
  };

  expect(() => loadPrototypeCooking(port, "null-record", rules.rulesVersion)).toThrow("invalid_cooking_save");
});

it("edits broth source, broth volume, and noodles independently with history and save restoration", () => {
  const unlocked = new Set(["PRO001", "PRO002"]);
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, unlocked);
  session.setBrothSourceQuantity(0, 150);
  session.setBrothVolume(420);
  session.setNoodleQuantity(150);
  const edited = session.snapshot.recipe;

  expect(session.snapshot.recipe.broth.sourceItems[0]!.quantityGrams).toBe(150);
  expect(session.snapshot.recipe.broth.volumeMl).toBe(420);
  expect(session.snapshot.recipe.noodles.quantityGrams).toBe(150);
  expect(session.preview().inventory.requirements).toMatchObject({
    "ingredient.chicken_bones": 150,
    "ingredient.noodles": 150,
  });
  const revision = session.snapshot.revision;
  expect(session.setNoodleQuantity(150).revision).toBe(revision);
  expect(() => session.setBrothSourceQuantity(1, 150)).toThrow("broth_source_out_of_range");
  expect(() => session.setBrothVolume(Number.NaN)).toThrow("invalid_quantity");
  const malformedVolume = structuredClone(recipes[0]!);
  malformedVolume.broth.volumeMl = 0;
  expect(() => new PrototypeCookingSession(malformedVolume, stock, catalogue, rules, unlocked)).toThrow("invalid_quantity");

  const port = new MemoryPrototypeCookingSavePort();
  session.save(port, "components");
  const loaded = PrototypeCookingSession.load(port, "components", catalogue, rules, unlocked);
  expect(loaded.snapshot.recipe.broth).toEqual(edited.broth);
  expect(loaded.snapshot.recipe.noodles).toEqual(edited.noodles);
  loaded.undo();
  loaded.undo();
  loaded.undo();
  expect(loaded.snapshot.recipe.broth).toEqual(recipes[0]!.broth);
  expect(loaded.snapshot.recipe.noodles).toEqual(recipes[0]!.noodles);
  loaded.redo();
  loaded.redo();
  loaded.redo();
  expect(loaded.snapshot.recipe.broth).toEqual(edited.broth);
  expect(loaded.snapshot.recipe.noodles).toEqual(edited.noodles);
});

it("keeps an active cooking session isolated from later caller edits to its catalogue and scoring rules", () => {
  const callerCatalogue = structuredClone(catalogue);
  const callerRules = structuredClone(rules);
  const unlocked = new Set(["PRO001", "PRO002", "AW001", "AW002"]);
  const expectedSession = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, unlocked, "unlimited");
  const session = new PrototypeCookingSession(recipes[0]!, stock, callerCatalogue, callerRules, unlocked, "unlimited");
  const before = session.preview().evaluation;
  const scallion = callerCatalogue.ingredients.find((item) => item.id === "ingredient.scallion")!;
  const originalVisualAssetId = scallion.visualAssetId;
  const roastOnion = callerCatalogue.techniques.find((item) => item.id === "tech.roast_onion")!;

  scallion.visualAssetId = "CALLER_MUTATED_ASSET";
  roastOnion.flavorDeltaPerReference.sweet = 100_000;
  callerRules.baseTaste = 0;
  callerRules.idealFlavor.umami = 100_000;

  expect(session.preview().evaluation).toEqual(before);
  const edited = session.addTopping("ingredient.scallion", scallion.referenceQuantityGrams);
  expectedSession.addTopping("ingredient.scallion", catalogue.ingredients.find((item) => item.id === "ingredient.scallion")!.referenceQuantityGrams);
  expect(edited.recipe.slots.filter((slot) => slot?.ingredientId === scallion.id).at(-1)?.visualAssetId).toBe(originalVisualAssetId);

  const onion = session.addTopping("ingredient.onion", 15).recipe.slots.find((slot) => slot?.ingredientId === "ingredient.onion")!;
  expectedSession.addTopping("ingredient.onion", 15);
  session.applyTechnique({ kind: "topping", slotId: onion.slotId }, "tech.roast_onion");
  expectedSession.applyTechnique({ kind: "topping", slotId: onion.slotId }, "tech.roast_onion");
  expect(session.snapshot.recipe.slots[onion.slotId]).toEqual(expectedSession.snapshot.recipe.slots[onion.slotId]);
  expect(session.preview().evaluation).toEqual(expectedSession.preview().evaluation);
});

it("rejects a structurally incomplete cooking save with a stable error", () => {
  const port = new MemoryPrototypeCookingSavePort();
  const validSession = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  port.write("missing-inventory", {
    schemaVersion: 3,
    rulesVersion: rules.rulesVersion,
    savedAt: "2026-10-21T00:00:00.000Z",
    state: { recipe: recipes[0] } as never,
  });

  expect(() => PrototypeCookingSession.load(port, "missing-inventory", catalogue, rules, new Set(["PRO001", "PRO002"])))
    .toThrow("invalid_cooking_save");

  port.write("missing-state", {
    schemaVersion: 3,
    rulesVersion: rules.rulesVersion,
    savedAt: "2026-10-21T00:00:00.000Z",
    state: null as never,
  });
  expect(() => PrototypeCookingSession.load(port, "missing-state", catalogue, rules, new Set(["PRO001", "PRO002"])))
    .toThrow("invalid_cooking_save");

  port.write("malformed-recipe", {
    schemaVersion: 3,
    rulesVersion: rules.rulesVersion,
    savedAt: "2026-10-21T00:00:00.000Z",
    state: { ...validSession.snapshot, recipe: { style: "ramen" } } as never,
  });
  expect(() => PrototypeCookingSession.load(port, "malformed-recipe", catalogue, rules, new Set(["PRO001", "PRO002"])))
    .toThrow("invalid_cooking_save");
});

it("rejects a blank vessel id atomically before editing or persisting the recipe", () => {
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const before = session.snapshot;
  const malformed = structuredClone(before.recipe);
  malformed.vesselId = " ";
  expect(() => session.setRecipe(malformed)).toThrow("invalid_vessel_id");
  expect(session.snapshot).toEqual(before);
  const port = new MemoryPrototypeCookingSavePort();
  session.save(port, "vessel-validation");
  expect(PrototypeCookingSession.load(port, "vessel-validation", catalogue, rules, new Set(["PRO001", "PRO002"])).snapshot).toEqual(before);
});

it("edits broth, noodles, and seasonings through category-safe atomic APIs", () => {
  const unlocked = new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]);
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, unlocked);

  session.setBrothSourceIngredient(0, "ingredient.chicken_bones");
  session.setNoodleIngredient("ingredient.noodles");
  session.addSeasoning("ingredient.salt", 1.5);
  expect(session.addSeasoning("ingredient.salt", 2).recipe.seasonings).toHaveLength(1);
  expect(session.setSeasoningQuantity(0, 2).recipe.seasonings[0]).toEqual({ ingredientId: "ingredient.salt", quantityGrams: 2, techniqueId: "", doseMasterVersion: "seasoning-dose-0.1.0" });
  session.removeSeasoning(0);
  expect(session.snapshot.recipe.seasonings).toEqual([]);

  const beforeInvalidEdit = session.snapshot;
  expect(() => session.setNoodleIngredient("ingredient.salt")).toThrow("ingredient_not_noodle");
  expect(() => session.addSeasoning("ingredient.salt", 5.1)).toThrow("invalid_quantity");
  expect(() => session.setSeasoningQuantity(0, 1)).toThrow("seasoning_index_out_of_range");
  expect(session.snapshot).toEqual(beforeInvalidEdit);
});

it("rejects duplicate seasoning additions over the 5g total atomically", () => {
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002", "HA001"]));
  session.addSeasoning("ingredient.salt", 3);
  const before = session.snapshot;

  expect(() => session.addSeasoning("ingredient.salt", 2.1)).toThrow("invalid_quantity");
  expect(session.snapshot).toEqual(before);
});

it("normalizes legacy duplicate seasoning lines in one undoable explicit edit", () => {
  const unlocked = new Set(["PRO001", "PRO002", "HA001"]);
  const legacyRecipe = structuredClone(recipes[0]!);
  legacyRecipe.seasonings = [
    { ingredientId: "ingredient.salt", quantityGrams: 0.4, techniqueId: "" },
    { ingredientId: "ingredient.salt", quantityGrams: 0.5, techniqueId: "" },
  ];
  const removalSession = new PrototypeCookingSession(legacyRecipe, stock, catalogue, rules, unlocked);
  const removed = removalSession.removeSeasoning(0);
  expect(removed.recipe.seasonings).toEqual([]);
  expect(removed.undoRecipes).toHaveLength(1);
  removalSession.undo();
  expect(removalSession.snapshot.recipe.seasonings).toEqual(legacyRecipe.seasonings);

  const session = new PrototypeCookingSession(legacyRecipe, stock, catalogue, rules, unlocked);

  const edited = session.setSeasoningQuantity(1, 2);
  expect(edited.recipe.seasonings).toEqual([{ ingredientId: "ingredient.salt", quantityGrams: 2, techniqueId: "", doseMasterVersion: "seasoning-dose-0.1.0" }]);
  expect(edited.undoRecipes).toHaveLength(1);
  session.undo();
  expect(session.snapshot.recipe.seasonings).toEqual(legacyRecipe.seasonings);
  session.redo();
  expect(session.snapshot.recipe.seasonings).toEqual(edited.recipe.seasonings);
  session.removeSeasoning(0);
  expect(session.snapshot.recipe.seasonings).toEqual([]);
});

it("preserves all duplicate legacy grams when explicitly adding to a seasoning", () => {
  const legacyRecipe = structuredClone(recipes[0]!);
  legacyRecipe.seasonings = [
    { ingredientId: "ingredient.salt", quantityGrams: 0.4, techniqueId: "" },
    { ingredientId: "ingredient.salt", quantityGrams: 0.5, techniqueId: "" },
  ];
  const session = new PrototypeCookingSession(legacyRecipe, stock, catalogue, rules, new Set(["PRO001", "PRO002", "HA001"]));
  const edited = session.addSeasoning("ingredient.salt", 0.2);
  expect(edited.recipe.seasonings).toEqual([
    { ingredientId: "ingredient.salt", quantityGrams: 1.1, techniqueId: "", doseMasterVersion: "seasoning-dose-0.1.0" },
  ]);
  session.undo();
  expect(session.snapshot.recipe.seasonings).toEqual(legacyRecipe.seasonings);
});

it("preserves a fractional seasoning through save, reload, and preview until an explicit count edit", () => {
  const unlocked = new Set(["PRO001", "PRO002", "HA001"]);
  const legacyRecipe = structuredClone(recipes[0]!);
  delete legacyRecipe.seasoningDoseMasterVersion;
  legacyRecipe.seasonings = [{ ingredientId: "ingredient.salt", quantityGrams: 0.9, techniqueId: "" }];
  const port = new MemoryPrototypeCookingSavePort();
  const session = new PrototypeCookingSession(legacyRecipe, stock, catalogue, rules, unlocked);
  session.save(port, "legacy-dose");

  const loaded = PrototypeCookingSession.load(port, "legacy-dose", catalogue, rules, unlocked);
  const beforePreview = loaded.snapshot;
  const legacyPreview = loaded.preview();
  expect(loaded.snapshot).toEqual(beforePreview);
  expect(loaded.snapshot.recipe.seasonings[0]?.quantityGrams).toBe(0.9);
  expect(legacyPreview.inventory.requirements["ingredient.salt"]).toBe(0.9);

  const explicitEdit = loaded.setSeasoningQuantity(0, 1);
  expect(explicitEdit.revision).toBe(beforePreview.revision + 1);
  expect(explicitEdit.recipe.seasonings[0]?.doseMasterVersion).toBe("seasoning-dose-0.1.0");
  const changedPreview = loaded.preview();
  expect(changedPreview.inventory.requirements["ingredient.salt"]).toBe(1);
  const committed = loaded.confirmTasting("legacy-dose-taste");
  expect(committed).toEqual(changedPreview.evaluation);
  expect(loaded.snapshot.inventory.quantitiesGrams["ingredient.salt"]).toBe(1);
  loaded.confirmTasting("legacy-dose-taste");
  expect(loaded.snapshot.inventory.quantitiesGrams["ingredient.salt"]).toBe(1);
  loaded.undo();
  expect(loaded.snapshot.recipe.seasonings[0]?.doseMasterVersion).toBeUndefined();
  expect(loaded.snapshot.recipe.seasonings[0]?.quantityGrams).toBe(0.9);
  loaded.redo();
  expect(loaded.snapshot.recipe.seasonings[0]?.doseMasterVersion).toBe("seasoning-dose-0.1.0");
});

it("records a new dose-master version when explicitly confirming a same-gram legacy count", () => {
  const recipeWithoutDoseVersion = structuredClone(recipes[0]!);
  delete recipeWithoutDoseVersion.seasoningDoseMasterVersion;
  recipeWithoutDoseVersion.seasonings = [{ ingredientId: "ingredient.salt", quantityGrams: 1, techniqueId: "" }];
  const session = new PrototypeCookingSession(recipeWithoutDoseVersion, stock, catalogue, rules, new Set(["PRO001", "PRO002", "HA001"]));

  const migrated = session.setSeasoningQuantity(0, 1);
  expect(migrated.revision).toBe(1);
  expect(migrated.recipe.seasonings[0]?.quantityGrams).toBe(1);
  expect(migrated.recipe.seasonings[0]?.doseMasterVersion).toBe("seasoning-dose-0.1.0");
  session.undo();
  expect(session.snapshot.recipe.seasonings[0]?.doseMasterVersion).toBeUndefined();
});

it("updates only the explicitly edited seasoning master version across undo, redo, and save", () => {
  const extendedCatalogue = structuredClone(catalogue);
  const salt = extendedCatalogue.ingredients.find((item) => item.id === "ingredient.salt")!;
  extendedCatalogue.ingredients.push({ ...salt, id: "ingredient.pepper" });
  const legacyRecipe = structuredClone(recipes[0]!);
  delete legacyRecipe.seasoningDoseMasterVersion;
  legacyRecipe.seasonings = [
    { ingredientId: "ingredient.salt", quantityGrams: 0.9, techniqueId: "" },
    { ingredientId: "ingredient.pepper", quantityGrams: 0.7, techniqueId: "", doseMasterVersion: "seasoning-dose-0.0.1" },
  ];
  const unlocked = new Set(["PRO001", "PRO002", "HA001"]);
  const session = new PrototypeCookingSession(legacyRecipe, stock, extendedCatalogue, rules, unlocked);
  const edited = session.setSeasoningQuantity(0, 1);
  expect(edited.recipe.seasonings).toEqual([
    { ingredientId: "ingredient.salt", quantityGrams: 1, techniqueId: "", doseMasterVersion: "seasoning-dose-0.1.0" },
    { ingredientId: "ingredient.pepper", quantityGrams: 0.7, techniqueId: "", doseMasterVersion: "seasoning-dose-0.0.1" },
  ]);
  session.undo();
  expect(session.snapshot.recipe.seasonings).toEqual(legacyRecipe.seasonings);
  session.redo();
  expect(session.snapshot.recipe.seasonings).toEqual(edited.recipe.seasonings);

  const port = new MemoryPrototypeCookingSavePort();
  session.save(port, "mixed-seasoning-versions");
  const restored = PrototypeCookingSession.load(port, "mixed-seasoning-versions", extendedCatalogue, rules, unlocked);
  expect(restored.snapshot.recipe.seasonings).toEqual(edited.recipe.seasonings);
  expect(restored.preview().inventory.requirements).toMatchObject({ "ingredient.salt": 1, "ingredient.pepper": 0.7 });

  restored.undo();
  expect(restored.snapshot.recipe.seasonings).toEqual(legacyRecipe.seasonings);
  restored.save(port, "mixed-seasoning-versions");
  const undoRestored = PrototypeCookingSession.load(port, "mixed-seasoning-versions", extendedCatalogue, rules, unlocked);
  expect(undoRestored.snapshot.recipe.seasonings).toEqual(legacyRecipe.seasonings);
  undoRestored.redo();
  expect(undoRestored.snapshot.recipe.seasonings).toEqual(edited.recipe.seasonings);
  undoRestored.save(port, "mixed-seasoning-versions");
  const redoRestored = PrototypeCookingSession.load(port, "mixed-seasoning-versions", extendedCatalogue, rules, unlocked);
  expect(redoRestored.snapshot.recipe.seasonings).toEqual(edited.recipe.seasonings);
  expect(redoRestored.preview().inventory.requirements).toMatchObject({ "ingredient.salt": 1, "ingredient.pepper": 0.7 });
});

it("keeps revision, tasting result, and edit history unchanged when replacing a recipe with itself", () => {
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  session.confirmTasting("same-recipe-taste");
  const before = session.snapshot;

  expect(session.setRecipe(structuredClone(before.recipe))).toEqual(before);
  expect(session.snapshot).toEqual(before);
});

it("clears an incompatible applied technique when replacing a component", () => {
  const unlocked = new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]);
  const alternateCatalogue = structuredClone(catalogue);
  alternateCatalogue.ingredients.push({
    id: "ingredient.pork_bones",
    category: "broth_source",
    referenceQuantityGrams: 100,
    costCoinsPerReference: 14,
    baseFlavor: { sweet: 0, salty: 0, sour: 0, bitter: 0, umami: 20, aroma: 12, fat: 10 },
    visualAssetId: "ING007",
    unlockEventId: "PRO001",
  });
  const session = new PrototypeCookingSession(recipes[0]!, stock, alternateCatalogue, rules, unlocked);

  const edited = session.setBrothSourceIngredient(0, "ingredient.pork_bones");
  expect(edited.recipe.broth.sourceItems[0]).toMatchObject({ ingredientId: "ingredient.pork_bones", techniqueId: "" });
});

it("plays preview then confirms a tasting with exactly one gram-based inventory deduction", () => {
  const session = new PrototypeCookingSession(recipes[2]!, stock, catalogue, rules, new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]));
  const before = session.snapshot;
  const preview = session.preview();
  expect(preview.evaluation.scores.taste).toBe(87);
  expect(preview.inventory.sufficient).toBe(true);
  expect(session.snapshot.inventory).toEqual(before.inventory);
  expect(session.confirmTasting("taste-1").totalIngredientCostCoins).toBe(84);
  expect(session.snapshot.tastingHistory).toHaveLength(1);
  expect(session.snapshot.inventory.quantitiesGrams["ingredient.chicken_bones"]).toBe(200);
  session.confirmTasting("taste-1");
  expect(session.snapshot.tastingHistory).toHaveLength(1);
  expect(session.snapshot.inventory.quantitiesGrams["ingredient.chicken_bones"]).toBe(200);
});

it("rejects a tasting replay that reuses its transaction ID with a different improvement reason", () => {
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  session.confirmTasting("reason-bound-taste", "proto.cooking.improvement.add_aroma");
  const committed = session.snapshot;

  expect(() => session.confirmTasting("reason-bound-taste", "proto.cooking.improvement.add_texture"))
    .toThrow("transaction_mismatch");
  expect(session.confirmTasting("reason-bound-taste", "proto.cooking.improvement.add_aroma").scores)
    .toEqual(committed.lastEvaluation?.scores);
  expect(session.snapshot).toEqual(committed);
});

it.each(["finite", "unlimited"] as const)("keeps a %s tasting save recoverable when callers modify the returned evaluation", (policy) => {
  const unlocked = new Set(["PRO001", "PRO002"]);
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, unlocked, policy);
  const result = session.confirmTasting("isolated-result");
  const committed = session.snapshot;

  result.scores.taste += 1;
  result.flavor.umami += 1;
  result.topDiagnostic.axis = "caller-owned";
  result.totalIngredientCostCoins += 1;

  const port = new MemoryPrototypeCookingSavePort();
  session.save(port, "isolated-result");
  const loaded = PrototypeCookingSession.load(port, "isolated-result", catalogue, rules, unlocked);
  expect(session.snapshot).toEqual(committed);
  expect(loaded.snapshot).toEqual(committed);
  expect(loaded.confirmTasting("isolated-result")).toEqual(committed.lastEvaluation);
  expect(loaded.snapshot.inventory).toEqual(committed.inventory);
  expect(loaded.snapshot.tastingHistory).toHaveLength(1);
});

it("exposes localized tasting feedback only after confirmation without changing score or inventory", () => {
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  expect(() => session.tastingFeedback()).toThrow("tasting_not_confirmed");
  session.preview();
  expect(() => session.tastingFeedback()).toThrow("tasting_not_confirmed");

  const score = session.confirmTasting("feedback-taste");
  const inventory = session.snapshot.inventory;
  expect(session.tastingFeedback()).toEqual({
    rulesVersion: score.rulesVersion,
    diagnostic: { axis: "salty", direction: "low" },
    diagnosticTextKey: "proto.cooking.hint.taste_low_salty",
  });
  expect(session.snapshot.lastEvaluation).toEqual(score);
  expect(session.snapshot.inventory).toEqual(inventory);
});

it("does not partially consume inventory or bypass region unlocks", () => {
  const session = new PrototypeCookingSession(recipes[2]!, { ...stock, "ingredient.salt": 0 }, catalogue, rules, new Set(["PRO001", "PRO002", "AW001", "AW002"]));
  const before = session.snapshot;
  expect(() => session.preview()).toThrow("ingredient_locked:ingredient.salt");
  expect(session.snapshot.inventory).toEqual(before.inventory);
});

it("restores an edited recipe, consumed grams, last tasting and transaction idempotency", () => {
  const port = new MemoryPrototypeCookingSavePort();
  const session = new PrototypeCookingSession(recipes[2]!, stock, catalogue, rules, new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]));
  session.setRecipe(recipes[1]!);
  session.confirmTasting("persisted-taste");
  session.save(port, "slot-a", new Date("2026-10-12T00:00:00.000Z"));

  const loaded = PrototypeCookingSession.load(port, "slot-a", catalogue, rules, new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]));
  expect(loaded.snapshot.recipe.id).toBe(recipes[1]!.id);
  expect(loaded.snapshot.inventory.quantitiesGrams["ingredient.chicken_bones"]).toBe(200);
  expect(loaded.snapshot.lastEvaluation?.scores.taste).toBe(77);
  expect(loaded.snapshot.tastingHistory).toHaveLength(1);
  expect(loaded.snapshot.tastingHistory[0]?.rulesVersion).toBe(rules.rulesVersion);
  expect(loaded.confirmTasting("persisted-taste").scores.taste).toBe(77);
  expect(loaded.snapshot.inventory.quantitiesGrams["ingredient.chicken_bones"]).toBe(200);
});

it("saves and restores tasting requirements for ingredient IDs matching inherited properties", () => {
  const topping = catalogue.ingredients.find((item) => item.category === "topping")!;
  const reservedTopping = { ...topping, id: "toString" };
  const reservedCatalogue = { ...catalogue, ingredients: [...catalogue.ingredients, reservedTopping] };
  const reservedRecipe = structuredClone(recipes[0]!);
  const slotId = reservedRecipe.slots.findIndex((slot) => slot !== null);
  const slot = reservedRecipe.slots[slotId]!;
  reservedRecipe.slots[slotId] = { ...slot, ingredientId: reservedTopping.id, portion: slot.quantityGrams / reservedTopping.referenceQuantityGrams };
  const unlocked = new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]);
  const initialStock = { ...stock, [reservedTopping.id]: slot.quantityGrams };
  const session = new PrototypeCookingSession(reservedRecipe, initialStock, reservedCatalogue, rules, unlocked);

  session.confirmTasting("reserved-ingredient-id");
  expect(session.snapshot.inventory.quantitiesGrams.toString).toBe(0);
  const port = new MemoryPrototypeCookingSavePort();
  session.save(port, "reserved-ingredient-id");
  const restored = PrototypeCookingSession.load(port, "reserved-ingredient-id", reservedCatalogue, rules, unlocked);
  expect(restored.snapshot.tastingHistory[0]?.evaluation).toEqual(session.snapshot.tastingHistory[0]?.evaluation);
  expect(restored.snapshot.inventory.appliedTransactions["reserved-ingredient-id"]?.requirements.toString).toBe(slot.quantityGrams);
});

it("records same-ingredient improvement from one-press technique and preserves comparable historical evaluations", () => {
  const edited = structuredClone(recipes[2]!);
  const onion = edited.slots[0]!;
  onion.techniqueId = null;
  onion.variantState = "sliced";
  onion.visualAssetId = "TOP001";
  const session = new PrototypeCookingSession(edited, { ...stock, "ingredient.octopus": 60, "ingredient.salt": 2 }, catalogue, rules, new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]));
  const first = session.confirmTasting("before-roast");
  const firstFingerprint = session.snapshot.tastingHistory[0]!.recipeFingerprint;
  session.applyTechnique({ kind: "topping", slotId: 0 }, "tech.roast_onion");
  const improved = session.confirmTasting("after-roast", "proto.cooking.improvement.add_aroma");

  const history = session.snapshot.tastingHistory;
  expect(improved.scores.taste).toBeGreaterThan(first.scores.taste);
  expect(history).toHaveLength(2);
  expect(history[0]?.recipeFingerprint).toBe(firstFingerprint);
  expect(history[1]?.changesFromPrevious).toContain("slot:0");
  expect(history[1]?.improvementReasonKey).toBe("proto.cooking.improvement.add_aroma");
  expect(history.map(entry => entry.rulesVersion)).toEqual([rules.rulesVersion, rules.rulesVersion]);
  expect(session.snapshot.inventory.quantitiesGrams["ingredient.chicken_bones"]).toBe(100);
});

it("saves and restores the full tasting comparison without duplicate transaction history", () => {
  const port = new MemoryPrototypeCookingSavePort();
  const edited = structuredClone(recipes[2]!);
  const onion = edited.slots[0]!;
  onion.techniqueId = null;
  onion.variantState = "sliced";
  onion.visualAssetId = "TOP001";
  const unlocked = new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]);
  const session = new PrototypeCookingSession(edited, { ...stock, "ingredient.octopus": 60, "ingredient.salt": 2 }, catalogue, rules, unlocked);
  session.confirmTasting("save-before");
  session.applyTechnique({ kind: "topping", slotId: 0 }, "tech.roast_onion");
  session.confirmTasting("save-after");
  session.save(port, "history-slot");

  const loaded = PrototypeCookingSession.load(port, "history-slot", catalogue, rules, unlocked);
  expect(loaded.snapshot.tastingHistory.map(entry => entry.evaluation.scores.taste)).toEqual([85, 87]);
  expect(loaded.snapshot.tastingHistory.map(entry => entry.rulesVersion)).toEqual([rules.rulesVersion, rules.rulesVersion]);
  loaded.confirmTasting("save-after");
  expect(loaded.snapshot.tastingHistory).toHaveLength(2);
  expect(loaded.snapshot.inventory.quantitiesGrams["ingredient.chicken_bones"]).toBe(100);
});

it("rejects a save whose tasting history or consumed requirements no longer match its recorded recipe", () => {
  const port = new MemoryPrototypeCookingSavePort();
  const unlocked = new Set(["PRO001", "PRO002"]);
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, unlocked);
  session.confirmTasting("integrity-check");
  session.save(port, "integrity-slot");

  const tamperedEvaluation = port.read("integrity-slot")!;
  tamperedEvaluation.state.tastingHistory![0]!.evaluation.scores.taste += 1;
  port.write("integrity-slot", tamperedEvaluation);
  expect(() => PrototypeCookingSession.load(port, "integrity-slot", catalogue, rules, unlocked)).toThrow("invalid_tasting_history");

  const tamperedConsumption = port.read("integrity-slot")!;
  tamperedConsumption.state.tastingHistory![0]!.evaluation.scores.taste -= 1;
  tamperedConsumption.state.inventory.appliedTransactions["integrity-check"]!.requirements["ingredient.chicken_bones"] = 1;
  port.write("integrity-slot", tamperedConsumption);
  expect(() => PrototypeCookingSession.load(port, "integrity-slot", catalogue, rules, unlocked)).toThrow("invalid_tasting_history");
});

it("retries a stored tasting as a new editable draft without changing history or inventory", () => {
  const edited = structuredClone(recipes[2]!);
  const onion = edited.slots[0]!;
  onion.techniqueId = null;
  onion.variantState = "sliced";
  onion.visualAssetId = "TOP001";
  const session = new PrototypeCookingSession(edited, { ...stock, "ingredient.salt": 2 }, catalogue, rules, new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]));
  session.confirmTasting("saved-version");
  const alternateDraft = structuredClone(session.snapshot.recipe);
  alternateDraft.slots[0]!.quantityGrams = 18;
  alternateDraft.slots[0]!.portion = 18 / catalogue.ingredients.find(item => item.id === alternateDraft.slots[0]!.ingredientId)!.referenceQuantityGrams;
  session.setRecipe(alternateDraft);
  const beforeRetry = session.snapshot;
  const retry = session.retryTasting("saved-version");

  expect(retry.recipe.slots[0]?.techniqueId).toBeNull();
  expect(retry.revision).toBe(beforeRetry.revision + 1);
  expect(retry.lastEvaluation).toBeUndefined();
  expect(retry.tastingHistory).toEqual(beforeRetry.tastingHistory);
  expect(retry.inventory).toEqual(beforeRetry.inventory);
  expect(session.retryTasting("saved-version")).toEqual(retry);
  expect(() => session.retryTasting("missing")).toThrow("tasting_revision_not_found");
});

it("rejects saves produced under a different cooking rules version", () => {
  const port = new MemoryPrototypeCookingSavePort();
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  session.save(port, "slot-a");
  expect(() => PrototypeCookingSession.load(port, "slot-a", catalogue, { ...rules, rulesVersion: "future-rules" }, new Set())).toThrow("save_rules_version_mismatch");
});

it("migrates schema 1 saves by preserving inventory transactions and initializing an empty history", () => {
  const port = new MemoryPrototypeCookingSavePort();
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  session.confirmTasting("legacy-taste");
  const currentRecord = session.save(port, "legacy-slot");
  const legacyState = { ...currentRecord.state } as Record<string, unknown>;
  delete legacyState.tastingHistory;
  port.write("legacy-slot", { ...currentRecord, schemaVersion: 1, state: legacyState as typeof currentRecord.state });

  const loaded = PrototypeCookingSession.load(port, "legacy-slot", catalogue, rules, new Set(["PRO001", "PRO002"]));
  expect(loaded.snapshot.tastingHistory).toEqual([]);
  expect(loaded.snapshot.inventory.appliedTransactions["legacy-taste"]).toBeDefined();
  expect(loaded.confirmTasting("legacy-taste").scores.taste).toBe(68);
  expect(loaded.snapshot.inventory.quantitiesGrams["ingredient.chicken_bones"]).toBe(200);
  loaded.save(port, "legacy-slot");
  expect(port.read("legacy-slot")?.schemaVersion).toBe(3);
});

it("migrates schema 2 saves by initializing recipe edit histories without changing progress", () => {
  const port = new MemoryPrototypeCookingSavePort();
  const unlocked = new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]);
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, unlocked);
  session.setRecipe(recipes[1]!);
  const current = session.save(port, "legacy-v2");
  const legacyState = { ...current.state } as Record<string, unknown>;
  delete legacyState.undoRecipes;
  delete legacyState.redoRecipes;
  port.write("legacy-v2", { ...current, schemaVersion: 2, state: legacyState as typeof current.state });

  const loaded = PrototypeCookingSession.load(port, "legacy-v2", catalogue, rules, unlocked);
  expect(loaded.snapshot.recipe.id).toBe(recipes[1]!.id);
  expect(loaded.snapshot.undoRecipes).toEqual([]);
  expect(loaded.snapshot.redoRecipes).toEqual([]);
  expect(loaded.snapshot.inventory).toEqual(session.snapshot.inventory);
  loaded.addTopping("ingredient.octopus", 10);
  expect(loaded.undo().recipe.slots[2]).toBeNull();
});

it("edits twelve topping slots, rejects a thirteenth atomically, and restores undo/redo after save", () => {
  const emptyToppings = structuredClone(recipes[0]!);
  emptyToppings.slots = Array.from({ length: 12 }, () => null);
  const unlocked = new Set(["PRO001", "PRO002"]);
  const session = new PrototypeCookingSession(emptyToppings, stock, catalogue, rules, unlocked);
  for (let index = 0; index < 12; index++) session.addTopping("ingredient.scallion", 2, { x: 0.5, y: 0.5 });
  const full = session.snapshot;
  expect(full.recipe.slots).toHaveLength(12);
  expect(full.recipe.slots.every((slot, index) => slot?.slotId === index)).toBe(true);
  expect(full.recipe.broth.sourceItems).toEqual(emptyToppings.broth.sourceItems);
  expect(full.recipe.noodles).toEqual(emptyToppings.noodles);
  expect(() => session.addTopping("ingredient.scallion", 2)).toThrow("topping_slots_full");
  expect(session.snapshot).toEqual(full);

  session.undo();
  expect(session.snapshot.recipe.slots[11]).toBeNull();
  session.redo();
  expect(session.snapshot.recipe.slots[11]?.ingredientId).toBe("ingredient.scallion");

  session.setToppingQuantity(0, 4);
  session.setToppingPlacement(0, { x: 0.5, y: 0.5, rotationDeg: 45, scale: 1.2, locked: true });
  const port = new MemoryPrototypeCookingSavePort();
  session.save(port, "edit-slot");
  const loaded = PrototypeCookingSession.load(port, "edit-slot", catalogue, rules, unlocked);
  expect(loaded.snapshot.recipe.slots[0]?.quantityGrams).toBe(4);
  expect(loaded.snapshot.recipe.slots[0]?.placement).toEqual({ x: 0.5, y: 0.5, rotationDeg: 45, scale: 1.2, locked: true });
  loaded.undo();
  expect(loaded.snapshot.recipe.slots[0]?.placement.x).toBe(0.5);
  loaded.undo();
  expect(loaded.snapshot.recipe.slots[0]?.quantityGrams).toBe(2);
});

it("rejects a newly added topping whose visible footprint crosses the vessel without changing state", () => {
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const before = session.snapshot;

  expect(() => session.addTopping("ingredient.scallion", 8, { x: 0.93, y: 0.5 })).toThrow("topping_outside_vessel");
  expect(session.snapshot).toEqual(before);
});

it("keeps a locked topping immovable until an explicit unlock", () => {
  const emptyToppings = structuredClone(recipes[0]!);
  emptyToppings.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(emptyToppings, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  session.addTopping("ingredient.scallion", 8, { x: 0.5, y: 0.5 });
  session.setToppingLocked(0, true);
  const locked = session.snapshot;
  const lockedPlacement = locked.recipe.slots[0]!.placement;

  expect(() => session.setToppingPlacement(0, { ...lockedPlacement, x: 0.6 })).toThrow("topping_locked");
  // A caller cannot evade the lock by combining a move with an unlock in one command.
  expect(() => session.setToppingPlacement(0, { ...lockedPlacement, x: 0.6, locked: false })).toThrow("topping_locked");
  expect(session.snapshot).toEqual(locked);

  session.setToppingLocked(0, false);
  expect(session.setToppingPlacement(0, { ...lockedPlacement, x: 0.6, locked: false }).recipe.slots[0]?.placement.x).toBe(0.6);
});

it("adds a topping to the divided platter's smaller garnish well using its vessel-scaled footprint", () => {
  const platterRecipe = structuredClone(recipes[0]!);
  platterRecipe.vesselId = "vessel.divided_platter";
  platterRecipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(platterRecipe, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const added = session.addTopping("ingredient.scallion", 8, { x: 0.8, y: 0.57 });
  expect(added.recipe.slots[0]?.placement).toMatchObject({ x: 0.8, y: 0.57 });

  const beforeInvalidPlacement = session.snapshot;
  expect(() => session.addTopping("ingredient.scallion", 8, { x: 0.5, y: 0.5 })).toThrow("topping_outside_vessel");
  expect(session.snapshot).toEqual(beforeInvalidPlacement);
});

it("rejects dragging an existing topping beyond the vessel without changing the recipe or edit history", () => {
  const emptyToppings = structuredClone(recipes[0]!);
  emptyToppings.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(emptyToppings, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  session.addTopping("ingredient.scallion", 8);
  const before = session.snapshot;

  expect(() => session.setToppingPlacement(0, { ...before.recipe.slots[0]!.placement, x: 0.93 })).toThrow("topping_outside_vessel");
  expect(session.snapshot).toEqual(before);
});

it("rejects switching to a vessel that cannot contain the current topping layout", () => {
  const recipe = structuredClone(recipes[0]!);
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  session.addTopping("ingredient.scallion", 8, { x: 0.8, y: 0.5 });
  const beforeSwitch = session.snapshot;

  expect(() => session.setRecipe({ ...beforeSwitch.recipe, vesselId: "vessel.ivory_bowl" })).toThrow("topping_outside_vessel");
  expect(session.snapshot).toEqual(beforeSwitch);
});

it("snapshots unlock permissions so caller Set mutations cannot change an active cooking session", () => {
  const unlocks = new Set(["PRO001", "PRO002"]);
  const recipe = structuredClone(recipes[0]!);
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, stock, catalogue, rules, unlocks);

  unlocks.add("AW001");
  expect(() => session.addTopping("ingredient.onion", 10)).toThrow("ingredient_locked:ingredient.onion");

  unlocks.delete("PRO001");
  expect(session.preview().evaluation.scores.taste).toBeGreaterThan(0);
});

it("keeps tasting commits outside recipe undo and rejects non-topping or locked additions", () => {
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const before = session.snapshot;
  expect(() => session.addTopping("ingredient.noodles", 10)).toThrow("ingredient_not_topping");
  expect(() => session.addTopping("ingredient.onion", 10)).toThrow("ingredient_locked:ingredient.onion");
  expect(session.snapshot).toEqual(before);
  session.addTopping("ingredient.scallion", 4);
  session.confirmTasting("one-taste");
  const committedTasting = structuredClone(session.snapshot.tastingHistory);
  const committedConsumption = structuredClone(session.snapshot.inventory);
  session.undo();
  expect(session.snapshot.recipe.slots[1]).toBeNull();
  expect(session.snapshot.inventory.appliedTransactions["one-taste"]).toBeDefined();
  expect(session.snapshot.inventory.quantitiesGrams["ingredient.chicken_bones"]).toBe(200);
  expect(session.snapshot.inventory).toEqual(committedConsumption);
  expect(session.snapshot.tastingHistory).toEqual(committedTasting);
});

it("applies a cooking technique on one press and makes a repeated press a no-op", () => {
  const edited = structuredClone(recipes[2]!);
  const onion = edited.slots[0]!;
  onion.techniqueId = null;
  onion.variantState = "sliced";
  onion.visualAssetId = "TOP001";
  const session = new PrototypeCookingSession(edited, stock, catalogue, rules, new Set(["PRO001", "PRO002", "AW001", "AW002", "HA001"]));

  const committed = session.applyTechnique({ kind: "topping", slotId: 0 }, "tech.roast_onion");
  expect(committed.recipe.slots[0]?.variantState).toBe("roasted");
  expect(committed.recipe.slots[0]?.visualAssetId).toBe("TOP002");
  expect(committed.revision).toBe(1);

  const rapidSecondPress = session.applyTechnique({ kind: "topping", slotId: 0 }, "tech.roast_onion");
  expect(rapidSecondPress).toEqual(committed);
  expect(rapidSecondPress.revision).toBe(1);
});

it("implements the checked-in direct technique button behavior without manual inputs", () => {
  const contract = JSON.parse(readFileSync("data/tests/cooking-button-contracts.json", "utf8"));
  const techniqueRules = JSON.parse(readFileSync("data/techniques/catalog.prototype.json", "utf8")).techniques;
  const roast = contract.testCases.find((testCase: { id: string }) => testCase.id === "roast_single_press");
  const noManualStep = contract.testCases.find((testCase: { id: string }) => testCase.id === "roast_no_manual_step");

  expect(techniqueRules.every((rule: { interactionMode: string }) => rule.interactionMode === "single_press")).toBe(true);
  expect(roast.expected.commandCount).toBe(1);
  expect(roast.expected.manualInputs).toEqual([]);
  expect(noManualStep.expected.requiresMiniGame).toBe(false);
});

it("keeps free-mode tasting unlimited, idempotent, and distinct in its saved policy", () => {
  const emptyInventory = Object.fromEntries(Object.keys(stock).map((ingredientId) => [ingredientId, 0]));
  const unlocked = new Set(catalogue.ingredients.map((item) => item.unlockEventId));
  const session = new PrototypeCookingSession(recipes[0]!, emptyInventory, catalogue, rules, unlocked, "unlimited");
  const before = session.snapshot.inventory;

  expect(session.preview().inventory.sufficient).toBe(true);
  const first = session.confirmTasting("free-taste");
  expect(session.snapshot.inventory.quantitiesGrams).toEqual(before.quantitiesGrams);
  expect(session.confirmTasting("free-taste")).toEqual(first);
  expect(session.snapshot.inventory.appliedTransactions["free-taste"]?.requirements).toEqual(expect.objectContaining({ "ingredient.chicken_bones": expect.any(Number) }));

  const port = new MemoryPrototypeCookingSavePort();
  session.save(port, "free-mode");
  const loaded = PrototypeCookingSession.load(port, "free-mode", catalogue, rules, unlocked, "unlimited");
  expect(loaded.snapshot.inventoryPolicy).toBe("unlimited");
  expect(loaded.preview().inventory.sufficient).toBe(true);
  expect(loaded.snapshot.inventory.quantitiesGrams).toEqual(before.quantitiesGrams);
});
