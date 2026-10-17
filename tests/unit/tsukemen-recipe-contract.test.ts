import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules, evaluateRecipe, validateRecipe } from "../../src/systems/cooking/prototype/index.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";
import { bowlOpeningInCanvas, bowlSurfaceRegionInCanvas, pointerToVesselPlacement } from "../../src/ui/cooking/plating-canvas-geometry.js";
import { prototypeArrangementCatalog, prototypeVesselForId } from "../../src/ui/cooking/prototype-data.js";

const load = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as any;
const catalogue = createPrototypeCatalog(
  load("../../data/ingredients/catalog.prototype.json"),
  load("../../data/techniques/catalog.prototype.json"),
  load("../../data/dishes/vessels.prototype.json"),
);
const rules = load("../../data/balance/cooking-prototype-rules.json") as PrototypeRules;
const recipeFixtures = load("../../data/recipes/examples.prototype.json").recipes as PrototypeRecipe[];
const vesselFixtures = load("../../data/dishes/vessels.prototype.json").vessels as Array<{ id: string; allowedStyles: string[] }>;
const stock = {
  "ingredient.chicken_bones": 300,
  "ingredient.noodles": 360,
  "ingredient.scallion": 300,
  "ingredient.onion": 60,
  "ingredient.octopus": 300,
  "ingredient.salt": 20,
};
const asRecipe = (value: unknown) => value as PrototypeRecipe;

