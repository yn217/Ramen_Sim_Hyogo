import { containsNormalizedMaskPoint, type NormalizedPlatingMask } from "../geometry/normalized-mask.js";
import type { Point2 } from "../geometry/ellipse-mask.js";

export type PlacementNudgeDirection = "up" | "down" | "left" | "right";
export type PlacementNudgeResult =
  | { accepted: true; point: Point2 }
  | { accepted: false; reason: "outside_mask" };

/** Produces a small discrete move for keyboard/button alternatives to pointer dragging. */
export function nudgeVesselPoint(
  current: Point2,
  direction: PlacementNudgeDirection,
  mask: NormalizedPlatingMask,
  step = 0.02,
): PlacementNudgeResult {
  if (!Number.isFinite(step) || step <= 0 || !containsNormalizedMaskPoint(mask, current)) throw new Error("invalid_keyboard_nudge");
  const offset = step * (direction === "left" || direction === "up" ? -1 : 1);
  const point = direction === "left" || direction === "right"
    ? { x: current.x + offset, y: current.y }
    : { x: current.x, y: current.y + offset };
  return containsNormalizedMaskPoint(mask, point) ? { accepted: true, point } : { accepted: false, reason: "outside_mask" };
}
