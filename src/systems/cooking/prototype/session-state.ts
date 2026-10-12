import type { PrototypeInventoryState } from "../../ingredients/prototype-inventory.js";
import type { EvaluationResult, PrototypeRecipe } from "./index.js";

export interface PrototypeCookingSnapshot {
  recipe: PrototypeRecipe;
  inventory: PrototypeInventoryState;
  lastEvaluation?: EvaluationResult;
  revision: number;
}
