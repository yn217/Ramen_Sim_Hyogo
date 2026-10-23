import { expect, test } from "@playwright/test";
import ingredientSource from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniqueSource from "../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesSource from "../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import recipeSource from "../../data/recipes/examples.prototype.json" with { type: "json" };
import vesselSource from "../../data/dishes/vessels.prototype.json" with { type: "json" };
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";
import { bowlSurfaceRegionInCanvas } from "../../src/ui/cooking/plating-canvas-geometry.js";
import { prototypeVesselForId } from "../../src/ui/cooking/prototype-data.js";

test("Pixi renders the straight-center BWL019 noodle-and-broth composite as one masked asset", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO001";
  recipe.noodles.visualAssetId = "NDL015";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  await page.getByRole("button", { name: "スキップ", exact: true }).click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC003");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-straight-center-integrated-noodles.png" });
});

test("Pixi renders the integrated BWL017 chicken-paitan and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.indigo_bowl";
  recipe.broth.visualAssetId = "BRO002";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC049");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC027");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl017-bro002-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL017 tonkotsu broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.indigo_bowl";
  recipe.broth.visualAssetId = "BRO003";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC057");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC027");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl017-bro003-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL019 tonkotsu broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO003";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC058");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-bro003-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL023 tonkotsu broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.french_soup_plate";
  recipe.broth.visualAssetId = "BRO003";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC059");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC002");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl023-bro003-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL021 tonkotsu broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.black_glaze_bowl";
  recipe.broth.visualAssetId = "BRO003";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC060");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC011");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl021-bro003-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL027 tonkotsu broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.tamba_ware_bowl";
  recipe.broth.visualAssetId = "BRO003";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC061");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC012");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl027-bro003-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL027 seafood broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.tamba_ware_bowl";
  recipe.broth.visualAssetId = "BRO004";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC062");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC012");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl027-bro004-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL023 seafood broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.french_soup_plate";
  recipe.broth.visualAssetId = "BRO004";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC063");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC002");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl023-bro004-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL021 seafood broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.black_glaze_bowl";
  recipe.broth.visualAssetId = "BRO004";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC064");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC011");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl021-bro004-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL019 seafood broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO004";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC065");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-bro004-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL019 beef-bone broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO005";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC066");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-bro005-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL019 vegetable-potage broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO007";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC068");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-bro007-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL019 miso broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO006";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC067");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-bro006-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL021 beef-bone broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.black_glaze_bowl";
  recipe.broth.visualAssetId = "BRO005";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC069");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC011");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl021-bro005-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL021 miso broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.black_glaze_bowl";
  recipe.broth.visualAssetId = "BRO006";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC070");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC011");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl021-bro006-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL021 vegetable-potage broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.black_glaze_bowl";
  recipe.broth.visualAssetId = "BRO007";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC071");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC011");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl021-bro007-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL019 clear broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO001";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC050");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-bro001-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL019 chicken-paitan and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO002";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC054");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-bro002-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL021 chicken-paitan and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.black_glaze_bowl";
  recipe.broth.visualAssetId = "BRO002";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC055");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC011");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl021-bro002-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL027 chicken-paitan and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.tamba_ware_bowl";
  recipe.broth.visualAssetId = "BRO002";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC056");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC012");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl027-bro002-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL027 beef-bone broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.tamba_ware_bowl";
  recipe.broth.visualAssetId = "BRO005";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC072");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC012");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl027-bro005-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL027 miso broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.tamba_ware_bowl";
  recipe.broth.visualAssetId = "BRO006";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC073");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC012");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl027-bro006-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL027 vegetable-potage broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.tamba_ware_bowl";
  recipe.broth.visualAssetId = "BRO007";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC074");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC012");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl027-bro007-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL021 clear broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.black_glaze_bowl";
  recipe.broth.visualAssetId = "BRO001";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC051");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC011");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl021-bro001-ndl002-integrated-pixi.png" });
});

test("Pixi renders the integrated BWL023 shallow-plate clear broth and straight NDL002 noodles", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.french_soup_plate";
  recipe.broth.visualAssetId = "BRO001";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC052");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC002");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl023-bro001-ndl002-integrated-pixi.png" });
});

