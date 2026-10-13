import { expect, test } from "@playwright/test";
import ingredientSource from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniqueSource from "../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesSource from "../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import recipeSource from "../../data/recipes/examples.prototype.json" with { type: "json" };
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`CFX005 commits clear stock immediately and ${reducedMotion === "reduce" ? "skips" : "plays"} its Pixi crossfade`, async ({ page }) => {
    const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
    const unlocked = new Set([
      ...catalogue.ingredients.map((item) => item.unlockEventId),
      ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
    ]);
    const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
    recipe.broth.sourceItems[0]!.techniqueId = "";
    recipe.broth.visualAssetId = "BRO002";
    const session = new PrototypeCookingSession(
      recipe,
      {},
      catalogue,
      rulesSource as PrototypeRules,
      unlocked,
      "unlimited",
    );
    const savePort = new MemoryPrototypeCookingSavePort();
    const savedRecord = session.save(savePort, "browser-prototype");

    await page.emulateMedia({ reducedMotion });
    await page.addInitScript((record) => {
      localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(record));
    }, savedRecord);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/");
    await page.locator(".mode-card-button.primary").click();

    const canvas = page.locator(".dish-canvas");
    await expect(canvas).toHaveAttribute("data-toppings-loaded", "true");
    await expect(canvas).toHaveAttribute("data-dish-assets-loaded", "true");
    const pixiCanvas = canvas.locator("canvas");
    const before = await pixiCanvas.screenshot();
    const clearStock = page.getByRole("button", { name: "清湯をとる" });
    await expect(clearStock).toBeEnabled();
    await clearStock.click();
    await expect(clearStock).toBeDisabled();
    if (reducedMotion === "reduce") {
      await expect(canvas).toHaveAttribute("data-broth-transition-active", "false");
    } else {
      await expect(canvas).toHaveAttribute("data-broth-transition-active", "true");
      expect(Buffer.compare(before, await pixiCanvas.screenshot())).not.toBe(0);
      await expect(canvas).toHaveAttribute("data-broth-transition-active", "false", { timeout: 5_000 });
    }
    expect(Buffer.compare(before, await pixiCanvas.screenshot())).not.toBe(0);
  });
}
