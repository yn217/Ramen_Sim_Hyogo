import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { decodeRgbaPngAlpha } from "../../tools/assets/png-alpha.mjs";
import { BROTH_SURFACE_SCALE, MAX_BROTH_SURFACE_SCALE, bowlBrothSurfaceInCanvas, bowlLiquidSurfaceInCanvas, bowlOpeningInCanvas, bowlOpeningSize, bowlOpeningViewport, bowlSurfaceRegionInCanvas, fitAlphaContentToRect, fitObliqueDish, noodleSpriteSize, OBLIQUE_BOWL_ART_BOUNDS, OBLIQUE_BROTH_ALPHA_BOUNDS, obliqueBowlArtBounds, placementMaskForVessel, pointerToVesselPlacement, projectBowlPoint, tastingSteamAnchorsInCanvas } from "../../src/ui/cooking/plating-canvas-geometry.js";
import { prototypeVessel, prototypeVesselForId, prototypeVesselMask } from "../../src/ui/cooking/prototype-data.js";
import { surfaceRegionRenderScaleForRole } from "../../src/ui/cooking/multi-surface-vessel.js";
import { screenToVesselPoint, vesselToScreenPoint } from "../../src/systems/plating/geometry/coordinate-transform.js";

it.each([
  [441, 564],
  [600, 720],
  [900, 560],
])("fits the authored bowl ratio in a %i×%i Pixi viewport", (width, height) => {
  const layout = fitObliqueDish(width, height);
  const bowlWidth = layout.scale * OBLIQUE_BOWL_ART_BOUNDS.width;
  const bowlHeight = layout.scale * OBLIQUE_BOWL_ART_BOUNDS.height;
  expect(bowlWidth).toBeLessThanOrEqual(width + 1e-8);
  expect(bowlHeight).toBeLessThanOrEqual(height + 1e-8);
  expect(bowlWidth / bowlHeight).toBeCloseTo(OBLIQUE_BOWL_ART_BOUNDS.width / OBLIQUE_BOWL_ART_BOUNDS.height, 12);
  expect(layout.centerX).toBe(width / 2);
  expect(layout.foodCenterY).toBeCloseTo(bowlLiquidSurfaceInCanvas(width, height).centerY, 12);
});

it("rejects an empty Pixi viewport instead of emitting invalid sprite bounds", () => {
  expect(() => fitObliqueDish(0, 720)).toThrow("invalid_dish_viewport");
});

it("projects BWL002 broth, noodles, and placement through its own draft geometry", () => {
  const ivory = prototypeVesselForId("vessel.ivory_bowl");
  expect(ivory).toBeDefined();
  const layout = fitObliqueDish(600, 720, ivory);
  const opening = bowlOpeningInCanvas(600, 720, ivory);
  const liquid = bowlLiquidSurfaceInCanvas(600, 720, ivory);
  const broth = bowlBrothSurfaceInCanvas(600, 720, BROTH_SURFACE_SCALE, ivory);
  const viewport = bowlOpeningViewport({ left: 20, top: 40, width: 600, height: 720 }, ivory);
  const point = { x: 0.72, y: 0.47 };
  const [projectedX, projectedY] = projectBowlPoint(point, 600, 720, ivory);
  const recovered = screenToVesselPoint({ x: 20 + projectedX, y: 40 + projectedY }, viewport);

  expect(layout.foodCenterY).toBeCloseTo(liquid.centerY, 12);
  expect(opening.width).toBeCloseTo(600 * 0.68, 6);
  expect(liquid.width).toBeCloseTo(600 * 0.76, 6);
  expect(broth.width / liquid.width).toBeLessThan(BROTH_SURFACE_SCALE);
  expect(broth.width / liquid.width).toBeGreaterThan(0.95);
  expect(broth.height).toBeGreaterThan(liquid.height * 0.85);
  expect(broth.centerY).toBeGreaterThan(liquid.centerY);
  expect(broth.width).toBeLessThan(layout.scale * obliqueBowlArtBounds(ivory).width * 0.85);
  expect(recovered.x).toBeCloseTo(point.x, 12);
  expect(recovered.y).toBeCloseTo(point.y, 12);
});

