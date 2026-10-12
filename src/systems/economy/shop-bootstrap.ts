/**
 * Shop bootstrap: assembles ShopSimulation inputs (menu, archetypes, unit costs,
 * pricing) from already-loaded JSON data. Pure: no fs, no randomness.
 *
 * Sources (all passed in by the caller, see tests/unit/shop-bootstrap.test.ts):
 * - ingredients: data/ingredients/catalog.prototype.json (unit costs, reference grams)
 * - techniques:  data/techniques/catalog.prototype.json
 * - recipes:     data/recipes/examples.prototype.json (menu candidates)
 * - rules:       data/balance/cooking-prototype-rules.json (evaluator rules)
 * - simulationConfig: data/balance/simulation-config.json (archetypes, status "draft")
 *
 * Interpretation notes (all draft, not confirmed balance):
 * - Stock unit = one reference portion of an ingredient (referenceQuantityGrams),
 *   the same convention used by balance/simulator.ts. Unit cost = costCoinsPerReference.
 *   BAL01 data/balance/catalog.json (per-gram costPerUnit, different rules version)
 *   was consulted and deliberately NOT used for costs.
 * - Fixture quantities are often fractional portions (e.g. 8 g scallion = 0.4 portion).
 *   MenuItem requirements must be integers, so each line is rounded UP to whole
 *   portions (ceil per line, summed per ingredient). This over-counts stock and cost
 *   relative to the recipe. Every rounding is listed in `portionRoundings`.
 *   Consequently dishCost can differ from the evaluator's totalIngredientCostCoins,
 *   which rounds coins up per line instead.
 * - Scores: computed once with the existing prototype evaluator (evaluateRecipe),
 *   then converted with toTasteScore (balance/recipe-pool.ts) so the axis scale
 *   matches the customer model. Score data is labelled `computed`.
 * - Price: no price data exists. Uses the fair_price_top_menu rule of the balance
 *   simulator, max(dishCost + 1, round(taste)). Label: `draft`.
 * - Archetypes: weights, priceSensitivity and regionPreferences come from
 *   simulation-config.json (status "draft"). Their provenance is that status value.
 * - CustomerRules and PricingRules have no data source; they use the code defaults
 *   (DEFAULT_CUSTOMER_RULES / DEFAULT_PRICING_RULES) unless the caller overrides them.
 */
import {
  DEFAULT_CUSTOMER_RULES,
  type CustomerArchetype,
  type CustomerRules,
  type MenuItem,
  type ScoreAxis,
} from "./customer-service.js";
import {
  DEFAULT_PRICING_RULES,
  ShopSimulation,
  dishCost,
  type PricingRules,
} from "./shop-simulation.js";
import {
  createPrototypeCatalog,
  evaluateRecipe,
  type EvaluationResult,
  type PrototypeCatalogue,
  type PrototypeRecipe,
  type PrototypeRules,
} from "../cooking/prototype/index.js";
import { toTasteScore } from "../balance/recipe-pool.js";

export interface ShopBootstrapSource {
  ingredients: unknown;
  techniques: unknown;
  recipes: unknown;
  rules: unknown;
  simulationConfig: unknown;
  /** Optional subset of recipe ids to put on the menu. Defaults to all recipes in data order. */
  recipeIds?: readonly string[];
  customerRules?: CustomerRules;
  pricing?: PricingRules;
}

export interface PortionRounding {
  recipeId: string;
  ingredientId: string;
  /** Sum of exact portions for this ingredient in the recipe (may be fractional). */
  exactPortions: number;
  /** Whole portions used as the menu requirement (ceil per line, summed). */
  requiredPortions: number;
}

export interface ShopBootstrap {
  /** Overall label: the assembled inputs contain draft values. */
  provenance: "draft";
  rulesVersion: string;
  /** Per-field provenance so consumers can see which numbers are data and which are draft. */
  sources: {
    menuScores: "computed";
    menuPrices: "draft";
    menuRequirements: "data_fixture_rounded_to_whole_portions";
    unitCosts: "prototype_balancing_only";
    archetypes: string;
    customerRules: "code_default" | "caller_override";
    pricing: "code_default" | "caller_override";
  };
  menu: MenuItem[];
  archetypes: CustomerArchetype[];
  ingredientUnitCosts: Record<string, number>;
  customerRules: CustomerRules;
  pricing: PricingRules;
  portionRoundings: PortionRounding[];
}

