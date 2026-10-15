import type { PrototypeCatalogue, PrototypeIngredient } from "../cooking/prototype/index.js";

export interface NamedIngredientSeed {
  id: string;
  nameKey: string;
  visualAssetId: string;
}

export type PrototypeIngredientAvailability =
  | {
      id: string;
      nameKey: string | null;
      visualAssetId: string;
      status: "prototype_playable";
      category: string;
      ingredient: PrototypeIngredient;
    }
  | {
      id: string;
      nameKey: string | null;
      visualAssetId: string;
      status: "cooking_data_pending";
      category: null;
      ingredient: null;
    };

/**
 * Combines narrative name/image seeds with the validated prototype cooking catalog.
 * Missing cooking values remain pending; this index never manufactures balance data.
 */
export function buildPrototypeIngredientAvailabilityIndex(
  catalogue: PrototypeCatalogue,
  seeds: readonly NamedIngredientSeed[],
): PrototypeIngredientAvailability[] {
  if (!catalogue || !Array.isArray(catalogue.ingredients) || !Array.isArray(seeds)) {
    throw new TypeError("invalid_ingredient_availability_source");
  }

  const playableById = new Map<string, PrototypeIngredient>();
  for (const ingredient of catalogue.ingredients) {
    if (!ingredient || typeof ingredient.id !== "string" || !ingredient.id.trim() ||
        typeof ingredient.category !== "string" || !ingredient.category.trim() ||
        typeof ingredient.visualAssetId !== "string" || !ingredient.visualAssetId.trim() ||
        playableById.has(ingredient.id)) {
      throw new Error("invalid_prototype_ingredient_index_entry");
    }
    playableById.set(ingredient.id, ingredient);
  }

  const seenSeeds = new Set<string>();
  const result = seeds.map((seed): PrototypeIngredientAvailability => {
    if (!seed || typeof seed.id !== "string" || !seed.id.trim() ||
        typeof seed.nameKey !== "string" || !seed.nameKey.trim() ||
        typeof seed.visualAssetId !== "string" || !seed.visualAssetId.trim()) {
      throw new Error("invalid_named_ingredient_seed");
    }
    if (seenSeeds.has(seed.id)) throw new Error(`duplicate_named_ingredient_seed:${seed.id}`);
    seenSeeds.add(seed.id);

    const ingredient = playableById.get(seed.id);
    if (ingredient && ingredient.visualAssetId !== seed.visualAssetId) {
      throw new Error(`ingredient_seed_asset_mismatch:${seed.id}`);
    }
    return ingredient
      ? {
          id: seed.id,
          nameKey: seed.nameKey,
          visualAssetId: seed.visualAssetId,
          status: "prototype_playable",
          category: ingredient.category,
          ingredient: structuredClone(ingredient),
        }
      : {
          id: seed.id,
          nameKey: seed.nameKey,
          visualAssetId: seed.visualAssetId,
          status: "cooking_data_pending",
          category: null,
          ingredient: null,
        };
  });

  // Catalog additions without narrative names still remain discoverable to callers.
  for (const ingredient of catalogue.ingredients) {
    if (seenSeeds.has(ingredient.id)) continue;
    result.push({
      id: ingredient.id,
      nameKey: null,
      visualAssetId: ingredient.visualAssetId,
      status: "prototype_playable",
      category: ingredient.category,
      ingredient: structuredClone(ingredient),
    });
  }
  return result;
}