it("projects BWL003 liquid and topping placement through its own draft geometry", () => {
  const blackGlaze = prototypeVesselForId("vessel.black_glaze_bowl");
  expect(blackGlaze).toBeDefined();
  const layout = fitObliqueDish(900, 600, blackGlaze);
  const opening = bowlOpeningInCanvas(900, 600, blackGlaze);
  const liquid = bowlLiquidSurfaceInCanvas(900, 600, blackGlaze);
  const pointer = { x: 0.33, y: 0.62 };
  const [screenX, screenY] = projectBowlPoint(pointer, 900, 600, blackGlaze);
  const viewport = bowlOpeningViewport({ left: 15, top: 30, width: 900, height: 600 }, blackGlaze);
  const roundTrip = screenToVesselPoint({ x: screenX + 15, y: screenY + 30 }, viewport);

  expect(liquid.centerY).toBeGreaterThan(opening.centerY);
  expect(layout.foodCenterY).toBeCloseTo(liquid.centerY, 12);
  expect(opening.width).toBeCloseTo(900 * 0.70, 6);
  expect(liquid.width).toBeCloseTo(900 * 0.70, 6);
  expect(roundTrip.x).toBeCloseTo(pointer.x, 12);
  expect(roundTrip.y).toBeCloseTo(pointer.y, 12);
});

it("keeps BWL008 broth inside a smaller glaze-lined well than its noodle plane", () => {
  const tamba = prototypeVesselForId("vessel.tamba_ware_bowl");
  expect(tamba).toBeDefined();
  const noodles = bowlLiquidSurfaceInCanvas(600, 720, tamba);
  const brothWell = bowlSurfaceRegionInCanvas(600, 720, "broth", tamba);
  const broth = bowlBrothSurfaceInCanvas(600, 720, BROTH_SURFACE_SCALE, tamba);

  expect(broth.centerX).toBeCloseTo(noodles.centerX, 12);
  expect(broth.centerY).toBeGreaterThan(noodles.centerY);
  expect(broth.width).toBeLessThan(noodles.width);
  expect(broth.width / brothWell.width).toBeCloseTo(BROTH_SURFACE_SCALE, 12);
});

it("keeps the BWL004 shallow soup plate's liquid and placement planes distinct", () => {
  const shallowPlate = prototypeVesselForId("vessel.french_soup_plate");
  expect(shallowPlate).toBeDefined();
  const layout = fitObliqueDish(1280, 720, shallowPlate);
  const placement = bowlOpeningInCanvas(1280, 720, shallowPlate);
  const liquid = bowlLiquidSurfaceInCanvas(1280, 720, shallowPlate);
  const broth = bowlBrothSurfaceInCanvas(1280, 720, 1.15, shallowPlate);
  const pointer = { x: 0.67, y: 0.58 };
  const [screenX, screenY] = projectBowlPoint(pointer, 1280, 720, shallowPlate);
  const viewport = bowlOpeningViewport({ left: 12, top: 20, width: 1280, height: 720 }, shallowPlate);
  const roundTrip = screenToVesselPoint({ x: screenX + 12, y: screenY + 20 }, viewport);

  expect(placement.centerY).toBeGreaterThan(liquid.centerY);
  expect(liquid.centerY).toBeCloseTo(layout.foodCenterY, 12);
  expect(broth.width).toBeCloseTo(liquid.width * 1.15, 6);
  expect(placement.width).toBeGreaterThan(liquid.width * 0.9);
  expect(placement.width).toBeLessThan(1280);
  expect(roundTrip.x).toBeCloseTo(pointer.x, 12);
  expect(roundTrip.y).toBeCloseTo(pointer.y, 12);
});

