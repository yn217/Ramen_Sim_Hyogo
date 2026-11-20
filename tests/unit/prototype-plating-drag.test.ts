import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { PrototypePlatingDrag } from "../../src/core/application/prototype-plating-drag.js";
import type { PrototypeRecipe, PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { loadPrototypeCatalog } from "../../src/systems/cooking/prototype/node-loader.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";
import type { EllipseMask } from "../../src/systems/plating/geometry/ellipse-mask.js";

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const catalogue = loadPrototypeCatalog("data/ingredients/catalog.prototype.json", "data/techniques/catalog.prototype.json");
const rules = readJson("data/balance/cooking-prototype-rules.json") as PrototypeRules;
const recipe = readJson("data/recipes/examples.prototype.json").recipes[0] as PrototypeRecipe;
const viewport = { left: 100, top: 50, width: 1920, height: 1080 };
const mask: EllipseMask = { center: { x: 0.5, y: 0.5 }, radii: { x: 0.4, y: 0.34 } };
const makeSession = () => new PrototypeCookingSession(recipe, {
  "ingredient.chicken_bones": 200,
  "ingredient.noodles": 240,
  "ingredient.scallion": 20,
}, catalogue, rules, new Set(["PRO001", "PRO002"]));

it.each([{ width: 1280, height: 720 }, { width: 1920, height: 1080 }])("previews, commits, saves and undoes a screen drag at $width×$height", ({ width, height }) => {
  const session = makeSession();
  const drag = new PrototypePlatingDrag(session);
  const testViewport = { left: 100, top: 50, width, height };
  const before = session.snapshot;
  const start = { x: testViewport.left + before.recipe.slots[0]!.placement.x * width, y: testViewport.top + before.recipe.slots[0]!.placement.y * height };
  expect(drag.begin(0, start, testViewport)).toEqual({ accepted: true, slotId: 0 });

  const preview = drag.move({ x: start.x + width * 0.05, y: start.y + height * 0.05 }, mask);
  expect(session.snapshot).toEqual(before);
  const result = drag.release(mask);
  expect(result).toMatchObject({ accepted: true, changed: true, placement: preview, revision: before.revision + 1 });
  expect(session.snapshot.recipe.slots[0]?.placement).toEqual(preview);

  const port = new MemoryPrototypeCookingSavePort();
  session.save(port, "drag-save");
  const restored = PrototypeCookingSession.load(port, "drag-save", catalogue, rules, new Set(["PRO001", "PRO002"]));
  expect(restored.snapshot.recipe.slots[0]?.placement).toEqual(preview);
  expect(restored.undo().recipe.slots[0]?.placement).toEqual(before.recipe.slots[0]?.placement);
  expect(session.undo().recipe.slots[0]?.placement).toEqual(before.recipe.slots[0]?.placement);
});

it("keeps cancellation and outside-mask release non-mutating", () => {
  const session = makeSession();
  const drag = new PrototypePlatingDrag(session);
  const before = session.snapshot;
  const start = { x: viewport.left + 0.52 * viewport.width, y: viewport.top + 0.33 * viewport.height };

  drag.begin(0, start, viewport);
  drag.move({ x: start.x + 50, y: start.y }, mask);
  expect(drag.cancel()).toEqual(before.recipe.slots[0]?.placement);
  expect(session.snapshot).toEqual(before);
  expect(drag.begin(0, start, viewport)).toEqual({ accepted: true, slotId: 0 });
  expect(drag.cancel()).toEqual(before.recipe.slots[0]?.placement);
  expect(session.snapshot).toEqual(before);

  drag.begin(0, start, viewport);
  drag.move({ x: viewport.left + 0.99 * viewport.width, y: start.y }, mask);
  expect(drag.release(mask)).toMatchObject({ accepted: false, reason: "outside_mask" });
  expect(session.snapshot).toEqual(before);
});

it("returns an outside-mask rejection when the anchor is inside but the visible topping footprint spills", () => {
  const emptyRecipe = structuredClone(recipe);
  emptyRecipe.vesselId = "vessel.black_glaze_bowl";
  emptyRecipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(emptyRecipe, { "ingredient.scallion": 20 }, catalogue, rules, new Set(["PRO001", "PRO002"]));
  session.addTopping("ingredient.scallion", 8);
  const before = session.snapshot;
  const drag = new PrototypePlatingDrag(session);
  const start = { x: viewport.left + 0.5 * viewport.width, y: viewport.top + 0.5 * viewport.height };

  drag.begin(0, start, viewport);
  const preview = drag.move({ x: viewport.left + 0.85 * viewport.width, y: start.y }, mask);
  expect(preview.x).toBeCloseTo(0.85);
  expect(preview.x).toBeLessThan(mask.center.x + mask.radii.x); // anchor remains inside the bowl

  const result = drag.release(mask);
  expect(result).toMatchObject({
    accepted: false,
    slotId: 0,
    reason: "outside_mask",
    candidate: preview,
  });
  if (result.accepted || result.reason !== "outside_mask") throw new Error("expected_outside_mask_rejection");
  expect(result.nearestBoundarySuggestion.x).toBeGreaterThan(before.recipe.slots[0]!.placement.x);
  expect(result.nearestBoundarySuggestion.x).toBeLessThan(preview.x);
  expect(session.snapshot).toEqual(before);
});

it("rejects locked, empty, and stale-revision drags without overwriting newer edits", () => {
  const session = makeSession();
  const drag = new PrototypePlatingDrag(session);
  const start = { x: viewport.left + 0.52 * viewport.width, y: viewport.top + 0.33 * viewport.height };
  const locked = structuredClone(recipe);
  locked.slots[0]!.placement.locked = true;
  const lockedSession = new PrototypeCookingSession(locked, {}, catalogue, rules, new Set(["PRO001", "PRO002"]));
  expect(new PrototypePlatingDrag(lockedSession).begin(0, start, viewport)).toEqual({ accepted: false, reason: "locked" });
  expect(drag.begin(1, start, viewport)).toEqual({ accepted: false, reason: "empty_slot" });
  expect(() => drag.begin(12, start, viewport)).toThrow("invalid_drag_slot");

  expect(drag.begin(0, start, viewport)).toEqual({ accepted: true, slotId: 0 });
  drag.move({ x: start.x + 80, y: start.y + 20 }, mask);
  session.setToppingQuantity(0, 10);
  const afterConcurrentEdit = session.snapshot;
  expect(drag.release(mask)).toEqual({ accepted: false, slotId: 0, reason: "stale_recipe_revision" });
  expect(session.snapshot).toEqual(afterConcurrentEdit);
});

it("moves selected toppings with discrete controls as one undoable edit and rejects invalid moves", () => {
  const session = makeSession();
  const drag = new PrototypePlatingDrag(session);
  const before = session.snapshot;
  const initial = before.recipe.slots[0]!.placement;
  expect(drag.nudge(0, "right", mask)).toMatchObject({ accepted: true, changed: true, placement: { x: initial.x + 0.02, y: initial.y } });
  expect(session.snapshot.recipe.slots[0]?.placement.x).toBeCloseTo(initial.x + 0.02);
  expect(session.undo().recipe.slots[0]?.placement).toEqual(initial);
  expect(session.redo().recipe.slots[0]?.placement.x).toBeCloseTo(initial.x + 0.02);

  const savePort = new MemoryPrototypeCookingSavePort();
  session.save(savePort, "nudge-save");
  const restored = PrototypeCookingSession.load(savePort, "nudge-save", catalogue, rules, new Set(["PRO001", "PRO002"]));
  expect(restored.snapshot.recipe.slots[0]?.placement.x).toBeCloseTo(initial.x + 0.02);
  expect(restored.undo().recipe.slots[0]?.placement).toEqual(initial);

  const afterMove = session.snapshot;
  const customMaskRecipe = structuredClone(recipe);
  customMaskRecipe.vesselId = "vessel.custom-mask-fixture";
  const customMaskSession = new PrototypeCookingSession(customMaskRecipe, {
    "ingredient.chicken_bones": 200,
    "ingredient.noodles": 240,
    "ingredient.scallion": 20,
  }, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const customMaskDrag = new PrototypePlatingDrag(customMaskSession);
  expect(customMaskDrag.nudge(0, "right", { center: { x: customMaskSession.snapshot.recipe.slots[0]!.placement.x, y: customMaskSession.snapshot.recipe.slots[0]!.placement.y }, radii: { x: 0.01, y: 0.01 } })).toMatchObject({ accepted: false, reason: "outside_mask" });
  expect(session.snapshot).toEqual(afterMove);
  expect(drag.nudge(1, "up", mask)).toMatchObject({ accepted: false, reason: "empty_slot" });

  const lockedRecipe = structuredClone(recipe);
  lockedRecipe.slots[0]!.placement.locked = true;
  const locked = new PrototypeCookingSession(lockedRecipe, {}, catalogue, rules, new Set(["PRO001", "PRO002"]));
  expect(new PrototypePlatingDrag(locked).nudge(0, "right", mask)).toMatchObject({ accepted: false, reason: "locked" });
});

it("uses the selected vessel mask for keyboard nudges instead of a stale caller mask", () => {
  const session = makeSession();
  const drag = new PrototypePlatingDrag(session);
  const placement = session.snapshot.recipe.slots[0]!.placement;
  const staleMask: EllipseMask = { center: { x: placement.x, y: placement.y }, radii: { x: 0.001, y: 0.001 } };

  expect(drag.nudge(0, "right", staleMask)).toMatchObject({ accepted: true, changed: true });
});

it("rejects a drag outside the selected ivory bowl even if the caller supplies the wider indigo mask", () => {
  const ivoryRecipe = structuredClone(recipe);
  ivoryRecipe.vesselId = "vessel.ivory_bowl";
  const session = new PrototypeCookingSession(ivoryRecipe, {
    "ingredient.chicken_bones": 200,
    "ingredient.noodles": 240,
    "ingredient.scallion": 20,
  }, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const drag = new PrototypePlatingDrag(session);
  const before = session.snapshot;
  const start = { x: viewport.left + 0.52 * viewport.width, y: viewport.top + 0.33 * viewport.height };
  const widerStaleMask: EllipseMask = { center: { x: 0.5, y: 0.5 }, radii: { x: 0.49, y: 0.49 } };

  expect(drag.begin(0, start, viewport)).toEqual({ accepted: true, slotId: 0 });
  drag.move({ x: viewport.left + 0.9 * viewport.width, y: start.y }, widerStaleMask);
  expect(drag.release(widerStaleMask)).toMatchObject({ accepted: false, reason: "outside_mask" });
  expect(session.snapshot).toEqual(before);
});

it("rejects a drag outside the selected black-glaze bowl despite a stale wider vessel mask", () => {
  const blackRecipe = structuredClone(recipe);
  blackRecipe.vesselId = "vessel.black_glaze_bowl";
  const session = new PrototypeCookingSession(blackRecipe, {
    "ingredient.chicken_bones": 200,
    "ingredient.noodles": 240,
    "ingredient.scallion": 20,
  }, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const drag = new PrototypePlatingDrag(session);
  const before = session.snapshot;
  const start = { x: viewport.left + 0.52 * viewport.width, y: viewport.top + 0.33 * viewport.height };
  const staleWiderMask: EllipseMask = { center: { x: 0.5, y: 0.5 }, radii: { x: 0.49, y: 0.49 } };

  expect(drag.begin(0, start, viewport)).toEqual({ accepted: true, slotId: 0 });
  drag.move({ x: viewport.left + 0.9 * viewport.width, y: start.y }, staleWiderMask);
  expect(drag.release(staleWiderMask)).toMatchObject({ accepted: false, reason: "outside_mask" });
  expect(session.snapshot).toEqual(before);
});

it("uses the smaller French plate placement mask when rejecting an out-of-vessel drag", () => {
  const plateRecipe = structuredClone(recipe);
  plateRecipe.vesselId = "vessel.french_soup_plate";
  const session = new PrototypeCookingSession(plateRecipe, {
    "ingredient.chicken_bones": 200,
    "ingredient.noodles": 240,
    "ingredient.scallion": 20,
  }, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const drag = new PrototypePlatingDrag(session);
  const before = session.snapshot;
  const start = { x: viewport.left + 0.51 * viewport.width, y: viewport.top + 0.46 * viewport.height };
  const staleWiderMask: EllipseMask = { center: { x: 0.5, y: 0.5 }, radii: { x: 0.49, y: 0.49 } };

  expect(drag.begin(0, start, viewport)).toEqual({ accepted: true, slotId: 0 });
  drag.move({ x: viewport.left + 0.9 * viewport.width, y: start.y }, staleWiderMask);
  expect(drag.release(staleWiderMask)).toMatchObject({ accepted: false, reason: "outside_mask" });
  expect(session.snapshot).toEqual(before);
});

it("uses the French flat plate placement mask when rejecting an out-of-vessel drag", () => {
  const plateRecipe = structuredClone(recipe);
  plateRecipe.vesselId = "vessel.french_flat_plate";
  const session = new PrototypeCookingSession(plateRecipe, {
    "ingredient.chicken_bones": 200,
    "ingredient.noodles": 240,
    "ingredient.scallion": 20,
  }, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const drag = new PrototypePlatingDrag(session);
  const before = session.snapshot;
  const start = { x: viewport.left + 0.51 * viewport.width, y: viewport.top + 0.46 * viewport.height };
  const staleWiderMask: EllipseMask = { center: { x: 0.5, y: 0.5 }, radii: { x: 0.49, y: 0.49 } };

  expect(drag.begin(0, start, viewport)).toEqual({ accepted: true, slotId: 0 });
  drag.move({ x: viewport.left + 0.9 * viewport.width, y: start.y }, staleWiderMask);
  expect(drag.release(staleWiderMask)).toMatchObject({ accepted: false, reason: "outside_mask" });
  expect(session.snapshot).toEqual(before);
});

it("uses the Tamba ceramic bowl placement mask when rejecting an out-of-vessel drag", () => {
  const bowlRecipe = structuredClone(recipe);
  bowlRecipe.vesselId = "vessel.tamba_ware_bowl";
  const session = new PrototypeCookingSession(bowlRecipe, {
    "ingredient.chicken_bones": 200,
    "ingredient.noodles": 240,
    "ingredient.scallion": 20,
  }, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const drag = new PrototypePlatingDrag(session);
  const before = session.snapshot;
  const start = { x: viewport.left + 0.51 * viewport.width, y: viewport.top + 0.43 * viewport.height };
  const staleWiderMask: EllipseMask = { center: { x: 0.5, y: 0.5 }, radii: { x: 0.49, y: 0.49 } };

  expect(drag.begin(0, start, viewport)).toEqual({ accepted: true, slotId: 0 });
  drag.move({ x: viewport.left + 0.92 * viewport.width, y: start.y }, staleWiderMask);
  expect(drag.release(staleWiderMask)).toMatchObject({ accepted: false, reason: "outside_mask" });
  expect(session.snapshot).toEqual(before);
});

it("does not let keyboard nudges move a visible topping footprint beyond the bowl", () => {
  const edgeRecipe = structuredClone(recipe);
  edgeRecipe.slots[0]!.placement = { ...edgeRecipe.slots[0]!.placement, x: 0.62, y: 0.5 };
  const session = new PrototypeCookingSession(edgeRecipe, {
    "ingredient.chicken_bones": 200,
    "ingredient.noodles": 240,
    "ingredient.scallion": 20,
  }, catalogue, rules, new Set(["PRO001", "PRO002"]));
  const drag = new PrototypePlatingDrag(session);
  const initialMask: EllipseMask = { center: { x: 0.5, y: 0.5 }, radii: { x: 0.4, y: 0.4 } };

  let acceptedNudges = 0;
  let result = drag.nudge(0, "right", initialMask);
  while (result.accepted && acceptedNudges < 30) {
    acceptedNudges += 1;
    result = drag.nudge(0, "right", initialMask);
  }
  expect(acceptedNudges).toBeGreaterThan(0);
  expect(acceptedNudges).toBeLessThan(20);
  expect(result).toMatchObject({ accepted: false, reason: "outside_mask" });
  const beforeRejectedNudge = session.snapshot;
  expect(drag.nudge(0, "right", initialMask)).toMatchObject({ accepted: false, reason: "outside_mask" });
  expect(session.snapshot).toEqual(beforeRejectedNudge);
});