describe("Issue #48 tsukemen recipe and dual-vessel contract", () => {
  it("keeps every existing ramen evaluation byte-for-byte identical to its golden fixture", () => {
    for (const fixture of recipeFixtures) {
      expect(JSON.stringify(evaluateRecipe(fixture, catalogue, rules)))
        .toBe(JSON.stringify((fixture as any).expectedPrototypeEvaluation));
    }
  });

  it("accepts an explicit tsukemen style on its prototype recipe and BWL007 vessel", () => {
    const vessel = vesselFixtures.find((item) => item.id === "vessel.tsukemen_set");
    const tsukemen = asRecipe({ ...structuredClone(recipeFixtures[2]!), style: "tsukemen", vesselId: "vessel.tsukemen_set" });

    expect(vessel?.allowedStyles).toEqual(["tsukemen"]);
    expect(() => validateRecipe(tsukemen, catalogue, rules)).not.toThrow();
  });

  it("keeps ramen-compatible bowls on ramen", () => {
    const ramenVessel = vesselFixtures.find((item) => item.id === "vessel.indigo_bowl");
    expect(ramenVessel?.allowedStyles).toContain("ramen");
    expect(ramenVessel?.allowedStyles).not.toContain("tsukemen");
  });

  it("rejects a ramen recipe paired with the tsukemen-only BWL007 set", () => {
    const ramenInTsukemenSet = asRecipe({ ...structuredClone(recipeFixtures[0]!), vesselId: "vessel.tsukemen_set" });
    expect(() => validateRecipe(ramenInTsukemenSet, catalogue, rules)).toThrow();
  });

  it("rejects a tsukemen recipe paired with a ramen-only bowl", () => {
    const tsukemenInRamenBowl = asRecipe({ ...structuredClone(recipeFixtures[0]!), style: "tsukemen" });
    expect(() => validateRecipe(tsukemenInRamenBowl, catalogue, rules)).toThrow();
  });

  it("routes broth and seasoning to the dipping-broth surface, noodles and all twelve toppings to the noodle bowl", () => {
    const vessel = prototypeVesselForId("vessel.tsukemen_set");
    expect(vessel).toBeDefined();
    if (!vessel) throw new Error("missing_tsukemen_vessel");

    const noodleSurface = bowlSurfaceRegionInCanvas(1536, 1536, "noodles", vessel);
    const toppingSurface = bowlSurfaceRegionInCanvas(1536, 1536, "toppings", vessel);
    const dippingBrothSurface = bowlSurfaceRegionInCanvas(1536, 1536, "broth", vessel);
    expect(toppingSurface.centerX).toBe(noodleSurface.centerX);
    expect(toppingSurface.centerY).toBe(noodleSurface.centerY);
    expect(dippingBrothSurface.centerX).not.toBe(noodleSurface.centerX);

    const tsukemen = asRecipe({
      ...structuredClone(recipeFixtures[2]!),
      style: "tsukemen",
      vesselId: "vessel.tsukemen_set",
      seasonings: [{ ingredientId: "ingredient.salt", quantityGrams: 1, techniqueId: "" }],
      slots: Array.from({ length: 12 }, (_, slotId) => ({
        ...structuredClone(recipeFixtures[2]!.slots[0]!),
        slotId,
        placement: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false },
      })),
    });

    expect(() => validateRecipe(tsukemen, catalogue, rules)).not.toThrow();
    expect(tsukemen.broth).toEqual(recipeFixtures[2]!.broth);
    expect(tsukemen.noodles).toEqual(recipeFixtures[2]!.noodles);
    expect(tsukemen.seasonings).toEqual([{ ingredientId: "ingredient.salt", quantityGrams: 1, techniqueId: "" }]);
    expect(tsukemen.slots).toHaveLength(12);
    const evaluation = evaluateRecipe(tsukemen, catalogue, rules);
    const withoutSeasoning = evaluateRecipe({ ...tsukemen, seasonings: [] }, catalogue, rules);
    expect(evaluation.flavor.salty).toBeGreaterThan(withoutSeasoning.flavor.salty);

    const opening = bowlOpeningInCanvas(1536, 1536, vessel);
    for (const slot of tsukemen.slots) {
      if (!slot) throw new Error("missing_tsukemen_topping");
      const point = {
        x: (opening.left + slot.placement.x * opening.width) / 1536,
        y: (opening.top + slot.placement.y * opening.height) / 1536,
      };
      const dx = (point.x - vessel.surfaceRegions!.find((region) => region.role === "toppings")!.area.center.x) /
        vessel.surfaceRegions!.find((region) => region.role === "toppings")!.area.radii.x;
      const dy = (point.y - vessel.surfaceRegions!.find((region) => region.role === "toppings")!.area.center.y) /
        vessel.surfaceRegions!.find((region) => region.role === "toppings")!.area.radii.y;
      expect(dx * dx + dy * dy).toBeLessThanOrEqual(1);
    }
  });

  it("rejects a topping drop on the dipping-broth bowl instead of accepting it outside the noodle surface", () => {
    const vessel = prototypeVesselForId("vessel.tsukemen_set");
    expect(vessel).toBeDefined();
    if (!vessel) throw new Error("missing_tsukemen_vessel");

    const viewport = { left: 0, top: 0, width: 1536, height: 1536 };
    const dippingSurface = bowlSurfaceRegionInCanvas(1536, 1536, "broth", vessel);
    const dropOnDippingBowl = { x: dippingSurface.centerX, y: dippingSurface.centerY };
    expect(pointerToVesselPlacement(dropOnDippingBowl, viewport, vessel)).toBeNull();
  });

  it("auto-arranges twelve topping footprints only inside the noodle-bowl region", () => {
    const vessel = prototypeVesselForId("vessel.tsukemen_set");
    const templates = prototypeArrangementCatalog.vessels["vessel.tsukemen_set"];
    expect(vessel).toBeDefined();
    expect(templates).toHaveLength(2);
    if (!vessel || !templates) throw new Error("missing_tsukemen_arrangement");
    const sourceSlot = recipeFixtures[2]!.slots.find(Boolean)!;
    const tsukemen = asRecipe({
      ...structuredClone(recipeFixtures[2]!),
      style: "tsukemen",
      vesselId: "vessel.tsukemen_set",
      slots: Array.from({ length: 12 }, (_, slotId) => ({
        ...structuredClone(sourceSlot),
        slotId,
        placement: { x: 0.5, y: 0.5, rotationDeg: 0, scale: 1, locked: false },
      })),
    });
    const unlocked = new Set([
      ...catalogue.ingredients.map((item) => item.unlockEventId),
      ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
    ]);
    const session = new PrototypeCookingSession(tsukemen, stock, catalogue, rules, unlocked, "unlimited");
    const result = session.autoArrange({
      layoutVersion: prototypeArrangementCatalog.layoutVersion,
      mask: vessel.placementMask,
      templates,
      score: () => 0,
    });

    expect(result.templateId).not.toBeNull();
    for (const slot of result.snapshot.recipe.slots) {
      if (!slot) throw new Error("missing_auto_arranged_topping");
      const { x, y } = slot.placement;
      const dx = (x - vessel.placementMask.center.x) / vessel.placementMask.radii.x;
      const dy = (y - vessel.placementMask.center.y) / vessel.placementMask.radii.y;
      expect(dx * dx + dy * dy).toBeLessThanOrEqual(1);
    }
  });

  it("migrates a legacy saved ramen record without changing its style or recipe payload", () => {
    const legacyRecipe = structuredClone(recipeFixtures[0]!);
    const session = new PrototypeCookingSession(legacyRecipe, stock, catalogue, rules, new Set(["PRO001", "PRO002"]));
    const port = new MemoryPrototypeCookingSavePort();
    const current = session.save(port, "legacy-ramen");
    const legacyState = { ...current.state } as Record<string, unknown>;
    delete legacyState.tastingHistory;
    delete legacyState.undoRecipes;
    delete legacyState.redoRecipes;
    port.write("legacy-ramen", { ...current, schemaVersion: 1, state: legacyState as typeof current.state });

    const restored = PrototypeCookingSession.load(port, "legacy-ramen", catalogue, rules, new Set(["PRO001", "PRO002"]));
    expect(restored.snapshot.recipe.style).toBe("ramen");
    expect(restored.snapshot.recipe).toEqual({
      ...legacyRecipe,
      seasoningDoseMasterVersion: "seasoning-dose-0.1.0",
    });
    expect(restored.snapshot.tastingHistory).toEqual([]);
    expect(restored.snapshot.undoRecipes).toEqual([]);
    expect(restored.snapshot.redoRecipes).toEqual([]);
    expect(port.read("legacy-ramen")?.schemaVersion).toBe(1);

    restored.save(port, "legacy-ramen");
    expect(port.read("legacy-ramen")?.schemaVersion).toBe(3);
    expect(port.read("legacy-ramen")?.state.recipe).toEqual({
      ...legacyRecipe,
      seasoningDoseMasterVersion: "seasoning-dose-0.1.0",
    });
  });
});