it("keeps the BWL005 French plate's liquid, topping, and pointer planes registered", () => {
  const plate = prototypeVesselForId("vessel.french_flat_plate");
  expect(plate).toBeDefined();
  const layout = fitObliqueDish(1600, 900, plate);
  const placement = bowlOpeningInCanvas(1600, 900, plate);
  const liquid = bowlLiquidSurfaceInCanvas(1600, 900, plate);
  const broth = bowlBrothSurfaceInCanvas(1600, 900, 1.15, plate);
  const pointer = { x: 0.37, y: 0.64 };
  const [screenX, screenY] = projectBowlPoint(pointer, 1600, 900, plate);
  const viewport = bowlOpeningViewport({ left: 9, top: 14, width: 1600, height: 900 }, plate);
  const roundTrip = screenToVesselPoint({ x: screenX + 9, y: screenY + 14 }, viewport);

  expect(liquid.centerY).toBeCloseTo(layout.foodCenterY, 12);
  expect(broth.width).toBeCloseTo(liquid.width * 1.15, 6);
  expect(placement.width).toBeLessThan(liquid.width);
  expect(placement.width).toBeLessThan(1600);
  expect(roundTrip.x).toBeCloseTo(pointer.x, 12);
  expect(roundTrip.y).toBeCloseTo(pointer.y, 12);
});

it("keeps the BWL008 ceramic bowl's liquid and drag planes centered on its oblique mouth", () => {
  const vessel = prototypeVesselForId("vessel.tamba_ware_bowl");
  expect(vessel).toBeDefined();
  const layout = fitObliqueDish(1280, 720, vessel);
  const placement = bowlOpeningInCanvas(1280, 720, vessel);
  const liquid = bowlLiquidSurfaceInCanvas(1280, 720, vessel);
  const broth = bowlBrothSurfaceInCanvas(1280, 720, 1.15, vessel);
  const brothWell = bowlSurfaceRegionInCanvas(1280, 720, "broth", vessel);
  const pointer = { x: 0.72, y: 0.34 };
  const [screenX, screenY] = projectBowlPoint(pointer, 1280, 720, vessel);
  const viewport = bowlOpeningViewport({ left: 8, top: 12, width: 1280, height: 720 }, vessel);
  const roundTrip = screenToVesselPoint({ x: screenX + 8, y: screenY + 12 }, viewport);

  expect(liquid.centerY).toBeCloseTo(layout.foodCenterY, 12);
  expect(broth.width).toBeCloseTo(brothWell.width * 1.15, 6);
  expect(broth.width).toBeLessThan(liquid.width);
  expect(placement.centerY).toBeGreaterThan(liquid.centerY);
  expect(placement.width).toBeLessThan(1280);
  expect(roundTrip.x).toBeCloseTo(pointer.x, 12);
  expect(roundTrip.y).toBeCloseTo(pointer.y, 12);
});

it("uses the selected vessel's placement mask instead of the legacy bowl mask", () => {
  const shallowPlate = prototypeVesselForId("vessel.french_soup_plate");
  expect(shallowPlate).toBeDefined();
  if (!shallowPlate) throw new Error("missing_french_soup_plate");
  expect(placementMaskForVessel(shallowPlate, prototypeVesselMask)).toBe(shallowPlate.placementMask);
  expect(placementMaskForVessel(undefined, prototypeVesselMask)).toBe(prototypeVesselMask);
});

it.each([[1920, 1080], [1600, 900], [1280, 720], [441, 564]])(
  "keeps the slightly enlarged broth surface aligned with the liquid plane at %i×%i",
  (width, height) => {
    const base = bowlLiquidSurfaceInCanvas(width, height);
    const broth = bowlBrothSurfaceInCanvas(width, height);
    expect(broth.width).toBeGreaterThan(base.width);
    expect(broth.height).toBeGreaterThan(base.height);
    expect(broth.centerX).toBe(base.centerX);
    expect(broth.centerY).toBe(base.centerY);
    expect(broth.width / base.width).toBeCloseTo(BROTH_SURFACE_SCALE, 12);
    expect(broth.height / base.height).toBeCloseTo(BROTH_SURFACE_SCALE, 12);
  },
);

it("renders the broth a little fuller while preserving the authored noodle size", () => {
  const base = bowlLiquidSurfaceInCanvas(1280, 720);
  const fullerBroth = bowlBrothSurfaceInCanvas(1280, 720);
  expect(fullerBroth.width / base.width).toBeCloseTo(BROTH_SURFACE_SCALE, 12);
  expect(fullerBroth.height / base.height).toBeCloseTo(BROTH_SURFACE_SCALE, 12);
  const previousVolume = bowlBrothSurfaceInCanvas(1280, 720, 1.1);
  expect(fullerBroth.width / previousVolume.width).toBeCloseTo(BROTH_SURFACE_SCALE / 1.1, 12);
  expect(fullerBroth.height / previousVolume.height).toBeCloseTo(BROTH_SURFACE_SCALE / 1.1, 12);
});

