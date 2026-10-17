import { describe, expect, it } from "vitest";
import { containsNormalizedMaskPoint } from "../../src/systems/plating/geometry/normalized-mask.js";
import { addMaskDerivedRamenLayouts } from "../../src/systems/plating/auto/vessel-ring-layouts.js";
import type { ArrangementTemplateCatalog } from "../../src/systems/plating/auto/template-catalog.js";

describe("mask-derived vessel auto-layouts", () => {
  it("provides deterministic candidates for ordinary ramen vessels, but not multi-surface sets", () => {
    const catalog: ArrangementTemplateCatalog = {
      schemaVersion: 1,
      status: "prototype_layout_draft",
      layoutVersion: "test-layout-1",
      vessels: { "vessel.authored": [{ id: "authored", placements: {} }] },
    };
    const mask = { center: { x: 0.52, y: 0.46 }, radii: { x: 0.38, y: 0.31 } };
    const generated = addMaskDerivedRamenLayouts(catalog, [
      { id: "vessel.authored", allowedStyles: ["ramen"], placementMask: mask },
      { id: "vessel.ivory", allowedStyles: ["ramen"], placementMask: mask },
      { id: "vessel.tsukemen", allowedStyles: ["tsukemen"], placementMask: mask },
      { id: "vessel.platter", allowedStyles: ["ramen"], placementMask: mask, hasIndependentToppingSurface: true },
      {
        id: "vessel.divided-platter",
        allowedStyles: ["ramen"],
        placementMask: mask,
        hasIndependentToppingSurface: true,
        toppingSurfaceMask: { center: { x: 0.8, y: 0.57 }, radii: { x: 0.08, y: 0.06 } },
      },
    ]);

    expect(generated.vessels["vessel.authored"]).toEqual(catalog.vessels["vessel.authored"]);
    const templates = generated.vessels["vessel.ivory"]!;
    expect(templates).toHaveLength(2);
    expect(templates.map((template) => template.id)).toEqual([
      "vessel.ivory-mask-ring-1",
      "vessel.ivory-mask-ring-2",
    ]);
    for (const template of templates) {
      expect(Object.keys(template.placements)).toHaveLength(12);
      for (const placement of Object.values(template.placements)) {
        expect(containsNormalizedMaskPoint(mask, placement)).toBe(true);
      }
      expect(template.placements[0]).toMatchObject({ x: mask.center.x, y: mask.center.y });
      const firstFour = [0, 1, 2, 3].map((slotId) => template.placements[slotId]!);
      expect(new Set(firstFour.map((placement) => `${placement.x.toFixed(4)},${placement.y.toFixed(4)}`)).size).toBe(4);
    }
    expect(generated.vessels["vessel.tsukemen"]).toBeUndefined();
    expect(generated.vessels["vessel.platter"]).toBeUndefined();
    const dividedTemplates = generated.vessels["vessel.divided-platter"]!;
    expect(dividedTemplates).toHaveLength(2);
    for (const template of dividedTemplates) {
      for (const placement of Object.values(template.placements)) {
        expect(containsNormalizedMaskPoint({ center: { x: 0.8, y: 0.57 }, radii: { x: 0.08, y: 0.06 } }, placement)).toBe(true);
      }
    }
    expect(catalog.vessels["vessel.ivory"]).toBeUndefined();
  });
});
