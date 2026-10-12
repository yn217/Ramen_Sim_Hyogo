import type { Point2 } from "../geometry/ellipse-mask.js";
import { containsNormalizedMaskPoint, nearestNormalizedMaskPoint, type NormalizedPlatingMask } from "../geometry/normalized-mask.js";
import { screenToVesselPoint } from "../geometry/coordinate-transform.js";
import type { ViewportRect } from "../geometry/coordinate-transform.js";

/** Persistent placement data owned by the recipe/domain layer. */
export interface DragPlacement {
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
  locked: boolean;
}

export interface DraggableSlot {
  slotId: number;
  placement: DragPlacement;
}

export type DragStartResult =
  | { accepted: true; gesture: PointerDragGesture }
  | { accepted: false; reason: "locked" };

export type DragReleaseResult =
  | { accepted: true; slotId: number; candidate: DragPlacement }
  | { accepted: false; slotId: number; reason: "outside_mask"; candidate: DragPlacement; nearestBoundarySuggestion: Point2 };

/** One pointer gesture. It only produces immutable previews/candidates; callers commit via a domain command. */
export class PointerDragGesture {
  private readonly original: DragPlacement;
  private readonly grabOffset: Point2;
  private preview: DragPlacement;
  private active = true;

  private constructor(
    readonly slotId: number,
    placement: DragPlacement,
    pointerDown: Point2,
  ) {
    this.original = { ...placement };
    this.preview = { ...placement };
    this.grabOffset = { x: placement.x - pointerDown.x, y: placement.y - pointerDown.y };
  }

  static begin(slot: DraggableSlot, pointerDown: Point2): DragStartResult {
    validateSlot(slot);
    validatePoint(pointerDown);
    if (slot.placement.locked) return { accepted: false, reason: "locked" };
    return { accepted: true, gesture: new PointerDragGesture(slot.slotId, slot.placement, pointerDown) };
  }

  /** Update preview from a vessel-local normalized point; persistent state is never mutated. */
  move(pointer: Point2, mask: NormalizedPlatingMask): DragPlacement {
    this.assertActive();
    validatePoint(pointer);
    const candidate = {
      ...this.original,
      x: pointer.x + this.grabOffset.x,
      y: pointer.y + this.grabOffset.y,
    };
    this.preview = { ...candidate };
    // Validate the mask and candidate here while deliberately preserving out-of-mask previews.
    containsNormalizedMaskPoint(mask, { x: candidate.x, y: candidate.y });
    return { ...this.preview };
  }

  /** Convert a screen pointer through the shared viewport transform, then update preview. */
  moveFromScreen(pointer: Point2, viewport: ViewportRect, mask: NormalizedPlatingMask): DragPlacement {
    return this.move(screenToVesselPoint(pointer, viewport), mask);
  }

  /** Return a candidate only; the application layer decides whether/how to commit it. */
  release(mask: NormalizedPlatingMask): DragReleaseResult {
    this.assertActive();
    this.active = false;
    const candidate = { ...this.preview };
    if (containsNormalizedMaskPoint(mask, { x: candidate.x, y: candidate.y })) {
      return { accepted: true, slotId: this.slotId, candidate };
    }
    return {
      accepted: false,
      slotId: this.slotId,
      reason: "outside_mask",
      candidate,
      nearestBoundarySuggestion: nearestNormalizedMaskPoint(mask, { x: candidate.x, y: candidate.y }),
    };
  }

  /** Cancel is non-mutating and returns the exact starting placement. */
  cancel(): DragPlacement {
    this.assertActive();
    this.active = false;
    return { ...this.original };
  }

  private assertActive(): void {
    if (!this.active) throw new Error("pointer_drag_gesture_finished");
  }
}

export function beginPointerDrag(slot: DraggableSlot, pointerDown: Point2): DragStartResult {
  return PointerDragGesture.begin(slot, pointerDown);
}

function validatePoint(point: Point2): void {
  if (!point || typeof point !== "object" || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new RangeError("invalid_drag_pointer");
  }
}

function validateSlot(slot: DraggableSlot): void {
  if (!slot || typeof slot !== "object" || !Number.isInteger(slot.slotId) || slot.slotId < 0 || slot.slotId >= 12) {
    throw new RangeError("invalid_drag_slot");
  }
  const p = slot.placement;
  if (!p || typeof p !== "object" || ![p.x, p.y, p.rotationDeg, p.scale].every(Number.isFinite) || p.scale <= 0 || typeof p.locked !== "boolean") {
    throw new RangeError("invalid_drag_placement");
  }
}