it.each(["vessel.indigo_bowl", "vessel.divided_platter", "vessel.tsukemen_set"])("anchors tasting steam on the primary noodle surface for %s", (vesselId) => {
  const vessel = prototypeVesselForId(vesselId);
  expect(vessel).toBeDefined();
  if (!vessel) throw new Error(`missing_vessel:${vesselId}`);
  const width = 960;
  const height = 540;
  const surface = bowlLiquidSurfaceInCanvas(width, height, vessel);
  const anchors = tastingSteamAnchorsInCanvas(width, height, vessel);

  expect(anchors).toHaveLength(3);
  expect(anchors[1]!.x).toBeCloseTo(surface.centerX / width, 12);
  expect(anchors[1]!.y).toBeCloseTo((surface.centerY - surface.height * 0.08) / height, 12);
  expect(anchors[0]!.x).toBeLessThan(anchors[1]!.x);
  expect(anchors[2]!.x).toBeGreaterThan(anchors[1]!.x);
  for (const anchor of anchors) {
    expect(Math.abs(anchor.x * width - surface.centerX)).toBeLessThan(surface.width / 2);
  }
  if (vessel.surfaceRegions) {
    const dippingSurface = bowlBrothSurfaceInCanvas(width, height, BROTH_SURFACE_SCALE, vessel);
    expect(Math.abs(anchors[1]!.x * width - dippingSurface.centerX)).toBeGreaterThan(surface.width * 0.2);
  }
});

it("rejects invalid broth surface expansion factors", () => {
  expect(() => bowlBrothSurfaceInCanvas(1280, 720, 0.99)).toThrow("invalid_broth_surface_scale");
  expect(() => bowlBrothSurfaceInCanvas(1280, 720, Number.NaN)).toThrow("invalid_broth_surface_scale");
  expect(() => bowlBrothSurfaceInCanvas(1280, 720, MAX_BROTH_SURFACE_SCALE + 0.01)).toThrow("invalid_broth_surface_scale");
});

it("caps an expanded broth to wide vessel bounds without shrinking divided wells", () => {
  const ivory = prototypeVesselForId("vessel.ivory_bowl")!;
  const ivoryBroth = bowlBrothSurfaceInCanvas(600, 720, MAX_BROTH_SURFACE_SCALE, ivory);
  const ivoryArtWidth = fitObliqueDish(600, 720, ivory).scale * obliqueBowlArtBounds(ivory).width;
  expect(ivoryBroth.width).toBeLessThanOrEqual(ivoryArtWidth * 0.85 + 1e-8);

  const divided = prototypeVesselForId("vessel.divided_platter")!;
  const dividedBase = bowlSurfaceRegionInCanvas(600, 720, "broth", divided);
  const dividedBroth = bowlBrothSurfaceInCanvas(600, 720, MAX_BROTH_SURFACE_SCALE, divided);
  expect(dividedBroth.width / dividedBase.width).toBeCloseTo(MAX_BROTH_SURFACE_SCALE, 12);
});

it.each([[1920, 1080], [1600, 900], [1280, 720], [441, 564]])(
  "keeps the orderly noodle bundle's authored aspect at %i×%i",
  (width, height) => {
    const surface = bowlLiquidSurfaceInCanvas(width, height);
    const fitted = noodleSpriteSize(surface.width, 1619, 971);
    expect(fitted.width / fitted.height).toBeCloseTo(1619 / 971, 12);
    expect(fitted.width).toBeCloseTo(surface.width * 0.9, 12);
    // The v8 sprite has transparent vertical margins; assert its authored alpha content stays
    // inside the liquid ellipse rather than incorrectly constraining the transparent canvas.
    expect(fitted.height * ((850 - 218) / 971)).toBeLessThan(surface.height);
    expect(() => noodleSpriteSize(surface.width, 0, 971)).toThrow("invalid_noodle_sprite_size");
  },
);

