import type { Point2 } from "../../systems/plating/geometry/ellipse-mask.js";
import type { ViewportRect } from "../../systems/plating/geometry/coordinate-transform.js";
import type { NormalizedPlatingMask } from "../../systems/plating/geometry/normalized-mask.js";
import { containsNormalizedMaskPoint } from "../../systems/plating/geometry/normalized-mask.js";
import { screenToVesselPoint } from "../../systems/plating/geometry/coordinate-transform.js";
import { surfaceRegionForRole, type VesselSurfaceRole } from "./multi-surface-vessel.js";
import { prototypeVessel, type PrototypeVessel } from "./prototype-data.js";

const OBLIQUE_BOWL_ART_WIDTH = 1.1;
export const BROTH_SURFACE_SCALE = 1.26;
const vesselViewportSpace: unique symbol = Symbol("vessel-viewport-space");
interface VesselViewportRect extends ViewportRect {
  [vesselViewportSpace]: true;
}
export const OBLIQUE_BOWL_ART_BOUNDS = {
  width: OBLIQUE_BOWL_ART_WIDTH,
  height: OBLIQUE_BOWL_ART_WIDTH * prototypeVessel.canvasSize.height / prototypeVessel.canvasSize.width,
} as const;

export function obliqueBowlArtBounds(vessel: PrototypeVessel = prototypeVessel): AspectFitSize {
  if (!Number.isFinite(vessel.canvasSize.width) || !Number.isFinite(vessel.canvasSize.height) || vessel.canvasSize.width <= 0 || vessel.canvasSize.height <= 0) {
    throw new Error("invalid_vessel_canvas_size");
  }
  return { width: OBLIQUE_BOWL_ART_WIDTH, height: OBLIQUE_BOWL_ART_WIDTH * vessel.canvasSize.height / vessel.canvasSize.width };
}

/** Uses the active vessel's registered containment mask; the prop fallback is only for unregistered fixtures. */
export function placementMaskForVessel(vessel: PrototypeVessel | undefined, fallback: NormalizedPlatingMask): NormalizedPlatingMask {
  return vessel?.placementMask ?? fallback;
}

export interface ObliqueDishLayout {
  centerX: number;
  foodCenterY: number;
  bowlCenterY: number;
  scale: number;
}

export interface BowlOpeningSize {
  width: number;
  height: number;
}

export interface BowlOpeningRect extends BowlOpeningSize {
  left: number;
  top: number;
  centerX: number;
  centerY: number;
}

export interface NormalizedAlphaBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ContentFitTarget {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
}

