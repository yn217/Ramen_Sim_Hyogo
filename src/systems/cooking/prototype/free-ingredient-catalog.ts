import type { PrototypeCatalogue, PrototypeIngredient } from "./index.js";

export interface IngredientSeed {
  readonly id: string;
  readonly nameKey: string;
  readonly nameJa: string;
  readonly nameEn: string;
  readonly visualAssetId: string;
}

export type FreeIngredientCatalogItem =
  | (IngredientSeed & {
      /** Only `usable` entries have the numeric cooking data required by COOK. */
      readonly availability: "usable";
      readonly category: string;
      readonly cookingData: PrototypeIngredient;
      readonly availabilityReasonKey?: never;
    })
  | (IngredientSeed & {
      readonly availability: "cooking_data_pending";
      readonly category: null;
      readonly cookingData: null;
      /** Localized explanation for why the named item cannot enter the evaluator yet. */
      readonly availabilityReasonKey: "proto.palette.pending.cooking_data_missing";
    });

/**
 * Joins all named ingredient seeds with the playable cooking master without inventing missing balance data.
 * Pending entries remain discoverable by the Free UI but are not inserted into the evaluator catalogue.
 */
export function buildFreeIngredientCatalog(
  seeds: readonly IngredientSeed[],
  cookingCatalog: PrototypeCatalogue,
): FreeIngredientCatalogItem[] {
  const seedIds = new Set<string>();
  for (const seed of seeds) {
    if (!seed.id.trim() || !seed.nameKey.trim() || !seed.nameJa.trim() || !seed.nameEn.trim() || !seed.visualAssetId.trim() || seedIds.has(seed.id)) {
      throw new Error(`invalid_or_duplicate_ingredient_seed:${seed.id}`);
    }
    seedIds.add(seed.id);
  }

  const cookingById = new Map(cookingCatalog.ingredients.map((ingredient) => [ingredient.id, ingredient]));
  if (cookingById.size !== cookingCatalog.ingredients.length) throw new Error("duplicate_cooking_ingredient_id");

  const result: FreeIngredientCatalogItem[] = seeds.map((seed) => {
    const cookingData = cookingById.get(seed.id);
    if (!cookingData) {
      return {
        ...seed,
        availability: "cooking_data_pending",
        availabilityReasonKey: "proto.palette.pending.cooking_data_missing",
        category: null,
        cookingData: null,
      };
    }
    return {
      ...seed,
      availability: "usable",
      category: cookingData.category,
      visualAssetId: cookingData.visualAssetId,
      cookingData: structuredClone(cookingData),
    };
  });

  // A master entry must reach the Free palette even before its narrative label seed exists.
  // Keep it cookable from its authored definition and use its stable ID as the temporary label.
  for (const ingredient of cookingCatalog.ingredients) {
    if (seedIds.has(ingredient.id)) continue;
    result.push({
      id: ingredient.id,
      nameKey: ingredient.id,
      nameJa: ingredient.id,
      nameEn: ingredient.id,
      visualAssetId: ingredient.visualAssetId,
      availability: "usable",
      category: ingredient.category,
      cookingData: structuredClone(ingredient),
    });
  }
  return result;
}