it.each([
  [441, 564],
  [900, 560],
])("keeps topping anchors and pointer coordinates aligned in a %i×%i Pixi viewport", (width, height) => {
  const canvas = { left: 37, top: 83, width, height };
  const opening = bowlOpeningViewport(canvas);
  const point = { x: 0.23, y: 0.71 };
  const [localX, localY] = projectBowlPoint(point, width, height);
  const recovered = screenToVesselPoint(
    { x: canvas.left + localX, y: canvas.top + localY },
    opening,
  );
  const absolute = vesselToScreenPoint(point, opening);

  expect(recovered.x).toBeCloseTo(point.x, 12);
  expect(recovered.y).toBeCloseTo(point.y, 12);
  expect(absolute.x - canvas.left).toBeCloseTo(localX, 12);
  expect(absolute.y - canvas.top).toBeCloseTo(localY, 12);
});

it.each([
  [441, 564],
  [900, 560],
])("scales normalized ingredient bounds with the rendered opening at %i×%i", (width, height) => {
  const layout = fitObliqueDish(width, height);
  const openingRect = bowlOpeningInCanvas(width, height);
  const liquidRect = bowlLiquidSurfaceInCanvas(width, height);
  const opening = bowlOpeningSize(width, height);
  const footprint = { width: 0.24, height: 0.34 };

  expect(opening.width * footprint.width).toBeCloseTo(layout.scale * (OBLIQUE_BOWL_ART_BOUNDS.width * 0.76) * 0.24, 12);
  expect(opening.height * footprint.height).toBeCloseTo(layout.scale * (OBLIQUE_BOWL_ART_BOUNDS.height * 0.5) * 0.34, 12);
  expect(openingRect.centerX).toBeCloseTo(width / 2, 12);
  expect(openingRect.centerY).toBeCloseTo(layout.bowlCenterY + layout.scale * OBLIQUE_BOWL_ART_BOUNDS.height * (prototypeVessel.placementArea.center.y - 0.5), 12);
  expect(openingRect.width).toBeCloseTo(layout.scale * OBLIQUE_BOWL_ART_BOUNDS.width * prototypeVessel.placementArea.radii.x * 2, 12);
  expect(openingRect.height).toBeCloseTo(layout.scale * OBLIQUE_BOWL_ART_BOUNDS.height * prototypeVessel.placementArea.radii.y * 2, 12);
  expect(liquidRect.centerY).toBeCloseTo(layout.bowlCenterY + layout.scale * OBLIQUE_BOWL_ART_BOUNDS.height * (prototypeVessel.liquidSurfaceMask.center.y - 0.5), 12);
  expect(liquidRect.width).toBeLessThan(openingRect.width);
  expect(liquidRect.height).toBeLessThan(openingRect.height);
  expect(liquidRect.left).toBeGreaterThan(openingRect.left);
  expect(liquidRect.top).toBeGreaterThan(openingRect.top);
  expect(prototypeVessel.liquidSurfaceMask.center).toEqual({ x: 0.5, y: 0.52 });
  expect(prototypeVessel.liquidSurfaceMask.radii).toEqual({ x: 0.35, y: 0.23 });
  expect(prototypeVessel.liquidSurfaceMask.radii.x).toBeLessThan(prototypeVessel.placementMask.radii.x);
  expect(prototypeVessel.liquidSurfaceMask.radii.y).toBeLessThan(prototypeVessel.placementMask.radii.y);
  expect(prototypeVesselMask.center).toEqual({ x: 0.5, y: 0.5 });
  expect(prototypeVesselMask.radii).toEqual({ x: 0.49, y: 0.49 });
});

it("fits the measured broth alpha bounds exactly to the editable bowl opening", () => {
  const opening = { centerX: 400, centerY: 250, width: 364, height: 208 };
  const fit = fitAlphaContentToRect(opening, OBLIQUE_BROTH_ALPHA_BOUNDS);
  expect((fit.width * (OBLIQUE_BROTH_ALPHA_BOUNDS.right - OBLIQUE_BROTH_ALPHA_BOUNDS.left))).toBeCloseTo(opening.width, 10);
  expect((fit.height * (OBLIQUE_BROTH_ALPHA_BOUNDS.bottom - OBLIQUE_BROTH_ALPHA_BOUNDS.top))).toBeCloseTo(opening.height, 10);
  expect(fit.centerX + (OBLIQUE_BROTH_ALPHA_BOUNDS.left + OBLIQUE_BROTH_ALPHA_BOUNDS.right - 1) * fit.width / 2).toBeCloseTo(opening.centerX, 10);
  expect(fit.centerY + (OBLIQUE_BROTH_ALPHA_BOUNDS.top + OBLIQUE_BROTH_ALPHA_BOUNDS.bottom - 1) * fit.height / 2).toBeCloseTo(opening.centerY, 10);
});