test("Pixi renders straight-center noodles in the shallow BWL023 broth composite", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.french_soup_plate";
  recipe.broth.visualAssetId = "BRO001";
  recipe.noodles.visualAssetId = "NDL015";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  await page.getByRole("button", { name: "スキップ", exact: true }).click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC002");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC002");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl023-straight-center-integrated-noodles.png" });
});

test("Pixi renders integrated straight-center noodles with chicken paitan in the shallow BWL023 plate", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.french_soup_plate";
  recipe.broth.visualAssetId = "BRO002";
  recipe.noodles.visualAssetId = "NDL002";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  const skip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC053");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC002");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl023-bro002-ndl002-integrated-pixi.png" });
});

test("ordinary ramen without a registered composite shows the localized pending state, not split layers", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.ivory_bowl";
  recipe.broth.visualAssetId = "BRO001";
  recipe.noodles.visualAssetId = "NDL014";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  await page.getByRole("button", { name: "スキップ", exact: true }).click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-pending", "true");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-status", "missing");
  await expect(host.locator('[data-role="noodle-soup-composite-pending"]')).toHaveText("麺・スープ一体素材 準備中");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-asset");
  await expect(host).toHaveAttribute("aria-label", /麺・スープ一体素材 準備中/);
  await host.screenshot({ path: "docs/screenshots/bwl019-unregistered-composite-pending.png" });
});

test("Pixi renders registered white-bowl soup/noodle variants as one composite and never as split layers", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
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
  await page.getByRole("button", { name: "スキップ", exact: true }).click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", "NSC007");
  await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", "NSC003");
  await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).not.toHaveAttribute("data-vessel-error");
  await host.locator("canvas").screenshot({ path: "docs/screenshots/bwl019-integrated-fish-clear-noodle-pixi-canvas.png" });
});

