import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createPrototypeCatalog } from "../../src/systems/cooking/prototype/index.js";

const load = (path: string) => JSON.parse(readFileSync(path, "utf8")) as unknown;
const ingredients = () => load("data/ingredients/catalog.prototype.json") as any;
const techniques = () => load("data/techniques/catalog.prototype.json") as any;

it("constructs the six-food/three-technique prototype while preserving the draft negative flavor effects", () => {
  const catalog = createPrototypeCatalog(ingredients(), techniques());
  expect(catalog.ingredients).toHaveLength(6);
  expect(catalog.techniques).toHaveLength(3);
  expect(catalog.techniques.every((technique) => technique.interactionMode === "single_press")).toBe(true);
  expect(catalog.techniques.some((technique) => technique.flavorDeltaPerReference.bitter < 0)).toBe(true);
});

it("rejects cross-version catalogs and duplicate ingredient IDs", () => {
  const ingredientData = ingredients();
  const techniqueData = techniques();
  techniqueData.rulesVersion = "another-version";
  expect(() => createPrototypeCatalog(ingredientData, techniqueData)).toThrow("prototype_catalog_rules_version_mismatch");

  const duplicateData = ingredients();
  duplicateData.ingredients[1].id = duplicateData.ingredients[0].id;
  expect(() => createPrototypeCatalog(duplicateData, techniques())).toThrow(/duplicate_ingredient/);
});

it("rejects dangling technique references and unsupported input modes", () => {
  const dangling = techniques();
  dangling.techniques[0].allowedIngredientIds[0] = "ingredient.missing";
  expect(() => createPrototypeCatalog(ingredients(), dangling)).toThrow("unknown_ingredient:ingredient.missing");

  const unsupported = techniques();
  unsupported.techniques[0].interactionMode = "hold";
  expect(() => createPrototypeCatalog(ingredients(), unsupported)).toThrow("invalid_prototype_technique");
});

it("returns detached values so consumers cannot mutate source documents through the catalog", () => {
  const ingredientData = ingredients();
  const catalog = createPrototypeCatalog(ingredientData, techniques());
  const firstCatalogIngredient = catalog.ingredients[0]!;
  const firstSourceIngredient = ingredientData.ingredients[0]!;
  firstCatalogIngredient.tags?.push("consumer-only");
  expect(firstSourceIngredient.tags ?? []).not.toContain("consumer-only");
});
