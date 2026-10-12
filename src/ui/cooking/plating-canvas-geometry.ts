import type { Point2 } from "../../systems/plating/geometry/ellipse-mask.js";
import type { ViewportRect } from "../../systems/plating/geometry/coordinate-transform.js";

const EDITABLE_SURFACE = { width: 0.91, height: 0.52, centerYOffset: 0.015 } as const;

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

/** Keeps the oblique bowl art at its authored 1.1:0.74 ratio inside any Pixi viewport. */
export function fitObliqueDish(width: number, height: number): ObliqueDishLayout {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new Error("invalid_dish_viewport");
  const scale = Math.min(width / 1.1, height / 0.74);
  const bowlCenterY = height * 0.56;
  return {
    centerX: width / 2,
    // The liquid plane sits above the bowl's overall center in this elevated view.
    foodCenterY: bowlCenterY - scale * 0.06,
    bowlCenterY,
    scale,
  };
}

/** One shared transform for rendering ingredient anchors and mapping pointer drops into the editable bowl opening. */
export function bowlOpeningViewport(rect: ViewportRect): ViewportRect {
  const opening = openingInCanvas(rect.width, rect.height);
  return {
    left: rect.left + opening.left,
    top: rect.top + opening.top,
    width: opening.width,
    height: opening.height,
  };
}

export function projectBowlPoint(point: Point2, width: number, height: number): [number, number] {
  const opening = openingInCanvas(width, height);
  return [
    opening.left + point.x * opening.width,
    opening.top + point.y * opening.height,
  ];
}

/** Returns the pixel dimensions shared by normalized topping bounds and placement anchors. */
export function bowlOpeningSize(width: number, height: number): BowlOpeningSize {
  const opening = openingInCanvas(width, height);
  return { width: opening.width, height: opening.height };
}

/** The pointer domain follows the rendered soup ellipse instead of the host element's aspect ratio. */
function openingInCanvas(width: number, height: number): ViewportRect {
  const layout = fitObliqueDish(width, height);
  const openingWidth = layout.scale * EDITABLE_SURFACE.width;
  const openingHeight = layout.scale * EDITABLE_SURFACE.height;
  const centerY = layout.foodCenterY + layout.scale * EDITABLE_SURFACE.centerYOffset;
  return {
    left: layout.centerX - openingWidth / 2,
    top: centerY - openingHeight / 2,
    width: openingWidth,
    height: openingHeight,
  };
}
