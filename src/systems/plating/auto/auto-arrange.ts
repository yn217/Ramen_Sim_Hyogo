import type { PrototypeRecipe, RecipeSlot } from "../../cooking/prototype/index.js";
import { containsNormalizedMaskPoint, type NormalizedPlatingMask } from "../geometry/normalized-mask.js";

export type AutoPlacement = Pick<RecipeSlot["placement"], "x" | "y" | "rotationDeg" | "scale">;

/** A vessel/data-version-specific candidate template; it defines positions only for unlocked occupied slots. */
export interface ArrangementTemplate {
  id: string;
  placements: Readonly<Record<number, AutoPlacement>>;
}

export interface AutoArrangeOptions {
  layoutVersion: string;
  mask: NormalizedPlatingMask;
  templates: readonly ArrangementTemplate[];
  /** Calculates the project/data-defined loss (overlap, visibility, distribution, etc.). */
  score: AutoArrangeScore;
}

/** Scores candidates and may expose a hard geometry-feasibility check. */
export interface AutoArrangeScore {
  (recipe: PrototypeRecipe, placements: Readonly<Record<number, RecipeSlot["placement"]>>): number;
  /** Rejects candidates that violate hard constraints; soft score penalties alone are not sufficient. */
  isFeasible?: (recipe: PrototypeRecipe, placements: Readonly<Record<number, RecipeSlot["placement"]>>) => boolean;
}

export interface AutoArrangeResult {
  recipe: PrototypeRecipe;
  templateId: string | null;
  score: number;
}

/** Picks a deterministic lowest-score template while treating locked placements as immutable constraints. */
export function autoArrangeRecipe(recipe: PrototypeRecipe, options: AutoArrangeOptions): AutoArrangeResult {
  if (recipe.slots.length !== 12) throw new Error("topping_slots_must_be_exactly_12");
  if (typeof recipe.id !== "string" || !recipe.id.trim() || typeof options.layoutVersion !== "string" || !options.layoutVersion.trim() || typeof options.score !== "function") throw new Error("invalid_auto_arrange_options");
  const active = recipe.slots.filter((slot): slot is RecipeSlot => slot !== null);
  if (active.length === 0) return { recipe: structuredClone(recipe), templateId: null, score: 0 };

  const unlockedSlotIds = active.filter((slot) => !slot.placement.locked).map((slot) => slot.slotId);
  if (unlockedSlotIds.length === 0) return { recipe: structuredClone(recipe), templateId: null, score: 0 };
  if (!Array.isArray(options.templates) || options.templates.length === 0) throw new Error("auto_arrange_templates_required");

  const ids = new Set<string>();
  let best: { id: string; score: number; rank: number; placements: Record<number, RecipeSlot["placement"]> } | undefined;
  for (const template of options.templates) {
    if (!template || typeof template.id !== "string" || !template.id.trim() || ids.has(template.id) || !template.placements || typeof template.placements !== "object" || Array.isArray(template.placements)) throw new Error("invalid_auto_arrange_template");
    ids.add(template.id);
    const templateSlotKeys = Object.keys(template.placements);
    const templateSlotIds = templateSlotKeys.map((key) => String(Number(key)) === key ? Number(key) : Number.NaN);
    if (templateSlotIds.some((slotId) => !Number.isInteger(slotId) || slotId < 0 || slotId >= 12) ||
      unlockedSlotIds.some((slotId) => !Object.hasOwn(template.placements, slotId))) throw new Error(`incomplete_auto_arrange_template:${template.id}`);

    const placements: Record<number, RecipeSlot["placement"]> = {};
    let inMask = true;
    for (const slot of active) {
      if (typeof slot.placement.locked !== "boolean") throw new Error("invalid_topping_placement");
      const candidate = slot.placement.locked ? slot.placement : template.placements[slot.slotId];
      if (!candidate || ![candidate.x, candidate.y, candidate.rotationDeg, candidate.scale].every(Number.isFinite) || candidate.scale <= 0) throw new Error(`invalid_auto_arrange_placement:${template.id}:${slot.slotId}`);
      // Locked placements are immutable, but they still constrain whether a template is valid.
      // Otherwise auto-arrange could accept a layout while a locked topping remains outside the vessel.
      if (!containsNormalizedMaskPoint(options.mask, candidate)) inMask = false;
      placements[slot.slotId] = { ...candidate, locked: slot.placement.locked };
    }
    if (!inMask) continue;

    const candidateRecipe = structuredClone(recipe);
    const candidatePlacements = structuredClone(placements);
    if (options.score.isFeasible && !options.score.isFeasible(candidateRecipe, candidatePlacements)) continue;
    const score = options.score(candidateRecipe, candidatePlacements);
    if (!Number.isFinite(score)) throw new Error(`invalid_auto_arrange_score:${template.id}`);
    const rank = stableHash(`${recipe.id}\u0000${options.layoutVersion}\u0000${template.id}`);
    if (!best || score < best.score || (score === best.score && rank < best.rank)) best = { id: template.id, score, rank, placements };
  }

  if (!best) throw new Error("no_valid_auto_arrangement");
  const arranged = structuredClone(recipe);
  for (const [slotId, placement] of Object.entries(best.placements)) arranged.slots[Number(slotId)]!.placement = placement;
  return { recipe: arranged, templateId: best.id, score: best.score };
}

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
