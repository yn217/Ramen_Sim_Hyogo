export type FlavorAxis = "sweet" | "salty" | "sour" | "bitter" | "umami" | "aroma" | "fat";
export type Flavor = Record<FlavorAxis, number>;
export interface PrototypeIngredient { id: string; category: string; referenceQuantityGrams: number; costCoinsPerReference: number; baseFlavor: Flavor; visualAssetId: string; unlockEventId: string; tags?: string[]; }
export interface TechniqueRule { id: string; allowedIngredientIds: string[]; flavorDeltaPerReference: Flavor; resultState: string; visualAssetId: string | null; unlockEventId?: string; interactionMode: "single_press"; }
export type RecipeStyle = "ramen" | "tsukemen";
export interface PrototypeRecipe { id: string; rulesVersion?: string; seasoningDoseMasterVersion?: string; style: RecipeStyle; broth: { sourceItems: Array<{ ingredientId: string; quantityGrams: number; techniqueId: string }>; volumeMl: number; visualAssetId: string }; noodles: { ingredientId: string; quantityGrams: number; visualAssetId: string }; seasonings: Array<{ ingredientId: string; quantityGrams: number; techniqueId: string; doseMasterVersion?: string }>; slots: Array<RecipeSlot | null>; vesselId: string; }
export interface RecipeSlot { slotId: number; ingredientId: string; quantityGrams: number; portion: number; techniqueId: string | null; variantState: string; visualAssetId: string | null; placement: { x: number; y: number; rotationDeg: number; scale: number; locked: boolean }; }
export interface PrototypeCatalogue { ingredients: PrototypeIngredient[]; techniques: TechniqueRule[]; vesselStyles?: Readonly<Record<string, readonly RecipeStyle[]>>; }
export interface PrototypeRules { rulesVersion: string; limits: { toppingSlots: number; scoreMin: number; scoreMax: number }; axes: FlavorAxis[]; baseTaste: number; idealFlavor: Flavor; distanceWeights: Flavor; excessPenalty: Array<{ axis: FlavorAxis; above: number; rate: number }>; toppingOverQuantityPenalty: { thresholdMultipleOfReference: number; pointsPerExtraMultiple: number }; tasteSoftFloor?: { startDistance: number; decayDistance: number }; }
export interface EvaluationResult { rulesVersion: string; flavor: Flavor; scores: { taste: number; texture: number; visual: number; novelty: number; regionalIdentity: number; costEfficiency: number }; totalIngredientCostCoins: number; topDiagnostic: { axis: string; direction: "high" | "low" }; }

const flavorAxes: FlavorAxis[] = ["sweet", "salty", "sour", "bitter", "umami", "aroma", "fat"];

/** Builds a browser-safe prototype catalogue from already-loaded JSON values. */
export function createPrototypeCatalog(ingredientsSource: unknown, techniquesSource: unknown, vesselsSource?: unknown): PrototypeCatalogue {
  const ingredientsDoc = record(ingredientsSource, "invalid_ingredient_catalog");
  const techniquesDoc = record(techniquesSource, "invalid_technique_catalog");
  assertPrototypeDocument(ingredientsDoc, "ingredients");
  assertPrototypeDocument(techniquesDoc, "techniques");
  if (ingredientsDoc.rulesVersion !== techniquesDoc.rulesVersion) throw new Error("prototype_catalog_rules_version_mismatch");
  if (!Array.isArray(ingredientsDoc.ingredients) || !Array.isArray(techniquesDoc.techniques)) throw new Error("invalid_prototype_catalog_entries");

  const ingredients = ingredientsDoc.ingredients.map((entry) => validateIngredient(entry));
  const techniques = techniquesDoc.techniques.map((entry) => validateTechnique(entry));
  const ingredientIds = new Set<string>();
  for (const item of ingredients) {
    if (ingredientIds.has(item.id)) throw new Error(`duplicate_ingredient:${item.id}`);
    ingredientIds.add(item.id);
  }
  const techniqueIds = new Set<string>();
  for (const item of techniques) {
    if (techniqueIds.has(item.id)) throw new Error(`duplicate_technique:${item.id}`);
    techniqueIds.add(item.id);
    for (const ingredientId of item.allowedIngredientIds) if (!ingredientIds.has(ingredientId)) throw new Error(`unknown_ingredient:${ingredientId}`);
  }
  return structuredClone({ ingredients, techniques, ...(vesselsSource === undefined ? {} : { vesselStyles: validateVesselStyles(vesselsSource) }) });
}

