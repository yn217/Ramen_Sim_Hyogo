import { expect, it } from "vitest";
import { bowlOpeningSize, bowlOpeningViewport, fitObliqueDish, projectBowlPoint } from "../../src/ui/cooking/plating-canvas-geometry.js";
import { screenToVesselPoint, vesselToScreenPoint } from "../../src/systems/plating/geometry/coordinate-transform.js";

it.each([
  [441, 564],
  [600, 720],
  [900, 560],
])("fits the authored bowl ratio in a %i×%i Pixi viewport", (width, height) => {
  const layout = fitObliqueDish(width, height);
  const bowlWidth = layout.scale * 1.1;
  const bowlHeight = layout.scale * 0.74;
  expect(bowlWidth).toBeLessThanOrEqual(width + 1e-8);
  expect(bowlHeight).toBeLessThanOrEqual(height + 1e-8);
  expect(bowlWidth / bowlHeight).toBeCloseTo(1.1 / 0.74, 12);
  expect(layout.centerX).toBe(width / 2);
  expect(layout.bowlCenterY - layout.foodCenterY).toBeCloseTo(layout.scale * 0.06, 12);
});

it("rejects an empty Pixi viewport instead of emitting invalid sprite bounds", () => {
  expect(() => fitObliqueDish(0, 720)).toThrow("invalid_dish_viewport");
});

it.each([
  [441, 564],
  [900, 560],
])("keeps topping anchors and pointer coordinates aligned in a %i×%i Pixi viewport", (width, height) => {
  const canvas = { left: 37, top: 83, width, height };
  const opening = bowlOpeningViewport(canvas);
  const point = { x: 0.23, y: 0.71 };
  const [localX, localY] = projectBowlPoint(point, width, height);
  const recovered = screenToVesselPoint(
    { x: canvas.left + localX, y: canvas.top + localY },
    opening,
  );
  const absolute = vesselToScreenPoint(point, opening);

  expect(recovered.x).toBeCloseTo(point.x, 12);
  expect(recovered.y).toBeCloseTo(point.y, 12);
  expect(absolute.x - canvas.left).toBeCloseTo(localX, 12);
  expect(absolute.y - canvas.top).toBeCloseTo(localY, 12);
});

it.each([
  [441, 564],
  [900, 560],
])("scales normalized ingredient bounds with the rendered opening at %i×%i", (width, height) => {
  const layout = fitObliqueDish(width, height);
  const opening = bowlOpeningSize(width, height);
  const footprint = { width: 0.24, height: 0.34 };

  expect(opening.width * footprint.width).toBeCloseTo(layout.scale * 0.91 * 0.24, 12);
  expect(opening.height * footprint.height).toBeCloseTo(layout.scale * 0.52 * 0.34, 12);
});
