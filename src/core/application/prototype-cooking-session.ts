import {
  applyTechniqueToTarget,
  evaluateRecipe,
  validateRecipe,
  validateRecipeUnlocks,
  type EvaluationResult,
  type PrototypeCatalogue,
  type PrototypeRecipe,
  type PrototypeRules,
  type RecipeSlot,
  type TechniqueTarget,
} from "../../systems/cooking/prototype/index.js";
import type { PrototypeCookingSnapshot } from "../../systems/cooking/prototype/session-state.js";
import type { PrototypeTastingHistoryEntry } from "../../systems/cooking/prototype/session-state.js";
import {
  confirmPrototypeTasting,
  createPrototypeInventory,
  previewPrototypeTasting,
  type MassInventory,
  type PrototypeInventoryState,
  type PrototypeTastingPreview,
} from "../../systems/ingredients/prototype-inventory.js";
import { loadPrototypeCooking, savePrototypeCooking, type PrototypeCookingSavePort, type PrototypeCookingSaveRecord } from "../../systems/save/prototype-cooking-save.js";
import { createTasteFeedback, type PreferenceProfile, type TasteFeedback, type TasteFeedbackPolicies } from "../../systems/cooking/tasting/taste-feedback.js";
import { autoArrangeRecipe, type AutoArrangeOptions } from "../../systems/plating/auto/auto-arrange.js";
import { createFootprintContainmentTester } from "../../systems/plating/geometry/arrangement-geometry.js";
import { prototypePlatingFootprintFor, prototypeVesselMaskFor } from "../../systems/plating/geometry/prototype-footprints.js";
import { CURRENT_SEASONING_DOSE_MASTER_VERSION } from "../../systems/cooking/seasoning-dose.js";

export class PrototypeCookingSession {
  private state: PrototypeCookingSnapshot;
  private readonly catalogue: PrototypeCatalogue;
  private readonly rules: PrototypeRules;
  private readonly unlockedEventIds: ReadonlySet<string>;

  constructor(
    recipe: PrototypeRecipe,
    initialInventoryGrams: MassInventory,
    catalogue: PrototypeCatalogue,
    rules: PrototypeRules,
    unlockedEventIds: ReadonlySet<string>,
    inventoryPolicy: PrototypeCookingSnapshot["inventoryPolicy"] = "finite",
  ) {
    this.catalogue = structuredClone(catalogue);
    this.rules = structuredClone(rules);
    this.unlockedEventIds = new Set(unlockedEventIds);
    validateRecipe(recipe, this.catalogue, this.rules);
    validateRecipePlating(recipe);
    const initialRecipe = structuredClone(recipe);
    if (initialRecipe.seasonings.length === 0) initialRecipe.seasoningDoseMasterVersion ??= CURRENT_SEASONING_DOSE_MASTER_VERSION;
    this.state = { inventoryPolicy, recipe: initialRecipe, inventory: createPrototypeInventory(initialInventoryGrams), tastingHistory: [], undoRecipes: [], redoRecipes: [], revision: 0 };
  }

  static load(
    port: PrototypeCookingSavePort,
    slotId: string,
    catalogue: PrototypeCatalogue,
    rules: PrototypeRules,
    unlockedEventIds: ReadonlySet<string>,
    inventoryPolicy?: PrototypeCookingSnapshot["inventoryPolicy"],
  ): PrototypeCookingSession {
    const record = loadPrototypeCooking(port, slotId, rules.rulesVersion);
    const storedState = record.state;
    if (!isPrototypeCookingSnapshotShape(storedState)) throw new Error("invalid_cooking_save");
    try {
      const storedPolicy = record.state.inventoryPolicy ?? "finite";
      const restoredPolicy = inventoryPolicy ?? storedPolicy;
      const session = new PrototypeCookingSession(record.state.recipe, record.state.inventory.quantitiesGrams, catalogue, rules, unlockedEventIds, restoredPolicy);
      session.restore({ ...record.state, inventoryPolicy: restoredPolicy, tastingHistory: record.state.tastingHistory ?? [], undoRecipes: record.state.undoRecipes ?? [], redoRecipes: record.state.redoRecipes ?? [] });
      return session;
    } catch (error) {
      // Persisted JSON can pass the outer object check while omitting nested recipe fields.
      // Normalize runtime shape failures at the save boundary; preserve deliberate domain errors.
      if (error instanceof TypeError) throw new Error("invalid_cooking_save");
      throw error;
    }
  }

