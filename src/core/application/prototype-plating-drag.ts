import type { PrototypeCookingSession } from "./prototype-cooking-session.js";
import { screenToVesselPoint } from "../../systems/plating/geometry/coordinate-transform.js";
import type { ViewportRect } from "../../systems/plating/geometry/coordinate-transform.js";
import type { Point2 } from "../../systems/plating/geometry/ellipse-mask.js";
import type { NormalizedPlatingMask } from "../../systems/plating/geometry/normalized-mask.js";
import { createFootprintContainmentTester } from "../../systems/plating/geometry/arrangement-geometry.js";
import { prototypePlatingFootprintFor, prototypeVesselMaskFor } from "../../systems/plating/geometry/prototype-footprints.js";
import { beginPointerDrag } from "../../systems/plating/interaction/pointer-drag.js";
import type { DragPlacement, PointerDragGesture } from "../../systems/plating/interaction/pointer-drag.js";
import { nudgeVesselPoint, type PlacementNudgeDirection } from "../../systems/plating/interaction/keyboard-nudge.js";

export type PlatingDragStart =
  | { accepted: true; slotId: number }
  | { accepted: false; reason: "locked" | "empty_slot" };

export type PlatingDragRelease =
  | { accepted: true; slotId: number; changed: boolean; placement: DragPlacement; revision: number }
  | { accepted: false; slotId: number; reason: "outside_mask"; candidate: DragPlacement; nearestBoundarySuggestion: Point2 }
  | { accepted: false; slotId: number; reason: "stale_recipe_revision" };

export type PlatingNudgeResult =
  | { accepted: true; slotId: number; changed: boolean; placement: DragPlacement; revision: number }
  | { accepted: false; slotId: number; reason: "locked" | "empty_slot" | "outside_mask" | "pointer_drag_active" };

/** Bridges a renderer pointer gesture to one atomic, undoable cooking-session edit. */
export class PrototypePlatingDrag {
  private gesture: PointerDragGesture | undefined;
  private viewport: ViewportRect | undefined;
  private recipeRevision = -1;
  private original: DragPlacement | undefined;
  private gestureVesselId: string | undefined;

  constructor(private readonly cooking: PrototypeCookingSession) {}

  nudge(slotId: number, direction: PlacementNudgeDirection, mask: NormalizedPlatingMask): PlatingNudgeResult {
    if (!Number.isInteger(slotId) || slotId < 0 || slotId >= 12) throw new RangeError("invalid_drag_slot");
    if (this.gesture) return { accepted: false, slotId, reason: "pointer_drag_active" };
    const snapshot = this.cooking.snapshot;
    const vesselMask = prototypeVesselMaskFor(snapshot.recipe.vesselId) ?? mask;
    const slot = snapshot.recipe.slots[slotId];
    if (!slot) return { accepted: false, slotId, reason: "empty_slot" };
    if (slot.placement.locked) return { accepted: false, slotId, reason: "locked" };
    const moved = nudgeVesselPoint({ x: slot.placement.x, y: slot.placement.y }, direction, vesselMask);
    if (!moved.accepted) return { accepted: false, slotId, reason: moved.reason };
    const placement = { ...slot.placement, ...moved.point };
    if (!createFootprintContainmentTester(prototypePlatingFootprintFor(slot, snapshot.recipe.vesselId), vesselMask)(placement)) {
      return { accepted: false, slotId, reason: "outside_mask" };
    }
    const changed = placement.x !== slot.placement.x || placement.y !== slot.placement.y;
    const committed = changed ? this.cooking.setToppingPlacement(slotId, placement) : snapshot;
    return { accepted: true, slotId, changed, placement, revision: committed.revision };
  }

