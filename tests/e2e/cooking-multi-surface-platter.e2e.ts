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

test("Pixi draws one integrated noodle/soup image across the divided platter and accepts topping placement", async ({ page }) => {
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
  await expect.poll(() => page.evaluate(() => {
    const stored = localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype");
    if (!stored) return null;
    const recipe = (JSON.parse(stored) as { state?: { recipe?: { vesselId?: string; broth?: { visualAssetId?: string }; noodles?: { visualAssetId?: string } } } }).state?.recipe;
    return recipe ? [recipe.vesselId, recipe.broth?.visualAssetId, recipe.noodles?.visualAssetId] : null;
  })).toEqual(["vessel.divided_platter", "BRO001", "NDL015"]);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC004");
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
  // Selecting the placed garnish must render its affordance at the same authored
  // scale as the garnish well (BWL006 uses a 0.3 topping render multiplier).
  await page.locator(".dish-canvas canvas").click({ position: { x: toppingWell.centerX, y: toppingWell.centerY } });
  await expect(page.locator(".slot-tile").nth(0)).toHaveAttribute("aria-pressed", "true");
  await pixiCanvas.screenshot({ path: "docs/screenshots/bwl006-integrated-noodle-soup-pixi-canvas.png" });
});

test("Pixi renders a tsukemen set with separate noodle and dipping-broth bowls and accepts topping placement", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.tsukemen_set";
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
  const vessel = prototypeVesselForId("vessel.tsukemen_set");
  if (!hostBounds) throw new Error("missing_dish_canvas_bounds");
  if (!vessel) throw new Error("missing_tsukemen_set");

  const noodleWell = bowlSurfaceRegionInCanvas(hostBounds.width, hostBounds.height, "noodles", vessel);
  const brothWell = bowlSurfaceRegionInCanvas(hostBounds.width, hostBounds.height, "broth", vessel);
  expect(noodleWell.centerX).toBeLessThan(brothWell.centerX);
  expect(noodleWell.width).toBeGreaterThan(brothWell.width);
  await page.locator('[data-ingredient-id="ingredient.onion"]').dragTo(host, {
    targetPosition: { x: noodleWell.centerX, y: noodleWell.centerY },
  });
  const readSavedPlacement = () => page.evaluate(() => {
    const saved = localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype");
    if (!saved) return null;
    const record = JSON.parse(saved) as { state?: { recipe?: { slots?: Array<{ placement?: { x: number; y: number } } | null> } } };
    return record.state?.recipe?.slots?.find(Boolean)?.placement ?? null;
  });
  await expect.poll(readSavedPlacement).not.toBeNull();
  const savedPlacement = await readSavedPlacement();
  if (!savedPlacement) throw new Error("tsukemen_topping_placement_not_saved");
  expect(Math.abs(savedPlacement.x - 0.5)).toBeLessThan(0.02);
  expect(Math.abs(savedPlacement.y - 0.5)).toBeLessThan(0.02);
  await pixiCanvas.screenshot({ path: "docs/screenshots/bwl007-tsukemen-multisurface-pixi-canvas.png" });
});

test("Pixi resolves an integrated paitan-and-noodle composite without changing the white bowl", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO002";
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
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC005");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).toHaveAttribute("data-vessel-occlusion-source", "registered-mask-asset");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-integrated-paitan-noodle-v2-pixi-canvas.png" });
});

test("Pixi resolves an integrated tonkotsu-and-noodle composite without changing the white bowl", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO003";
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
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC006");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).toHaveAttribute("data-vessel-occlusion-source", "registered-mask-asset");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-integrated-tonkotsu-noodle-pixi-canvas.png" });
});

test("Pixi resolves an integrated fish-clear-broth-and-noodle composite with shared white-bowl geometry", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO004";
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
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC007");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).toHaveAttribute("data-vessel-occlusion-source", "registered-mask-asset");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-integrated-fish-clear-noodle-pixi-canvas.png" });
});