it("keeps the cached broth alpha bounds synchronized with the registered PNG", () => {
  const { width, height, alpha } = decodeRgbaPngAlpha(readFileSync("assets/food/broths/bro001-oblique-v5.png"));
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    if (alpha[y * width + x]! <= 8) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  expect(OBLIQUE_BROTH_ALPHA_BOUNDS).toEqual({ left: left / width, top: top / height, right: (right + 1) / width, bottom: (bottom + 1) / height });
});

it("keeps the active wide bowl's image bounds and native aspect synchronized with BWL017", () => {
  const bowl = decodeRgbaPngAlpha(readFileSync("assets/food/bowls/bwl001/bowl-oblique-v7.png"));
  let left = bowl.width;
  let top = bowl.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < bowl.height; y += 1) for (let x = 0; x < bowl.width; x += 1) {
    if (bowl.alpha[y * bowl.width + x]! <= 8) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  expect(prototypeVessel.imageBounds).toEqual({ left: left / bowl.width, top: top / bowl.height, right: (right + 1) / bowl.width, bottom: (bottom + 1) / bowl.height });
  expect(prototypeVessel.canvasSize).toEqual({ width: bowl.width, height: bowl.height });
  expect(OBLIQUE_BOWL_ART_BOUNDS.width / OBLIQUE_BOWL_ART_BOUNDS.height).toBeCloseTo(bowl.width / bowl.height, 12);
});

it("rejects malformed alpha bounds rather than emitting invalid renderer geometry", () => {
  expect(() => fitAlphaContentToRect({ centerX: 0, centerY: 0, width: 1, height: 1 }, { left: 0.7, top: 0, right: 0.6, bottom: 1 })).toThrow("invalid_alpha_content_fit");
});

it("derives bowl image fit, broth plane, and pointer projection from the selected vessel definition", () => {
  const alternate = {
    ...prototypeVessel,
    id: "vessel.test_wide",
    canvasSize: { width: 1800, height: 900 },
    placementArea: { kind: "ellipse" as const, center: { x: 0.5, y: 0.6 }, radii: { x: 0.4, y: 0.24 } },
    liquidSurfaceMask: { kind: "ellipse" as const, center: { x: 0.5, y: 0.55 }, radii: { x: 0.34, y: 0.2 } },
  };
  const bounds = obliqueBowlArtBounds(alternate);
  const layout = fitObliqueDish(1280, 720, alternate);
  const opening = bowlOpeningInCanvas(1280, 720, alternate);
  const liquid = bowlLiquidSurfaceInCanvas(1280, 720, alternate);
  const broth = bowlBrothSurfaceInCanvas(1280, 720, 1.08, alternate);
  const point = projectBowlPoint({ x: 0.25, y: 0.75 }, 1280, 720, alternate);

  expect(bounds.width / bounds.height).toBeCloseTo(2, 12);
  expect(layout.scale * bounds.height).toBeLessThanOrEqual(720);
  expect(opening.centerY).toBeCloseTo(layout.bowlCenterY + layout.scale * bounds.height * 0.1, 12);
  expect(liquid.centerY).toBeCloseTo(layout.bowlCenterY + layout.scale * bounds.height * 0.05, 12);
  expect(broth.width).toBeCloseTo(liquid.width * 1.08, 12);
  expect(point).toEqual([opening.left + opening.width * 0.25, opening.top + opening.height * 0.75]);
});

