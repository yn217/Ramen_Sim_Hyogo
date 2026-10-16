import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { containsNormalizedMaskPoint } from "../../src/systems/plating/geometry/normalized-mask.js";
import { prototypeVesselMaskFor } from "../../src/systems/plating/geometry/prototype-footprints.js";
import { loadArrangementTemplateCatalog } from "../../src/systems/plating/auto/template-catalog.js";
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { runCookingScenario, type CookingScenarioDeps } from "../../src/systems/qa/index.js";

const load = <T = any>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as T;

function buildDeps(options: { vesselMaskRadius?: number } = {}): CookingScenarioDeps {
  const ingredientsSource = load("../../data/ingredients/catalog.prototype.json");
  const techniquesSource = load("../../data/techniques/catalog.prototype.json");
  const catalogue = createPrototypeCatalog(ingredientsSource, techniquesSource);
  const rules = load<PrototypeRules>("../../data/balance/cooking-prototype-rules.json");
  const vessels = load("../../data/dishes/vessels.prototype.json");
  const layouts = load("../../data/dishes/auto-layouts.prototype.json");
  const vesselMask = vessels.vessels[0].placementMask;
  const mask = options.vesselMaskRadius === undefined ? vesselMask : { ...vesselMask, radii: { x: options.vesselMaskRadius, y: options.vesselMaskRadius } };
  const catalogueTemplates = loadArrangementTemplateCatalog(layouts, Object.fromEntries(vessels.vessels.map((vessel: { id: string; placementMask: unknown }) => [vessel.id, vessel.placementMask])));
  const example = load<{ recipes: PrototypeRecipe[] }>("../../data/recipes/examples.prototype.json").recipes[0]!;
  const baseRecipe: PrototypeRecipe = { ...structuredClone(example), slots: Array.from({ length: 12 }, () => null) };
  const toppingIds = catalogue.ingredients.filter((item) => item.category === "topping").map((item) => item.id);
  const techniqueIds = catalogue.techniques.map((rule) => rule.id);
  const inventoryGrams = Object.fromEntries(catalogue.ingredients.map((item) => [item.id, 1_000_000]));
  return {
    catalogue,
    rules,
    unlockedEventIds: new Set(load<{ events: Array<{ id: string }> }>("../../data/events/story-events.json").events.map((event) => event.id)),
    baseRecipe,
    inventoryGrams,
    arrangement: { layoutVersion: layouts.layoutVersion, mask, templates: catalogueTemplates.vessels[vessels.vessels[0].id]! },
    toppingIds,
    techniqueIds,
  };
}

