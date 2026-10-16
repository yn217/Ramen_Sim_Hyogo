import { PrototypeCookingSession } from "../../../core/application/prototype-cooking-session.js";
import { evaluateRecipe, type PrototypeCatalogue, type PrototypeRecipe, type PrototypeRules } from "../../cooking/prototype/index.js";
import type { MassInventory } from "../../ingredients/prototype-inventory.js";
import type { ArrangementTemplate, AutoArrangeOptions } from "../../plating/auto/auto-arrange.js";
import { containsNormalizedMaskPoint, type NormalizedPlatingMask } from "../../plating/geometry/normalized-mask.js";
import { prototypeVesselMaskFor } from "../../plating/geometry/prototype-footprints.js";
import { MemoryPrototypeCookingSavePort } from "../../save/prototype-cooking-save.js";
import { createSeededRandom, type SeededRandom } from "./prng.js";

/** Inputs for the randomized cooking/plating property harness. All data is supplied by the caller (no engine code). */
export interface CookingScenarioDeps {
  catalogue: PrototypeCatalogue;
  rules: PrototypeRules;
  unlockedEventIds: ReadonlySet<string>;
  /** Starting recipe; must have exactly 12 slots, typically all null. */
  baseRecipe: PrototypeRecipe;
  inventoryGrams: MassInventory;
  arrangement: { layoutVersion: string; mask: NormalizedPlatingMask; templates: readonly ArrangementTemplate[] };
  toppingIds: readonly string[];
  techniqueIds: readonly string[];
}

export interface PropertyViolation {
  seed: number;
  step: number;
  operation: string;
  property: string;
  detail: string;
}

export interface CookingScenarioResult {
  seed: number;
  steps: number;
  violations: PropertyViolation[];
  finalFingerprint: string;
  operationCounts: Record<string, number>;
}

/** Domain rejections the generator may legitimately trigger; any other exception is reported as a violation. */
const EXPECTED_REJECTIONS = /^(topping_slots_full|invalid_quantity|topping_slot_empty|topping_slot_out_of_range|ingredient_not_topping|technique_not_compatible|technique_locked|technique_target_out_of_range|technique_slot_out_of_range|ingredient_not_in_slot|invalid_topping_placement|topping_outside_vessel)/;

const occupiedSlots = (recipe: PrototypeRecipe): number[] => recipe.slots.flatMap((slot, index) => (slot ? [index] : []));
const fingerprint = (value: unknown): string => JSON.stringify(value);

/** Score is a deterministic overlap penalty so auto-arrange has a non-trivial choice to make. */
function overlapScore(placements: Readonly<Record<number, { x: number; y: number }>>): number {
  const points = Object.values(placements);
  let score = 0;
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      const dx = points[i]!.x - points[j]!.x;
      const dy = points[i]!.y - points[j]!.y;
      score += 1 / (0.0001 + dx * dx + dy * dy);
    }
  }
  return score;
}

/**
 * Runs one seeded sequence of valid and invalid cooking/plating operations against the real
 * PrototypeCookingSession and checks the cross-cutting invariants after every step.
 */