  get snapshot(): PrototypeCookingSnapshot { return structuredClone(this.state); }

  save(port: PrototypeCookingSavePort, slotId: string, now = new Date()): PrototypeCookingSaveRecord {
    validateRecipeUnlocks(this.state.recipe, this.catalogue, this.unlockedEventIds);
    return savePrototypeCooking(port, slotId, this.state, this.catalogue, this.rules, now);
  }

  private restore(snapshot: PrototypeCookingSnapshot): void {
    if (snapshot.inventoryPolicy !== "finite" && snapshot.inventoryPolicy !== "unlimited") throw new Error("invalid_inventory_policy");
    validateRecipe(snapshot.recipe, this.catalogue, this.rules);
    validateRecipePlating(snapshot.recipe);
    validateRecipeUnlocks(snapshot.recipe, this.catalogue, this.unlockedEventIds);
    if (!Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0) throw new Error("invalid_cooking_revision");
    for (const [ingredientId, quantity] of Object.entries(snapshot.inventory.quantitiesGrams)) {
      if (!this.catalogue.ingredients.some((item) => item.id === ingredientId)) throw new Error(`unknown_ingredient:${ingredientId}`);
      if (!Number.isFinite(quantity) || quantity < 0) throw new Error("invalid_inventory_quantity");
    }
    for (const [transactionId, transaction] of Object.entries(snapshot.inventory.appliedTransactions)) {
      if (!transactionId || transaction.kind !== "prototype-tasting" || typeof transaction.recipeFingerprint !== "string" || !transaction.recipeFingerprint || !transaction.requirements || typeof transaction.requirements !== "object") throw new Error("invalid_tasting_transaction");
      for (const [ingredientId, quantity] of Object.entries(transaction.requirements)) {
        if (!this.catalogue.ingredients.some((item) => item.id === ingredientId) || !Number.isFinite(quantity) || quantity <= 0) throw new Error("invalid_tasting_transaction");
      }
    }
    const tastingHistory = snapshot.tastingHistory ?? [];
    const historyTransactions = new Set<string>();
    for (const entry of tastingHistory) {
      if (!entry.transactionId || historyTransactions.has(entry.transactionId) || !entry.rulesVersion || entry.evaluation.rulesVersion !== entry.rulesVersion ||
          !Object.hasOwn(snapshot.inventory.appliedTransactions, entry.transactionId)) throw new Error("invalid_tasting_history");
      validateRecipe(entry.recipe, this.catalogue, this.rules);
      validateRecipePlating(entry.recipe);
      validateRecipeUnlocks(entry.recipe, this.catalogue, this.unlockedEventIds);
      const transaction = snapshot.inventory.appliedTransactions[entry.transactionId]!;
      const expectedRequirements = recipeRequirements(entry.recipe);
      if (entry.recipeId !== entry.recipe.id || entry.recipeFingerprint !== JSON.stringify(entry.recipe) || transaction.recipeFingerprint !== entry.recipeFingerprint ||
        !sameNumericRecord(transaction.requirements, expectedRequirements) ||
        JSON.stringify(entry.evaluation) !== JSON.stringify(evaluateRecipe(entry.recipe, this.catalogue, this.rules)) ||
        !Number.isSafeInteger(entry.recipeRevision) || entry.recipeRevision < 0 || entry.recipeRevision > snapshot.revision ||
        !Array.isArray(entry.changesFromPrevious) || (entry.improvementReasonKey !== undefined && !entry.improvementReasonKey.trim())) throw new Error("invalid_tasting_history");
      const priorEntry = tastingHistory[historyTransactions.size - 1];
      const expectedChanges = priorEntry ? diffRecipe(priorEntry.recipe, entry.recipe) : [];
      if (JSON.stringify(entry.changesFromPrevious) !== JSON.stringify(expectedChanges)) throw new Error("invalid_tasting_history");
      historyTransactions.add(entry.transactionId);
    }
    if (snapshot.lastEvaluation && JSON.stringify(snapshot.lastEvaluation) !== JSON.stringify(evaluateRecipe(snapshot.recipe, this.catalogue, this.rules))) throw new Error("invalid_last_tasting_evaluation");
    const undoRecipes = snapshot.undoRecipes ?? [];
    const redoRecipes = snapshot.redoRecipes ?? [];
    for (const previous of [...undoRecipes, ...redoRecipes]) {
      validateRecipe(previous, this.catalogue, this.rules);
      validateRecipePlating(previous);
      validateRecipeUnlocks(previous, this.catalogue, this.unlockedEventIds);
    }
    this.state = { ...structuredClone(snapshot), tastingHistory: structuredClone(tastingHistory), undoRecipes: structuredClone(undoRecipes), redoRecipes: structuredClone(redoRecipes) };
  }

