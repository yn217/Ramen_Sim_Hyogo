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
  quantitiesGrams: validatedMassInventory(quantitiesGrams),
  appliedTransactions: {},
});

const fingerprint = (recipe: PrototypeRecipe): string => JSON.stringify(recipe);
const ownQuantity = (quantities: MassInventory, ingredientId: string): number =>
  Object.hasOwn(quantities, ingredientId) ? quantities[ingredientId]! : 0;

function validatedMassInventory(quantities: MassInventory): MassInventory {
  if (!quantities || typeof quantities !== "object" || Array.isArray(quantities)) throw new Error("invalid_inventory_quantity");
  for (const quantity of Object.values(quantities)) {
    if (!Number.isFinite(quantity) || quantity < 0) throw new Error("invalid_inventory_quantity");
  }
  return { ...quantities };
}

function requirementsOf(recipe: PrototypeRecipe, catalogue?: PrototypeCatalogue): MassInventory {
  if (recipe.slots.length !== 12) throw new Error("topping_slots_must_be_exactly_12");
  let required: MassInventory = {};
  const add = (ingredientId: string, quantityGrams: number) => {
    if (catalogue && !catalogue.ingredients.some(item => item.id === ingredientId)) throw new Error(`unknown_ingredient:${ingredientId}`);
    if (!Number.isFinite(quantityGrams) || quantityGrams <= 0) throw new Error("invalid_quantity");
    required = { ...required, [ingredientId]: ownQuantity(required, ingredientId) + quantityGrams };
  };
  recipe.broth.sourceItems.forEach(line => add(line.ingredientId, line.quantityGrams));
  add(recipe.noodles.ingredientId, recipe.noodles.quantityGrams);
  recipe.seasonings.forEach(line => add(line.ingredientId, line.quantityGrams));
  recipe.slots.forEach(slot => { if (slot) add(slot.ingredientId, slot.quantityGrams); });
  return required;
}

export function previewPrototypeTasting(state: PrototypeInventoryState, recipe: PrototypeRecipe, catalogue?: PrototypeCatalogue, unlimited = false): PrototypeTastingPreview {
  validatedMassInventory(state.quantitiesGrams);
  const requirements = requirementsOf(recipe, catalogue);
  let missing: MassInventory = {};
  if (!unlimited) {
    for (const [id, grams] of Object.entries(requirements)) {
      const deficit = grams - ownQuantity(state.quantitiesGrams, id);
      if (deficit > 0) missing = { ...missing, [id]: deficit };
    }
  }
  return { recipeFingerprint: fingerprint(recipe), requirements, sufficient: Object.keys(missing).length === 0, missing };
}

export function confirmPrototypeTasting(state: PrototypeInventoryState, transactionId: string, recipe: PrototypeRecipe, catalogue?: PrototypeCatalogue, unlimited = false): PrototypeInventoryState {
  if (typeof transactionId !== "string" || !transactionId.trim()) throw new Error("transaction_id_required");
  validatedMassInventory(state.quantitiesGrams);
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
    for (const [id, grams] of Object.entries(preview.requirements)) {
      next.quantitiesGrams = { ...next.quantitiesGrams, [id]: ownQuantity(next.quantitiesGrams, id) - grams };
    }
  }
  next.appliedTransactions = {
    ...next.appliedTransactions,
    [transactionId]: { kind: "prototype-tasting", recipeFingerprint, requirements: { ...preview.requirements } },
  };
  return next;
}
