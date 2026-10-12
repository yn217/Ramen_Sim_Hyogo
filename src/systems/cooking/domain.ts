export type IngredientId = string;
export type TechniqueId = string;

export interface Ingredient {
  id: IngredientId;
  price: number;
  flavor: { umami: number; salt: number; aroma: number; texture: number };
  compatibleTechniques: TechniqueId[];
}

export interface Technique {
  id: TechniqueId;
  flavorDelta: Partial<Ingredient["flavor"]>;
}

export interface Recipe {
  soup?: IngredientId;
  noodles?: IngredientId;
  tare?: IngredientId;
  oil?: IngredientId;
  vessel?: string;
  toppings: Array<IngredientId | null>;
  appliedTechniques: Record<number, TechniqueId>;
}

export function validateRecipe(recipe: Recipe): void {
  if (recipe.toppings.length !== 12) throw new Error("topping_slots_must_be_exactly_12");
  for (const slot of Object.keys(recipe.appliedTechniques)) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 0 || index >= 12) throw new Error("technique_slot_out_of_range");
  }
}

export interface TasteScore {
  total: number;
  umami: number;
  salt: number;
  aroma: number;
  texture: number;
  diagnostics: string[];
}

export const emptyRecipe = (): Recipe => ({
  toppings: Array.from({ length: 12 }, () => null),
  appliedTechniques: {},
});

export function addTopping(recipe: Recipe, slot: number, ingredientId: IngredientId): Recipe {
  validateRecipe(recipe);
  if (!Number.isInteger(slot) || slot < 0 || slot >= 12) throw new Error("topping_slot_out_of_range");
  const toppings = [...recipe.toppings];
  toppings[slot] = ingredientId;
  const appliedTechniques = { ...recipe.appliedTechniques };
  delete appliedTechniques[slot];
  return { ...recipe, toppings, appliedTechniques };
}

export function applyTechnique(recipe: Recipe, slot: number, technique: Technique, ingredient: Ingredient): Recipe {
  validateRecipe(recipe);
  if (!Number.isInteger(slot) || slot < 0 || slot >= 12) throw new Error("technique_slot_out_of_range");
  if (recipe.toppings[slot] !== ingredient.id) throw new Error("ingredient_not_in_slot");
  if (!ingredient.compatibleTechniques.includes(technique.id)) throw new Error("technique_not_compatible");
  return { ...recipe, appliedTechniques: { ...recipe.appliedTechniques, [slot]: technique.id } };
}

export function evaluateRecipe(recipe: Recipe, ingredients: Record<string, Ingredient>, techniques: Record<string, Technique>): TasteScore {
  validateRecipe(recipe);
  const totals = { umami: 0, salt: 0, aroma: 0, texture: 0 };
  let count = 0;
  for (let slot = 0; slot < recipe.toppings.length; slot++) {
    const id = recipe.toppings[slot];
    if (!id) continue;
    const ingredient = ingredients[id];
    if (!ingredient) throw new Error(`unknown_ingredient:${id}`);
    const base = ingredient.flavor;
    const techniqueId = recipe.appliedTechniques[slot];
    const delta = techniqueId ? techniques[techniqueId]?.flavorDelta : undefined;
    if (techniqueId && !delta) throw new Error(`unknown_technique:${techniqueId}`);
    totals.umami += base.umami + (delta?.umami ?? 0);
    totals.salt += base.salt + (delta?.salt ?? 0);
    totals.aroma += base.aroma + (delta?.aroma ?? 0);
    totals.texture += base.texture + (delta?.texture ?? 0);
    count++;
  }
  if (count === 0) return { total: 0, ...totals, diagnostics: ["no_toppings"] };
  const ideal = { umami: 7, salt: 4, aroma: 6, texture: 6 };
  const diagnostics = Object.entries(ideal).filter(([key, target]) => Math.abs(totals[key as keyof typeof totals] - target) > 3).map(([key]) => `improve_${key}`);
  const total = Math.max(0, Math.round(100 - Object.entries(ideal).reduce((sum, [key, target]) => sum + Math.abs(totals[key as keyof typeof totals] - target) * 3, 0)));
  return { total, ...totals, diagnostics };
}