function validateVesselStyles(source: unknown): Record<string, RecipeStyle[]> {
  const document = record(source, "invalid_vessel_catalog");
  if (document.schemaVersion !== 1 || !Array.isArray(document.vessels)) throw new Error("invalid_vessel_catalog");
  const result: Record<string, RecipeStyle[]> = {};
  for (const value of document.vessels) {
    const vessel = record(value, "invalid_vessel_catalog_entry");
    if (typeof vessel.id !== "string" || !vessel.id.trim() || Object.hasOwn(result, vessel.id) ||
      !Array.isArray(vessel.allowedStyles) || vessel.allowedStyles.length === 0 ||
      vessel.allowedStyles.some((style) => style !== "ramen" && style !== "tsukemen") ||
      new Set(vessel.allowedStyles).size !== vessel.allowedStyles.length) throw new Error("invalid_vessel_catalog_entry");
    result[vessel.id] = [...vessel.allowedStyles] as RecipeStyle[];
  }
  return result;
}

function record(value: unknown, errorCode: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(errorCode);
  return value as Record<string, unknown>;
}

function assertPrototypeDocument(value: Record<string, unknown>, key: "ingredients" | "techniques"): void {
  if (value.schemaVersion !== 1 || value.status !== "prototype_balancing_only" || typeof value.rulesVersion !== "string" || !value.rulesVersion.trim() || !(key in value)) {
    throw new Error(`invalid_${key === "ingredients" ? "ingredient" : "technique"}_catalog`);
  }
}

function validateFlavor(value: unknown): Flavor {
  const flavor = record(value, "invalid_ingredient_flavor");
  if (flavorAxes.some((axis) => typeof flavor[axis] !== "number" || !Number.isFinite(flavor[axis]) || (flavor[axis] as number) < 0 || (flavor[axis] as number) > 100)) throw new Error("invalid_ingredient_flavor");
  return Object.fromEntries(flavorAxes.map((axis) => [axis, flavor[axis]])) as Flavor;
}

function validateFlavorDelta(value: unknown): Flavor {
  const delta = record(value, "invalid_technique_flavor_delta");
  if (flavorAxes.some((axis) => typeof delta[axis] !== "number" || !Number.isFinite(delta[axis]) || Math.abs(delta[axis] as number) > 100)) throw new Error("invalid_technique_flavor_delta");
  return Object.fromEntries(flavorAxes.map((axis) => [axis, delta[axis]])) as Flavor;
}

function validateIngredient(value: unknown): PrototypeIngredient {
  const item = record(value, "invalid_prototype_ingredient");
  if (typeof item.id !== "string" || !item.id.trim() || typeof item.category !== "string" || !item.category.trim() ||
    typeof item.unit !== "string" || !item.unit.trim() || typeof item.referenceQuantityGrams !== "number" || !Number.isFinite(item.referenceQuantityGrams) || item.referenceQuantityGrams <= 0 ||
    typeof item.costCoinsPerReference !== "number" || !Number.isSafeInteger(item.costCoinsPerReference) || item.costCoinsPerReference < 0 ||
    typeof item.visualAssetId !== "string" || !item.visualAssetId.trim() || typeof item.unlockEventId !== "string" || !item.unlockEventId.trim() ||
    (item.tags !== undefined && (!Array.isArray(item.tags) || item.tags.some((tag) => typeof tag !== "string")))) throw new Error("invalid_prototype_ingredient");
  return {
    id: item.id,
    category: item.category,
    referenceQuantityGrams: item.referenceQuantityGrams,
    costCoinsPerReference: item.costCoinsPerReference,
    baseFlavor: validateFlavor(item.baseFlavor),
    visualAssetId: item.visualAssetId,
    unlockEventId: item.unlockEventId,
    ...(item.tags ? { tags: [...item.tags as string[]] } : {}),
  };
}