export function runCookingScenario(seed: number, deps: CookingScenarioDeps, steps = 40): CookingScenarioResult {
  const random: SeededRandom = createSeededRandom(seed);
  const session = new PrototypeCookingSession(deps.baseRecipe, deps.inventoryGrams, deps.catalogue, deps.rules, deps.unlockedEventIds);
  const violations: PropertyViolation[] = [];
  const operationCounts: Record<string, number> = {};
  const fail = (step: number, operation: string, property: string, detail: string): void => {
    violations.push({ seed, step, operation, property, detail });
  };
  const options: AutoArrangeOptions = {
    layoutVersion: deps.arrangement.layoutVersion,
    mask: deps.arrangement.mask,
    templates: [...deps.arrangement.templates],
    score: (_recipe, placements) => overlapScore(placements),
  };

  for (let step = 0; step < steps; step += 1) {
    const before = session.snapshot;
    const occupied = occupiedSlots(before.recipe);
    const choice = random.int(0, 9);
    const operation = ["add", "remove", "quantity", "lock", "place", "arrange", "technique", "undo_redo", "invalid_add"][choice]!;
    operationCounts[operation] = (operationCounts[operation] ?? 0) + 1;

    try {
      if (operation === "add") {
        const ingredientId = random.pick(deps.toppingIds);
        const quantity = random.int(5, 60);
        if (occupied.length >= 12) {
          try {
            session.addTopping(ingredientId, quantity);
            fail(step, operation, "capacity_12", "a 13th topping was accepted");
          } catch (error) {
            if (!(error instanceof Error) || error.message !== "topping_slots_full") fail(step, operation, "capacity_12", `unexpected rejection: ${String(error)}`);
          }
        } else {
          session.addTopping(ingredientId, quantity, { x: random.next(), y: random.next(), rotationDeg: random.int(-30, 31), scale: 1 });
        }
      } else if (operation === "remove" && occupied.length > 0) {
        session.removeTopping(random.pick(occupied));
      } else if (operation === "quantity" && occupied.length > 0) {
        session.setToppingQuantity(random.pick(occupied), random.int(5, 60));
      } else if (operation === "lock" && occupied.length > 0) {
        session.setToppingLocked(random.pick(occupied), random.next() < 0.5);
      } else if (operation === "place" && occupied.length > 0) {
        const slotId = random.pick(occupied);
        const current = before.recipe.slots[slotId]!.placement;
        const moved = { x: random.next(), y: random.next(), rotationDeg: random.int(-30, 31), scale: 0.5 + random.next(), locked: current.locked };
        if (current.locked) {
          // A locked topping must refuse to move (locked_slot_immutable); the refusal is the property, not an unexpected exception.
          try {
            session.setToppingPlacement(slotId, moved);
            fail(step, operation, "locked_slot_immutable", `locked slot ${slotId} accepted a move`);
          } catch (error) {
            if (!(error instanceof Error) || error.message !== "topping_locked") fail(step, operation, "locked_slot_immutable", `unexpected rejection: ${String(error)}`);
            else if (fingerprint(session.snapshot.recipe) !== fingerprint(before.recipe)) fail(step, operation, "rejected_operation_is_atomic", "locked move changed the recipe");
          }
        } else session.setToppingPlacement(slotId, moved);
      } else if (operation === "arrange") {
        const result = session.autoArrange(options);
        const after = result.snapshot.recipe;
        // The recipe's own vessel is the authority (the session ignores the caller's mask); containment is judged against it.
        const authoritativeMask = prototypeVesselMaskFor(after.vesselId) ?? deps.arrangement.mask;
        for (const slotId of occupied) {
          const slot = before.recipe.slots[slotId]!;
          if (slot.placement.locked && fingerprint(after.slots[slotId]?.placement) !== fingerprint(slot.placement)) {
            fail(step, operation, "locked_slot_immutable", `slot ${slotId} moved while locked`);
          }
          if (!slot.placement.locked && !containsNormalizedMaskPoint(authoritativeMask, after.slots[slotId]!.placement)) {
            fail(step, operation, "arrangement_inside_vessel", `slot ${slotId} left the vessel mask`);
          }
        }
        if (occupied.length > 0 && occupied.some((slotId) => !before.recipe.slots[slotId]!.placement.locked) && result.templateId === null) {
          fail(step, operation, "arrangement_selected", "unlocked toppings present but no template was chosen");
        }
        const again = session.autoArrange(options);
        if (fingerprint(again.snapshot.recipe) !== fingerprint(after)) fail(step, operation, "arrangement_idempotent", "a second auto-arrange changed the recipe");
      } else if (operation === "technique" && occupied.length > 0 && deps.techniqueIds.length > 0) {
        try {
          session.applyTechnique({ kind: "topping", slotId: random.pick(occupied) }, random.pick(deps.techniqueIds));
        } catch (error) {
          // Rejections (locked technique, incompatible ingredient) must leave state untouched.
          if (fingerprint(session.snapshot.recipe) !== fingerprint(before.recipe)) fail(step, operation, "rejected_operation_is_atomic", String(error));
        }
      } else if (operation === "undo_redo") {
        const undone = session.undo();
        if (fingerprint(undone.recipe) !== fingerprint(before.recipe)) {
          const redone = session.redo();
          if (fingerprint(redone.recipe) !== fingerprint(before.recipe)) fail(step, operation, "undo_redo_round_trip", "redo did not restore the recipe");
        }
      } else if (operation === "invalid_add") {
        const nonTopping = deps.catalogue.ingredients.find((item) => item.category !== "topping");
        if (nonTopping) {
          try {
            session.addTopping(nonTopping.id, 10);
            fail(step, operation, "invalid_input_rejected", `non-topping ${nonTopping.id} was accepted as a topping`);
          } catch {
            if (fingerprint(session.snapshot.recipe) !== fingerprint(before.recipe)) fail(step, operation, "rejected_operation_is_atomic", "state changed on rejection");
          }
        }
      }
    } catch (error) {
      // Only documented domain rejections are expected here; anything else (e.g. no_valid_auto_arrangement) is a finding.
      const message = error instanceof Error ? error.message : String(error);
      if (!EXPECTED_REJECTIONS.test(message)) fail(step, operation, "no_unexpected_exception", message);
      else if (fingerprint(session.snapshot.recipe) !== fingerprint(before.recipe)) fail(step, operation, "rejected_operation_is_atomic", message);
    }

    const now = session.snapshot;
    if (now.recipe.slots.length !== 12) fail(step, operation, "exactly_12_slots", `slot count ${now.recipe.slots.length}`);
    if (occupiedSlots(now.recipe).length > 12) fail(step, operation, "capacity_12", "more than 12 occupied slots");
    const first = evaluateRecipe(now.recipe, deps.catalogue, deps.rules);
    const second = evaluateRecipe(structuredClone(now.recipe), deps.catalogue, deps.rules);
    if (fingerprint(first) !== fingerprint(second)) fail(step, operation, "evaluation_deterministic", "identical recipes produced different evaluations");
    const previewed = session.preview().evaluation;
    if (fingerprint(previewed) !== fingerprint(first)) fail(step, operation, "preview_matches_evaluation", "session preview differs from direct evaluation");
  }

  // Save/load reproduces the recipe and its evaluation exactly.
  const port = new MemoryPrototypeCookingSavePort();
  const finalSnapshot = session.snapshot;
  session.save(port, `slot-${seed}`, new Date("2026-10-12T00:00:00.000Z"));
  const restored = PrototypeCookingSession.load(port, `slot-${seed}`, deps.catalogue, deps.rules, deps.unlockedEventIds).snapshot;
  if (fingerprint(restored.recipe) !== fingerprint(finalSnapshot.recipe)) fail(steps, "save", "save_round_trip", "recipe changed after save/load");
  if (fingerprint(evaluateRecipe(restored.recipe, deps.catalogue, deps.rules)) !== fingerprint(evaluateRecipe(finalSnapshot.recipe, deps.catalogue, deps.rules))) {
    fail(steps, "save", "save_round_trip", "evaluation changed after save/load");
  }

  return { seed, steps, violations, finalFingerprint: fingerprint(finalSnapshot.recipe), operationCounts };
}
