import {
  applyTechniqueToTarget,
  evaluateRecipe,
  validateRecipe,
  validateRecipeUnlocks,
  type EvaluationResult,
  type PrototypeCatalogue,
  type PrototypeRecipe,
  type PrototypeRules,
  type TechniqueTarget,
} from "../../systems/cooking/prototype/index.js";
import {
  confirmPrototypeTasting,
  createPrototypeInventory,
  previewPrototypeTasting,
  type MassInventory,
  type PrototypeInventoryState,
  type PrototypeTastingPreview,
} from "../../systems/ingredients/prototype-inventory.js";

export interface PrototypeCookingSnapshot {
  recipe: PrototypeRecipe;
  inventory: PrototypeInventoryState;
  lastEvaluation?: EvaluationResult;
  revision: number;
}

export class PrototypeCookingSession {
  private state: PrototypeCookingSnapshot;

  constructor(
    recipe: PrototypeRecipe,
    initialInventoryGrams: MassInventory,
    private readonly catalogue: PrototypeCatalogue,
    private readonly rules: PrototypeRules,
    private readonly unlockedEventIds: ReadonlySet<string>,
  ) {
    validateRecipe(recipe, catalogue, rules);
    this.state = { recipe: structuredClone(recipe), inventory: createPrototypeInventory(initialInventoryGrams), revision: 0 };
  }

  get snapshot(): PrototypeCookingSnapshot { return structuredClone(this.state); }

  setRecipe(recipe: PrototypeRecipe): PrototypeCookingSnapshot {
    validateRecipe(recipe, this.catalogue, this.rules);
    const next: PrototypeCookingSnapshot = { ...this.state, recipe: structuredClone(recipe), revision: this.state.revision + 1 };
    delete next.lastEvaluation;
    this.state = next;
    return this.snapshot;
  }

  applyTechnique(target: TechniqueTarget, techniqueId: string): PrototypeCookingSnapshot {
    const recipe = applyTechniqueToTarget(this.state.recipe, target, techniqueId, this.catalogue, this.unlockedEventIds);
    return this.setRecipe(recipe);
  }

  preview(): { inventory: PrototypeTastingPreview; evaluation: EvaluationResult } {
    validateRecipe(this.state.recipe, this.catalogue, this.rules);
    validateRecipeUnlocks(this.state.recipe, this.catalogue, this.unlockedEventIds);
    return {
      inventory: previewPrototypeTasting(this.state.inventory, this.state.recipe, this.catalogue),
      evaluation: evaluateRecipe(this.state.recipe, this.catalogue, this.rules),
    };
  }

  confirmTasting(transactionId: string): EvaluationResult {
    const previous = this.state.inventory.appliedTransactions[transactionId];
    if (previous && previous.recipeFingerprint !== JSON.stringify(this.state.recipe)) throw new Error("transaction_mismatch");
    validateRecipeUnlocks(this.state.recipe, this.catalogue, this.unlockedEventIds);
    const evaluation = evaluateRecipe(this.state.recipe, this.catalogue, this.rules);
    const inventory = confirmPrototypeTasting(this.state.inventory, transactionId, this.state.recipe, this.catalogue);
    this.state = { ...this.state, inventory, lastEvaluation: evaluation };
    return evaluation;
  }
}
