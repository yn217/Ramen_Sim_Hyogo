import type { PrototypeRecipe } from "../../systems/cooking/prototype/index.js";
import { exactSeasoningCount, createSeasoningDoseMaster, resolveSeasoningDose, seasoningQuantityForCount, type SeasoningDoseMasterSource } from "../../systems/cooking/seasoning-dose.js";
import seasoningDoseSource from "../../../data/ingredients/seasoning-doses.prototype.json" with { type: "json" };
import { prototypeCatalog, prototypeRules } from "./prototype-data.js";

/**
 * Counts are a UI adapter to explicitly versioned gram doses. Unrecognized and legacy fractional quantities are never rounded.
 */
export const prototypeSeasoningDoseMaster = createSeasoningDoseMaster(seasoningDoseSource as SeasoningDoseMasterSource, prototypeCatalog.ingredients);
export const SEASONING_MAX_COUNT = Math.max(0, ...prototypeSeasoningDoseMaster.entries.map((entry) => entry.maxCount));

export type SeasoningCountState =
  | { kind: "count"; count: number; masterVersion: string }
  | { kind: "legacy-quantity"; quantityGrams: number; masterVersion: string }
  | { kind: "unsupported" };

export type SeasoningCountPlan =
  | { kind: "none" }
  | { kind: "add"; quantityGrams: number }
  | { kind: "set"; index: number; quantityGrams: number }
  | { kind: "remove"; index: number };

/** Describes a saved seasoning quantity without silently normalizing legacy fractional grams. */
export function seasoningCountState(recipe: Pick<PrototypeRecipe, "seasonings">, ingredientId: string, rulesVersion = prototypeRules.rulesVersion): SeasoningCountState {
  const dose = resolveSeasoningDose(prototypeSeasoningDoseMaster, rulesVersion, ingredientId);
  if (!dose) return { kind: "unsupported" };
  const grams = recipe.seasonings.filter((line) => line.ingredientId === ingredientId).reduce((total, line) => total + line.quantityGrams, 0);
  const count = exactSeasoningCount(grams, dose);
  return count === null
    ? { kind: "legacy-quantity", quantityGrams: grams, masterVersion: prototypeSeasoningDoseMaster.masterVersion }
    : { kind: "count", count, masterVersion: prototypeSeasoningDoseMaster.masterVersion };
}

/** Returns -1 for legacy/unsupported values so the UI does not display an incorrect active chip. */
export function seasoningCount(recipe: Pick<PrototypeRecipe, "seasonings">, ingredientId: string): number {
  const state = seasoningCountState(recipe, ingredientId);
  return state.kind === "count" ? state.count : -1;
}

/** The one session command that makes `ingredientId` show `count`; re-selecting the shown count changes nothing. */
export function planSeasoningCount(recipe: Pick<PrototypeRecipe, "seasonings">, ingredientId: string, count: number, rulesVersion = prototypeRules.rulesVersion): SeasoningCountPlan {
  const dose = resolveSeasoningDose(prototypeSeasoningDoseMaster, rulesVersion, ingredientId);
  if (!dose) return { kind: "none" };
  const quantityGrams = seasoningQuantityForCount(dose, count);
  if (quantityGrams === null) return { kind: "none" };
  const index = recipe.seasonings.findIndex((line) => line.ingredientId === ingredientId);
  const state = seasoningCountState(recipe, ingredientId, rulesVersion);
  if (state.kind === "count" && count === state.count) return { kind: "none" };
  if (count === 0) return index < 0 ? { kind: "none" } : { kind: "remove", index };
  return index < 0 ? { kind: "add", quantityGrams } : { kind: "set", index, quantityGrams };
}
