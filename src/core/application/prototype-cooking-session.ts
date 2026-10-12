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
import type { PrototypeCookingSnapshot } from "../../systems/cooking/prototype/session-state.js";
import {
  confirmPrototypeTasting,
  createPrototypeInventory,
  previewPrototypeTasting,
  type MassInventory,
  type PrototypeInventoryState,
  type PrototypeTastingPreview,
} from "../../systems/ingredients/prototype-inventory.js";
import { loadPrototypeCooking, savePrototypeCooking, type PrototypeCookingSavePort, type PrototypeCookingSaveRecord } from "../../systems/save/prototype-cooking-save.js";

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

  static load(
    port: PrototypeCookingSavePort,
    slotId: string,
    catalogue: PrototypeCatalogue,
    rules: PrototypeRules,
    unlockedEventIds: ReadonlySet<string>,
  ): PrototypeCookingSession {
    const record = loadPrototypeCooking(port, slotId, rules.rulesVersion);
    const session = new PrototypeCookingSession(record.state.recipe, record.state.inventory.quantitiesGrams, catalogue, rules, unlockedEventIds);
    session.restore(record.state);
    return session;
  }

  get snapshot(): PrototypeCookingSnapshot { return structuredClone(this.state); }

  save(port: PrototypeCookingSavePort, slotId: string, now = new Date()): PrototypeCookingSaveRecord {
    validateRecipeUnlocks(this.state.recipe, this.catalogue, this.unlockedEventIds);
    return savePrototypeCooking(port, slotId, this.state, this.catalogue, this.rules, now);
  }

  private restore(snapshot: PrototypeCookingSnapshot): void {
    validateRecipe(snapshot.recipe, this.catalogue, this.rules);
    validateRecipeUnlocks(snapshot.recipe, this.catalogue, this.unlockedEventIds);
    if (!Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0) throw new Error("invalid_cooking_revision");
    for (const [ingredientId, quantity] of Object.entries(snapshot.inventory.quantitiesGrams)) {
      if (!this.catalogue.ingredients.some((item) => item.id === ingredientId)) throw new Error(`unknown_ingredient:${ingredientId}`);
      if (!Number.isFinite(quantity) || quantity < 0) throw new Error("invalid_inventory_quantity");
    }
    for (const [transactionId, transaction] of Object.entries(snapshot.inventory.appliedTransactions)) {
      if (!transactionId || transaction.kind !== "prototype-tasting" || typeof transaction.recipeFingerprint !== "string") throw new Error("invalid_tasting_transaction");
    }
    this.state = structuredClone(snapshot);
  }

  setRecipe(recipe: PrototypeRecipe): PrototypeCookingSnapshot {
    validateRecipe(recipe, this.catalogue, this.rules);
    validateRecipeUnlocks(recipe, this.catalogue, this.unlockedEventIds);
    const next: PrototypeCookingSnapshot = { ...this.state, recipe: structuredClone(recipe), revision: this.state.revision + 1 };
    delete next.lastEvaluation;
    this.state = next;
    return this.snapshot;
  }

  applyTechnique(target: TechniqueTarget, techniqueId: string): PrototypeCookingSnapshot {
    const recipe = applyTechniqueToTarget(this.state.recipe, target, techniqueId, this.catalogue, this.unlockedEventIds);
    if (JSON.stringify(recipe) === JSON.stringify(this.state.recipe)) return this.snapshot;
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
