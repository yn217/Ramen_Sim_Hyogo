import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const rules = json("data/balance/cooking-prototype-rules.json") as PrototypeRules;
const recipes = json("data/recipes/examples.prototype.json").recipes as PrototypeRecipe[];
const stock = { "ingredient.chicken_bones": 300, "ingredient.noodles": 360, "ingredient.scallion": 20, "ingredient.onion": 60, "ingredient.octopus": 30, "ingredient.salt": 2 };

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
  expect(port.read("legacy-slot")?.schemaVersion).toBe(2);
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