for (const variant of [
  { vesselId: "vessel.indigo_bowl", geometryMaskId: null, brothId: "BRO001", compositeId: "NSC027", name: "indigo bowl straight-center chicken broth", screenshot: "bwl017-bro001-integrated-noodle-soup-v3.png" },
  { vesselId: "vessel.indigo_bowl", geometryMaskId: "NSC027", brothId: "BRO002", compositeId: "NSC028", name: "indigo bowl straight-center chicken paitan", screenshot: "bwl017-bro002-integrated-noodle-soup.png" },
  { vesselId: "vessel.indigo_bowl", geometryMaskId: "NSC027", brothId: "BRO003", compositeId: "NSC029", name: "indigo bowl straight-center tonkotsu", screenshot: "bwl017-bro003-integrated-noodle-soup.png" },
  { vesselId: "vessel.indigo_bowl", geometryMaskId: "NSC027", brothId: "BRO004", compositeId: "NSC031", name: "indigo bowl straight-center seafood dashi", screenshot: "bwl017-bro004-integrated-noodle-soup.png" },
  { vesselId: "vessel.indigo_bowl", geometryMaskId: "NSC027", brothId: "BRO005", compositeId: "NSC032", name: "indigo bowl straight-center beef consommé", screenshot: "bwl017-bro005-integrated-noodle-soup.png" },
  { vesselId: "vessel.indigo_bowl", geometryMaskId: "NSC027", brothId: "BRO006", compositeId: "NSC030", name: "indigo bowl straight-center miso", screenshot: "bwl017-bro006-integrated-noodle-soup.png" },
  { vesselId: "vessel.indigo_bowl", geometryMaskId: "NSC027", brothId: "BRO007", compositeId: "NSC033", name: "indigo bowl straight-center vegetable potage", screenshot: "bwl017-bro007-integrated-noodle-soup.png" },
  { vesselId: "vessel.ivory_bowl", geometryMaskId: "NSC003", brothId: "BRO005", compositeId: "NSC008", name: "beef consommé", screenshot: "bwl019-bro005-integrated-noodle-soup.png" },
  { vesselId: "vessel.ivory_bowl", geometryMaskId: "NSC003", brothId: "BRO006", compositeId: "NSC009", name: "miso", screenshot: "bwl019-bro006-integrated-noodle-soup.png" },
  { vesselId: "vessel.ivory_bowl", geometryMaskId: "NSC003", brothId: "BRO007", compositeId: "NSC010", name: "vegetable potage", screenshot: "bwl019-bro007-integrated-noodle-soup.png" },
  { vesselId: "vessel.black_glaze_bowl", geometryMaskId: null, brothId: "BRO001", compositeId: "NSC011", name: "black bowl straight-center chicken broth", screenshot: "bwl021-bro001-integrated-noodle-soup.png" },
  { vesselId: "vessel.black_glaze_bowl", geometryMaskId: "NSC011", brothId: "BRO002", compositeId: "NSC016", name: "black bowl straight-center chicken paitan", screenshot: "bwl021-bro002-integrated-noodle-soup.png" },
  { vesselId: "vessel.black_glaze_bowl", geometryMaskId: "NSC011", brothId: "BRO006", compositeId: "NSC026", name: "black bowl straight-center miso", screenshot: "bwl021-bro006-integrated-noodle-soup.png" },
  { vesselId: "vessel.black_glaze_bowl", geometryMaskId: "NSC011", brothId: "BRO004", compositeId: "NSC038", name: "black bowl straight-center seafood dashi", screenshot: "bwl021-bro004-integrated-noodle-soup.png" },
  { vesselId: "vessel.black_glaze_bowl", geometryMaskId: "NSC011", brothId: "BRO005", compositeId: "NSC041", name: "black bowl straight-center beef consommé", screenshot: "bwl021-bro005-integrated-noodle-soup.png" },
  { vesselId: "vessel.black_glaze_bowl", geometryMaskId: "NSC011", brothId: "BRO003", compositeId: "NSC042", name: "black bowl straight-center tonkotsu", screenshot: "bwl021-bro003-integrated-noodle-soup.png" },
  { vesselId: "vessel.black_glaze_bowl", geometryMaskId: "NSC011", brothId: "BRO007", compositeId: "NSC044", name: "black bowl straight-center vegetable potage", screenshot: "bwl021-bro007-integrated-noodle-soup.png" },
  { vesselId: "vessel.french_soup_plate", geometryMaskId: "NSC002", brothId: "BRO002", compositeId: "NSC020", name: "shallow plate straight-center chicken paitan", screenshot: "bwl023-bro002-integrated-noodle-soup.png" },
  { vesselId: "vessel.french_soup_plate", geometryMaskId: "NSC002", brothId: "BRO006", compositeId: "NSC021", name: "shallow plate straight-center miso", screenshot: "bwl023-bro006-integrated-noodle-soup.png" },
  { vesselId: "vessel.french_soup_plate", geometryMaskId: "NSC002", brothId: "BRO003", compositeId: "NSC022", name: "shallow plate straight-center pork-bone", screenshot: "bwl023-bro003-integrated-noodle-soup.png" },
  { vesselId: "vessel.french_soup_plate", geometryMaskId: "NSC002", brothId: "BRO007", compositeId: "NSC034", name: "shallow plate straight-center vegetable potage", screenshot: "bwl023-bro007-integrated-noodle-soup.png" },
  { vesselId: "vessel.french_soup_plate", geometryMaskId: "NSC002", brothId: "BRO004", compositeId: "NSC035", name: "shallow plate straight-center seafood dashi", screenshot: "bwl023-bro004-integrated-noodle-soup.png" },
  { vesselId: "vessel.french_soup_plate", geometryMaskId: "NSC002", brothId: "BRO005", compositeId: "NSC036", name: "shallow plate straight-center beef consommé", screenshot: "bwl023-bro005-integrated-noodle-soup.png" },
  { vesselId: "vessel.tamba_ware_bowl", noodleId: "NDL002", geometryMaskId: "NSC012", brothId: "BRO001", compositeId: "NSC075", name: "Tamba bowl straight-center chicken broth", screenshot: "bwl027-bro001-ndl002-integrated-noodle-soup.png" },
  { vesselId: "vessel.tamba_ware_bowl", geometryMaskId: "NSC012", brothId: "BRO006", compositeId: "NSC015", name: "Tamba bowl straight-center miso broth", screenshot: "bwl027-bro006-integrated-noodle-soup-v2.png" },
  { vesselId: "vessel.tamba_ware_bowl", geometryMaskId: "NSC012", brothId: "BRO002", compositeId: "NSC014", name: "Tamba bowl straight-center chicken paitan", screenshot: "bwl027-bro002-integrated-noodle-soup.png" },
  { vesselId: "vessel.tamba_ware_bowl", geometryMaskId: "NSC012", brothId: "BRO007", compositeId: "NSC037", name: "Tamba bowl straight-center vegetable potage", screenshot: "bwl027-bro007-integrated-noodle-soup.png" },
  { vesselId: "vessel.tamba_ware_bowl", geometryMaskId: "NSC012", brothId: "BRO004", compositeId: "NSC039", name: "Tamba bowl straight-center seafood dashi", screenshot: "bwl027-bro004-integrated-noodle-soup.png" },
  { vesselId: "vessel.tamba_ware_bowl", geometryMaskId: "NSC012", brothId: "BRO005", compositeId: "NSC040", name: "Tamba bowl straight-center beef consommé", screenshot: "bwl027-bro005-integrated-noodle-soup.png" },
  { vesselId: "vessel.tamba_ware_bowl", geometryMaskId: "NSC012", brothId: "BRO003", compositeId: "NSC043", name: "Tamba bowl straight-center tonkotsu", screenshot: "bwl027-bro003-integrated-noodle-soup.png" },
  { vesselId: "vessel.divided_platter", geometryMaskId: "NSC004", brothId: "BRO002", compositeId: "NSC023", name: "divided platter integrated chicken paitan", screenshot: "bwl006-bro002-integrated-noodle-soup.png" },
  { vesselId: "vessel.divided_platter", geometryMaskId: "NSC004", brothId: "BRO006", compositeId: "NSC024", name: "divided platter integrated miso", screenshot: "bwl006-bro006-integrated-noodle-soup.png" },
  { vesselId: "vessel.divided_platter", geometryMaskId: "NSC004", brothId: "BRO003", compositeId: "NSC025", name: "divided platter integrated pork-bone", screenshot: "bwl006-bro003-integrated-noodle-soup.png" },
  { vesselId: "vessel.divided_platter", geometryMaskId: "NSC004", brothId: "BRO004", compositeId: "NSC045", name: "divided platter integrated seafood dashi", screenshot: "bwl006-bro004-integrated-noodle-soup.png" },
  { vesselId: "vessel.divided_platter", geometryMaskId: "NSC004", brothId: "BRO005", compositeId: "NSC046", name: "divided platter integrated beef-bone consommé", screenshot: "bwl006-bro005-integrated-noodle-soup.png" },
  { vesselId: "vessel.divided_platter", geometryMaskId: "NSC004", brothId: "BRO007", compositeId: "NSC047", name: "divided platter integrated vegetable potage", screenshot: "bwl006-bro007-integrated-noodle-soup.png" },
]) {
  test(`Pixi renders the ${variant.name} noodles as the ${variant.compositeId} inseparable composite`, async ({ page }) => {
    test.setTimeout(60_000);
    const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
    const unlocked = new Set([
      ...catalogue.ingredients.map((item) => item.unlockEventId),
      ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
    ]);
    const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
    recipe.vesselId = variant.vesselId;
    recipe.broth.visualAssetId = variant.brothId;
    recipe.noodles.visualAssetId = variant.noodleId ?? "NDL015";
    recipe.slots = Array.from({ length: 12 }, () => null);
    const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
    const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

    await page.setViewportSize({ width: 1600, height: 900 });
    await page.addInitScript((savedRecord) => {
      localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(savedRecord));
    }, record);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "つづきから" }).click();
    await page.getByRole("button", { name: "スキップ", exact: true }).click();
    await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

    const host = page.locator(".dish-canvas");
    await expect(host).toHaveAttribute("data-noodle-soup-composite-asset", variant.compositeId);
    if (variant.vesselId === "vessel.divided_platter") await expect(host).toHaveAttribute("data-vessel-occlusion-source", "normalized-vector-path");
    if (variant.geometryMaskId) await expect(host).toHaveAttribute("data-noodle-soup-geometry-mask", variant.geometryMaskId);
    else await expect(host).not.toHaveAttribute("data-noodle-soup-geometry-mask");
    await expect(host).not.toHaveAttribute("data-noodle-soup-composite-status");
    await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
    await expect(host).not.toHaveAttribute("data-vessel-error");
    await host.locator("canvas").screenshot({ path: `docs/screenshots/${variant.screenshot}` });
  });
}

