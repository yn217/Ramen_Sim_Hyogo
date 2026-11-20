import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { decodeRgbaPngAlpha } from "../../tools/assets/png-alpha.mjs";
import { deriveAlphaOccupancyMask } from "../../src/systems/plating/geometry/alpha-occupancy-mask.js";
import { createArrangementGeometryScore } from "../../src/systems/plating/geometry/arrangement-geometry.js";
import { loadPrototypeFootprintCatalog, toPrototypePlatingFootprints } from "../../src/systems/plating/geometry/prototype-footprint-catalog.js";
import { prototypeArrangementFootprints, prototypeArrangementFootprintsFor, prototypePlatingFootprintFor } from "../../src/systems/plating/geometry/prototype-footprints.js";
import type { PrototypeRecipe } from "../../src/systems/cooking/prototype/index.js";

const source = JSON.parse(readFileSync("data/dishes/ingredient-footprints.prototype.json", "utf8"));
const catalog = loadPrototypeFootprintCatalog(source);
const footprints = toPrototypePlatingFootprints(catalog);

it("keeps each prototype footprint mask derived from its referenced PNG alpha", () => {
  for (const entry of Object.values(catalog.footprints)) {
    const { width, height, alpha } = decodeRgbaPngAlpha(readFileSync(entry.source));
    expect([width, height]).toEqual([entry.sourceWidth, entry.sourceHeight]);
    expect(deriveAlphaOccupancyMask(alpha, width, height, {
      threshold: catalog.maskDerivation.alphaThresholdExclusive,
      columns: catalog.maskDerivation.columns,
      rows: catalog.maskDerivation.rows,
    })).toEqual(entry.mask);
    expect(footprints[`asset.${entry.assetId}`]?.mask).toEqual(entry.mask);
    expect(prototypePlatingFootprintFor({ ingredientId: "ingredient.unmapped", variantState: "sliced", visualAssetId: entry.assetId }).mask).toEqual(entry.mask);
  }
});

it("registers one alpha footprint for every oblique topping asset TOP025–TOP037", () => {
  const ids = Object.keys(footprints).filter((key) => key.startsWith("asset.TOP")).sort();
  expect(ids).toEqual(Array.from({ length: 13 }, (_, index) => `asset.TOP${String(index + 25).padStart(3, "0")}`));
});

it("uses the same divided-platter topping scale for arrangement scoring as Pixi rendering", () => {
  const scale = 0.42;
  const base = prototypeArrangementFootprints["ingredient.scallion"]!;
  const platter = prototypeArrangementFootprintsFor("vessel.divided_platter")["ingredient.scallion"]!;
  expect(platter.width).toBeCloseTo(base.width * scale, 12);
  expect(platter.height).toBeCloseTo(base.height * scale, 12);
  expect(platter.mask).toBe(base.mask);
  expect(prototypeArrangementFootprintsFor("vessel.indigo_bowl")["ingredient.scallion"]).toBe(base);
});

it("uses ingredient-specific draft render bounds for oversized topping art", () => {
  const scallion = prototypePlatingFootprintFor({ ingredientId: "ingredient.scallion", variantState: "sliced", visualAssetId: "TOP027" });
  const octopus = prototypePlatingFootprintFor({ ingredientId: "ingredient.octopus", variantState: "sliced", visualAssetId: "TOP026" });
  expect(scallion.width).toBeCloseTo(0.13);
  expect(scallion.height).toBeCloseTo(0.13);
  expect(octopus.width).toBeCloseTo(0.14);
  expect(octopus.height).toBeCloseTo(0.14);
});

it("uses measured sprite alpha and prototype render bounds to prefer separated placements", () => {
  const sourceRecipe = JSON.parse(readFileSync("data/recipes/examples.prototype.json", "utf8"))
    .recipes.find((recipe: PrototypeRecipe) => recipe.id === "recipe.prototype.sea_breeze") as PrototypeRecipe;
  const recipe = structuredClone(sourceRecipe);
  const slots = recipe.slots.filter((slot) => slot !== null);
  const placements = Object.fromEntries(slots.map((slot) => [slot.slotId, {
    x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false,
  }]));
  const score = createArrangementGeometryScore({
    footprints,
    vesselMask: { center: { x: 0.5, y: 0.5 }, radii: { x: 0.4, y: 0.58 } },
    resolution: 48,
    weights: catalog.geometryLossWeights,
  });
  const overlapping = score(recipe, placements);
  const separated = score(recipe, Object.fromEntries(slots.map((slot, index) => [slot.slotId, {
    x: 0.25 + index * 0.25, y: 0.5, rotationDeg: 0, scale: 1, locked: false,
  }])));
  expect(overlapping).toBeGreaterThan(separated);
});

it("rejects inconsistent draft metadata and non-alpha-shaped masks", () => {
  const invalid = structuredClone(source);
  invalid.footprints["ingredient.scallion"].mask.rows[0] = "1";
  expect(() => loadPrototypeFootprintCatalog(invalid)).toThrow("invalid_occupied_bitmap_mask");

  const incomplete = { ...source, geometryLossWeights: { overlap: -1, outsideVessel: 4 } };
  expect(() => loadPrototypeFootprintCatalog(incomplete)).toThrow("invalid_prototype_footprint_catalog");
});
