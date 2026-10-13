import type { PrototypeRecipe, RecipeSlot } from "./index.js";

const GOLDEN_ANGLE = 2.399963229728653;

/** The position a topping gets when it is simply added (same spiral the add button uses): ordinal 0 is the first topping. */
export function defaultSpiralPoint(ordinal: number): { x: number; y: number } {
  const angle = ordinal * GOLDEN_ANGLE;
  return { x: 0.5 + Math.cos(angle) * 0.18, y: 0.5 + Math.sin(angle) * 0.15 };
}

/**
 * "Return plating positions to the initial arrangement" — NOT auto-arrange. It does no scoring or overlap search:
 * a topping goes back to the placement the recipe itself defines for that slot (same ingredient), otherwise to the
 * deterministic add-order spiral. Locked toppings and everything that is not a placement (ingredients, quantities,
 * techniques, soup, noodles, seasonings, vessel) are kept exactly.
 */
export function resetToInitialArrangement(recipe: PrototypeRecipe, base: PrototypeRecipe | undefined): PrototypeRecipe {
  let ordinal = 0;
  const slots = recipe.slots.map((slot): RecipeSlot | null => {
    if (!slot) return null;
    const k = ordinal++;
    if (slot.placement.locked) return slot;
    const original = base?.slots[slot.slotId];
    const home = original && original.ingredientId === slot.ingredientId ? original.placement : undefined;
    const spiral = defaultSpiralPoint(k);
    return { ...slot, placement: { x: home?.x ?? spiral.x, y: home?.y ?? spiral.y, rotationDeg: home?.rotationDeg ?? 0, scale: home?.scale ?? 1, locked: false } };
  });
  return { ...recipe, slots };
}

/** True when a reset would move at least one topping (used to disable the button). */
export function differsFromInitialArrangement(recipe: PrototypeRecipe, base: PrototypeRecipe | undefined): boolean {
  return JSON.stringify(resetToInitialArrangement(recipe, base).slots) !== JSON.stringify(recipe.slots);
}