it("keeps divided-platter broth, noodles, and topping wells on independent vessel regions", () => {
  const platter = prototypeVesselForId("vessel.divided_platter");
  expect(platter).toBeDefined();
  const noodleWell = bowlSurfaceRegionInCanvas(1280, 720, "noodles", platter);
  const brothWell = bowlSurfaceRegionInCanvas(1280, 720, "broth", platter);
  const toppingWell = bowlSurfaceRegionInCanvas(1280, 720, "toppings", platter);
  expect(bowlLiquidSurfaceInCanvas(1280, 720, platter)).toEqual(noodleWell);
  const placementPlane = bowlOpeningInCanvas(1280, 720, platter);
  expect(placementPlane.centerX).toBeCloseTo(640, 12);
  expect(placementPlane.centerY).not.toBeCloseTo(toppingWell.centerY, 1);
  expect(placementPlane.width).toBeGreaterThan(toppingWell.width * 4);
  expect(bowlBrothSurfaceInCanvas(1280, 720, 1, platter).centerX).toBeCloseTo(brothWell.centerX, 12);
  expect(bowlBrothSurfaceInCanvas(1280, 720, 1, platter).centerY).toBeCloseTo(brothWell.centerY, 12);
  expect(Math.abs(noodleWell.centerX - brothWell.centerX)).toBeGreaterThan(100);
  expect(Math.abs(toppingWell.centerY - brothWell.centerY)).toBeGreaterThan(60);
  expect(surfaceRegionRenderScaleForRole(platter?.surfaceRegions, "noodles")).toBe(0.7);
  expect(surfaceRegionRenderScaleForRole(platter?.surfaceRegions, "toppings")).toBe(0.42);
  expect(surfaceRegionRenderScaleForRole(prototypeVessel.surfaceRegions, "toppings")).toBe(1);
});

it("raises the tsukemen dipping liquid away from its near-rim occlusion plane", () => {
  const tsukemen = prototypeVesselForId("vessel.tsukemen_set");
  expect(tsukemen).toBeDefined();
  const noodles = bowlSurfaceRegionInCanvas(500, 500, "noodles", tsukemen);
  const broth = bowlBrothSurfaceInCanvas(500, 500, BROTH_SURFACE_SCALE, tsukemen);
  const layout = fitObliqueDish(500, 500, tsukemen);
  const authoredSurfaceY = layout.bowlCenterY
    + layout.scale * obliqueBowlArtBounds(tsukemen).height * (0.58 - 0.5);
  expect(broth.centerY).toBeCloseTo(authoredSurfaceY, 12);
  expect(broth.centerY).toBeGreaterThan(noodles.centerY);
  expect(Math.abs(broth.centerX - noodles.centerX)).toBeGreaterThan(100);
});

it("does not apply vessel projection twice to an ingredient drop viewport", () => {
  const platter = prototypeVesselForId("vessel.divided_platter");
  expect(platter).toBeDefined();
  if (!platter) throw new Error("missing_divided_platter");
  const canvasViewport = { left: 70, top: 90, width: 500, height: 500 };
  const projected = bowlOpeningViewport(canvasViewport, platter);
  const passedThroughLegacyHandler = bowlOpeningViewport(projected);
  expect(passedThroughLegacyHandler).toBe(projected);
  const target = { x: projected.left + projected.width * 0.8, y: projected.top + projected.height * 0.57 };
  expect(screenToVesselPoint(target, passedThroughLegacyHandler)).toEqual({ x: 0.8, y: 0.57 });
});

it("validates palette drops against the selected vessel instead of the default bowl mask", () => {
  const plate = prototypeVesselForId("vessel.french_soup_plate");
  expect(plate).toBeDefined();
  if (!plate) throw new Error("missing_french_soup_plate");
  const canvas = { left: 70, top: 90, width: 500, height: 500 };
  const selectedOpening = bowlOpeningViewport(canvas, plate);
  const toScreen = (point: { x: number; y: number }) => ({
    x: selectedOpening.left + point.x * selectedOpening.width,
    y: selectedOpening.top + point.y * selectedOpening.height,
  });

  const placement = pointerToVesselPlacement(toScreen(plate.placementMask.center), selectedOpening, plate);
  expect(placement?.x).toBeCloseTo(plate.placementMask.center.x, 12);
  expect(placement?.y).toBeCloseTo(plate.placementMask.center.y, 12);
  // This point is inside the broad BWL001 fallback ellipse but outside the selected shallow plate.
  expect(pointerToVesselPlacement(toScreen({ x: 0.89, y: 0.54 }), selectedOpening, plate)).toBeNull();
});
