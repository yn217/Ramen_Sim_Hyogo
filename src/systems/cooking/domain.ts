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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateRecipe(recipe: Recipe): void {
  if (!recipe || !Array.isArray(recipe.toppings) || recipe.toppings.length !== 12) throw new Error("topping_slots_must_be_exactly_12");
  for (let index = 0; index < 12; index++) {
    const topping = recipe.toppings[index];
    if (!(index in recipe.toppings) || (topping !== null && (typeof topping !== "string" || topping.length === 0))) {
      throw new Error(`invalid_ingredient_reference:${index}`);
    }
  }
  if (!isRecord(recipe.appliedTechniques)) throw new Error("invalid_applied_techniques");
  for (const [slot, techniqueId] of Object.entries(recipe.appliedTechniques)) {
    if (!/^(0|[1-9]\d*)$/.test(slot)) throw new Error("technique_slot_invalid");
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 0 || index >= 12) throw new Error("technique_slot_out_of_range");
    if (typeof techniqueId !== "string" || techniqueId.length === 0) throw new Error(`invalid_technique_reference:${slot}`);
    if (recipe.toppings[index] === null) throw new Error(`technique_without_topping:${slot}`);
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
  if (!technique || typeof technique.id !== "string" || technique.id.length === 0) throw new Error("invalid_technique_reference");
  if (!ingredient || typeof ingredient.id !== "string" || ingredient.id.length === 0) throw new Error("invalid_ingredient_reference");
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
    if (ingredient.id !== id) throw new Error(`ingredient_reference_mismatch:${id}`);
    const base = ingredient.flavor;
    const techniqueId = recipe.appliedTechniques[slot];
    const technique = techniqueId ? techniques[techniqueId] : undefined;
    if (techniqueId) {
      if (!technique) throw new Error(`unknown_technique:${techniqueId}`);
      if (technique.id !== techniqueId) throw new Error(`technique_reference_mismatch:${techniqueId}`);
      if (!ingredient.compatibleTechniques.includes(techniqueId)) throw new Error(`technique_not_compatible:${techniqueId}:${id}`);
    }
    const delta = technique?.flavorDelta;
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
