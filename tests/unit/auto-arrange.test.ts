import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import type { PrototypeRecipe, PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { autoArrangeRecipe, type ArrangementTemplate } from "../../src/systems/plating/auto/auto-arrange.js";
import { loadArrangementTemplateCatalog } from "../../src/systems/plating/auto/template-catalog.js";
import { createArrangementGeometryScore, createFootprintContainmentTester } from "../../src/systems/plating/geometry/arrangement-geometry.js";
import type { EllipseMask } from "../../src/systems/plating/geometry/ellipse-mask.js";
import { loadPrototypeFootprintCatalog, toPrototypePlatingFootprints } from "../../src/systems/plating/geometry/prototype-footprint-catalog.js";

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const rules = readJson("data/balance/cooking-prototype-rules.json") as PrototypeRules;
const recipe = readJson("data/recipes/examples.prototype.json").recipes[0] as PrototypeRecipe;
const mask: EllipseMask = { center: { x: 0.5, y: 0.5 }, radii: { x: 0.4, y: 0.34 } };
const unlocked = new Set(["PRO001", "PRO002", "AW001"]);
const vesselData = readJson("data/dishes/vessels.prototype.json");
const layoutData = readJson("data/dishes/auto-layouts.prototype.json");
const vesselMasks = Object.fromEntries(vesselData.vessels.map((vessel: { id: string; placementMask: EllipseMask }) => [vessel.id, vessel.placementMask]));
const footprintCatalog = loadPrototypeFootprintCatalog(readJson("data/dishes/ingredient-footprints.prototype.json"));
const footprints = toPrototypePlatingFootprints(footprintCatalog);

const templates = (): ArrangementTemplate[] => [
  { id: "candidate-a", placements: { 1: { x: 0.65, y: 0.5, rotationDeg: 0, scale: 1 } } },
  { id: "candidate-b", placements: { 1: { x: 0.45, y: 0.5, rotationDeg: 15, scale: 0.9 } } },
];
const options = (candidates = templates()) => ({
  layoutVersion: "prototype-layout-1",
  mask,
  templates: candidates,
  score: (_recipe: PrototypeRecipe, placements: Readonly<Record<number, { x: number; y: number; rotationDeg: number; scale: number; locked: boolean }>>) => Math.abs(placements[1]!.x - 0.45),
});

it("selects the lowest supplied loss, preserves locked slots, and makes one undoable session edit", () => {
  const session = new PrototypeCookingSession(recipe, { "ingredient.chicken_bones": 200, "ingredient.noodles": 240, "ingredient.scallion": 20, "ingredient.onion": 40 }, catalogue, rules, unlocked);
  session.addTopping("ingredient.onion", 20);
  session.setToppingLocked(0, true);
  const before = session.snapshot;

  const result = session.autoArrange(options());
  expect(result.templateId).toBe("candidate-b");
  expect(result.score).toBe(0);
  expect(result.snapshot.revision).toBe(before.revision + 1);
  expect(result.snapshot.recipe.slots[0]?.placement).toEqual(before.recipe.slots[0]?.placement);
  expect(result.snapshot.recipe.slots[1]?.placement).toEqual({ ...templates()[1]!.placements[1], locked: false });
  expect(session.undo().recipe).toEqual(before.recipe);
  expect(session.redo().recipe).toEqual(result.snapshot.recipe);
});

it("uses the selected vessel mask and rejects auto-layouts whose visible topping spills over a shallow plate", () => {
  const shallowPlateRecipe = structuredClone(recipe);
  shallowPlateRecipe.vesselId = "vessel.french_soup_plate";
  shallowPlateRecipe.slots[0]!.placement = { x: 0.6, y: 0.54, rotationDeg: 0, scale: 1, locked: false };
  const session = new PrototypeCookingSession(shallowPlateRecipe, {}, catalogue, rules, unlocked);
  const before = session.snapshot;
  const score = Object.assign(
    (_recipe: PrototypeRecipe, placements: Readonly<Record<number, { x: number; y: number; rotationDeg: number; scale: number; locked: boolean }>>) =>
      placements[0]!.x < 0.6 ? 1 : 0,
  );

  const result = session.autoArrange({
    layoutVersion: "wrong-default-mask",
    // This broad mask models the old UI call, which always passed the default bowl geometry.
    mask: { center: { x: 0.5, y: 0.5 }, radii: { x: 0.49, y: 0.49 } },
    templates: [
      { id: "spill-off-plate", placements: { 0: { x: 0.78, y: 0.54, rotationDeg: 0, scale: 1 } } },
      { id: "inside-plate", placements: { 0: { x: 0.5, y: 0.54, rotationDeg: 0, scale: 1 } } },
    ],
    score,
  });

  expect(result.templateId).toBe("inside-plate");
  expect(result.snapshot.recipe.slots[0]?.placement).toMatchObject({ x: 0.5, y: 0.54 });
  expect(result.snapshot.revision).toBe(before.revision + 1);
  expect(session.undo().recipe).toEqual(before.recipe);
});

it("arranges all twelve occupied topping slots while leaving a locked location fixed", () => {
  const full = structuredClone(recipe);
  const first = full.slots[0]!;
  first.placement.locked = true;
  for (let slotId = 1; slotId < 12; slotId += 1) {
    full.slots[slotId] = { ...structuredClone(first), slotId, placement: { ...first.placement, x: 0.5, y: 0.5, locked: false } };
  }
  const template: ArrangementTemplate = {
    id: "twelve-slot-template",
    placements: Object.fromEntries(Array.from({ length: 11 }, (_, index) => {
      const angle = (Math.PI * 2 * index) / 11;
      return [index + 1, { x: 0.5 + Math.cos(angle) * 0.2, y: 0.5 + Math.sin(angle) * 0.15, rotationDeg: angle * 180 / Math.PI, scale: 1 }];
    })),
  };
  const session = new PrototypeCookingSession(full, {}, catalogue, rules, unlocked);
  const result = session.autoArrange({ ...options([template]), score: (_recipe, placements) => Object.keys(placements).length });
  expect(Object.keys(template.placements)).toHaveLength(11);
  expect(result.score).toBe(12);
  expect(result.snapshot.recipe.slots).toHaveLength(12);
  expect(result.snapshot.recipe.slots[0]?.placement).toEqual(full.slots[0]?.placement);
  expect(result.snapshot.recipe.slots.slice(1).every((slot) => slot?.placement.x !== 0.5 || slot.placement.y !== 0.5)).toBe(true);
});

it("skips out-of-mask candidates, is deterministic for ties, and does not mutate its input", () => {
  const source = structuredClone(recipe);
  source.slots[0]!.placement.locked = false;
  const candidates: ArrangementTemplate[] = [
    { id: "outside", placements: { 0: { x: 0.99, y: 0.5, rotationDeg: 0, scale: 1 } } },
    { id: "tie-a", placements: { 0: { x: 0.45, y: 0.5, rotationDeg: 0, scale: 1 } } },
    { id: "tie-b", placements: { 0: { x: 0.55, y: 0.5, rotationDeg: 0, scale: 1 } } },
  ];
  const tied = { ...options(candidates), score: () => 1 };
  const first = autoArrangeRecipe(source, tied);
  const second = autoArrangeRecipe(source, { ...tied, templates: [...candidates].reverse() });
  expect(first.templateId).not.toBe("outside");
  expect(second.templateId).toBe(first.templateId);
  expect(source).toEqual(recipe);
});

it("rejects incomplete templates and fails atomically when no candidate fits the mask", () => {
  const source = structuredClone(recipe);
  source.slots[0]!.placement.locked = false;
  expect(() => autoArrangeRecipe(source, options([{ id: "missing-slot", placements: {} }]))).toThrow("incomplete_auto_arrange_template");
  expect(() => autoArrangeRecipe(source, options([{ id: "outside", placements: { 0: { x: 1, y: 1, rotationDeg: 0, scale: 1 } } }]))).toThrow("no_valid_auto_arrangement");
  const nonCanonicalSlotKey = { id: "aliased-slot", placements: { "00": { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1 }, 0: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1 } } } as unknown as ArrangementTemplate;
  expect(() => autoArrangeRecipe(source, options([nonCanonicalSlotKey]))).toThrow("incomplete_auto_arrange_template");
  expect(source).toEqual(recipe);
});

