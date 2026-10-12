import { validateRecipe, type Recipe } from "../domain.js";

/** Stable domain change identifiers; UI layers translate these IDs into localized labels. */
export function diffRecipes(before: Recipe, after: Recipe): string[] {
  validateRecipe(before);
  validateRecipe(after);

  const changes: string[] = [];
  const components = ["soup", "noodles", "tare", "oil", "vessel"] as const;
  for (const component of components) {
    if (before[component] !== after[component]) changes.push(`component:${component}`);
  }
  for (let slot = 0; slot < 12; slot += 1) {
    if (before.toppings[slot] !== after.toppings[slot]) changes.push(`topping:${slot}`);
  }
  const techniqueSlots = new Set([
    ...Object.keys(before.appliedTechniques),
    ...Object.keys(after.appliedTechniques),
  ]);
  for (const slot of [...techniqueSlots].map(Number).sort((a, b) => a - b)) {
    if (before.appliedTechniques[slot] !== after.appliedTechniques[slot]) changes.push(`technique:${slot}`);
  }
  return changes;
}
