import { expect, it } from "vitest";
import { buildPlatingRenderPlan } from "../../src/systems/plating/render/layer-plan.js";
import { pickPlatingIngredient, projectPlatingRenderPlan } from "../../src/systems/plating/render/projection.js";
import type { NormalizedSpriteFootprint } from "../../src/systems/plating/geometry/normalized-mask.js";

const full: NormalizedSpriteFootprint = { mask: { width: 2, height: 2, rows: ["11", "11"] }, width: 0.4, height: 0.2 };

function planTwoIngredients() {
  return buildPlatingRenderPlan({
    bowlBackInterior: { assetId: "BWL001" },
    ingredients: [
      { assetId: "TOP002", slotId: 1, y: 0.6 },
      { assetId: "TOP001", slotId: 0, y: 0.5 },
    ],
  });
}

it("projects placement transforms and alpha-tight rotated bounds without changing inputs", () => {
  const plan = buildPlatingRenderPlan({
    bowlBackInterior: { assetId: "BWL001" },
    ingredients: [{ assetId: "TOP001", slotId: 0, y: 0.5 }],
  });
  const placements = { 0: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: true } };
  const footprint: NormalizedSpriteFootprint = {
    mask: { width: 2, height: 2, rows: ["10", "00"] }, width: 0.4, height: 0.2, anchorX: 0.25, anchorY: 0.5,
  };
  const commands = projectPlatingRenderPlan(plan, placements, { TOP001: footprint }, 0);
  const topping = commands.find((command) => command.slotId === 0)!;
  expect(topping).toMatchObject({
    assetId: "TOP001", selected: true, pointerTarget: true, draggable: false,
    bounds: { left: 0.4, top: 0.4, right: 0.6, bottom: 0.5 },
  });
  expect(commands[0]).toMatchObject({ assetId: "BWL001", pointerTarget: false, draggable: false });
  expect(plan[1]?.y).toBe(0.5);
  expect(placements[0]?.x).toBe(0.5);
});

it("picks the topmost opaque ingredient, falling through transparent pixels", () => {
  const plan = buildPlatingRenderPlan({
    bowlBackInterior: { assetId: "BWL001" },
    ingredients: [
      { assetId: "TOP001", slotId: 0, y: 0.5 },
      { assetId: "TOP002", slotId: 1, y: 0.5 },
    ],
  });
  const placements = {
    0: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false },
    1: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: true },
  };
  const footprints = {
    TOP001: full,
    TOP002: { ...full, mask: { width: 2, height: 1, rows: ["01"] } },
  };
  const commands = projectPlatingRenderPlan(plan, placements, footprints);
  expect(pickPlatingIngredient({ x: 0.45, y: 0.5 }, commands, footprints)).toBe(0);
  expect(pickPlatingIngredient({ x: 0.55, y: 0.5 }, commands, footprints)).toBe(1);
  expect(pickPlatingIngredient({ x: 0.9, y: 0.9 }, commands, footprints)).toBeNull();
});

it("projects selected gizmos as input targets bound to the selected ingredient", () => {
  const plan = buildPlatingRenderPlan({
    bowlBackInterior: { assetId: "BWL001" },
    ingredients: [{ assetId: "TOP001", slotId: 0, y: 0.5 }],
    selectedSlotId: 0,
    selectedGizmos: [{ assetId: "GIZMO_ROTATE" }],
  });
  const commands = projectPlatingRenderPlan(plan, { 0: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false } }, { TOP001: full }, 0);
  expect(commands.at(-1)).toMatchObject({
    layerGroup: "transform_gizmo", slotId: 0, selected: true, pointerTarget: true, draggable: true,
  });
  expect(pickPlatingIngredient({ x: 0.5, y: 0.5 }, commands, { TOP001: full })).toBe(0);
});

it("rejects stale plans and missing or malformed projection metadata", () => {
  const plan = planTwoIngredients();
  const validPlacements = {
    0: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false },
    1: { x: 0.5, y: 0.6, rotationDeg: 0, scale: 1, locked: false },
  };
  const stalePlacements = { ...validPlacements, 0: { ...validPlacements[0], y: 0.4 } };
  expect(() => projectPlatingRenderPlan(plan, stalePlacements, { TOP001: full, TOP002: full })).toThrow("stale_plating_render_plan");
  expect(() => projectPlatingRenderPlan(plan, validPlacements, { TOP001: full })).toThrow("missing_or_invalid_plating_projection_data");
  expect(() => projectPlatingRenderPlan(plan, validPlacements, { TOP001: full, TOP002: { ...full, mask: { width: 1, height: 1, rows: ["0"] } } })).toThrow("empty_occupied_bitmap_mask");
});
