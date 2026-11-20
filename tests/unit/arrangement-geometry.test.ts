import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { PrototypeRecipe } from "../../src/systems/cooking/prototype/index.js";
import { autoArrangeRecipe, type ArrangementTemplate } from "../../src/systems/plating/auto/auto-arrange.js";
import { createArrangementGeometryScore, createFootprintContainmentTester, measureArrangementGeometry, scoreArrangementGeometryLoss, type PlatingFootprint } from "../../src/systems/plating/geometry/arrangement-geometry.js";
import type { EllipseMask } from "../../src/systems/plating/geometry/ellipse-mask.js";

const recipe = JSON.parse(readFileSync("data/recipes/examples.prototype.json", "utf8")).recipes[0] as PrototypeRecipe;
const vessel: EllipseMask = { center: { x: 0.5, y: 0.5 }, radii: { x: 0.4, y: 0.34 } };
const footprint: PlatingFootprint = { mask: { width: 2, height: 2, rows: ["11", "11"] }, width: 0.2, height: 0.2 };
const placement = (x: number, y: number, rotationDeg = 0) => ({ x, y, rotationDeg, scale: 1, locked: false });

it("counts occupied overlap cells by slot pair without inventing weights", () => {
  const slots = Array.from({ length: 12 }, (_, slotId) => slotId < 2 ? { ...structuredClone(recipe.slots[0]!), slotId } : null);
  const result = measureArrangementGeometry(slots, { 0: placement(0.5, 0.5), 1: placement(0.5, 0.5) }, { [slots[0]!.ingredientId]: footprint }, vessel, 20);
  expect(result).toMatchObject({ resolution: 20, outsideVesselCells: 0, overlapCells: 16, pairOverlaps: { "0:1": 16 } });
});

it("measures vessel spill from transformed occupied pixels and ignores transparent pixels", () => {
  const source = structuredClone(recipe.slots[0]!);
  const sparse: PlatingFootprint = { mask: { width: 2, height: 2, rows: ["10", "00"] }, width: 0.4, height: 0.4 };
  const slots = Array.from({ length: 12 }, (_, slotId) => slotId === 0 ? { ...source, slotId } : null);
  const result = measureArrangementGeometry(slots, { 0: placement(0.95, 0.5, 45) }, { [source.ingredientId]: sparse }, vessel, 40);
  expect(result.outsideVesselCells).toBeGreaterThan(0);
  expect(result.overlapCells).toBe(0);
  expect(result.pairOverlaps).toEqual({});
});

it("rejects invalid footprint metadata and raster resolutions", () => {
  const source = structuredClone(recipe.slots[0]!);
  const slots = Array.from({ length: 12 }, (_, slotId) => slotId === 0 ? { ...source, slotId } : null);
  expect(() => measureArrangementGeometry(slots, { 0: placement(0.5, 0.5) }, {}, vessel, 16)).toThrow("invalid_arrangement_footprint");
  expect(() => measureArrangementGeometry(slots, { 0: placement(0.5, 0.5) }, { [source.ingredientId]: footprint }, vessel, 513)).toThrow("invalid_arrangement_geometry_options");
});

it("counts the full transformed footprint beyond the normalized canvas as vessel spill", () => {
  const source = structuredClone(recipe.slots.find((slot) => slot !== null)!);
  const slots = Array.from({ length: 12 }, (_, slotId) => slotId === 0 ? { ...source, slotId } : null);
  const fullPixel: PlatingFootprint = { mask: { width: 1, height: 1, rows: ["1"] }, width: 0.2, height: 0.2 };
  const result = measureArrangementGeometry(slots, { 0: placement(0.98, 0.5) }, { [source.ingredientId]: fullPixel }, vessel, 10);
  expect(result.outsideVesselCells).toBe(4);
});

it("uses a non-center sprite anchor for transformed bounds and outside-mask scoring", () => {
  const source = structuredClone(recipe.slots.find((slot) => slot !== null)!);
  const slots = Array.from({ length: 12 }, (_, slotId) => slotId === 0 ? { ...source, slotId } : null);
  const anchored: PlatingFootprint = { mask: { width: 1, height: 1, rows: ["1"] }, width: 0.2, height: 0.2, anchorX: 0, anchorY: 0.5 };
  const result = measureArrangementGeometry(slots, { 0: placement(0.86, 0.5) }, { [source.ingredientId]: anchored }, vessel, 10);
  expect(result.outsideVesselCells).toBe(4);
});

it("rejects a center-in-vessel drag when occupied alpha would cross the rim", () => {
  const fullSprite: PlatingFootprint = { mask: { width: 2, height: 2, rows: ["11", "11"] }, width: 0.2, height: 0.2 };
  const contains = createFootprintContainmentTester(fullSprite, vessel);
  expect(contains(placement(0.85, 0.5))).toBe(false); // center is inside; right edge is not
});

