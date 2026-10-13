import type { PrototypeCatalogue, PrototypeRecipe } from "../cooking/prototype/index.js";

export type MassInventory = Record<string, number>;
export interface PrototypeInventoryState {
  quantitiesGrams: MassInventory;
  appliedTransactions: Record<string, PrototypeTastingTransaction>;
}
export interface PrototypeTastingTransaction {
  kind: "prototype-tasting";
  recipeFingerprint: string;
  requirements: MassInventory;
}
export interface PrototypeTastingPreview {
  recipeFingerprint: string;
  requirements: MassInventory;
  sufficient: boolean;
  missing: MassInventory;
}

export const createPrototypeInventory = (quantitiesGrams: MassInventory = {}): PrototypeInventoryState => ({
  quantitiesGrams: { ...quantitiesGrams },
  appliedTransactions: {},
});

const fingerprint = (recipe: PrototypeRecipe): string => JSON.stringify(recipe);

function requirementsOf(recipe: PrototypeRecipe, catalogue?: PrototypeCatalogue): MassInventory {
  if (recipe.slots.length !== 12) throw new Error("topping_slots_must_be_exactly_12");
  const required: MassInventory = {};
  const add = (ingredientId: string, quantityGrams: number) => {
    if (catalogue && !catalogue.ingredients.some(item => item.id === ingredientId)) throw new Error(`unknown_ingredient:${ingredientId}`);
    if (!Number.isFinite(quantityGrams) || quantityGrams <= 0) throw new Error("invalid_quantity");
    required[ingredientId] = (required[ingredientId] ?? 0) + quantityGrams;
  };
  recipe.broth.sourceItems.forEach(line => add(line.ingredientId, line.quantityGrams));
  add(recipe.noodles.ingredientId, recipe.noodles.quantityGrams);
  recipe.seasonings.forEach(line => add(line.ingredientId, line.quantityGrams));
  recipe.slots.forEach(slot => { if (slot) add(slot.ingredientId, slot.quantityGrams); });
  return required;
}

export function previewPrototypeTasting(state: PrototypeInventoryState, recipe: PrototypeRecipe, catalogue?: PrototypeCatalogue, unlimited = false): PrototypeTastingPreview {
  const requirements = requirementsOf(recipe, catalogue);
  const missing: MassInventory = {};
  if (!unlimited) {
    for (const [id, grams] of Object.entries(requirements)) {
      const deficit = grams - (state.quantitiesGrams[id] ?? 0);
      if (deficit > 0) missing[id] = deficit;
    }
  }
  return { recipeFingerprint: fingerprint(recipe), requirements, sufficient: Object.keys(missing).length === 0, missing };
}

export function confirmPrototypeTasting(state: PrototypeInventoryState, transactionId: string, recipe: PrototypeRecipe, catalogue?: PrototypeCatalogue, unlimited = false): PrototypeInventoryState {
  const recipeFingerprint = fingerprint(recipe);
  const previous = Object.hasOwn(state.appliedTransactions, transactionId) ? state.appliedTransactions[transactionId] : undefined;
  if (previous) {
    if (previous.kind !== "prototype-tasting" || previous.recipeFingerprint !== recipeFingerprint) throw new Error("transaction_mismatch");
    return state;
  }
  const preview = previewPrototypeTasting(state, recipe, catalogue, unlimited);
  if (!preview.sufficient) throw new Error(`insufficient_inventory:${Object.keys(preview.missing)[0]}`);
  const next: PrototypeInventoryState = { quantitiesGrams: { ...state.quantitiesGrams }, appliedTransactions: { ...state.appliedTransactions } };
  if (!unlimited) {
    for (const [id, grams] of Object.entries(preview.requirements)) next.quantitiesGrams[id] = (next.quantitiesGrams[id] ?? 0) - grams;
  }
  next.appliedTransactions = {
    ...next.appliedTransactions,
    [transactionId]: { kind: "prototype-tasting", recipeFingerprint, requirements: { ...preview.requirements } },
  };
  return next;
}
