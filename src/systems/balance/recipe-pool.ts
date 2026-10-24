/**
 * BALSIM01 recipe pool: deterministic generation of legal prototype recipes,
 * scored by the existing prototype evaluator (cooking/prototype evaluateRecipe).
 *
 * Interpretation notes:
 * - Every generated line quantity is an integer multiple of the ingredient's
 *   referenceQuantityGrams, so ShopSimulation stock units (one reference
 *   portion) match the evaluator's per-line cost exactly.
 * - The flavor scale (0..100 per axis) is mapped to the customer scale used by
 *   CUSTOMER01 (raw values around 0..10) by dividing by 10. The texture axis
 *   comes from the evaluator's texture score, also divided by 10.
 * - All prototype ingredients and techniques are treated as unlocked. Unlock
 *   gating belongs to progression, not to the score.
 */
import {
  evaluateRecipe,
  type EvaluationResult,
  type PrototypeCatalogue,
  type PrototypeIngredient,
  type PrototypeRecipe,
  type PrototypeRules,
  type RecipeSlot,
  type TechniqueRule,
} from "../cooking/prototype/index.js";
import type { TasteScore } from "../cooking/domain.js";
import type { MenuItem } from "../economy/customer-service.js";

export interface PoolEntry {
  recipe: PrototypeRecipe;
  evaluation: EvaluationResult;
  /** ingredientId -> whole reference portions per served dish. Null when the recipe uses fractional portions (scoring-only). */
  requirements: Record<string, number> | null;
  /** Ingredient cost of one dish in coins, as computed by the evaluator. */
  dishCost: number;
  /** Sum of topping portions, used for bulk-dominance diagnostics. */
  toppingPortions: number;
}

type Rng = () => number;

/** The checked-in simulation uses 200 candidates; cap public requests at 5x that size. */
export const MAX_RECIPE_POOL_SIZE = 1_000;

const pick = <T>(items: readonly T[], rng: Rng): T => {
  if (items.length === 0) throw new Error("empty_pick_source");
  return items[Math.floor(rng() * items.length)]!;
};

const lookupById = (catalogue: PrototypeCatalogue): Map<string, PrototypeIngredient> =>
  new Map(catalogue.ingredients.map((item) => [item.id, item]));

const idsByCategory = (catalogue: PrototypeCatalogue, category: string): string[] =>
  catalogue.ingredients
    .filter((item) => item.category === category)
    .map((item) => item.id)
    .sort();