  begin(slotId: number, pointer: Point2, viewport: ViewportRect): PlatingDragStart {
    if (this.gesture) throw new Error("pointer_drag_already_active");
    if (!Number.isInteger(slotId) || slotId < 0 || slotId >= 12) throw new RangeError("invalid_drag_slot");
    const snapshot = this.cooking.snapshot;
    const slot = snapshot.recipe.slots[slotId];
    if (!slot) return { accepted: false, reason: "empty_slot" };
    const result = beginPointerDrag({ slotId, placement: slot.placement }, screenToVesselPoint(pointer, viewport));
    if (!result.accepted) return result;
    this.gesture = result.gesture;
    this.viewport = { ...viewport };
    this.recipeRevision = snapshot.revision;
    this.original = { ...slot.placement };
    this.gestureVesselId = snapshot.recipe.vesselId;
    return { accepted: true, slotId };
  }

  move(pointer: Point2, mask: NormalizedPlatingMask): DragPlacement {
    if (!this.gesture || !this.viewport) throw new Error("pointer_drag_not_active");
    return this.gesture.moveFromScreen(pointer, this.viewport, this.vesselMaskForGesture(mask));
  }

  release(mask: NormalizedPlatingMask): PlatingDragRelease {
    if (!this.gesture || !this.original) throw new Error("pointer_drag_not_active");
    const gesture = this.gesture;
    const original = this.original;
    const expectedRevision = this.recipeRevision;
    const vesselMask = this.vesselMaskForGesture(mask);
    this.clear();
    const result = gesture.release(vesselMask);
    if (!result.accepted) return result;
    const snapshot = this.cooking.snapshot;
    if (snapshot.revision !== expectedRevision) return { accepted: false, slotId: result.slotId, reason: "stale_recipe_revision" };
    const changed = JSON.stringify(original) !== JSON.stringify(result.candidate);
    const slot = snapshot.recipe.slots[result.slotId];
    if (changed && slot) {
      const containsPlacement = createFootprintContainmentTester(prototypePlatingFootprintFor(slot, snapshot.recipe.vesselId), vesselMask);
      if (!containsPlacement(result.candidate)) {
        const nearestBoundarySuggestion = nearestFeasiblePlacement(original, result.candidate, containsPlacement);
        return {
          accepted: false,
          slotId: result.slotId,
          reason: "outside_mask",
          candidate: result.candidate,
          nearestBoundarySuggestion,
        };
      }
    }
    const committed = changed ? this.cooking.setToppingPlacement(result.slotId, result.candidate) : snapshot;
    return { accepted: true, slotId: result.slotId, changed, placement: result.candidate, revision: committed.revision };
  }

  cancel(): DragPlacement {
    if (!this.gesture) throw new Error("pointer_drag_not_active");
    const placement = this.gesture.cancel();
    this.clear();
    return placement;
  }

  private clear(): void {
    this.gesture = undefined;
    this.viewport = undefined;
    this.recipeRevision = -1;
    this.original = undefined;
    this.gestureVesselId = undefined;
  }

  private vesselMaskForGesture(fallback: NormalizedPlatingMask): NormalizedPlatingMask {
    return prototypeVesselMaskFor(this.gestureVesselId ?? this.cooking.snapshot.recipe.vesselId) ?? fallback;
  }
}

function nearestFeasiblePlacement(
  original: DragPlacement,
  candidate: DragPlacement,
  containsPlacement: (placement: DragPlacement) => boolean,
): Point2 {
  if (!containsPlacement(original)) return { x: original.x, y: original.y };
  let inside = 0;
  let outside = 1;
  for (let iteration = 0; iteration < 24; iteration += 1) {
    const progress = (inside + outside) / 2;
    const probe = {
      ...original,
      x: original.x + (candidate.x - original.x) * progress,
      y: original.y + (candidate.y - original.y) * progress,
    };
    if (containsPlacement(probe)) inside = progress;
    else outside = progress;
  }
  return {
    x: original.x + (candidate.x - original.x) * inside,
    y: original.y + (candidate.y - original.y) * inside,
  };
}
