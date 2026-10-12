import type { PrototypeCatalogue, PrototypeRecipe } from "../../systems/cooking/prototype/index.js";

/**
 * Provisional story stock rule (kept in one place so it can be replaced by real leftover tracking later):
 *   1 story inventory piece = 1 pack of an ingredient; a pack weighs the catalogue's `referenceQuantityGrams`.
 *   The grams a recipe needs are summed per ingredient across every place it is used, then rounded UP to whole packs.
 *   The unused part of a pack is NOT carried over.
 */
export const STORY_PACK_RULE_ID = "story-pack-v0-no-carry-over";

export type PackCount = Record<string, number>;

/** Total grams of each ingredient the recipe uses (broth sources, noodles, seasonings, toppings together). */
export function recipeGramsByIngredient(recipe: PrototypeRecipe): Record<string, number> {
  const grams: Record<string, number> = {};
  const add = (ingredientId: string, quantity: number) => { grams[ingredientId] = (grams[ingredientId] ?? 0) + quantity; };
  for (const source of recipe.broth.sourceItems) add(source.ingredientId, source.quantityGrams);
  add(recipe.noodles.ingredientId, recipe.noodles.quantityGrams);
  for (const line of recipe.seasonings) add(line.ingredientId, line.quantityGrams);
  for (const slot of recipe.slots) if (slot) add(slot.ingredientId, slot.quantityGrams);
  return grams;
}

/** Whole packs needed per ingredient. Throws `unknown_ingredient:<id>` when the numeric catalogue has no entry. */
export function packsRequired(recipe: PrototypeRecipe, catalogue: PrototypeCatalogue): PackCount {
  const packs: PackCount = {};
  for (const [ingredientId, grams] of Object.entries(recipeGramsByIngredient(recipe))) {
    const item = catalogue.ingredients.find((candidate) => candidate.id === ingredientId);
    if (!item || !(item.referenceQuantityGrams > 0)) throw new Error(`unknown_ingredient:${ingredientId}`);
    if (grams > 0) packs[ingredientId] = Math.ceil(grams / item.referenceQuantityGrams - 1e-9);
  }
  return packs;
}

/** Packs still missing (empty object = enough stock). */
export function missingPacks(stock: Readonly<PackCount>, required: Readonly<PackCount>): PackCount {
  const missing: PackCount = {};
  for (const [ingredientId, need] of Object.entries(required)) {
    const short = need - (stock[ingredientId] ?? 0);
    if (short > 0) missing[ingredientId] = short;
  }
  return missing;
}