const SCORE_AXES: readonly ScoreAxis[] = ["umami", "salt", "aroma", "texture"];

const fail = (code: string): never => {
  throw new Error(code);
};

function asRecord(value: unknown, code: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(code);
  return value as Record<string, unknown>;
}

function nonEmptyString(value: unknown, code: string): string {
  if (typeof value !== "string" || !value.trim()) fail(code);
  return value as string;
}

function asArray(value: unknown, code: string): unknown[] {
  if (!Array.isArray(value)) fail(code);
  return value as unknown[];
}

/** Returns the exact-to-whole-portion mapping for a recipe, and the per-ingredient requirement map. */
function recipeRequirements(
  recipe: PrototypeRecipe,
  catalogue: PrototypeCatalogue,
): { requirements: Record<string, number>; roundings: PortionRounding[] } {
  const ingredientById = new Map(catalogue.ingredients.map((item) => [item.id, item]));
  const lines: Array<{ ingredientId: string; quantityGrams: number }> = [
    ...recipe.broth.sourceItems,
    ...recipe.seasonings,
    recipe.noodles,
    ...recipe.slots.filter((slot): slot is NonNullable<typeof slot> => slot !== null),
  ];

  const exact: Record<string, number> = {};
  const required: Record<string, number> = {};
  for (const line of lines) {
    const item = ingredientById.get(line.ingredientId);
    if (!item) fail(`missing_ingredient:${line.ingredientId}`);
    const portions = line.quantityGrams / item!.referenceQuantityGrams;
    exact[line.ingredientId] = (exact[line.ingredientId] ?? 0) + portions;
    required[line.ingredientId] = (required[line.ingredientId] ?? 0) + Math.ceil(portions);
  }

  const roundings: PortionRounding[] = Object.keys(required)
    .sort()
    .map((ingredientId) => ({
      recipeId: recipe.id,
      ingredientId,
      exactPortions: exact[ingredientId]!,
      requiredPortions: required[ingredientId]!,
    }));
  return { requirements: required, roundings };
}

function evaluateOrFail(recipe: PrototypeRecipe, catalogue: PrototypeCatalogue, rules: PrototypeRules): EvaluationResult {
  try {
    return evaluateRecipe(recipe, catalogue, rules);
  } catch (error) {
    throw new Error(`recipe_evaluation_failed:${recipe.id}:${error instanceof Error ? error.message : "unknown"}`);
  }
}

function validateArchetypes(value: unknown, code: string): CustomerArchetype[] {
  const seen = new Set<string>();
  return asArray(value, code).map((entry) => {
    const item = asRecord(entry, code);
    const id = nonEmptyString(item.id, code);
    if (seen.has(id)) fail(`duplicate_archetype:${id}`);
    seen.add(id);
    const nameKey = nonEmptyString(item.nameKey, code);
    const sensitivity = item.priceSensitivity;
    if (typeof sensitivity !== "number" || !Number.isFinite(sensitivity) || sensitivity < 0) fail(`invalid_price_sensitivity:${id}`);
    const weightsRecord = asRecord(item.weights ?? {}, code);
    const weights: CustomerArchetype["weights"] = {};
    for (const [axis, weight] of Object.entries(weightsRecord)) {
      if (!(SCORE_AXES as readonly string[]).includes(axis)) fail(`unknown_archetype_axis:${id}:${axis}`);
      if (typeof weight !== "number" || !Number.isFinite(weight) || weight < 0) fail(`invalid_archetype_weight:${id}:${axis}`);
      weights[axis as ScoreAxis] = weight as number;
    }
    const regionPreferences = item.regionPreferences === undefined ? [] : asArray(item.regionPreferences, code).map((region) => nonEmptyString(region, code));
    return { id, nameKey, weights, priceSensitivity: sensitivity as number, regionPreferences };
  });
}

/**
 * Builds ShopSimulation inputs from loaded data. Throws an Error whose message is a
 * stable error code (e.g. "unknown_recipe:<id>") on missing or invalid data.
 */
