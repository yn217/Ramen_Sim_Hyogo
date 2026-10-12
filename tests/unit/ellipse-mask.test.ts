import { describe, expect, it } from "vitest";
import {
  clampPointToEllipse,
  containsPoint,
  type EllipseMask,
} from "../../src/systems/plating/geometry/ellipse-mask.js";

const mask: EllipseMask = {
  center: { x: 0.5, y: 0.5 },
  radii: { x: 0.3, y: 0.2 },
};

describe("normalized ellipse plating mask", () => {
  it("contains center, interior, and boundary points but excludes outside points", () => {
    expect(containsPoint(mask, { x: 0.5, y: 0.5 })).toBe(true);
    expect(containsPoint(mask, { x: 0.65, y: 0.55 })).toBe(true);
    expect(containsPoint(mask, { x: 0.8, y: 0.5 })).toBe(true);
    expect(containsPoint(mask, { x: 0.81, y: 0.5 })).toBe(false);
  });

  it("leaves inside points unchanged and projects outside points to the nearest boundary", () => {
    const inside = { x: 0.6, y: 0.55 };
    expect(clampPointToEllipse(mask, inside)).toEqual(inside);

    const projected = clampPointToEllipse(mask, { x: 0.9, y: 0.6 });
    expect(containsPoint(mask, projected)).toBe(true);
    expect((projected.x - mask.center.x) ** 2 / mask.radii.x ** 2 +
      (projected.y - mask.center.y) ** 2 / mask.radii.y ** 2).toBeCloseTo(1, 12);
    // Verify the result is closer than nearby points along the ellipse.
    const distance = (x: number, y: number) => (x - 0.9) ** 2 + (y - 0.6) ** 2;
    for (const offset of [-0.01, 0.01]) {
      const angle = Math.atan2((projected.y - 0.5) / 0.2, (projected.x - 0.5) / 0.3) + offset;
      expect(distance(projected.x, projected.y)).toBeLessThanOrEqual(
        distance(0.5 + 0.3 * Math.cos(angle), 0.5 + 0.2 * Math.sin(angle)),
      );
    }
  });

  it("rejects malformed radii, masks, and coordinates", () => {
    expect(() => containsPoint({ ...mask, radii: { x: 0, y: 0.2 } }, { x: 0.5, y: 0.5 })).toThrow(RangeError);
    expect(() => containsPoint({ ...mask, radii: { x: Number.NaN, y: 0.2 } }, { x: 0.5, y: 0.5 })).toThrow(RangeError);
    expect(() => containsPoint(mask, { x: Number.POSITIVE_INFINITY, y: 0.5 })).toThrow(RangeError);
    expect(() => clampPointToEllipse(mask, { x: 0.5, y: Number.NaN })).toThrow(RangeError);
    expect(() => containsPoint(null as unknown as EllipseMask, { x: 0.5, y: 0.5 })).toThrow(TypeError);
  });
});