  setRecipe(recipe: PrototypeRecipe): PrototypeCookingSnapshot {
    validateRecipe(recipe, this.catalogue, this.rules);
    validateRecipePlating(recipe);
    validateRecipeUnlocks(recipe, this.catalogue, this.unlockedEventIds);
    if (JSON.stringify(recipe) === JSON.stringify(this.state.recipe)) return this.snapshot;
    const nextRecipe = structuredClone(recipe);
    const next: PrototypeCookingSnapshot = { ...this.state, recipe: nextRecipe, undoRecipes: [...this.state.undoRecipes, structuredClone(this.state.recipe)], redoRecipes: [], revision: this.state.revision + 1 };
    delete next.lastEvaluation;
    this.state = next;
    return this.snapshot;
  }

  setBrothSourceQuantity(sourceIndex: number, quantityGrams: number): PrototypeCookingSnapshot {
    if (!Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= this.state.recipe.broth.sourceItems.length) throw new Error("broth_source_out_of_range");
    if (!Number.isFinite(quantityGrams) || quantityGrams <= 0) throw new Error("invalid_quantity");
    const current = this.state.recipe.broth.sourceItems[sourceIndex]!;
    if (current.quantityGrams === quantityGrams) return this.snapshot;
    const recipe = structuredClone(this.state.recipe);
    recipe.broth.sourceItems[sourceIndex]!.quantityGrams = quantityGrams;
    return this.setRecipe(recipe);
  }

  setBrothSourceIngredient(sourceIndex: number, ingredientId: string): PrototypeCookingSnapshot {
    if (!Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= this.state.recipe.broth.sourceItems.length) throw new Error("broth_source_out_of_range");
    const item = this.requireUnlockedIngredient(ingredientId, "broth_source");
    const current = this.state.recipe.broth.sourceItems[sourceIndex]!;
    if (current.ingredientId === ingredientId) return this.snapshot;
    const techniqueId = this.isTechniqueCompatible(current.techniqueId, ingredientId) ? current.techniqueId : "";
    const recipe = structuredClone(this.state.recipe);
    recipe.broth.sourceItems[sourceIndex] = { ...current, ingredientId, techniqueId };
    return this.setRecipe(recipe);
  }

  setBrothVolume(volumeMl: number): PrototypeCookingSnapshot {
    if (!Number.isFinite(volumeMl) || volumeMl <= 0) throw new Error("invalid_quantity");
    if (this.state.recipe.broth.volumeMl === volumeMl) return this.snapshot;
    return this.setRecipe({ ...this.state.recipe, broth: { ...this.state.recipe.broth, volumeMl } });
  }

  setNoodleQuantity(quantityGrams: number): PrototypeCookingSnapshot {
    if (!Number.isFinite(quantityGrams) || quantityGrams <= 0) throw new Error("invalid_quantity");
    if (this.state.recipe.noodles.quantityGrams === quantityGrams) return this.snapshot;
    return this.setRecipe({ ...this.state.recipe, noodles: { ...this.state.recipe.noodles, quantityGrams } });
  }

