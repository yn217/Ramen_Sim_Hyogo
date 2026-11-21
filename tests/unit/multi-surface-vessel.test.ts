import { expect, it } from "vitest";
import { surfaceRegionForRole, surfaceRegionRenderScaleForRole, surfaceRegionRendersAboveFrontRim, validateVesselSurfaceRegions, type VesselSurfaceRegion } from "../../src/ui/cooking/multi-surface-vessel.js";
import { prototypeVesselForId } from "../../src/ui/cooking/prototype-data.js";

const regions: VesselSurfaceRegion[] = [
  { id: "noodle-bed", role: "noodles", area: { center: { x: 0.5, y: 0.48 }, radii: { x: 0.38, y: 0.2 } } },
  { id: "soup-well", role: "broth", area: { center: { x: 0.5, y: 0.5 }, radii: { x: 0.42, y: 0.3 } } },
  { id: "garnish-zone", role: "toppings", renderScale: 0.3, area: { center: { x: 0.5, y: 0.42 }, radii: { x: 0.4, y: 0.22 } } },
];

const fallback = { center: { x: 0.5, y: 0.5 }, radii: { x: 0.36, y: 0.2 } };

it("validates normalized regions and resolves each role to its area", () => {
  expect(validateVesselSurfaceRegions(regions)).toEqual(regions);
  expect(surfaceRegionForRole(regions, "noodles", fallback)).toEqual(regions[0]!.area);
  expect(surfaceRegionForRole(regions, "broth", fallback)).toEqual(regions[1]!.area);
  expect(surfaceRegionForRole(regions, "toppings", fallback)).toEqual(regions[2]!.area);
  expect(surfaceRegionRenderScaleForRole(regions, "toppings")).toBe(0.3);
  expect(surfaceRegionRenderScaleForRole(regions, "noodles")).toBe(1);
});

it.each([
  { id: "bad", role: "broth", area: { center: { x: 0.9, y: 0.5 }, radii: { x: 0.2, y: 0.2 } } },
  { id: "bad", role: "broth", area: { center: { x: Number.NaN, y: 0.5 }, radii: { x: 0.2, y: 0.2 } } },
  { id: "bad", role: "broth", area: { center: { x: 0.5, y: 0.5 }, radii: { x: 0, y: 0.2 } } },
])("rejects invalid normalized geometry", (region) => {
  expect(() => validateVesselSurfaceRegions([region as VesselSurfaceRegion])).toThrow();
});

it("rejects empty IDs and duplicate IDs or roles", () => {
  expect(() => validateVesselSurfaceRegions([{ ...regions[0]!, id: "  " }])).toThrow("invalid_vessel_surface_region_id");
  expect(() => validateVesselSurfaceRegions([regions[0]!, { ...regions[1]!, id: regions[0]!.id }])).toThrow("duplicate_vessel_surface_region_id");
  expect(() => validateVesselSurfaceRegions([regions[0]!, { ...regions[1]!, role: regions[0]!.role }])).toThrow("duplicate_vessel_surface_region_role");
});

it.each([0, -1, 2.01, Number.NaN])("rejects invalid region render scale %s", (renderScale) => {
  expect(() => validateVesselSurfaceRegions([{ ...regions[2]!, renderScale }])).toThrow("invalid_vessel_surface_render_scale");
});

it("validates explicit foreground-rim ordering for authored surfaces", () => {
  const foreground = { ...regions[2]!, renderAboveFrontRim: true };
  expect(validateVesselSurfaceRegions([foreground])).toEqual([foreground]);
  expect(surfaceRegionRendersAboveFrontRim([foreground], "toppings")).toBe(true);
  expect(surfaceRegionRendersAboveFrontRim(regions, "toppings")).toBe(false);
  expect(() => validateVesselSurfaceRegions([{ ...regions[2]!, renderAboveFrontRim: "yes" } as unknown as VesselSurfaceRegion])).toThrow("invalid_vessel_surface_front_rim_order");
});

it("keeps the divided platter's front garnish above the rim but tsukemen toppings behind it", () => {
  expect(surfaceRegionRendersAboveFrontRim(prototypeVesselForId("vessel.divided_platter")?.surfaceRegions, "toppings")).toBe(true);
  expect(surfaceRegionRendersAboveFrontRim(prototypeVesselForId("vessel.tsukemen_set")?.surfaceRegions, "toppings")).toBe(false);
});

it("composes the condiment saucer as a foreground accessory to the ramen bowl", () => {
  const saucerSet = prototypeVesselForId("vessel.condiment_saucer_set");
  expect(saucerSet?.underlayAssetId).toBe("BWL031");
  expect(saucerSet?.underlayAboveVessel).toBe(true);
});

it("uses a copied fallback area when regions are absent or omit the requested role", () => {
  expect(surfaceRegionForRole(undefined, "broth", fallback)).toEqual(fallback);
  expect(surfaceRegionForRole([regions[0]!], "broth", fallback)).toEqual(fallback);
  const resolved = surfaceRegionForRole(undefined, "toppings", fallback);
  resolved.center.x = 0;
  expect(fallback.center.x).toBe(0.5);
});

it("returns defensive copies of validated region data", () => {
  const validated = validateVesselSurfaceRegions(regions);
  validated[0]!.area.center.x = 0;
  expect(regions[0]!.area.center.x).toBe(0.5);
});