test("Pixi draws noodles, dipping broth, and topping well on the divided platter's separate surfaces", async ({ page }) => {
  test.setTimeout(60_000);
  page.on("pageerror", (error) => console.error("browser page error:", error));
  page.on("console", (message) => { if (message.type() === "error") console.error("browser console error:", message.text()); });
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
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
    const key = "ramen-sim-hyogo:prototype-cooking:browser-prototype";
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  await page.getByRole("button", { name: "スキップ", exact: true }).click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

  const host = page.locator(".dish-canvas");
  await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(host).toHaveAttribute("data-vessel-occlusion-source", "normalized-vector-path");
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
  await pixiCanvas.screenshot({ path: "docs/screenshots/bwl006-multisurface-pixi-canvas.png" });
  // Drag the already selected garnish: its outline should follow the same
  // projected point instead of remaining behind at the original position.
  const start = { x: hostBounds.x + toppingWell.centerX, y: hostBounds.y + toppingWell.centerY };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 8, start.y, { steps: 4 });
  await expect(host).toHaveAttribute("data-drag-active", "true");
  await pixiCanvas.screenshot({ path: test.info().outputPath("bwl006-selected-garnish-drag.png") });
  await page.mouse.up();
  await expect(host).toHaveAttribute("data-drag-active", "false");
  await expect.poll(() => page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype") ?? "null");
    return saved?.state?.recipe?.slots?.[0]?.placement?.x ?? 0;
  })).toBeGreaterThan(0.8);
});