export interface ContentFit {
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface AspectFitSize {
  width: number;
  height: number;
}

/** Measured from bro001-oblique-v5.png at alpha > 8; exclusive right/bottom pixel edges. */
export const OBLIQUE_BROTH_ALPHA_BOUNDS: NormalizedAlphaBounds = {
  left: 9 / 1254,
  top: 236 / 1254,
  right: 1247 / 1254,
  bottom: 1068 / 1254,
};

/** Keeps the oblique bowl texture at its measured source aspect ratio inside any Pixi viewport. */
export function fitObliqueDish(width: number, height: number, vessel: PrototypeVessel = prototypeVessel): ObliqueDishLayout {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new Error("invalid_dish_viewport");
  const artBounds = obliqueBowlArtBounds(vessel);
  const scale = Math.min(width / artBounds.width, height / artBounds.height);
  const bowlCenterY = height * 0.56;
  const liquidCenterY = bowlCenterY + scale * artBounds.height * (vessel.liquidSurfaceMask.center.y - 0.5);
  return {
    centerX: width / 2,
    // Keep noodles on the same vessel-defined plane as the broth and placement coordinates.
    foodCenterY: liquidCenterY,
    bowlCenterY,
    scale,
  };
}

/** Maps the normalized editor placement plane to the vessel's registered placement area. */
export function bowlOpeningViewport(rect: ViewportRect, vessel: PrototypeVessel = prototypeVessel): VesselViewportRect {
  if (vesselViewportSpace in rect) return rect as VesselViewportRect;
  const opening = bowlOpeningInCanvas(rect.width, rect.height, vessel);
  return {
    left: rect.left + opening.left,
    top: rect.top + opening.top,
    width: opening.width,
    height: opening.height,
    [vesselViewportSpace]: true,
  };
}

/** Converts a pointer drop through the selected vessel's editor plane and rejects points outside that vessel. */
export function pointerToVesselPlacement(point: Point2, viewport: ViewportRect, vessel: PrototypeVessel): Point2 | null {
  const placement = screenToVesselPoint(point, bowlOpeningViewport(viewport, vessel));
  return containsNormalizedMaskPoint(vessel.placementMask, placement) ? placement : null;
}

export function projectBowlPoint(point: Point2, width: number, height: number, vessel: PrototypeVessel = prototypeVessel): [number, number] {
  const opening = bowlOpeningInCanvas(width, height, vessel);
  return [
    opening.left + point.x * opening.width,
    opening.top + point.y * opening.height,
  ];
}

/** Returns the pixel dimensions shared by normalized topping bounds and placement anchors. */
export function bowlOpeningSize(width: number, height: number, vessel: PrototypeVessel = prototypeVessel): BowlOpeningSize {
  const opening = bowlOpeningInCanvas(width, height, vessel);
  return { width: opening.width, height: opening.height };
}

export function bowlOpeningInCanvas(width: number, height: number, vessel: PrototypeVessel = prototypeVessel): BowlOpeningRect {
  return bowlAreaInCanvas(width, height, vessel.placementArea, vessel);
}

/** Returns a vessel-specific content plane; legacy bowls use their original single ellipses. */
export function bowlSurfaceRegionInCanvas(width: number, height: number, role: VesselSurfaceRole, vessel: PrototypeVessel = prototypeVessel): BowlOpeningRect {
  const fallback = role === "toppings" ? vessel.placementArea : vessel.liquidSurfaceMask;
  const area = surfaceRegionForRole(vessel.surfaceRegions, role, fallback);
  return bowlAreaInCanvas(width, height, area, vessel);
}

/** Returns the noodle plane for legacy callers. */
export function bowlLiquidSurfaceInCanvas(width: number, height: number, vessel: PrototypeVessel = prototypeVessel): BowlOpeningRect {
  return bowlSurfaceRegionInCanvas(width, height, "noodles", vessel);
}

/** Places tasting steam over the primary eating surface (the noodle plane), not a separate tsukemen dipping cup. */
export function tastingSteamAnchorsInCanvas(width: number, height: number, vessel: PrototypeVessel = prototypeVessel): Point2[] {
  const surface = bowlLiquidSurfaceInCanvas(width, height, vessel);
  return [-0.28, 0, 0.28].map((offset) => ({
    x: (surface.centerX + surface.width * offset) / width,
    y: (surface.centerY - surface.height * 0.08) / height,
  }));
}

/** Slightly fuller broth surface; independent from the smaller topping placement plane. */
export function bowlBrothSurfaceInCanvas(width: number, height: number, requestedScale = BROTH_SURFACE_SCALE, vessel: PrototypeVessel = prototypeVessel): BowlOpeningRect {
  if (!Number.isFinite(requestedScale) || requestedScale < 1 || requestedScale > BROTH_SURFACE_SCALE) throw new Error("invalid_broth_surface_scale");
  const liquid = bowlSurfaceRegionInCanvas(width, height, "broth", vessel);
  // A fuller surface is calibrated per vessel. Expanding every shared ramen bowl
  // by the indigo bowl's factor spills broth over other authored rims (e.g. BWL002).
  // Keep existing unreviewed fixtures unchanged until their artwork is calibrated.
  const authoredScale = vessel.brothSurfaceScale ?? BROTH_SURFACE_SCALE;
  if (!Number.isFinite(authoredScale) || authoredScale < 1 || authoredScale > BROTH_SURFACE_SCALE) throw new Error("invalid_vessel_broth_surface_scale");
  const scale = vessel.surfaceRegions?.some((region) => region.role === "broth") ? 1 : Math.min(requestedScale, authoredScale);
  const scaledWidth = liquid.width * scale;
  const scaledHeight = liquid.height * scale;
  return {
    ...liquid,
    left: liquid.centerX - scaledWidth / 2,
    top: liquid.centerY - scaledHeight / 2,
    width: scaledWidth,
    height: scaledHeight,
  };
}

/** Sizes a noodle sprite on the liquid plane without stretching its authored camera/art ratio. */
export function noodleSpriteSize(liquidWidth: number, textureWidth: number, textureHeight: number, widthFraction = 0.9): AspectFitSize {
  if (![liquidWidth, textureWidth, textureHeight, widthFraction].every(Number.isFinite) ||
      liquidWidth <= 0 || textureWidth <= 0 || textureHeight <= 0 || widthFraction <= 0 || widthFraction > 1) {
    throw new Error("invalid_noodle_sprite_size");
  }
  const width = liquidWidth * widthFraction;
  return { width, height: width * textureHeight / textureWidth };
}

function bowlAreaInCanvas(
  width: number,
  height: number,
  area: { center: Point2; radii: Point2 },
  vessel: PrototypeVessel,
): BowlOpeningRect {
  const layout = fitObliqueDish(width, height, vessel);
  const artBounds = obliqueBowlArtBounds(vessel);
  const bowlWidth = layout.scale * artBounds.width;
  const bowlHeight = layout.scale * artBounds.height;
  const bowlLeft = layout.centerX - bowlWidth / 2;
  const bowlTop = layout.bowlCenterY - bowlHeight / 2;
  const centerX = bowlLeft + area.center.x * bowlWidth;
  const centerY = bowlTop + area.center.y * bowlHeight;
  const openingWidth = area.radii.x * 2 * bowlWidth;
  const openingHeight = area.radii.y * 2 * bowlHeight;
  return {
    left: centerX - openingWidth / 2,
    top: centerY - openingHeight / 2,
    width: openingWidth,
    height: openingHeight,
    centerX,
    centerY,
  };
}

/** Maps a texture's visible alpha bounds to its intended surface while accounting for transparent margins. */
export function fitAlphaContentToRect(target: ContentFitTarget, alpha: NormalizedAlphaBounds): ContentFit {
  if (!target || !alpha || ![target.centerX, target.centerY, target.width, target.height, alpha.left, alpha.top, alpha.right, alpha.bottom].every(Number.isFinite) ||
      target.width <= 0 || target.height <= 0 || alpha.left < 0 || alpha.top < 0 || alpha.right > 1 || alpha.bottom > 1 ||
      alpha.right <= alpha.left || alpha.bottom <= alpha.top) throw new Error("invalid_alpha_content_fit");
  const alphaWidth = alpha.right - alpha.left;
  const alphaHeight = alpha.bottom - alpha.top;
  const width = target.width / alphaWidth;
  const height = target.height / alphaHeight;
  const alphaCenterX = (alpha.left + alpha.right) / 2;
  const alphaCenterY = (alpha.top + alpha.bottom) / 2;
  return {
    width,
    height,
    centerX: target.centerX - (alphaCenterX - 0.5) * width,
    centerY: target.centerY - (alphaCenterY - 0.5) * height,
  };
}
