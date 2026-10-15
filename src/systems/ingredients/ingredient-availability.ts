/** Read model that joins narrative ingredient names with the balanced cooking catalog.
 *
 * Narrative seeds intentionally do not make an ingredient cookable: only an entry in
 * the validated numeric catalog does. This lets Free-mode UIs list every named item
 * without inventing category, cost, flavor, or quantity data for unfinished entries.
 */
export interface IngredientNameSeed {
  id: string;
  nameKey: string;
  nameJa: string;
  nameEn: string;
  visualAssetId: string;
}

export interface IngredientAvailability<TDefinition> {
  id: string;
  nameKey?: string;
  nameJa?: string;
  nameEn?: string;
  visualAssetId?: string;
  /** Present only when a corresponding validated playable definition exists. */
  definition?: TDefinition;
  status: "ready" | "preparing";
}

/** Returns every named seed and numeric-catalog-only entry, preserving source order. */
export function buildIngredientAvailabilityCatalog<
  TDefinition extends { id: string; visualAssetId?: string },
>(
  nameSeeds: readonly IngredientNameSeed[],
  definitions: readonly TDefinition[],
): IngredientAvailability<TDefinition>[] {
  const seedsById = indexUnique(nameSeeds, "duplicate_ingredient_name_seed");
  const definitionsById = indexUnique(definitions, "duplicate_ingredient_definition");
  const ids = [...seedsById.keys(), ...[...definitionsById.keys()].filter((id) => !seedsById.has(id))];

  return ids.map((id) => {
    const seed = seedsById.get(id);
    const definition = definitionsById.get(id);
    const visualAssetId = definition?.visualAssetId ?? seed?.visualAssetId;
    return {
      id,
      ...(seed ? {
        nameKey: seed.nameKey,
        nameJa: seed.nameJa,
        nameEn: seed.nameEn,
      } : {}),
      ...(visualAssetId === undefined ? {} : { visualAssetId }),
      ...(definition ? { definition } : {}),
      status: definition ? "ready" : "preparing",
    };
  });
}

function indexUnique<T extends { id: string }>(items: readonly T[], errorCode: string): Map<string, T> {
  const indexed = new Map<string, T>();
  for (const item of items) {
    if (!item || typeof item.id !== "string" || item.id.trim() === "") throw new TypeError("invalid_ingredient_catalog_id");
    if (indexed.has(item.id)) throw new Error(errorCode);
    indexed.set(item.id, item);
  }
  return indexed;
}
