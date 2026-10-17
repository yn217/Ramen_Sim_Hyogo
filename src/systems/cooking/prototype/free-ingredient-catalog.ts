import type { PrototypeCatalogue, PrototypeIngredient } from "./index.js";

export interface IngredientSeed {
  readonly id: string;
  readonly nameKey: string;
  readonly nameJa: string;
  readonly nameEn: string;
  readonly visualAssetId: string;
}

export interface FreeIngredientCatalogItem extends IngredientSeed {
  /** Only `usable` entries have the numeric cooking data required by COOK. */
  readonly availability: "usable" | "cooking_data_pending";
  readonly category: string | null;
  readonly cookingData: PrototypeIngredient | null;
}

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
    const cookingData = cookingById.get(seed.id) ?? null;
    return {
      ...seed,
      availability: cookingData ? "usable" : "cooking_data_pending",
      category: cookingData?.category ?? null,
      visualAssetId: cookingData?.visualAssetId ?? seed.visualAssetId,
      cookingData: cookingData ? structuredClone(cookingData) : null,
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