  setNoodleIngredient(ingredientId: string): PrototypeCookingSnapshot {
    const item = this.requireUnlockedIngredient(ingredientId, "noodle");
    if (this.state.recipe.noodles.ingredientId === ingredientId) return this.snapshot;
    return this.setRecipe({ ...this.state.recipe, noodles: { ...this.state.recipe.noodles, ingredientId, visualAssetId: item.visualAssetId } });
  }

  addSeasoning(ingredientId: string, quantityGrams: number): PrototypeCookingSnapshot {
    this.requireUnlockedIngredient(ingredientId, "seasoning");
    validateSeasoningQuantity(quantityGrams);
    const existingTotal = this.state.recipe.seasonings
      .filter((line) => line.ingredientId === ingredientId)
      .reduce((total, line) => total + line.quantityGrams, 0);
    if (existingTotal + quantityGrams > 5) throw new Error("invalid_quantity");
    const recipe = structuredClone(this.state.recipe);
    const existingIndex = recipe.seasonings.findIndex((line) => line.ingredientId === ingredientId);
    if (existingIndex < 0) {
      recipe.seasonings.push({ ingredientId, quantityGrams, techniqueId: "", doseMasterVersion: CURRENT_SEASONING_DOSE_MASTER_VERSION });
    } else {
      recipe.seasonings[existingIndex]!.quantityGrams = existingTotal + quantityGrams;
      recipe.seasonings[existingIndex]!.doseMasterVersion = CURRENT_SEASONING_DOSE_MASTER_VERSION;
      recipe.seasonings = recipe.seasonings.filter((line, index) => line.ingredientId !== ingredientId || index === existingIndex);
    }
    return this.setRecipe(recipe);
  }

  setSeasoningQuantity(index: number, quantityGrams: number): PrototypeCookingSnapshot {
    const current = this.requireSeasoning(index);
    validateSeasoningQuantity(quantityGrams);
    if (quantityGrams > 5) throw new Error("invalid_quantity");
    const matching = this.state.recipe.seasonings.filter((line) => line.ingredientId === current.ingredientId);
    if (matching.length === 1 && current.quantityGrams === quantityGrams &&
      current.doseMasterVersion === CURRENT_SEASONING_DOSE_MASTER_VERSION) return this.snapshot;
    const recipe = structuredClone(this.state.recipe);
    const firstIndex = recipe.seasonings.findIndex((line) => line.ingredientId === current.ingredientId);
    recipe.seasonings[firstIndex] = { ...current, quantityGrams, doseMasterVersion: CURRENT_SEASONING_DOSE_MASTER_VERSION };
    recipe.seasonings = recipe.seasonings.filter((line, lineIndex) => line.ingredientId !== current.ingredientId || lineIndex === firstIndex);
    return this.setRecipe(recipe);
  }

  removeSeasoning(index: number): PrototypeCookingSnapshot {
    const current = this.requireSeasoning(index);
    const recipe = structuredClone(this.state.recipe);
    recipe.seasonings = recipe.seasonings.filter((line) => line.ingredientId !== current.ingredientId);
    return this.setRecipe(recipe);
  }

  /** Restores a saved tasting as an editable draft without changing its history or consuming stock. */
  retryTasting(transactionId: string): PrototypeCookingSnapshot {
    const entry = (this.state.tastingHistory ?? []).find((candidate) => candidate.transactionId === transactionId);
    if (!entry) throw new Error("tasting_revision_not_found");
    if (JSON.stringify(entry.recipe) === JSON.stringify(this.state.recipe)) return this.snapshot;
    return this.setRecipe(entry.recipe);
  }

  applyTechnique(target: TechniqueTarget, techniqueId: string): PrototypeCookingSnapshot {
    const recipe = applyTechniqueToTarget(this.state.recipe, target, techniqueId, this.catalogue, this.unlockedEventIds);
    if (JSON.stringify(recipe) === JSON.stringify(this.state.recipe)) return this.snapshot;
    return this.setRecipe(recipe);
  }

