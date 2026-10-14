import type { PrototypeRecipe } from "../../systems/cooking/prototype/index.js";

/**
 * Seasonings are used by COUNT in the UI ("ひとふり" 0..3), never by grams. The cooking rules still store grams, so one count is
 * `SEASONING_UNIT_GRAMS` (the catalogue reference quantity of the seasonings, 1 g) and the rules' 5 g cap is never reached
 * by `SEASONING_MAX_COUNT` counts. This is a pure display/command adapter; it changes no cooking rule.
 */
export const SEASONING_UNIT_GRAMS = 1;
export const SEASONING_MAX_COUNT = 3;

export type SeasoningCountPlan =
  | { kind: "none" }
  | { kind: "add"; quantityGrams: number }
  | { kind: "set"; index: number; quantityGrams: number }
  | { kind: "remove"; index: number };

/** Total count of one seasoning across its recipe lines (a recipe-authored 0.9 g shows as 1). */
export function seasoningCount(recipe: Pick<PrototypeRecipe, "seasonings">, ingredientId: string): number {
  const grams = recipe.seasonings.filter((line) => line.ingredientId === ingredientId).reduce((total, line) => total + line.quantityGrams, 0);
  return Math.min(SEASONING_MAX_COUNT, Math.round(grams / SEASONING_UNIT_GRAMS));
}

/** The one session command that makes `ingredientId` show `count`; re-selecting the shown count changes nothing. */
export function planSeasoningCount(recipe: Pick<PrototypeRecipe, "seasonings">, ingredientId: string, count: number): SeasoningCountPlan {
  if (!Number.isInteger(count) || count < 0 || count > SEASONING_MAX_COUNT) return { kind: "none" };
  const index = recipe.seasonings.findIndex((line) => line.ingredientId === ingredientId);
  if (count === seasoningCount(recipe, ingredientId)) return { kind: "none" };
  if (count === 0) return index < 0 ? { kind: "none" } : { kind: "remove", index };
  const quantityGrams = count * SEASONING_UNIT_GRAMS;
  return index < 0 ? { kind: "add", quantityGrams } : { kind: "set", index, quantityGrams };
}
