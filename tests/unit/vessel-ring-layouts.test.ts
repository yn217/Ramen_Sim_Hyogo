import { describe, expect, it } from "vitest";
import { containsNormalizedMaskPoint } from "../../src/systems/plating/geometry/normalized-mask.js";
import { addMaskDerivedRamenLayouts } from "../../src/systems/plating/auto/vessel-ring-layouts.js";
import type { ArrangementTemplateCatalog } from "../../src/systems/plating/auto/template-catalog.js";
import { autoArrangeRecipe } from "../../src/systems/plating/auto/auto-arrange.js";
import { createArrangementGeometryScore, type PlatingFootprint } from "../../src/systems/plating/geometry/arrangement-geometry.js";
import type { PrototypeRecipe } from "../../src/systems/cooking/prototype/index.js";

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

  it("fits a topping into a narrow compartment when the safe scale is below the legacy floor", () => {
    const mask = { center: { x: 0.8, y: 0.57 }, radii: { x: 0.05, y: 0.03 } };
    const catalog: ArrangementTemplateCatalog = {
      schemaVersion: 1,
      status: "prototype_layout_draft",
      layoutVersion: "test-layout-1",
      vessels: {},
    };
    const templates = addMaskDerivedRamenLayouts(catalog, [{
      id: "vessel.narrow-garnish-well",
      allowedStyles: ["ramen"],
      placementMask: mask,
      hasIndependentToppingSurface: true,
      toppingSurfaceMask: mask,
    }]).vessels["vessel.narrow-garnish-well"]!;
    const footprint: PlatingFootprint = {
      mask: { width: 1, height: 1, rows: ["1"] },
      // 0.24×0.34 prototype bounds at the authored 0.42 garnish render scale.
      width: 0.24 * 0.42,
      height: 0.34 * 0.42,
    };
    const score = createArrangementGeometryScore({
      footprints: { "ingredient.garnish": footprint },
      vesselMask: mask,
      resolution: 32,
      weights: { overlap: 1, outsideVessel: 4 },
    });
    const recipe: PrototypeRecipe = {
      id: "small-garnish-well",
      style: "ramen",
      broth: { sourceItems: [], volumeMl: 300, visualAssetId: "BRO001" },
      noodles: { ingredientId: "ingredient.noodles", quantityGrams: 120, visualAssetId: "NDL001" },
      seasonings: [],
      slots: Array.from({ length: 12 }, (_, slotId) => slotId === 1 ? ({
        slotId,
        ingredientId: "ingredient.garnish",
        quantityGrams: 8,
        portion: 1,
        techniqueId: null,
        variantState: "raw",
        visualAssetId: null,
        placement: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false },
      }) : null),
      vesselId: "vessel.narrow-garnish-well",
    };

    const result = autoArrangeRecipe(recipe, { layoutVersion: "test-layout-1", mask, templates, score });
    expect(templates.map((template) => template.id)).toContain(result.templateId);
    expect(result.recipe.slots[1]!.placement.scale).toBeLessThan(0.45);
    expect(score.isFeasible?.(result.recipe, { 1: result.recipe.slots[1]!.placement })).toBe(true);
  });
});