it("does not reject transparent sprite padding that crosses the rim", () => {
  const sparseSprite: PlatingFootprint = { mask: { width: 2, height: 2, rows: ["10", "10"] }, width: 0.4, height: 0.2 };
  const contains = createFootprintContainmentTester(sparseSprite, vessel);
  expect(contains(placement(0.78, 0.5))).toBe(true); // occupied half stays inside; transparent half does not
});

it("uses the actual visual asset footprint before an ingredient fallback", () => {
  const item = structuredClone(recipe.slots.find((slot) => slot !== null)!);
  item.visualAssetId = "TOP028";
  const slots = Array.from({ length: 12 }, (_, slotId) => slotId === 0 ? { ...item, slotId } : null);
  const leftHalf: PlatingFootprint = { mask: { width: 2, height: 2, rows: ["10", "10"] }, width: 0.4, height: 0.2 };
  const full: PlatingFootprint = { mask: { width: 2, height: 2, rows: ["11", "11"] }, width: 0.4, height: 0.2 };
  const result = measureArrangementGeometry(
    slots,
    { 0: placement(0.85, 0.5) },
    { "asset.TOP028": leftHalf, [item.ingredientId]: full },
    vessel,
    20,
  );
  expect(result.outsideVesselCells).toBe(0);
});

it("uses only explicit weights and caller-resolved allowed-overlap pairs", () => {
  const geometry = { resolution: 20, outsideVesselCells: 3, overlapCells: 16, pairOverlaps: { "0:1": 16 } };
  expect(scoreArrangementGeometryLoss(geometry, { overlap: 2, outsideVessel: 5 })).toBe(47);
  expect(scoreArrangementGeometryLoss(geometry, { overlap: 2, outsideVessel: 5, permittedOverlapPairs: ["0:1"] })).toBe(15);
  expect(() => scoreArrangementGeometryLoss(geometry, { overlap: -1, outsideVessel: 1 })).toThrow("invalid_arrangement_geometry_weights");
  expect(() => scoreArrangementGeometryLoss(geometry, { overlap: 1, outsideVessel: 1, permittedOverlapPairs: ["1:0"] })).toThrow("invalid_arrangement_overlap_exemptions");
});

it("connects measured occupied-pixel collisions to the deterministic auto-arranger", () => {
  const source = structuredClone(recipe);
  const item = structuredClone(source.slots.find((slot) => slot !== null)!);
  source.slots = Array.from({ length: 12 }, () => null);
  source.slots[0] = { ...item, slotId: 0, placement: placement(0.5, 0.5) };
  source.slots[1] = { ...item, slotId: 1, placement: placement(0.5, 0.5) };
  const candidates: ArrangementTemplate[] = [
    { id: "overlapping", placements: { 0: placement(0.5, 0.5), 1: placement(0.5, 0.5) } },
    { id: "separated", placements: { 0: placement(0.4, 0.5), 1: placement(0.6, 0.5) } },
  ];
  const score = createArrangementGeometryScore({
    footprints: { [item.ingredientId]: footprint }, vesselMask: vessel, resolution: 20,
    weights: { overlap: 1, outsideVessel: 10 },
  });
  const result = autoArrangeRecipe(source, { layoutVersion: "geometry-test-1", mask: vessel, templates: candidates, score });
  expect(result.templateId).toBe("separated");
  expect(result.score).toBe(0);
});

it("rejects auto-arrangements when every center is inside but every visible footprint crosses the vessel", () => {
  const source = structuredClone(recipe);
  const item = structuredClone(source.slots.find((slot) => slot !== null)!);
  source.slots = Array.from({ length: 12 }, () => null);
  source.slots[0] = { ...item, slotId: 0, placement: placement(0.5, 0.5) };
  const edge = placement(0.85, 0.5);
  const candidates: ArrangementTemplate[] = [
    { id: "spill-right", placements: { 0: edge } },
    { id: "spill-left", placements: { 0: placement(0.15, 0.5) } },
  ];
  const score = createArrangementGeometryScore({
    footprints: { [item.ingredientId]: footprint }, vesselMask: vessel, resolution: 20,
    weights: { overlap: 1, outsideVessel: 10 },
  });

  // Both anchor points pass the ellipse test and both receive finite weighted losses,
  // but neither visible topping footprint fits inside the vessel.
  expect(candidates.every((candidate) => {
    const point = candidate.placements[0]!;
    const outsideLoss = score(source, { 0: { ...point, locked: false } });
    return point.x >= 0.1 && point.x <= 0.9 && outsideLoss > 0;
  })).toBe(true);
  expect(() => autoArrangeRecipe(source, { layoutVersion: "spill-test", mask: vessel, templates: candidates, score }))
    .toThrow("no_valid_auto_arrangement");
});
