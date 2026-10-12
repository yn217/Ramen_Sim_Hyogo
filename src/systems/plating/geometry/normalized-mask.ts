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
  /** Normalized image-space anchor. Omitted axes default to the center. */
  anchorX?: number;
  anchorY?: number;
}

export interface SourceImageAnchor {
  sourceWidth: number;
  sourceHeight: number;
  anchorX: number;
  anchorY: number;
}

/** Converts asset-manifest pixel anchors into normalized image-space fractions. */
export function normalizeImageAnchor(anchor: SourceImageAnchor): Pick<NormalizedSpriteFootprint, "anchorX" | "anchorY"> {
  if (!anchor || ![anchor.sourceWidth, anchor.sourceHeight].every(Number.isSafeInteger) || anchor.sourceWidth <= 0 || anchor.sourceHeight <= 0 ||
      ![anchor.anchorX, anchor.anchorY].every(Number.isFinite) || anchor.anchorX < 0 || anchor.anchorX > anchor.sourceWidth ||
      anchor.anchorY < 0 || anchor.anchorY > anchor.sourceHeight) throw new Error("invalid_source_image_anchor");
  return { anchorX: anchor.anchorX / anchor.sourceWidth, anchorY: anchor.anchorY / anchor.sourceHeight };
}

/** Validates the mask once and returns a low-allocation predicate for raster loops. */
export function createNormalizedMaskPointTester(mask: NormalizedPlatingMask): (x: number, y: number) => boolean {
  if (isBitmapMask(mask)) {
    const valid = validateOccupiedBitmapMask(mask);
    return (x, y) => {
      if (!isNormalizedCoordinates(x, y)) return false;
      const cellX = Math.floor(x * valid.width);
      const cellY = Math.floor(y * valid.height);
      return valid.rows[cellY]![cellX] === "1";
    };
  }
  containsEllipsePoint(mask, { x: 0, y: 0 }); // validates the ellipse once before sampling
  return (x, y) => {
    if (!isNormalizedCoordinates(x, y)) return false;
    const dx = (x - mask.center.x) / mask.radii.x;
    const dy = (y - mask.center.y) / mask.radii.y;
    const normalizedRadiusSquared = dx * dx + dy * dy;
    const boundaryTolerance = Number.EPSILON * 8 * Math.max(1, normalizedRadiusSquared);
    return normalizedRadiusSquared <= 1 + boundaryTolerance;
  };
}

export function containsNormalizedMaskPoint(mask: NormalizedPlatingMask, point: Point2): boolean {
  return !!point && createNormalizedMaskPointTester(mask)(point.x, point.y);
}

/** Alpha-aware hit test for a centered sprite in its local (pre-transform) pixel bounds. */
export function containsSpriteFootprintLocalPoint(point: Point2, footprint: NormalizedSpriteFootprint): boolean {
  if (!point || ![point.x, point.y, footprint?.width, footprint?.height].every(Number.isFinite) ||
      footprint.width <= 0 || footprint.height <= 0) throw new Error("invalid_sprite_footprint_hit_test");
  const anchorX = footprint.anchorX ?? 0.5;
  const anchorY = footprint.anchorY ?? 0.5;
  if (![anchorX, anchorY].every(Number.isFinite) || anchorX < 0 || anchorX > 1 || anchorY < 0 || anchorY > 1) {
    throw new Error("invalid_masked_sprite_anchor");
  }
  const mask = validateOccupiedBitmapMask(footprint.mask);
  const normalizedX = point.x / footprint.width + anchorX;
  const normalizedY = point.y / footprint.height + anchorY;
  if (!isNormalizedCoordinates(normalizedX, normalizedY)) return false;
  return mask.rows[Math.floor(normalizedY * mask.height)]![Math.floor(normalizedX * mask.width)] === "1";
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
  const anchorX = footprint.anchorX ?? 0.5;
  const anchorY = footprint.anchorY ?? 0.5;
  if (![anchorX, anchorY].every(Number.isFinite) || anchorX < 0 || anchorX > 1 || anchorY < 0 || anchorY > 1) throw new Error("invalid_masked_sprite_anchor");
  const mask = validateOccupiedBitmapMask(footprint.mask);
  const radians = -transform.rotationDeg * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const dx = point.x - transform.x;
  const dy = point.y - transform.y;
  const localX = (cos * dx - sin * dy) / (footprint.width * transform.scale) + anchorX;
  const localY = (sin * dx + cos * dy) / (footprint.height * transform.scale) + anchorY;
  if (localX < 0 || localX >= 1 || localY < 0 || localY >= 1) return false;
  return mask.rows[Math.floor(localY * mask.height)]![Math.floor(localX * mask.width)] === "1";
}

function isBitmapMask(mask: NormalizedPlatingMask): mask is OccupiedBitmapMask {
  return !!mask && typeof mask === "object" && "rows" in mask;
}

function isNormalizedCoordinates(x: number, y: number): boolean {
  return Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x < 1 && y >= 0 && y < 1;
}
