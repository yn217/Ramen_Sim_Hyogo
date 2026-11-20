import type { PrototypeCatalogue, PrototypeIngredient } from "./index.js";

/** Narrative-facing identity kept separate from balance-ready cooking data. */
export interface IngredientIdentitySeed {
  id: string;
  nameKey: string;
  nameJa: string;
  nameEn: string;
  visualAssetId: string;
}

export type IngredientAvailability =
  | { status: "ready"; identity: IngredientIdentitySeed; ingredient: PrototypeIngredient }
  | { status: "data_pending"; identity: IngredientIdentitySeed; ingredient: null };

/**
 * Joins the narrative identity list with the playable catalogue without inventing
 * category, quantity, price, flavor, or technique data for incomplete entries.
 * Entries present only in the playable catalogue are still discoverable using
 * their ID as a localization key until a narrative identity is authored.
 */
export function listIngredientAvailability(
  catalogue: PrototypeCatalogue,
  seeds: readonly IngredientIdentitySeed[],
): IngredientAvailability[] {
  const catalogueById = new Map(catalogue.ingredients.map((ingredient) => [ingredient.id, ingredient]));
  if (catalogueById.size !== catalogue.ingredients.length) throw new Error("duplicate_ingredient_catalog_id");

  const seedIds = new Set<string>();
  const result = seeds.map((seed): IngredientAvailability => {
    if (!seed.id.trim() || !seed.nameKey.trim() || !seed.nameJa.trim() || !seed.nameEn.trim() || !seed.visualAssetId.trim()) {
      throw new Error("invalid_ingredient_identity_seed");
    }
    if (seedIds.has(seed.id)) throw new Error(`duplicate_ingredient_identity:${seed.id}`);
    seedIds.add(seed.id);
    const ingredient = catalogueById.get(seed.id);
    return ingredient
      ? { status: "ready", identity: { ...seed }, ingredient }
      : { status: "data_pending", identity: { ...seed }, ingredient: null };
  });

  for (const ingredient of catalogue.ingredients) {
    if (seedIds.has(ingredient.id)) continue;
    const identity: IngredientIdentitySeed = {
      id: ingredient.id,
      nameKey: ingredient.id,
      nameJa: ingredient.id,
      nameEn: ingredient.id,
      visualAssetId: ingredient.visualAssetId,
    };
    result.push({ status: "ready", identity, ingredient });
  }

  return result;
}