describe("QA04 cooking and plating invariants (seeded property runs)", () => {
  it("holds all invariants across 30 seeded 40-step sessions", () => {
    const deps = buildDeps();
    const results = Array.from({ length: 30 }, (_, seed) => runCookingScenario(seed + 1, deps, 40));
    const violations = results.flatMap((result) => result.violations);
    expect(violations).toEqual([]);
    // The generator must actually exercise the interesting operations, not just no-ops.
    const totals: Record<string, number> = {};
    for (const result of results) for (const [name, count] of Object.entries(result.operationCounts)) totals[name] = (totals[name] ?? 0) + count;
    for (const name of ["add", "arrange", "undo_redo", "invalid_add", "place", "lock"]) expect(totals[name] ?? 0, name).toBeGreaterThan(0);
  });

  it("is reproducible: the same seed yields the same final recipe and operation trace", () => {
    const deps = buildDeps();
    const first = runCookingScenario(7, deps, 40);
    const second = runCookingScenario(7, deps, 40);
    expect(second.finalFingerprint).toBe(first.finalFingerprint);
    expect(second.operationCounts).toEqual(first.operationCounts);
  });

  it("the recipe's own vessel mask is authoritative: a hostile caller mask neither breaks arranging nor raises false violations", () => {
    // The caller passes a mask so small that nothing fits. The session must ignore it (PR #45) and arrange inside the REAL vessel mask,
    // and the harness must judge containment against that real mask, so a correct arrangement is never reported as a violation.
    const hostile = buildDeps({ vesselMaskRadius: 0.0001 });
    const results = Array.from({ length: 10 }, (_, seed) => runCookingScenario(seed, hostile, 40));
    expect(results.flatMap((result) => result.violations)).toEqual([]);
    expect(results.reduce((total, result) => total + (result.operationCounts["arrange"] ?? 0), 0)).toBeGreaterThan(0);
    // Same seeds with the honest mask give the same final recipes: the caller mask really had no influence.
    const honest = buildDeps();
    for (let seed = 0; seed < 10; seed += 1) expect(runCookingScenario(seed, hostile, 40).finalFingerprint).toBe(runCookingScenario(seed, honest, 40).finalFingerprint);
  });

  it("detects arranged toppings that leave the REAL vessel mask (the invariant itself still bites)", () => {
    const deps = buildDeps();
    const session = new PrototypeCookingSession(deps.baseRecipe, deps.inventoryGrams, deps.catalogue, deps.rules, deps.unlockedEventIds);
    session.addTopping(deps.toppingIds[0]!, 20);
    const realMask = prototypeVesselMaskFor(session.snapshot.recipe.vesselId)!;
    const arranged = session.autoArrange({ layoutVersion: deps.arrangement.layoutVersion, mask: deps.arrangement.mask, templates: [...deps.arrangement.templates], score: () => 0 });
    expect(containsNormalizedMaskPoint(realMask, arranged.snapshot.recipe.slots[0]!.placement)).toBe(true);
    // A point far outside the real mask must be reported as outside by the same predicate the harness uses.
    expect(containsNormalizedMaskPoint(realMask, { ...arranged.snapshot.recipe.slots[0]!.placement, x: 5, y: 5 })).toBe(false);
  });

  it("genuinely invalid vessel data is rejected at the validation boundaries, not by the property harness", () => {
    const vessels = load("../../data/dishes/vessels.prototype.json");
    const layouts = load("../../data/dishes/auto-layouts.prototype.json");
    const id = vessels.vessels[0].id;
    const good = vessels.vessels[0].placementMask;
    // Layout templates that do not fit the declared vessel mask are refused when the catalogue is loaded.
    expect(() => loadArrangementTemplateCatalog(layouts, { ...Object.fromEntries(vessels.vessels.map((vessel: { id: string; placementMask: unknown }) => [vessel.id, vessel.placementMask])), [id]: { ...good, radii: { x: 0.0001, y: 0.0001 } } })).toThrow(/arrangement_placement_outside_mask/);
    // A degenerate (non-positive radius) mask is refused by the geometry itself.
    expect(() => containsNormalizedMaskPoint({ ...good, radii: { x: 0, y: 0.2 } }, { x: 0.5, y: 0.5 })).toThrow(/radii must be greater than zero/);
    // A recipe with no vessel identity is refused by the domain before any mutation.
    const deps = buildDeps();
    expect(() => new PrototypeCookingSession({ ...deps.baseRecipe, vesselId: "" }, deps.inventoryGrams, deps.catalogue, deps.rules, deps.unlockedEventIds)).toThrow(/invalid_vessel_id/);
  });

  it("a locked topping refuses to move with topping_locked and leaves the recipe untouched (regression for the QA place branch)", () => {
    const deps = buildDeps();
    const session = new PrototypeCookingSession(deps.baseRecipe, deps.inventoryGrams, deps.catalogue, deps.rules, deps.unlockedEventIds);
    session.addTopping(deps.toppingIds[0]!, 20);
    session.setToppingLocked(0, true);
    const before = JSON.stringify(session.snapshot.recipe);
    const placement = session.snapshot.recipe.slots[0]!.placement;
    expect(() => session.setToppingPlacement(0, { ...placement, x: 0.5, y: 0.5, rotationDeg: placement.rotationDeg + 7 })).toThrow("topping_locked");
    expect(JSON.stringify(session.snapshot.recipe)).toBe(before);
  });
});