  addTopping(ingredientId: string, quantityGrams: number, placement: Partial<RecipeSlot["placement"]> = {}): PrototypeCookingSnapshot {
    const item = this.catalogue.ingredients.find((candidate) => candidate.id === ingredientId);
    if (!item) throw new Error(`unknown_ingredient:${ingredientId}`);
    if (item.category !== "topping") throw new Error("ingredient_not_topping");
    if (!this.unlockedEventIds.has(item.unlockEventId)) throw new Error(`ingredient_locked:${ingredientId}`);
    if (!Number.isFinite(quantityGrams) || quantityGrams <= 0) throw new Error("invalid_quantity");
    const slotId = this.state.recipe.slots.findIndex((slot) => slot === null);
    if (slotId < 0) throw new Error("topping_slots_full");
    const recipe = structuredClone(this.state.recipe);
    const newSlot: RecipeSlot = {
      slotId,
      ingredientId,
      quantityGrams,
      portion: quantityGrams / item.referenceQuantityGrams,
      techniqueId: null,
      variantState: "prepared",
      visualAssetId: item.visualAssetId,
      placement: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false, ...placement },
    };
    const vesselMask = prototypeVesselMaskFor(this.state.recipe.vesselId);
    if (vesselMask && !createFootprintContainmentTester(prototypePlatingFootprintFor(newSlot, this.state.recipe.vesselId), vesselMask)(newSlot.placement)) {
      throw new Error("topping_outside_vessel");
    }
    recipe.slots[slotId] = newSlot;
    return this.setRecipe(recipe);
  }

  removeTopping(slotId: number): PrototypeCookingSnapshot {
    if (!Number.isInteger(slotId) || slotId < 0 || slotId >= this.state.recipe.slots.length) throw new Error("topping_slot_out_of_range");
    if (!this.state.recipe.slots[slotId]) throw new Error("topping_slot_empty");
    const recipe = structuredClone(this.state.recipe);
    recipe.slots[slotId] = null;
    return this.setRecipe(recipe);
  }

  setToppingQuantity(slotId: number, quantityGrams: number): PrototypeCookingSnapshot {
    const current = requireToppingSlot(this.state.recipe, slotId);
    if (!Number.isFinite(quantityGrams) || quantityGrams <= 0) throw new Error("invalid_quantity");
    if (quantityGrams === current.quantityGrams) return this.snapshot;
    const item = this.catalogue.ingredients.find((candidate) => candidate.id === current.ingredientId)!;
    const recipe = structuredClone(this.state.recipe);
    recipe.slots[slotId] = { ...current, quantityGrams, portion: quantityGrams / item.referenceQuantityGrams };
    return this.setRecipe(recipe);
  }

  setToppingPlacement(slotId: number, placement: RecipeSlot["placement"]): PrototypeCookingSnapshot {
    const current = requireToppingSlot(this.state.recipe, slotId);
    if (![placement.x, placement.y, placement.rotationDeg, placement.scale].every(Number.isFinite) || placement.x < 0 || placement.x > 1 || placement.y < 0 || placement.y > 1 || placement.scale <= 0) throw new Error("invalid_topping_placement");
    if (typeof placement.locked !== "boolean") throw new Error("invalid_topping_placement");
    if (current.placement.locked && (placement.x !== current.placement.x || placement.y !== current.placement.y ||
      placement.rotationDeg !== current.placement.rotationDeg || placement.scale !== current.placement.scale)) {
      throw new Error("topping_locked");
    }
    if (JSON.stringify(placement) === JSON.stringify(current.placement)) return this.snapshot;
    const vesselMask = prototypeVesselMaskFor(this.state.recipe.vesselId);
    if (vesselMask && !createFootprintContainmentTester(prototypePlatingFootprintFor(current, this.state.recipe.vesselId), vesselMask)(placement)) {
      throw new Error("topping_outside_vessel");
    }
    const recipe = structuredClone(this.state.recipe);
    recipe.slots[slotId] = { ...current, placement: structuredClone(placement) };
    return this.setRecipe(recipe);
  }

  setToppingLocked(slotId: number, locked: boolean): PrototypeCookingSnapshot {
    const current = requireToppingSlot(this.state.recipe, slotId);
    if (typeof locked !== "boolean") throw new Error("invalid_topping_placement");
    if (locked === current.placement.locked) return this.snapshot;
    return this.setToppingPlacement(slotId, { ...current.placement, locked });
  }

  autoArrange(options: AutoArrangeOptions): { snapshot: PrototypeCookingSnapshot; templateId: string | null; score: number } {
    const vesselId = this.state.recipe.vesselId;
    const result = this.autoArrangeForVessel(this.state.recipe, options, vesselId);
    const snapshot = JSON.stringify(result.recipe) === JSON.stringify(this.state.recipe) ? this.snapshot : this.setRecipe(result.recipe);
    return { snapshot, templateId: result.templateId, score: result.score };
  }

  /** Changes tableware atomically, preserving valid placement and re-arranging only when needed. */
  setVessel(vesselId: string, options: AutoArrangeOptions): { snapshot: PrototypeCookingSnapshot; templateId: string | null } {
    if (vesselId === this.state.recipe.vesselId) return { snapshot: this.snapshot, templateId: null };
    const candidate = { ...structuredClone(this.state.recipe), vesselId };
    validateRecipe(candidate, this.catalogue, this.rules);
    validateRecipeUnlocks(candidate, this.catalogue, this.unlockedEventIds);
    const vesselMask = prototypeVesselMaskFor(vesselId);
    const needsArrangement = vesselMask !== undefined && candidate.slots.some((slot) => {
      if (!slot) return false;
      return !createFootprintContainmentTester(prototypePlatingFootprintFor(slot, vesselId), vesselMask)(slot.placement);
    });
    if (!needsArrangement) return { snapshot: this.setRecipe(candidate), templateId: null };

    const result = this.autoArrangeForVessel(candidate, options, vesselId);
    if (result.templateId === null) throw new Error("no_valid_auto_arrangement");
    return { snapshot: this.setRecipe(result.recipe), templateId: result.templateId };
  }

  private autoArrangeForVessel(recipe: PrototypeRecipe, options: AutoArrangeOptions, vesselId: string) {
    const vesselMask = prototypeVesselMaskFor(vesselId);
    const callerFeasibility = options.score.isFeasible;
    const score: AutoArrangeOptions["score"] = Object.assign(
      (recipe: PrototypeRecipe, placements: Readonly<Record<number, RecipeSlot["placement"]>>) => options.score(recipe, placements),
      {
        isFeasible: (recipe: PrototypeRecipe, placements: Readonly<Record<number, RecipeSlot["placement"]>>) => {
          if (callerFeasibility && !callerFeasibility(recipe, placements)) return false;
          if (!vesselMask) return true;
          return recipe.slots.every((slot) => {
            if (!slot) return true;
            const placement = placements[slot.slotId];
            return !!placement && createFootprintContainmentTester(
              prototypePlatingFootprintFor(slot, vesselId),
              vesselMask,
            )(placement);
          });
        },
      },
    );
    return autoArrangeRecipe(recipe, {
      ...options,
      // The selected recipe's vessel is authoritative; callers cannot accidentally arrange against
      // the default bowl mask after a vessel switch.
      mask: vesselMask ?? options.mask,
      score,
    });
  }

  undo(): PrototypeCookingSnapshot {
    const previous = this.state.undoRecipes.at(-1);
    if (!previous) return this.snapshot;
    this.state = { ...this.state, recipe: structuredClone(previous), undoRecipes: this.state.undoRecipes.slice(0, -1), redoRecipes: [...this.state.redoRecipes, structuredClone(this.state.recipe)], revision: this.state.revision + 1 };
    delete this.state.lastEvaluation;
    return this.snapshot;
  }

  redo(): PrototypeCookingSnapshot {
    const nextRecipe = this.state.redoRecipes.at(-1);
    if (!nextRecipe) return this.snapshot;
    this.state = { ...this.state, recipe: structuredClone(nextRecipe), redoRecipes: this.state.redoRecipes.slice(0, -1), undoRecipes: [...this.state.undoRecipes, structuredClone(this.state.recipe)], revision: this.state.revision + 1 };
    delete this.state.lastEvaluation;
    return this.snapshot;
  }

  preview(): { inventory: PrototypeTastingPreview; evaluation: EvaluationResult } {
    validateRecipe(this.state.recipe, this.catalogue, this.rules);
    validateRecipeUnlocks(this.state.recipe, this.catalogue, this.unlockedEventIds);
    return {
      inventory: previewPrototypeTasting(this.state.inventory, this.state.recipe, this.catalogue, this.state.inventoryPolicy === "unlimited"),
      evaluation: evaluateRecipe(this.state.recipe, this.catalogue, this.rules),
    };
  }

  confirmTasting(transactionId: string, improvementReasonKey?: string): EvaluationResult {
    if (!transactionId) throw new Error("transaction_id_required");
    if (improvementReasonKey !== undefined && !improvementReasonKey.trim()) throw new Error("invalid_improvement_reason_key");
    const previous = Object.hasOwn(this.state.inventory.appliedTransactions, transactionId)
      ? this.state.inventory.appliedTransactions[transactionId]
      : undefined;
    if (previous && previous.recipeFingerprint !== JSON.stringify(this.state.recipe)) throw new Error("transaction_mismatch");
    const previousEntry = (this.state.tastingHistory ?? []).find((entry) => entry.transactionId === transactionId);
    if (previousEntry && previousEntry.improvementReasonKey !== improvementReasonKey) throw new Error("transaction_mismatch");
    validateRecipeUnlocks(this.state.recipe, this.catalogue, this.unlockedEventIds);
    const evaluation = evaluateRecipe(this.state.recipe, this.catalogue, this.rules);
    const inventory = confirmPrototypeTasting(this.state.inventory, transactionId, this.state.recipe, this.catalogue, this.state.inventoryPolicy === "unlimited");
    const isNewTransaction = !previous;
    let tastingHistory = this.state.tastingHistory ?? [];
    if (isNewTransaction) {
      const recipe = structuredClone(this.state.recipe);
      const prior = tastingHistory.at(-1);
      const changesFromPrevious = prior ? diffRecipe(prior.recipe, recipe) : [];
      const entry: PrototypeTastingHistoryEntry = {
        transactionId,
        recipeId: recipe.id,
        recipeRevision: this.state.revision,
        recipeFingerprint: JSON.stringify(recipe),
        recipe,
        rulesVersion: evaluation.rulesVersion,
        evaluation: structuredClone(evaluation),
        changesFromPrevious,
        ...(improvementReasonKey ? { improvementReasonKey } : {}),
      };
      tastingHistory = [...tastingHistory, entry];
    }
    this.state = { ...this.state, inventory, lastEvaluation: evaluation, tastingHistory };
    return structuredClone(evaluation);
  }

  tastingFeedback(options: { customerPreference?: PreferenceProfile; policies?: TasteFeedbackPolicies } = {}): TasteFeedback {
    if (!this.state.lastEvaluation) throw new Error("tasting_not_confirmed");
    return createTasteFeedback(this.state.lastEvaluation, options);
  }

  private requireUnlockedIngredient(ingredientId: string, expectedCategory: string) {
    const item = this.catalogue.ingredients.find((candidate) => candidate.id === ingredientId);
    if (!item) throw new Error(`unknown_ingredient:${ingredientId}`);
    if (item.category !== expectedCategory) throw new Error(`ingredient_not_${expectedCategory}`);
    if (!this.unlockedEventIds.has(item.unlockEventId)) throw new Error(`ingredient_locked:${ingredientId}`);
    return item;
  }

  private isTechniqueCompatible(techniqueId: string, ingredientId: string): boolean {
    if (!techniqueId) return true;
    const technique = this.catalogue.techniques.find((candidate) => candidate.id === techniqueId);
    return technique?.allowedIngredientIds.includes(ingredientId) ?? false;
  }

  private requireSeasoning(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= this.state.recipe.seasonings.length) throw new Error("seasoning_index_out_of_range");
    return this.state.recipe.seasonings[index]!;
  }
}

