import { expect, it } from "vitest";
import { fitObliqueDish } from "../../src/ui/cooking/plating-canvas-geometry.js";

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
});

it("rejects an empty Pixi viewport instead of emitting invalid sprite bounds", () => {
  expect(() => fitObliqueDish(0, 720)).toThrow("invalid_dish_viewport");
});