test("Pixi renders a tsukemen set with separate noodle and dipping-broth bowls and accepts topping placement", async ({ page }) => {
  test.setTimeout(60_000);
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource, vesselSource);
  const unlocked = new Set([
    ...catalogue.ingredients.map((item) => item.unlockEventId),
    ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
  ]);
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.style = "tsukemen";
  recipe.vesselId = "vessel.tsukemen_set";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.addInitScript((savedRecord) => {
    const key = "ramen-sim-hyogo:prototype-cooking:browser-prototype";
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(savedRecord));
  }, record);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  await page.getByRole("button", { name: "スキップ", exact: true }).click();
  await expect(page.locator('[data-role="kitchen-tutorial"]')).toHaveCount(0);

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
  const readSavedPlacement = () => page.evaluate(() => {
    const saved = localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype");
    if (!saved) return null;
    const record = JSON.parse(saved) as { state?: { recipe?: { slots?: Array<{ placement?: { x: number; y: number } } | null> } } };
    return record.state?.recipe?.slots?.find(Boolean)?.placement ?? null;
  });
  await page.locator('[data-ingredient-id="ingredient.onion"]').dragTo(host, {
    targetPosition: { x: brothWell.centerX, y: brothWell.centerY },
  });
  expect(await readSavedPlacement()).toBeNull();
  await page.locator('[data-ingredient-id="ingredient.onion"]').dragTo(host, {
    targetPosition: { x: noodleWell.centerX, y: noodleWell.centerY },
  });
  await expect.poll(readSavedPlacement).not.toBeNull();
  const handPlaced = await readSavedPlacement();
  if (!handPlaced) throw new Error("tsukemen_topping_placement_not_saved");
  await page.getByRole("button", { name: "おまかせ" }).click();
  await expect.poll(readSavedPlacement).not.toEqual(handPlaced);
  const savedPlacement = await readSavedPlacement();
  if (!savedPlacement) throw new Error("tsukemen_topping_placement_not_saved");
  expect(savedPlacement).not.toEqual(handPlaced);
  const toppingMask = vessel.placementMask;
  const normalizedRadius = ((savedPlacement.x - toppingMask.center.x) / toppingMask.radii.x) ** 2 +
    ((savedPlacement.y - toppingMask.center.y) / toppingMask.radii.y) ** 2;
  expect(normalizedRadius).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "ひとつ戻す" }).click();
  await expect.poll(readSavedPlacement).toEqual(handPlaced);
  await page.getByRole("button", { name: "やり直す" }).click();
  await expect.poll(readSavedPlacement).toEqual(savedPlacement);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();
  await expect(page.locator(".dish-canvas")).toHaveAttribute("data-dish-assets-loaded", "true");
  const resumedPlacement = await readSavedPlacement();
  expect(resumedPlacement).toEqual(savedPlacement);
  await pixiCanvas.screenshot({ path: "docs/screenshots/bwl007-tsukemen-multisurface-pixi-canvas.png" });
});