it("does not create an edit when every occupied topping is locked", () => {
  const source = structuredClone(recipe);
  source.slots[0]!.placement.locked = true;
  const session = new PrototypeCookingSession(source, {}, catalogue, rules, unlocked);
  const before = session.snapshot;
  expect(session.autoArrange({ ...options(), templates: [] })).toMatchObject({ snapshot: before, templateId: null, score: 0 });
});

it("rejects templates when an immutable locked topping is outside the selected vessel mask", () => {
  const source = structuredClone(recipe);
  source.slots[0]!.placement = { ...source.slots[0]!.placement, x: 0.99, y: 0.5, locked: true };
  source.slots[1] = { ...structuredClone(source.slots[0]!), slotId: 1, placement: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false } };
  const before = structuredClone(source);

  expect(() => autoArrangeRecipe(source, {
    ...options(),
    templates: [{ id: "valid-unlocked-only", placements: { 1: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1 } } }],
  })).toThrow("no_valid_auto_arrangement");
  expect(source).toEqual(before);
  expect(source.slots[0]?.placement).toMatchObject({ x: 0.99, locked: true });
});

it("loads the checked-in vessel templates and feeds them to the arrangement session", () => {
  const catalog = loadArrangementTemplateCatalog(layoutData, vesselMasks);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rules, unlocked);
  const result = session.autoArrange({
    layoutVersion: catalog.layoutVersion,
    mask: vesselMasks["vessel.indigo_bowl"]!,
    templates: catalog.vessels["vessel.indigo_bowl"]!,
    score: (_recipe, placements) => placements[0]!.scale,
  });
  expect(catalog.status).toBe("prototype_layout_draft");
  expect(result.templateId).toBe("ring12-b");
  expect(result.snapshot.recipe.slots[0]?.placement).toMatchObject({ x: 0.7511, y: 0.5544, scale: 0.95 });
});

