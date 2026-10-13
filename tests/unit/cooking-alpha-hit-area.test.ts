import { describe, expect, it } from "vitest";
import { prototypeFootprintCatalog } from "../../src/ui/cooking/prototype-data.js";
import { createAlphaHitArea } from "../../src/ui/cooking/PlatingCanvas.js";

describe("Pixi ingredient hit areas", () => {
  it("follows the measured alpha mask instead of a centered ellipse", () => {
    const mask = prototypeFootprintCatalog.footprints["ingredient.octopus"]!.mask;
    const { width, height } = prototypeFootprintCatalog.prototypeRenderBounds;
    const area = createAlphaHitArea(mask, width, height);
    const pointAt = (column: number, row: number) => ({
      x: ((column + 0.5) / mask.width - 0.5) * width,
      y: ((row + 0.5) / mask.height - 0.5) * height,
    });

    const visibleArmPixel = pointAt(6, 0);
    expect(mask.rows[0]?.[6]).toBe("1");
    expect(area.contains(visibleArmPixel.x, visibleArmPixel.y)).toBe(true);
    expect(area.contains(pointAt(8, 0).x, pointAt(8, 0).y)).toBe(false);
    expect(area.contains(width / 2, 0)).toBe(false);
    expect(area.contains(-width / 2 - 0.001, 0)).toBe(false);
  });
});
