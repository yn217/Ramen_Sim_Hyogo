import { readFileSync } from "node:fs";

export type FlavorAxis = "sweet" | "salty" | "sour" | "bitter" | "umami" | "aroma" | "fat";
export type Flavor = Record<FlavorAxis, number>;
export interface PrototypeIngredient { id: string; category: string; referenceQuantityGrams: number; costCoinsPerReference: number; baseFlavor: Flavor; visualAssetId: string; unlockEventId: string; tags?: string[]; }
export interface TechniqueRule { id: string; allowedIngredientIds: string[]; flavorDeltaPerReference: Flavor; resultState: string; visualAssetId: string | null; unlockEventId?: string; interactionMode: "single_press"; }
export interface PrototypeRecipe { id: string; rulesVersion?: string; style: "ramen"; broth: { sourceItems: Array<{ ingredientId: string; quantityGrams: number; techniqueId: string }>; volumeMl: number; visualAssetId: string }; noodles: { ingredientId: string; quantityGrams: number; visualAssetId: string }; seasonings: Array<{ ingredientId: string; quantityGrams: number; techniqueId: string }>; slots: Array<RecipeSlot | null>; vesselId: string; }
export interface RecipeSlot { slotId: number; ingredientId: string; quantityGrams: number; portion: number; techniqueId: string | null; variantState: string; visualAssetId: string | null; placement: { x: number; y: number; rotationDeg: number; scale: number; locked: boolean }; }
export interface PrototypeCatalogue { ingredients: PrototypeIngredient[]; techniques: TechniqueRule[]; }
export interface PrototypeRules { rulesVersion: string; limits: { toppingSlots: number; scoreMin: number; scoreMax: number }; axes: FlavorAxis[]; baseTaste: number; idealFlavor: Flavor; distanceWeights: Flavor; excessPenalty: Array<{ axis: FlavorAxis; above: number; rate: number }>; toppingOverQuantityPenalty: { thresholdMultipleOfReference: number; pointsPerExtraMultiple: number }; }
export interface EvaluationResult { rulesVersion: string; flavor: Flavor; scores: { taste: number; texture: number; visual: number; novelty: number; regionalIdentity: number; costEfficiency: number }; totalIngredientCostCoins: number; topDiagnostic: { axis: string; direction: "high" | "low" }; }