it("keeps every visible ingredient footprint inside both oblique-bowl layout templates", () => {
  const catalog = loadArrangementTemplateCatalog(layoutData, vesselMasks);
  const mask = vesselMasks["vessel.indigo_bowl"]!;
  const contains = Object.values(footprints).map((footprint) => createFootprintContainmentTester(footprint, mask));

  for (const template of catalog.vessels["vessel.indigo_bowl"]!) {
    for (const candidate of Object.values(template.placements)) {
      for (const fits of contains) expect(fits({ ...candidate, locked: false })).toBe(true);
    }
  }
});

it("rejects layout catalogs with unknown vessels, incomplete templates, or placements outside the vessel mask", () => {
  const unknownVessel = structuredClone(layoutData);
  unknownVessel.vessels[0].vesselId = "vessel.missing";
  expect(() => loadArrangementTemplateCatalog(unknownVessel, vesselMasks)).toThrow("invalid_arrangement_vessel");

  const incomplete = structuredClone(layoutData);
  incomplete.vessels[0].templates[0].placements.pop();
  expect(() => loadArrangementTemplateCatalog(incomplete, vesselMasks)).toThrow("invalid_arrangement_template");

  const outside = structuredClone(layoutData);
  outside.vessels[0].templates[0].placements[0].x = 0.995;
  expect(() => loadArrangementTemplateCatalog(outside, vesselMasks)).toThrow("arrangement_placement_outside_mask");
});

it("keeps the cooking session and edit history unchanged when no alpha-feasible arrangement exists", () => {
  const empty = structuredClone(recipe);
  empty.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(empty, {}, catalogue, rules, unlocked);
  session.addTopping("ingredient.scallion", 8);
  const before = session.snapshot;
  const spillScore = createArrangementGeometryScore({
    footprints,
    vesselMask: mask,
    resolution: 20,
    weights: footprintCatalog.geometryLossWeights,
  });

  expect(() => session.autoArrange({
    layoutVersion: "session-spill-test",
    mask,
    templates: [
      { id: "spill-right", placements: { 0: { x: 0.85, y: 0.5, rotationDeg: 0, scale: 1 } } },
      { id: "spill-left", placements: { 0: { x: 0.15, y: 0.5, rotationDeg: 0, scale: 1 } } },
    ],
    score: spillScore,
  })).toThrow("no_valid_auto_arrangement");
  expect(session.snapshot).toEqual(before);
});

it("selects only arrangement templates whose centers occupy opaque bitmap vessel cells", () => {
  const source = structuredClone(recipe);
  source.slots[0]!.placement.locked = false;
  const result = autoArrangeRecipe(source, {
    layoutVersion: "bitmap-vessel-test",
    mask: { width: 2, height: 2, rows: ["10", "01"] },
    templates: [
      { id: "transparent-vessel-region", placements: { 0: { x: 0.75, y: 0.25, rotationDeg: 0, scale: 1 } } },
      { id: "occupied-vessel-region", placements: { 0: { x: 0.25, y: 0.25, rotationDeg: 0, scale: 1 } } },
    ],
    score: () => 0,
  });
  expect(result.templateId).toBe("occupied-vessel-region");
});
