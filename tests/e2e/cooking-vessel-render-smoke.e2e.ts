import { expect, test } from "@playwright/test";
import ingredientSource from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniqueSource from "../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesSource from "../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import recipeSource from "../../data/recipes/examples.prototype.json" with { type: "json" };
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";
import { prototypeVesselForId } from "../../src/ui/cooking/prototype-data.js";

const draftVesselIds = [
  "vessel.ivory_bowl",
  "vessel.black_glaze_bowl",
  "vessel.french_soup_plate",
  "vessel.french_flat_plate",
  "vessel.tamba_ware_bowl",
] as const;

for (const vesselId of draftVesselIds) {
  test(`Pixi loads registered art and occlusion mask for ${vesselId}`, async ({ page }) => {
    test.setTimeout(60_000);
    const vessel = prototypeVesselForId(vesselId);
    if (!vessel) throw new Error(`missing_vessel:${vesselId}`);

    const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
    const unlocked = new Set([
      ...catalogue.ingredients.map((item) => item.unlockEventId),
      ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
    ]);
    const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
    recipe.vesselId = vesselId;
    recipe.slots = Array.from({ length: 12 }, () => null);
    const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
    const storageKey = "ramen-sim-hyogo:prototype-cooking:browser-prototype";
    const record = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

    await page.setViewportSize({ width: 1600, height: 900 });
    await page.addInitScript(({ key, savedRecord }) => {
      localStorage.setItem(key, JSON.stringify(savedRecord));
    }, { key: storageKey, savedRecord: record });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "つづきから" }).click();
    await expect.poll(() => page.evaluate((key) => {
      const saved = localStorage.getItem(key);
      return saved ? (JSON.parse(saved) as { state?: { recipe?: { vesselId?: string } } }).state?.recipe?.vesselId : null;
    }, storageKey)).toBe(vesselId);

    const host = page.locator(".dish-canvas");
    await expect(host).toHaveAttribute("data-dish-assets-loaded", "true");
    await expect(host).toHaveAttribute("data-vessel-occlusion-source", "registered-mask-asset");
    await expect(host).not.toHaveAttribute("data-vessel-error");
    const canvas = host.locator("canvas");
    await expect(canvas).toBeVisible();
  });
}
