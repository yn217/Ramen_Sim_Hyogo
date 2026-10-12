import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { loadPrototypeCatalog, type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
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
  expect(session.snapshot.inventory.quantitiesGrams["ingredient.chicken_bones"]).toBe(200);
  session.confirmTasting("taste-1");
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
  expect(loaded.confirmTasting("persisted-taste").scores.taste).toBe(77);
  expect(loaded.snapshot.inventory.quantitiesGrams["ingredient.chicken_bones"]).toBe(200);
});

it("rejects saves produced under a different cooking rules version", () => {
  const port = new MemoryPrototypeCookingSavePort();
  const session = new PrototypeCookingSession(recipes[0]!, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
  session.save(port, "slot-a");
  expect(() => PrototypeCookingSession.load(port, "slot-a", catalogue, { ...rules, rulesVersion: "future-rules" }, new Set())).toThrow("save_rules_version_mismatch");
});
