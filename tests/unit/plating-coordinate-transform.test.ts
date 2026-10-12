import { expect, it } from "vitest";
import { isNormalizedVesselPoint, screenToVesselPoint, vesselToScreenPoint } from "../../src/systems/plating/geometry/coordinate-transform.js";

it("round-trips screen and vessel coordinates at different canvas sizes", () => {
  const local = { x: 0.27, y: 0.83 };
  const at720 = { left: 40, top: 20, width: 640, height: 640 };
  const at1080 = { left: 120, top: 80, width: 960, height: 960 };
  const screen720 = vesselToScreenPoint(local, at720);
  const screen1080 = vesselToScreenPoint(local, at1080);
  const recovered720 = screenToVesselPoint(screen720, at720);
  const recovered1080 = screenToVesselPoint(screen1080, at1080);
  expect(recovered720.x).toBeCloseTo(local.x, 14);
  expect(recovered720.y).toBeCloseTo(local.y, 14);
  expect(recovered1080.x).toBeCloseTo(local.x, 14);
  expect(recovered1080.y).toBeCloseTo(local.y, 14);
});

it("preserves out-of-bounds pointer positions for caller warning/recovery", () => {
  const local = screenToVesselPoint({ x: -10, y: 100 }, { left: 0, top: 0, width: 100, height: 100 });
  expect(local).toEqual({ x: -0.1, y: 1 });
  expect(isNormalizedVesselPoint(local)).toBe(false);
  expect(isNormalizedVesselPoint({ x: 0, y: 1 })).toBe(true);
});

it("rejects non-finite points and empty viewport dimensions", () => {
  expect(() => screenToVesselPoint({ x: Number.NaN, y: 0 }, { left: 0, top: 0, width: 1, height: 1 })).toThrow("invalid_coordinate_point");
  expect(() => vesselToScreenPoint({ x: 0, y: 0 }, { left: 0, top: 0, width: 0, height: 1 })).toThrow("invalid_viewport_rect");
});
