import type { Point2 } from "../../systems/plating/geometry/ellipse-mask.js";
import type { ViewportRect } from "../../systems/plating/geometry/coordinate-transform.js";

const BOWL_OPENING = { left: 0.1, top: 0.37, width: 0.8, height: 0.24 } as const;

export interface ObliqueDishLayout {
  centerX: number;
  foodCenterY: number;
  bowlCenterY: number;
  scale: number;
}

/** Keeps the oblique bowl art at its authored 1.1:0.74 ratio inside any Pixi viewport. */
export function fitObliqueDish(width: number, height: number): ObliqueDishLayout {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new Error("invalid_dish_viewport");
  return {
    centerX: width / 2,
    foodCenterY: height * 0.5,
    bowlCenterY: height * 0.56,
    scale: Math.min(width / 1.1, height / 0.74),
  };
}

/** One shared transform for rendering ingredient anchors and mapping pointer drops into the editable bowl opening. */
export function bowlOpeningViewport(rect: ViewportRect): ViewportRect {
  return {
    left: rect.left + rect.width * BOWL_OPENING.left,
    top: rect.top + rect.height * BOWL_OPENING.top,
    width: rect.width * BOWL_OPENING.width,
    height: rect.height * BOWL_OPENING.height,
  };
}

export function projectBowlPoint(point: Point2, width: number, height: number): [number, number] {
  return [
    width * (BOWL_OPENING.left + point.x * BOWL_OPENING.width),
    height * (BOWL_OPENING.top + point.y * BOWL_OPENING.height),
  ];
}