function validateTechnique(value: unknown): TechniqueRule {
  const item = record(value, "invalid_prototype_technique");
  if (typeof item.id !== "string" || !item.id.trim() || !Array.isArray(item.allowedIngredientIds) || item.allowedIngredientIds.length === 0 ||
    item.allowedIngredientIds.some((id) => typeof id !== "string" || !id.trim()) || typeof item.unlockEventId !== "string" || !item.unlockEventId.trim() ||
    typeof item.resultState !== "string" || !item.resultState.trim() || (item.visualAssetId !== null && (typeof item.visualAssetId !== "string" || !item.visualAssetId.trim())) ||
    item.interactionMode !== "single_press") throw new Error("invalid_prototype_technique");
  return {
    id: item.id,
    allowedIngredientIds: [...item.allowedIngredientIds as string[]],
    flavorDeltaPerReference: validateFlavorDelta(item.flavorDeltaPerReference),
    resultState: item.resultState,
    visualAssetId: item.visualAssetId as string | null,
    unlockEventId: item.unlockEventId,
    interactionMode: "single_press",
  };
}
const clamp = (n: number, min = 0, max = 100) => Math.min(max, Math.max(min, Math.round(n)));
const emptyFlavor = (): Flavor => ({ sweet: 0, salty: 0, sour: 0, bitter: 0, umami: 0, aroma: 0, fat: 0 });
function ingredient(c: PrototypeCatalogue, id: string) { const found = c.ingredients.find(x => x.id === id); if (!found) throw new Error(`unknown_ingredient:${id}`); return found; }
function technique(c: PrototypeCatalogue, id: string) { const found = c.techniques.find(x => x.id === id); if (!found) throw new Error(`unknown_technique:${id}`); if (found.interactionMode !== "single_press") throw new Error(`unsupported_technique_interaction:${id}`); return found; }
function validateQuantity(q: number, max?: number) { if (!Number.isFinite(q) || q <= 0 || (max !== undefined && q > max)) throw new Error("invalid_quantity"); }
function addLine(flavor: Flavor, item: PrototypeIngredient, quantity: number, tech: TechniqueRule | undefined) { const scale = quantity / item.referenceQuantityGrams; for (const axis of Object.keys(flavor) as FlavorAxis[]) flavor[axis] += (item.baseFlavor[axis] + (tech?.flavorDeltaPerReference[axis] ?? 0)) * scale; }
export function validateRecipe(recipe: PrototypeRecipe, catalogue: PrototypeCatalogue, rules: PrototypeRules): void {
  if (recipe.style !== "ramen" && recipe.style !== "tsukemen") throw new Error("invalid_recipe_style");
  if (recipe.slots.length !== rules.limits.toppingSlots) throw new Error("topping_slots_must_be_exactly_12");
  if (typeof recipe.vesselId !== "string" || !recipe.vesselId.trim()) throw new Error("invalid_vessel_id");
  if (catalogue.vesselStyles) {
    const allowedStyles = Object.hasOwn(catalogue.vesselStyles, recipe.vesselId) ? catalogue.vesselStyles[recipe.vesselId] : undefined;
    if (!allowedStyles) throw new Error("invalid_vessel_id");
    if (!allowedStyles.includes(recipe.style)) throw new Error("vessel_style_mismatch");
  }
  if (recipe.seasoningDoseMasterVersion !== undefined && (typeof recipe.seasoningDoseMasterVersion !== "string" || !recipe.seasoningDoseMasterVersion.trim())) throw new Error("invalid_seasoning_dose_master_version");
  validateQuantity(recipe.broth.volumeMl);
  for (const line of recipe.broth.sourceItems) validateRecipeLine(line, "broth_source", catalogue);
  for (const line of recipe.seasonings) {
    if (line.doseMasterVersion !== undefined && (typeof line.doseMasterVersion !== "string" || !line.doseMasterVersion.trim())) throw new Error("invalid_seasoning_dose_master_version");
    validateRecipeLine(line, "seasoning", catalogue);
  }
  validateRecipeLine(recipe.noodles, "noodle", catalogue);
  recipe.slots.forEach((slot, i) => { if (!slot) return; if (slot.slotId !== i) throw new Error("slot_id_mismatch"); const item = ingredient(catalogue, slot.ingredientId); if (item.category !== "topping") throw new Error("ingredient_not_topping"); validateQuantity(slot.quantityGrams); if (!Number.isFinite(slot.portion) || slot.portion !== slot.quantityGrams / item.referenceQuantityGrams) throw new Error("topping_portion_mismatch"); const p = slot.placement; if (![p.x, p.y, p.rotationDeg, p.scale].every(Number.isFinite) || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1 || p.scale <= 0 || typeof p.locked !== "boolean") throw new Error("invalid_topping_placement"); if (slot.techniqueId) { const t = technique(catalogue, slot.techniqueId); if (!t.allowedIngredientIds.includes(item.id)) throw new Error("technique_not_compatible"); } });
}
function validateRecipeLine(line: { ingredientId: string; quantityGrams: number; techniqueId?: string | null }, expectedCategory: string, catalogue: PrototypeCatalogue): void {
  const item = ingredient(catalogue, line.ingredientId);
  if (item.category !== expectedCategory) throw new Error(`ingredient_category_mismatch:${expectedCategory}`);
  validateQuantity(line.quantityGrams, expectedCategory === "seasoning" ? 5 : undefined);
  if (line.techniqueId) {
    const applied = technique(catalogue, line.techniqueId);
    if (!applied.allowedIngredientIds.includes(item.id)) throw new Error("technique_not_compatible");
  }
}
export function applyTechnique(recipe: PrototypeRecipe, slotId: number, techniqueId: string, catalogue: PrototypeCatalogue, unlockedEventIds: ReadonlySet<string> = new Set()): PrototypeRecipe {
  if (recipe.slots.length !== 12) throw new Error("topping_slots_must_be_exactly_12");
  if (!Number.isInteger(slotId) || slotId < 0 || slotId >= 12) throw new Error("technique_slot_out_of_range");
  const slot = recipe.slots[slotId];
  if (!slot) throw new Error("ingredient_not_in_slot");
  if (slot.slotId !== slotId) throw new Error("slot_id_mismatch");
  const item = ingredient(catalogue, slot.ingredientId);
  if (item.category !== "topping") throw new Error("ingredient_not_topping");
  const rule = technique(catalogue, techniqueId);
  if (rule.unlockEventId && !unlockedEventIds.has(rule.unlockEventId)) throw new Error(`technique_locked:${techniqueId}`);
  if (!rule.allowedIngredientIds.includes(slot.ingredientId)) throw new Error("technique_not_compatible");
  return { ...recipe, slots: recipe.slots.map((current, index) => index === slotId && current ? { ...current, techniqueId, variantState: rule.resultState, visualAssetId: rule.visualAssetId ?? item.visualAssetId } : current) };
}