export function loadPrototypeCatalog(ingredientsPath: string, techniquesPath: string): PrototypeCatalogue {
  return { ingredients: JSON.parse(readFileSync(ingredientsPath, "utf8")).ingredients, techniques: JSON.parse(readFileSync(techniquesPath, "utf8")).techniques };
}
const clamp = (n: number, min = 0, max = 100) => Math.min(max, Math.max(min, Math.round(n)));
const emptyFlavor = (): Flavor => ({ sweet: 0, salty: 0, sour: 0, bitter: 0, umami: 0, aroma: 0, fat: 0 });
function ingredient(c: PrototypeCatalogue, id: string) { const found = c.ingredients.find(x => x.id === id); if (!found) throw new Error(`unknown_ingredient:${id}`); return found; }
function technique(c: PrototypeCatalogue, id: string) { const found = c.techniques.find(x => x.id === id); if (!found) throw new Error(`unknown_technique:${id}`); if (found.interactionMode !== "single_press") throw new Error(`unsupported_technique_interaction:${id}`); return found; }
function validateQuantity(q: number, max?: number) { if (!Number.isFinite(q) || q <= 0 || (max !== undefined && q > max)) throw new Error("invalid_quantity"); }
function addLine(flavor: Flavor, item: PrototypeIngredient, quantity: number, tech: TechniqueRule | undefined) { const scale = quantity / item.referenceQuantityGrams; for (const axis of Object.keys(flavor) as FlavorAxis[]) flavor[axis] += (item.baseFlavor[axis] + (tech?.flavorDeltaPerReference[axis] ?? 0)) * scale; }
export function validateRecipe(recipe: PrototypeRecipe, catalogue: PrototypeCatalogue, rules: PrototypeRules): void {
  if (recipe.style !== "ramen" || recipe.slots.length !== rules.limits.toppingSlots) throw new Error("topping_slots_must_be_exactly_12");
  for (const line of [...recipe.broth.sourceItems, ...recipe.seasonings, recipe.noodles]) { const item = ingredient(catalogue, line.ingredientId); validateQuantity(line.quantityGrams, item.category === "seasoning" ? 5 : undefined); if ("techniqueId" in line && line.techniqueId) { const t = technique(catalogue, line.techniqueId); if (!t.allowedIngredientIds.includes(item.id)) throw new Error("technique_not_compatible"); } }
  recipe.slots.forEach((slot, i) => { if (!slot) return; if (slot.slotId !== i) throw new Error("slot_id_mismatch"); const item = ingredient(catalogue, slot.ingredientId); validateQuantity(slot.quantityGrams); if (slot.techniqueId) { const t = technique(catalogue, slot.techniqueId); if (!t.allowedIngredientIds.includes(item.id)) throw new Error("technique_not_compatible"); } });
}
export function applyTechnique(recipe: PrototypeRecipe, slotId: number, techniqueId: string, catalogue: PrototypeCatalogue, unlockedEventIds: ReadonlySet<string> = new Set()): PrototypeRecipe {
  if (!Number.isInteger(slotId) || slotId < 0 || slotId >= 12) throw new Error("technique_slot_out_of_range");
  const slot = recipe.slots[slotId];
  if (!slot) throw new Error("ingredient_not_in_slot");
  const item = ingredient(catalogue, slot.ingredientId);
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
    if (!rule.allowedIngredientIds.includes(line.ingredientId)) throw new Error("technique_not_compatible");
    return { ...recipe, broth: { ...recipe.broth, sourceItems: recipe.broth.sourceItems.map((entry, i) => i === index ? { ...entry, techniqueId } : entry) } };
  }
  if (target.kind === "seasoning") {
    const index = target.index;
    const line = recipe.seasonings[index];
    if (!Number.isInteger(index) || !line) throw new Error("technique_target_out_of_range");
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
export function evaluateRecipe(recipe: PrototypeRecipe, catalogue: PrototypeCatalogue, rules: PrototypeRules): EvaluationResult {
  validateRecipe(recipe, catalogue, rules); const flavor = emptyFlavor(); let cost = 0; const add = (id: string, q: number, tid?: string | null) => { const item = ingredient(catalogue, id); const t = tid ? technique(catalogue, tid) : undefined; addLine(flavor, item, q, t); cost += Math.ceil(item.costCoinsPerReference * q / item.referenceQuantityGrams); return item; };
  recipe.broth.sourceItems.forEach(x => add(x.ingredientId, x.quantityGrams, x.techniqueId)); recipe.seasonings.forEach(x => add(x.ingredientId, x.quantityGrams, x.techniqueId)); const noodle = ingredient(catalogue, recipe.noodles.ingredientId); validateQuantity(recipe.noodles.quantityGrams); cost += Math.ceil(noodle.costCoinsPerReference * recipe.noodles.quantityGrams / noodle.referenceQuantityGrams); const occupied = recipe.slots.filter(Boolean) as RecipeSlot[]; occupied.forEach(x => add(x.ingredientId, x.quantityGrams, x.techniqueId));
  let distance = 0; let portionPenalty = 0; for (const axis of rules.axes) { distance += Math.abs(flavor[axis] - rules.idealFlavor[axis]) * rules.distanceWeights[axis]; for (const p of rules.excessPenalty) if (p.axis === axis) distance += Math.max(0, flavor[axis] - p.above) * p.rate; } for (const x of occupied) { const item = ingredient(catalogue, x.ingredientId); portionPenalty += Math.max(0, x.quantityGrams / item.referenceQuantityGrams - rules.toppingOverQuantityPenalty.thresholdMultipleOfReference) * rules.toppingOverQuantityPenalty.pointsPerExtraMultiple; }
  // Prototype catalogs mark special local toppings with the regional tag.
  const regionalToppingCount = occupied.filter(x => ingredient(catalogue, x.ingredientId).tags?.includes("regional")).length;
  const scores = { taste: clamp(rules.baseTaste - distance - portionPenalty), texture: clamp(65 + 4 * occupied.length + 8 + 4 * (occupied.some(x => x.techniqueId === "tech.roast_onion") ? 1 : 0)), visual: clamp(60 + 8 * occupied.length), novelty: clamp(20 + 10 * regionalToppingCount + 5 * (occupied.some(x => x.techniqueId === "tech.roast_onion") ? 1 : 0)), regionalIdentity: clamp(20 + 20 * regionalToppingCount), costEfficiency: clamp(100 - Math.round(cost * 0.45)) };
  let top: FlavorAxis = rules.axes[0] ?? "sweet"; let max = -1; for (const axis of rules.axes) { const d = Math.abs(flavor[axis] - rules.idealFlavor[axis]) * rules.distanceWeights[axis]; if (d > max) { max = d; top = axis; } }
  const direction = flavor[top] > rules.idealFlavor[top] ? "high" : "low";
  for (const axis of rules.axes) flavor[axis] = Math.round(flavor[axis] * 10000) / 10000;
  return { rulesVersion: rules.rulesVersion, flavor, scores, totalIngredientCostCoins: cost, topDiagnostic: { axis: top, direction } };
}
