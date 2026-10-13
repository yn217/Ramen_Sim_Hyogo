import type { PrototypeInventoryState } from "../../ingredients/prototype-inventory.js";
import type { EvaluationResult, PrototypeRecipe } from "./index.js";

export interface PrototypeCookingSnapshot {
  inventoryPolicy: "finite" | "unlimited";
  recipe: PrototypeRecipe;
  inventory: PrototypeInventoryState;
  lastEvaluation?: EvaluationResult;
  tastingHistory: PrototypeTastingHistoryEntry[];
  undoRecipes: PrototypeRecipe[];
  redoRecipes: PrototypeRecipe[];
  revision: number;
}


/** Immutable result of a confirmed tasting; scores are never recalculated from a later ruleset. */
export interface PrototypeTastingHistoryEntry {
  transactionId: string;
  recipeId: string;
  recipeRevision: number;
  recipeFingerprint: string;
  recipe: PrototypeRecipe;
  rulesVersion: string;
  evaluation: EvaluationResult;
  changesFromPrevious: string[];
  improvementReasonKey?: string;
}
