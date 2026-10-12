import { describe, expect, it } from "vitest";
import { buildPlatingRenderPlan, type PlatingRenderPlanInput } from "../../src/systems/plating/render/layer-plan.js";

const asset = (assetId: string) => ({ assetId });

function baseInput(overrides: Partial<PlatingRenderPlanInput> = {}): PlatingRenderPlanInput {
  return {
    bowlBackInterior: asset("BWL001"),
    soupSurface: asset("BRO001"),
    noodles: asset("NOD001"),
    ingredients: [
      { ...asset("TOP003"), slotId: 2, y: 0.7 },
      { ...asset("TOP001"), slotId: 0, y: 0.3 },
      { ...asset("TOP002"), slotId: 1, y: 0.3 },
    ],
    saucesOilsSmallGarnish: [asset("SAU001"), asset("OIL001")],
    bowlFrontRim: asset("BWL002"),
    steamDishTopEffects: [asset("CFX001")],
    ...overrides,
  };
}

describe("buildPlatingRenderPlan", () => {
  it("emits the documented group order and deterministic y/slot ingredient order", () => {
    const plan = buildPlatingRenderPlan(baseInput());
    expect(plan.map(({ layerGroup, assetId, slotId }) => [layerGroup, assetId, slotId])).toEqual([
      ["bowl_back_interior", "BWL001", undefined],
      ["soup_surface", "BRO001", undefined],
      ["noodles", "NOD001", undefined],
      ["ingredient", "TOP001", 0],
      ["ingredient", "TOP002", 1],
      ["ingredient", "TOP003", 2],
      ["sauce_oil_garnish", "SAU001", undefined],
      ["sauce_oil_garnish", "OIL001", undefined],
      ["bowl_front_rim", "BWL002", undefined],
      ["steam_dish_top_effect", "CFX001", undefined],
    ]);
    expect(plan.map(({ order }) => order)).toEqual(plan.map((_, index) => index));
  });

  it("is stable regardless of ingredient input order and places gizmos last only for a selection", () => {
    const input = baseInput({
      selectedSlotId: 1,
      selectedGizmos: [asset("GIZMO_ROTATE"), asset("GIZMO_SCALE")],
    });
    const reversed = { ...input, ingredients: [...input.ingredients].reverse() };
    expect(buildPlatingRenderPlan(input)).toEqual(buildPlatingRenderPlan(reversed));
    expect(buildPlatingRenderPlan(input).slice(-2).map(({ layerGroup }) => layerGroup)).toEqual([
      "transform_gizmo", "transform_gizmo",
    ]);
    expect(buildPlatingRenderPlan(input).slice(-2).map(({ slotId }) => slotId)).toEqual([1, 1]);
    expect(buildPlatingRenderPlan({ ...input, selectedSlotId: null })).toHaveLength(10);
  });

  it("allows absent optional groups and an empty ingredient list", () => {
    const plan = buildPlatingRenderPlan({ bowlBackInterior: asset("BWL001"), ingredients: [] });
    expect(plan).toEqual([{ assetId: "BWL001", layerGroup: "bowl_back_interior", order: 0 }]);
  });

  it("requires asset IDs and enforces unique slot IDs, normalized y, and the 12-slot limit", () => {
    expect(() => buildPlatingRenderPlan({ bowlBackInterior: { assetId: " " }, ingredients: [] }))
      .toThrow("plating_render_asset_id_required");
    expect(() => buildPlatingRenderPlan(baseInput({ ingredients: [
      { ...asset("TOP001"), slotId: 0, y: 0.2 }, { ...asset("TOP002"), slotId: 0, y: 0.8 },
    ] }))).toThrow("invalid_plating_render_slot_id");
    expect(() => buildPlatingRenderPlan(baseInput({ ingredients: [{ ...asset("TOP001"), slotId: 0, y: 1.1 }] })))
      .toThrow("invalid_plating_render_y");
    expect(() => buildPlatingRenderPlan(baseInput({ ingredients: Array.from({ length: 13 }, (_, slotId) => ({
      ...asset(`TOP${slotId}`), slotId, y: 0.5,
    })) }))).toThrow("invalid_plating_render_ingredients");
  });

  it("rejects gizmos without a valid selected slot", () => {
    expect(buildPlatingRenderPlan(baseInput({ selectedGizmos: [asset("GIZMO_ROTATE")] }))
      .some(({ layerGroup }) => layerGroup === "transform_gizmo")).toBe(false);
    expect(buildPlatingRenderPlan(baseInput({ selectedSlotId: 8, selectedGizmos: [asset("GIZMO_ROTATE")] }))
      .some(({ layerGroup }) => layerGroup === "transform_gizmo")).toBe(false);
    expect(() => buildPlatingRenderPlan(baseInput({ selectedSlotId: 12, selectedGizmos: [asset("GIZMO_ROTATE")] })))
      .toThrow("invalid_selected_plating_slot_id");
  });
});