/** Keep every committed topping footprint inside its selected vessel, including on vessel changes and save restore. */
function validateRecipePlating(recipe: PrototypeRecipe): void {
  const vesselMask = prototypeVesselMaskFor(recipe.vesselId);
  if (!vesselMask) return;
  for (const slot of recipe.slots) {
    if (!slot) continue;
    if (!createFootprintContainmentTester(prototypePlatingFootprintFor(slot, recipe.vesselId), vesselMask)(slot.placement)) {
      throw new Error("topping_outside_vessel");
    }
  }
}

function isPrototypeCookingSnapshotShape(value: unknown): value is PrototypeCookingSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const snapshot = value as Partial<PrototypeCookingSnapshot>;
  const inventory = snapshot.inventory;
  return Boolean(
    snapshot.recipe && typeof snapshot.recipe === "object" && !Array.isArray(snapshot.recipe) &&
    inventory && typeof inventory === "object" && !Array.isArray(inventory) &&
    inventory.quantitiesGrams && typeof inventory.quantitiesGrams === "object" && !Array.isArray(inventory.quantitiesGrams) &&
    inventory.appliedTransactions && typeof inventory.appliedTransactions === "object" && !Array.isArray(inventory.appliedTransactions),
  );
}

function diffRecipe(previous: PrototypeCookingSnapshot["recipe"], current: PrototypeCookingSnapshot["recipe"]): string[] {
  const changes: string[] = [];
  for (const [label, before, after] of [
    ["broth", previous.broth, current.broth],
    ["noodles", previous.noodles, current.noodles],
    ["seasonings", previous.seasonings, current.seasonings],
    ["vesselId", previous.vesselId, current.vesselId],
  ] as const) if (JSON.stringify(before) !== JSON.stringify(after)) changes.push(label);
  for (let i = 0; i < 12; i++) if (JSON.stringify(previous.slots[i]) !== JSON.stringify(current.slots[i])) changes.push(`slot:${i}`);
  return changes;
}