export type TechniqueTarget =
  | { kind: "broth"; sourceIndex: number }
  | { kind: "seasoning"; index: number }
  | { kind: "topping"; slotId: number };

/** Applies a selected cooking method to its declared recipe component. No timers or animation state enter the result. */
export function applyTechniqueToTarget(recipe: PrototypeRecipe, target: TechniqueTarget, techniqueId: string, catalogue: PrototypeCatalogue, unlockedEventIds: ReadonlySet<string> = new Set()): PrototypeRecipe {
  const rule = technique(catalogue, techniqueId);
  if (rule.unlockEventId && !unlockedEventIds.has(rule.unlockEventId)) throw new Error(`technique_locked:${techniqueId}`);
  if (target.kind === "broth") {
    const index = target.sourceIndex;
    const line = recipe.broth.sourceItems[index];
    if (!Number.isInteger(index) || !line) throw new Error("technique_target_out_of_range");
    if (ingredient(catalogue, line.ingredientId).category !== "broth_source") throw new Error("ingredient_category_mismatch:broth_source");
    if (!rule.allowedIngredientIds.includes(line.ingredientId)) throw new Error("technique_not_compatible");
    return { ...recipe, broth: { ...recipe.broth, visualAssetId: rule.visualAssetId ?? recipe.broth.visualAssetId, sourceItems: recipe.broth.sourceItems.map((entry, i) => i === index ? { ...entry, techniqueId } : entry) } };
  }
  if (target.kind === "seasoning") {
    const index = target.index;
    const line = recipe.seasonings[index];
    if (!Number.isInteger(index) || !line) throw new Error("technique_target_out_of_range");
    if (ingredient(catalogue, line.ingredientId).category !== "seasoning") throw new Error("ingredient_category_mismatch:seasoning");
    if (!rule.allowedIngredientIds.includes(line.ingredientId)) throw new Error("technique_not_compatible");
    return { ...recipe, seasonings: recipe.seasonings.map((entry, i) => i === index ? { ...entry, techniqueId } : entry) };
  }
  return applyTechnique(recipe, target.slotId, techniqueId, catalogue, unlockedEventIds);
}