function techniquesFor(catalogue: PrototypeCatalogue, ingredientId: string): TechniqueRule[] {
  return catalogue.techniques
    .filter((technique) => technique.allowedIngredientIds.includes(ingredientId))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Optionally chooses one compatible technique. Consumes RNG in a fixed order. */
function maybeTechnique(catalogue: PrototypeCatalogue, ingredientId: string, rng: Rng): TechniqueRule | undefined {
  const useTechnique = rng() < 0.5;
  const options = techniquesFor(catalogue, ingredientId);
  if (!useTechnique || options.length === 0) return undefined;
  return pick(options, rng);
}

function buildRecipe(index: number, catalogue: PrototypeCatalogue, rng: Rng, portionGrid: readonly number[]): PrototypeRecipe {
  const lookup = lookupById(catalogue);
  const referenceOf = (ingredientId: string): number => {
    const item = lookup.get(ingredientId);
    if (!item) throw new Error(`unknown_ingredient:${ingredientId}`);
    return item.referenceQuantityGrams;
  };

  const brothId = pick(idsByCategory(catalogue, "broth_source"), rng);
  const brothTechnique = maybeTechnique(catalogue, brothId, rng);
  const brothPortions = pick(portionGrid, rng);
  const noodleId = pick(idsByCategory(catalogue, "noodle"), rng);

  const seasonings: PrototypeRecipe["seasonings"] = [];
  if (rng() < 0.5) {
    const seasoningId = pick(idsByCategory(catalogue, "seasoning"), rng);
    const seasoningTechnique = maybeTechnique(catalogue, seasoningId, rng);
    seasonings.push({
      ingredientId: seasoningId,
      quantityGrams: pick(portionGrid, rng) * referenceOf(seasoningId),
      techniqueId: seasoningTechnique?.id ?? "",
    });
  }

  const toppingIds = idsByCategory(catalogue, "topping");
  const slotCount = Math.floor(rng() * 13);
  const order = Array.from({ length: 12 }, (_, slot) => slot);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const occupied = new Set(order.slice(0, slotCount));

  const slots: Array<RecipeSlot | null> = Array.from({ length: 12 }, (_, slot) => {
    if (!occupied.has(slot)) return null;
    const toppingId = pick(toppingIds, rng);
    const portions = pick(portionGrid, rng);
    const technique = maybeTechnique(catalogue, toppingId, rng);
    return {
      slotId: slot,
      ingredientId: toppingId,
      quantityGrams: referenceOf(toppingId) * portions,
      portion: portions,
      techniqueId: technique?.id ?? null,
      variantState: technique?.resultState ?? "raw",
      visualAssetId: null,
      placement: { x: ((slot % 4) + 0.5) / 4, y: (Math.floor(slot / 4) + 0.5) / 3, rotationDeg: 0, scale: 1, locked: false },
    };
  });

  return {
    id: `pool.${index}`,
    style: "ramen",
    broth: {
      sourceItems: [{ ingredientId: brothId, quantityGrams: referenceOf(brothId) * brothPortions, techniqueId: brothTechnique?.id ?? "" }],
      volumeMl: 350,
      visualAssetId: "BRO-balsim",
    },
    noodles: { ingredientId: noodleId, quantityGrams: referenceOf(noodleId), visualAssetId: "NDL001" },
    seasonings,
    slots,
    vesselId: "vessel.indigo_bowl",
  };
}

/** Stock requirements in reference portions. Throws if a line is not a whole number of portions. */
export function requirementsOf(recipe: PrototypeRecipe, catalogue: PrototypeCatalogue): Record<string, number> {
  const lookup = lookupById(catalogue);
  const requirements: Record<string, number> = {};
  const lines: Array<{ ingredientId: string; quantityGrams: number }> = [
    ...recipe.broth.sourceItems,
    ...recipe.seasonings,
    recipe.noodles,
    ...recipe.slots.filter((slot): slot is RecipeSlot => slot !== null),
  ];
  for (const line of lines) {
    const item = lookup.get(line.ingredientId);
    if (!item) throw new Error(`unknown_ingredient:${line.ingredientId}`);
    const portions = line.quantityGrams / item.referenceQuantityGrams;
    if (!Number.isSafeInteger(portions) || portions <= 0) throw new Error(`non_whole_portion:${line.ingredientId}`);
    requirements[line.ingredientId] = (requirements[line.ingredientId] ?? 0) + portions;
  }
  return requirements;
}

/**
 * Generates and scores `count` legal recipes deterministically from `rng`.
 * Topping portions are drawn from `portionGrid`. Whole-portion grids also produce
 * stock requirements for the economy; fractional grids are scoring-only.
 */
export function generateRecipePool(
  catalogue: PrototypeCatalogue,
  rules: PrototypeRules,
  count: number,
  rng: Rng,
  portionGrid: readonly number[],
): PoolEntry[] {
  // This is a public generator as well as a simulator helper. Validate before
  // entering the loop so Infinity/fractional counts cannot hang or silently
  // produce a pool whose length differs from the requested count.
  if (!Number.isSafeInteger(count) || count < 0 || count > MAX_RECIPE_POOL_SIZE) throw new Error("invalid_pool_count");
  for (const category of ["broth_source", "noodle", "seasoning", "topping"]) {
    if (idsByCategory(catalogue, category).length === 0) throw new Error(`pool_requires_category:${category}`);
  }
  if (portionGrid.length === 0 || portionGrid.some((portion) => !Number.isFinite(portion) || portion <= 0)) {
    throw new Error("invalid_portion_grid");
  }
  const checkedRng: Rng = () => {
    const value = rng();
    if (!Number.isFinite(value) || value < 0 || value >= 1) throw new Error("invalid_pool_random_value");
    return value;
  };
  const entries: PoolEntry[] = [];
  for (let index = 0; index < count; index++) {
    const recipe = buildRecipe(index, catalogue, checkedRng, portionGrid);
    const evaluation = evaluateRecipe(recipe, catalogue, rules);
    const toppingPortions = recipe.slots.reduce((sum, slot) => sum + (slot ? slot.portion : 0), 0);
    const wholePortions = portionGrid.every((portion) => Number.isSafeInteger(portion));
    entries.push({
      recipe,
      evaluation,
      requirements: wholePortions ? requirementsOf(recipe, catalogue) : null,
      dishCost: evaluation.totalIngredientCostCoins,
      toppingPortions,
    });
  }
  return entries;
}

/** Customer-facing score mapping. Raw flavor values are divided by 10 to match CUSTOMER01's scale. */
export function toTasteScore(evaluation: EvaluationResult): TasteScore {
  return {
    total: evaluation.scores.taste,
    umami: evaluation.flavor.umami / 10,
    salt: evaluation.flavor.salty / 10,
    aroma: evaluation.flavor.aroma / 10,
    texture: evaluation.scores.texture / 10,
    diagnostics: [`${evaluation.topDiagnostic.axis}_${evaluation.topDiagnostic.direction}`],
  };
}

/**
 * Fair-price policy: price equals the taste score (CUSTOMER01 fairPricePerScorePoint = 1),
 * but never below cost plus one coin.
 */
export function toMenuItem(entry: PoolEntry): MenuItem {
  if (!entry.requirements) throw new Error("menu_requires_whole_portions");
  return {
    recipeId: entry.recipe.id,
    price: Math.max(entry.dishCost + 1, Math.round(entry.evaluation.scores.taste)),
    score: toTasteScore(entry.evaluation),
    requirements: { ...entry.requirements },
  };
}
