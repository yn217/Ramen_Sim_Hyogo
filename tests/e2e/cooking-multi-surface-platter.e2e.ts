import { expect, test } from "@playwright/test";
import ingredientSource from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniqueSource from "../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesSource from "../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import recipeSource from "../../data/recipes/examples.prototype.json" with { type: "json" };
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";
import { bowlSurfaceRegionInCanvas } from "../../src/ui/cooking/plating-canvas-geometry.js";
import { prototypeVesselForId } from "../../src/ui/cooking/prototype-data.js";

test("Pixi draws noodles, dipping broth, and topping well on the divided platter's separate surfaces", async ({ page }) => {
  test.setTimeout(60_000);
  page.on("pageerror", (error) => console.error("browser page error:", error));
  page.on("console", (message) => { if (message.type() === "error") console.error("browser console error:", message.text()); });
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.divided_platter";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).toHaveAttribute("data-vessel-occlusion-source", "registered-mask-asset");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  const pixiCanvas = host.locator("canvas");
  await expect(pixiCanvas).toBeVisible();
  const hostBounds = await host.boundingBox();
  if (!hostBounds) throw new Error("missing_dish_canvas_bounds");
  const platter = prototypeVesselForId("vessel.divided_platter");
  if (!platter) throw new Error("missing_divided_platter");
  const toppingWell = bowlSurfaceRegionInCanvas(hostBounds.width, hostBounds.height, "toppings", platter);
  await page.locator('[data-ingredient-id="ingredient.onion"]').dragTo(host, {
    targetPosition: { x: toppingWell.centerX, y: toppingWell.centerY },
  });
  await expect.poll(() => page.evaluate(() => {
    const saved = localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype");
    if (!saved) return 0;
    const record = JSON.parse(saved) as { state?: { recipe?: { slots?: Array<{ placement?: { x: number; y: number } } | null> } } };
    const placement = record.state?.recipe?.slots?.find(Boolean)?.placement;
    return placement ? { x: Number(placement.x.toFixed(2)), y: Number(placement.y.toFixed(2)) } : null;
  })).toEqual({ x: 0.8, y: 0.57 });
  await pixiCanvas.screenshot({ path: "docs/screenshots/bwl006-multisurface-pixi-canvas.png" });
});