export function validateRecipeUnlocks(recipe: PrototypeRecipe, catalogue: PrototypeCatalogue, unlockedEventIds: ReadonlySet<string>): void {
  const used = [...recipe.broth.sourceItems, ...recipe.seasonings, recipe.noodles, ...recipe.slots.filter((slot): slot is RecipeSlot => slot !== null)];
  for (const line of used) {
    const item = ingredient(catalogue, line.ingredientId);
    if (item.unlockEventId && !unlockedEventIds.has(item.unlockEventId)) throw new Error(`ingredient_locked:${item.id}`);
    if ("techniqueId" in line && line.techniqueId) {
      const applied = technique(catalogue, line.techniqueId);
      if (applied.unlockEventId && !unlockedEventIds.has(applied.unlockEventId)) throw new Error(`technique_locked:${applied.id}`);
    }
  }
}
/** Linear below the soft-floor start (so golden fixtures are unchanged); beyond it the score decays smoothly instead of pinning at 0. */
export function tasteFromPenalty(rules: PrototypeRules, penalty: number): number {
  const soft = rules.tasteSoftFloor;
  if (!soft || penalty <= soft.startDistance) return rules.baseTaste - penalty;
  return (rules.baseTaste - soft.startDistance) * Math.exp(-(penalty - soft.startDistance) / soft.decayDistance);
}

export function evaluateRecipe(recipe: PrototypeRecipe, catalogue: PrototypeCatalogue, rules: PrototypeRules): EvaluationResult {
  validateRecipe(recipe, catalogue, rules); const flavor = emptyFlavor(); let cost = 0; const add = (id: string, q: number, tid?: string | null) => { const item = ingredient(catalogue, id); const t = tid ? technique(catalogue, tid) : undefined; addLine(flavor, item, q, t); cost += Math.ceil(item.costCoinsPerReference * q / item.referenceQuantityGrams); return item; };
  recipe.broth.sourceItems.forEach(x => add(x.ingredientId, x.quantityGrams, x.techniqueId)); recipe.seasonings.forEach(x => add(x.ingredientId, x.quantityGrams, x.techniqueId)); const noodle = ingredient(catalogue, recipe.noodles.ingredientId); validateQuantity(recipe.noodles.quantityGrams); cost += Math.ceil(noodle.costCoinsPerReference * recipe.noodles.quantityGrams / noodle.referenceQuantityGrams); const occupied = recipe.slots.filter(Boolean) as RecipeSlot[]; occupied.forEach(x => add(x.ingredientId, x.quantityGrams, x.techniqueId));
  let distance = 0; let portionPenalty = 0; for (const axis of rules.axes) { distance += Math.abs(flavor[axis] - rules.idealFlavor[axis]) * rules.distanceWeights[axis]; for (const p of rules.excessPenalty) if (p.axis === axis) distance += Math.max(0, flavor[axis] - p.above) * p.rate; } for (const x of occupied) { const item = ingredient(catalogue, x.ingredientId); portionPenalty += Math.max(0, x.quantityGrams / item.referenceQuantityGrams - rules.toppingOverQuantityPenalty.thresholdMultipleOfReference) * rules.toppingOverQuantityPenalty.pointsPerExtraMultiple; }
  // Prototype catalogs mark special local toppings with the regional tag.
  const regionalToppingCount = occupied.filter(x => ingredient(catalogue, x.ingredientId).tags?.includes("regional")).length;
  const scores = { taste: clamp(tasteFromPenalty(rules, distance + portionPenalty)), texture: clamp(65 + 4 * occupied.length + 8 + 4 * (occupied.some(x => x.techniqueId === "tech.roast_onion") ? 1 : 0)), visual: clamp(60 + 8 * occupied.length), novelty: clamp(20 + 10 * regionalToppingCount + 5 * (occupied.some(x => x.techniqueId === "tech.roast_onion") ? 1 : 0)), regionalIdentity: clamp(20 + 20 * regionalToppingCount), costEfficiency: clamp(100 - Math.round(cost * 0.45)) };
  let top: FlavorAxis = rules.axes[0] ?? "sweet"; let max = -1; for (const axis of rules.axes) { const d = Math.abs(flavor[axis] - rules.idealFlavor[axis]) * rules.distanceWeights[axis]; if (d > max) { max = d; top = axis; } }
  const direction = flavor[top] > rules.idealFlavor[top] ? "high" : "low";
  for (const axis of rules.axes) flavor[axis] = Math.round(flavor[axis] * 10000) / 10000;
  return { rulesVersion: rules.rulesVersion, flavor, scores, totalIngredientCostCoins: cost, topDiagnostic: { axis: top, direction } };
}
