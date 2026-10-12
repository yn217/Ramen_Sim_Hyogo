import type { Point2 } from "./ellipse-mask.js";

/** Screen-space rectangle occupied by the vessel's editable canvas area. */
export interface ViewportRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function validateRect(rect: ViewportRect): void {
  if (!rect || typeof rect !== "object") throw new TypeError("invalid_viewport_rect");
  if (![rect.left, rect.top, rect.width, rect.height].every(Number.isFinite) || rect.width <= 0 || rect.height <= 0) {
    throw new RangeError("invalid_viewport_rect");
  }
}

function validatePoint(point: Point2): void {
  if (!point || typeof point !== "object") throw new TypeError("invalid_coordinate_point");
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) throw new RangeError("invalid_coordinate_point");
}

/** Converts pointer coordinates into vessel-local normalized coordinates without clamping. */
export function screenToVesselPoint(point: Point2, rect: ViewportRect): Point2 {
  validatePoint(point);
  validateRect(rect);
  return { x: (point.x - rect.left) / rect.width, y: (point.y - rect.top) / rect.height };
}

/** Converts vessel-local normalized coordinates into screen coordinates. */
export function vesselToScreenPoint(point: Point2, rect: ViewportRect): Point2 {
  validatePoint(point);
  validateRect(rect);
  return { x: rect.left + point.x * rect.width, y: rect.top + point.y * rect.height };
}

/** True only for positions within the normalized vessel rectangle. */
export function isNormalizedVesselPoint(point: Point2): boolean {
  validatePoint(point);
  return point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
}
