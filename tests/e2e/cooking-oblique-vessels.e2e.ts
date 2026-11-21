import { expect, test } from "@playwright/test";
import ingredientSource from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniqueSource from "../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesSource from "../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import recipeSource from "../../data/recipes/examples.prototype.json" with { type: "json" };
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";
import { projectBowlPoint } from "../../src/ui/cooking/plating-canvas-geometry.js";
import { prototypeVesselForId } from "../../src/ui/cooking/prototype-data.js";

const obliqueVessels = [
  { assetId: "BWL001", vesselId: "vessel.indigo_bowl" },
  { assetId: "BWL002", vesselId: "vessel.ivory_bowl" },
  { assetId: "BWL003", vesselId: "vessel.black_glaze_bowl" },
  { assetId: "BWL004", vesselId: "vessel.french_soup_plate" },
  { assetId: "BWL005", vesselId: "vessel.french_flat_plate" },
  { assetId: "BWL006", vesselId: "vessel.divided_platter" },
  { assetId: "BWL007", vesselId: "vessel.tsukemen_set" },
  { assetId: "BWL008", vesselId: "vessel.tamba_ware_bowl" },
  { assetId: "BWL009", vesselId: "vessel.serving_tray" },
  { assetId: "BWL010", vesselId: "vessel.condiment_saucer_set" },
] as const;

for (const { assetId, vesselId } of obliqueVessels) {
  for (const [width, height] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
    test(`${assetId} oblique vessel uses its occlusion path and preserves drag coordinates at ${width}x${height}`, async ({ page }) => {
    // Continue is exposed for the well-known browser prototype save slot.
    // Playwright gives each test an isolated browser context, so this key is safe to reuse.
    const saveSlotId = "browser-prototype";
    const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
    const unlocked = new Set([
      ...catalogue.ingredients.map((item) => item.unlockEventId),
      ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
    ]);
    const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
    recipe.vesselId = vesselId;
    if (vesselId === "vessel.tsukemen_set") recipe.style = "tsukemen";
    recipe.slots = Array.from({ length: 12 }, () => null);
    const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
    const record = session.save(new MemoryPrototypeCookingSavePort(), saveSlotId);

    await page.setViewportSize({ width, height });
    await page.addInitScript(({ slotId, savedRecord }) => {
      const key = `ramen-sim-hyogo:prototype-cooking:${slotId}`;
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(savedRecord));
    }, { slotId: saveSlotId, savedRecord: record });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "つづきから" }).click();
    const tutorialSkip = page.getByRole("button", { name: "スキップ", exact: true });
    if (await tutorialSkip.isVisible().catch(() => false)) await tutorialSkip.click();

    const host = page.locator(".dish-canvas");
    await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
    await expect(host).not.toHaveAttribute("data-vessel-error");
    await expect(host.locator("canvas")).toBeVisible();
    await expect(host).not.toHaveAttribute("data-texture-error");

    const bounds = await host.boundingBox();
    const vessel = prototypeVesselForId(vesselId);
    if (!bounds) throw new Error("missing_dish_canvas_bounds");
    if (!vessel) throw new Error(`missing_registered_vessel:${vesselId}`);
    const expectedOcclusionSource = vessel.frontOcclusionMaskPath ? "normalized-vector-path" : "registered-mask-asset";
    await expect(host).toHaveAttribute("data-vessel-occlusion-source", expectedOcclusionSource);
    const target = vessel.placementMask.center;
    const [dropX, dropY] = projectBowlPoint(target, bounds.width, bounds.height, vessel);
    if (vesselId === "vessel.serving_tray" && width === 1600) {
      await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl009-service-tray-pixi-canvas.png" });
    }
    if (vesselId === "vessel.condiment_saucer_set" && width === 1600) {
      await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl010-saucer-set-pixi-canvas.png" });
    }
    // Capture the unselected dish before interaction highlights affect visual review.
    await host.locator("canvas").screenshot({ path: `test-results/${assetId.toLowerCase()}-oblique-vessel-${width}x${height}.png` });
    await page.locator('[data-ingredient-id="ingredient.onion"]').dragTo(host, {
      targetPosition: { x: dropX, y: dropY },
    });

    const readSavedPlacement = () => page.evaluate((slotId) => {
      const saved = localStorage.getItem(`ramen-sim-hyogo:prototype-cooking:${slotId}`);
      if (!saved) return null;
      const state = JSON.parse(saved) as { state?: { recipe?: { slots?: Array<{ placement?: { x: number; y: number } } | null> } } };
      const placement = state.state?.recipe?.slots?.find(Boolean)?.placement;
      return placement ? { x: placement.x, y: placement.y } : null;
    }, saveSlotId);
    await expect.poll(readSavedPlacement).not.toBeNull();
    const savedPlacement = await readSavedPlacement();
    if (!savedPlacement) throw new Error("drag_placement_not_saved");
    // HTML drag coordinates are device-pixel rounded; permit at most a two-percent plane offset.
    expect(Math.abs(savedPlacement.x - target.x)).toBeLessThan(0.02);
    expect(Math.abs(savedPlacement.y - target.y)).toBeLessThan(0.02);
    if (width === 1280) {
      // Selecting the next empty slot clears the prior topping's gizmo without removing it.
      await page.locator(".slot-tile.empty").first().click();
      await expect.poll(readSavedPlacement).not.toBeNull();
      await host.locator("canvas").screenshot({ path: `test-results/${assetId.toLowerCase()}-oblique-vessel-with-topping-${width}x${height}.png` });
    }

    if (assetId === "BWL004" && width === 1280) {
      const outsideTarget = {
        x: Math.min(0.99, vessel.placementMask.center.x + vessel.placementMask.radii.x + 0.035),
        y: vessel.placementMask.center.y,
      };
      const [outsideX, outsideY] = projectBowlPoint(outsideTarget, bounds.width, bounds.height, vessel);
      await page.locator('[data-ingredient-id="ingredient.onion"]').dragTo(host, {
        targetPosition: { x: outsideX, y: outsideY },
      });
      const occupiedSlotCount = () => page.evaluate((slotId) => {
        const saved = localStorage.getItem(`ramen-sim-hyogo:prototype-cooking:${slotId}`);
        const state = saved ? JSON.parse(saved) as { state?: { recipe?: { slots?: Array<unknown> } } } : null;
        return state?.state?.recipe?.slots?.filter(Boolean).length ?? 0;
      }, saveSlotId);
      await expect.poll(occupiedSlotCount).toBe(1);
    }

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "つづきから" }).click();
    const restoredHost = page.locator(".dish-canvas");
    await expect(restoredHost).toHaveAttribute("data-dish-assets-loaded", "true");
    await expect(restoredHost).toHaveAttribute("data-vessel-occlusion-source", expectedOcclusionSource);
    await expect(restoredHost).not.toHaveAttribute("data-vessel-error");
    const restoredPlacement = await readSavedPlacement();
    if (!restoredPlacement) throw new Error("saved_placement_missing_after_resume");
    expect(Math.abs(restoredPlacement.x - target.x)).toBeLessThan(0.02);
    expect(Math.abs(restoredPlacement.y - target.y)).toBeLessThan(0.02);
    });
  }
}