function recipeRequirements(recipe: PrototypeRecipe): MassInventory {
  let requirements: MassInventory = {};
  const add = (ingredientId: string, quantityGrams: number) => {
    const current = Object.hasOwn(requirements, ingredientId) ? requirements[ingredientId]! : 0;
    requirements = { ...requirements, [ingredientId]: current + quantityGrams };
  };
  recipe.broth.sourceItems.forEach((line) => add(line.ingredientId, line.quantityGrams));
  recipe.seasonings.forEach((line) => add(line.ingredientId, line.quantityGrams));
  add(recipe.noodles.ingredientId, recipe.noodles.quantityGrams);
  recipe.slots.forEach((slot) => { if (slot) add(slot.ingredientId, slot.quantityGrams); });
  return requirements;
}

function sameNumericRecord(left: MassInventory, right: MassInventory): boolean {
  const keys = Object.keys(left).sort();
  return JSON.stringify(keys) === JSON.stringify(Object.keys(right).sort()) && keys.every((key) => left[key] === right[key]);
}

function requireToppingSlot(recipe: PrototypeRecipe, slotId: number): RecipeSlot {
  if (!Number.isInteger(slotId) || slotId < 0 || slotId >= 12) throw new Error("topping_slot_out_of_range");
  const slot = recipe.slots[slotId];
  if (!slot) throw new Error("topping_slot_empty");
  return slot;
}

function validateSeasoningQuantity(quantityGrams: number): void {
  if (!Number.isFinite(quantityGrams) || quantityGrams <= 0 || quantityGrams > 5) throw new Error("invalid_quantity");
}
