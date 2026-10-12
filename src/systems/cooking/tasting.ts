import { evaluateRecipe, type Ingredient, type Recipe, type Technique, type TasteScore } from "./domain.js";

export interface TastingResult { transactionId: string; recipeFingerprint: string; score: TasteScore; consumed: boolean; }

const fingerprint = (recipe: Recipe): string => JSON.stringify(recipe);

export function confirmTasting(
  recipe: Recipe,
  transactionId: string,
  ingredients: Record<string, Ingredient>,
  techniques: Record<string, Technique>,
  appliedTransactions: ReadonlyMap<string, TastingResult>,
): TastingResult {
  const recipeFingerprint = fingerprint(recipe);
  const previous = appliedTransactions.get(transactionId);
  if (previous) {
    if (previous.recipeFingerprint !== recipeFingerprint) throw new Error("transaction_recipe_mismatch");
    return { ...previous, consumed: false };
  }
  return { transactionId, recipeFingerprint, score: evaluateRecipe(recipe, ingredients, techniques), consumed: true };
}