export function buildShopBootstrap(source: ShopBootstrapSource): ShopBootstrap {
  const rules = asRecord(source.rules, "invalid_prototype_rules") as unknown as PrototypeRules;
  const rulesVersion = nonEmptyString(rules.rulesVersion, "invalid_prototype_rules");

  const catalogue = createPrototypeCatalog(source.ingredients, source.techniques);
  const ingredientsDoc = asRecord(source.ingredients, "invalid_ingredient_catalog");
  const techniquesDoc = asRecord(source.techniques, "invalid_technique_catalog");
  const recipesDoc = asRecord(source.recipes, "invalid_recipe_catalog");
  if (ingredientsDoc.rulesVersion !== rulesVersion || techniquesDoc.rulesVersion !== rulesVersion || recipesDoc.rulesVersion !== rulesVersion) {
    fail("rules_version_mismatch");
  }
  if (recipesDoc.schemaVersion !== 1) fail("invalid_recipe_catalog");
  const recipes = asArray(recipesDoc.recipes, "invalid_recipe_catalog").map((entry) => asRecord(entry, "invalid_recipe") as unknown as PrototypeRecipe);
  if (recipes.length === 0) fail("empty_recipe_catalog");

  const recipeById = new Map<string, PrototypeRecipe>();
  for (const recipe of recipes) {
    const id = nonEmptyString(recipe.id, "invalid_recipe_id");
    if (recipeById.has(id)) fail(`duplicate_recipe:${id}`);
    recipeById.set(id, recipe);
  }

  const selected = source.recipeIds
    ? source.recipeIds.map((id) => recipeById.get(id) ?? fail(`unknown_recipe:${id}`))
    : [...recipes];
  if (new Set(selected.map((recipe) => recipe.id)).size !== selected.length) fail("duplicate_menu_recipe");

  const ingredientUnitCosts: Record<string, number> = {};
  for (const item of catalogue.ingredients) ingredientUnitCosts[item.id] = item.costCoinsPerReference;

  const portionRoundings: PortionRounding[] = [];
  const menu: MenuItem[] = selected.map((recipe) => {
    const evaluation = evaluateOrFail(recipe, catalogue, rules);
    const { requirements, roundings } = recipeRequirements(recipe, catalogue);
    portionRoundings.push(...roundings);
    for (const ingredientId of Object.keys(requirements)) {
      if (!(ingredientId in ingredientUnitCosts)) fail(`missing_unit_cost:${ingredientId}`);
    }
    const score = toTasteScore(evaluation);
    const cost = dishCost({ recipeId: recipe.id, price: 0, score, requirements }, ingredientUnitCosts);
    return {
      recipeId: recipe.id,
      // fair_price_top_menu (balance/recipe-pool.ts toMenuItem): price follows taste, never below cost + 1.
      price: Math.max(cost + 1, Math.round(score.total)),
      score,
      requirements,
    };
  });
  menu.sort((a, b) => (a.recipeId < b.recipeId ? -1 : a.recipeId > b.recipeId ? 1 : 0));

  const config = asRecord(source.simulationConfig, "invalid_simulation_config");
  const archetypes = validateArchetypes(config.archetypes, "invalid_archetype");
  if (archetypes.length === 0) fail("empty_archetypes");
  const archetypeProvenance = nonEmptyString(config.status, "invalid_simulation_config");

  return {
    provenance: "draft",
    rulesVersion,
    sources: {
      menuScores: "computed",
      menuPrices: "draft",
      menuRequirements: "data_fixture_rounded_to_whole_portions",
      unitCosts: "prototype_balancing_only",
      archetypes: archetypeProvenance,
      customerRules: source.customerRules ? "caller_override" : "code_default",
      pricing: source.pricing ? "caller_override" : "code_default",
    },
    menu,
    archetypes,
    ingredientUnitCosts,
    customerRules: source.customerRules ?? DEFAULT_CUSTOMER_RULES,
    pricing: source.pricing ?? DEFAULT_PRICING_RULES,
    portionRoundings,
  };
}

/** Convenience: bootstrap plus a ShopSimulation built from it. */
export function createShopSimulation(source: ShopBootstrapSource): { simulation: ShopSimulation; bootstrap: ShopBootstrap } {
  const bootstrap = buildShopBootstrap(source);
  const simulation = new ShopSimulation({
    menu: bootstrap.menu,
    archetypes: bootstrap.archetypes,
    ingredientUnitCosts: bootstrap.ingredientUnitCosts,
    customerRules: bootstrap.customerRules,
    pricing: bootstrap.pricing,
  });
  return { simulation, bootstrap };
}
