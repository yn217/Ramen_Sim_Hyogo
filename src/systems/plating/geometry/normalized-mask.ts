import { clampPointToEllipse, containsPoint as containsEllipsePoint, type EllipseMask, type Point2 } from "./ellipse-mask.js";
import { validateOccupiedBitmapMask, type OccupiedBitmapMask } from "./alpha-occupancy-mask.js";

export type NormalizedPlatingMask = EllipseMask | OccupiedBitmapMask;

export interface MaskedSpriteTransform {
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
}

export interface NormalizedSpriteFootprint {
  mask: OccupiedBitmapMask;
  width: number;
  height: number;
}

export function containsNormalizedMaskPoint(mask: NormalizedPlatingMask, point: Point2): boolean {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || point.x < 0 || point.x >= 1 || point.y < 0 || point.y >= 1) return false;
  if (isBitmapMask(mask)) {
    const valid = validateOccupiedBitmapMask(mask);
    const x = Math.floor(point.x * valid.width);
    const y = Math.floor(point.y * valid.height);
    return valid.rows[y]![x] === "1";
  }
  return containsEllipsePoint(mask, point);
}

/** Projects to an occupied cell center for bitmap masks, or to the ellipse boundary. */
export function nearestNormalizedMaskPoint(mask: NormalizedPlatingMask, point: Point2): Point2 {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) throw new RangeError("invalid_mask_point");
  if (!isBitmapMask(mask)) return clampPointToEllipse(mask, point);
  const valid = validateOccupiedBitmapMask(mask);
  let nearest: Point2 | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (let y = 0; y < valid.height; y += 1) {
    for (let x = 0; x < valid.width; x += 1) {
      if (valid.rows[y]![x] !== "1") continue;
      const candidate = { x: (x + 0.5) / valid.width, y: (y + 0.5) / valid.height };
      const distance = (candidate.x - point.x) ** 2 + (candidate.y - point.y) ** 2;
      if (distance < nearestDistance) { nearest = candidate; nearestDistance = distance; }
    }
  }
  if (!nearest) throw new Error("empty_occupied_bitmap_mask");
  return nearest;
}

/** Alpha-aware hit test for a transformed ingredient sprite with center-anchor placement. */
export function containsMaskedSpritePoint(point: Point2, transform: MaskedSpriteTransform, footprint: NormalizedSpriteFootprint): boolean {
  if (!point || ![point.x, point.y, transform?.x, transform?.y, transform?.rotationDeg, transform?.scale, footprint?.width, footprint?.height].every(Number.isFinite) ||
      transform.scale <= 0 || footprint.width <= 0 || footprint.height <= 0) throw new Error("invalid_masked_sprite_hit_test");
  const mask = validateOccupiedBitmapMask(footprint.mask);
  const radians = -transform.rotationDeg * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const dx = point.x - transform.x;
  const dy = point.y - transform.y;
  const localX = (cos * dx - sin * dy) / (footprint.width * transform.scale) + 0.5;
  const localY = (sin * dx + cos * dy) / (footprint.height * transform.scale) + 0.5;
  if (localX < 0 || localX >= 1 || localY < 0 || localY >= 1) return false;
  return mask.rows[Math.floor(localY * mask.height)]![Math.floor(localX * mask.width)] === "1";
}

function isBitmapMask(mask: NormalizedPlatingMask): mask is OccupiedBitmapMask {
  return !!mask && typeof mask === "object" && "rows" in mask;
}
