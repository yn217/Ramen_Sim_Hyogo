export interface SeasoningDoseEntry {
  ingredientId: string;
  doseGramsPerUse: number;
  minCount: number;
  maxCount: number;
}

export interface SeasoningDoseMaster {
  schemaVersion: 1;
  masterVersion: string;
  rulesVersion: string;
  entries: readonly SeasoningDoseEntry[];
}

export interface SeasoningDoseMasterSource extends SeasoningDoseMaster {
  status: string;
}

export interface SeasoningIngredientReference {
  id: string;
  category: string;
}

export const CURRENT_SEASONING_DOSE_MASTER_VERSION = "seasoning-dose-0.1.0";

export function createSeasoningDoseMaster(
  source: SeasoningDoseMasterSource,
  ingredients: readonly SeasoningIngredientReference[],
): SeasoningDoseMaster {
  if (source.schemaVersion !== 1 || !source.masterVersion.trim() || !source.rulesVersion.trim() || !Array.isArray(source.entries)) {
    throw new Error("invalid_seasoning_dose_master");
  }
  const seen = new Set<string>();
  for (const entry of source.entries) {
    const ingredient = ingredients.find((candidate) => candidate.id === entry.ingredientId);
    if (!ingredient || ingredient.category !== "seasoning") throw new Error(`unknown_seasoning_dose_ingredient:${entry.ingredientId}`);
    if (seen.has(entry.ingredientId)) throw new Error(`duplicate_seasoning_dose_ingredient:${entry.ingredientId}`);
    seen.add(entry.ingredientId);
    if (!Number.isFinite(entry.doseGramsPerUse) || entry.doseGramsPerUse <= 0 || !Number.isInteger(entry.minCount) ||
      !Number.isInteger(entry.maxCount) || entry.minCount < 0 || entry.maxCount < entry.minCount) {
      throw new Error(`invalid_seasoning_dose_entry:${entry.ingredientId}`);
    }
  }
  return structuredClone({ schemaVersion: 1, masterVersion: source.masterVersion, rulesVersion: source.rulesVersion, entries: source.entries });
}

export function resolveSeasoningDose(master: SeasoningDoseMaster, rulesVersion: string, ingredientId: string): SeasoningDoseEntry | undefined {
  if (master.rulesVersion !== rulesVersion) return undefined;
  const entry = master.entries.find((candidate) => candidate.ingredientId === ingredientId);
  return entry ? structuredClone(entry) : undefined;
}

/** Returns null when legacy grams cannot be represented exactly by the configured count. */
export function exactSeasoningCount(grams: number, dose: SeasoningDoseEntry): number | null {
  if (!Number.isFinite(grams) || grams < 0) return null;
  if (grams === 0) return dose.minCount <= 0 ? 0 : null;
  const ratio = grams / dose.doseGramsPerUse;
  const nearest = Math.round(ratio);
  const tolerance = 1e-9 * Math.max(1, Math.abs(ratio));
  if (Math.abs(ratio - nearest) > tolerance || nearest < dose.minCount || nearest > dose.maxCount) return null;
  return nearest;
}

export function seasoningQuantityForCount(dose: SeasoningDoseEntry, count: number): number | null {
  if (!Number.isInteger(count) || count < dose.minCount || count > dose.maxCount) return null;
  return count * dose.doseGramsPerUse;
}
