import { expect, test } from "@playwright/test";
import ingredientSource from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniqueSource from "../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesSource from "../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import recipeSource from "../../data/recipes/examples.prototype.json" with { type: "json" };
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";

for (const [visualAssetId, reducedMotion, motion, inGameReducedMotion] of [
  ["BRO002", "no-preference", "crossfades a changed broth image", false],
  ["BRO001", "no-preference", "fills the existing broth image", false],
  ["BRO002", "reduce", "skips motion when reduced-motion is enabled", false],
  ["BRO002", "no-preference", "honors the in-game reduced-motion setting", true],
] as const) {
  test(`CFX005 commits clear stock immediately and ${motion}`, async ({ page }) => {
    // Three WebGL canvas captures (each a GPU read-back, several seconds on a software-GL runner) put the flow at ~20-25 s of the 30 s default.
    test.setTimeout(60_000);
    const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
    const unlocked = new Set([
      ...catalogue.ingredients.map((item) => item.unlockEventId),
      ...catalogue.techniques.flatMap((item) => item.unlockEventId ? [item.unlockEventId] : []),
    ]);
    const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
    recipe.broth.sourceItems[0]!.techniqueId = "";
    recipe.broth.visualAssetId = visualAssetId;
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
    if (inGameReducedMotion) {
      await page.getByRole("button", { name: "設定", exact: true }).click();
      await page.getByRole("checkbox", { name: /動きを減らす/ }).check();
      await page.getByRole("button", { name: /戻る/ }).click();
    }
    await page.locator(".mode-card-button.primary").click();
    await page.getByRole("button", { name: "スキップ", exact: true }).click();

    const canvas = page.locator(".dish-canvas");
    await expect(canvas).toHaveAttribute("data-toppings-loaded", "true");
    await expect(canvas).toHaveAttribute("data-dish-assets-loaded", "true");
    const pixiCanvas = canvas.locator("canvas");
    const captureSoup = async (path?: string) => {
      const box = await pixiCanvas.boundingBox();
      if (!box) throw new Error("dish_canvas_missing");
      // The DOM toolbar overlaps the canvas bottom. Undo becomes enabled after
      // cooking, so compare the soup area rather than those unrelated controls.
      return page.screenshot({
        clip: { ...box, height: box.height * 0.8 },
        // Ambient CSS steam moves independently of the Pixi soup. Hide only
        // DOM decoration during capture; the renderer animation stays enabled.
        style: ".kitchen-screen .ks-stage::before, .kitchen-screen .ks-stage::after, .cfx-overlay { visibility: hidden !important; }",
        ...(path ? { path } : {}),
      });
    };
    // Virtual clock, installed once the dish is loaded: the crossfade is driven by requestAnimationFrame / performance.now, so
    // stepping the clock makes the assertions independent of machine load while asset loading still runs in real time.
    await page.clock.install();
    await page.clock.runFor(300);
    const before = await captureSoup(test.info().outputPath("broth-before.png"));
    await page.clock.pauseAt(new Date(Date.now() + 60 * 60_000)); // frozen before the click, so the crossfade cannot finish unobserved
    const clearStock = page.getByRole("button", { name: "清湯をとる" });
    await expect(clearStock).toBeEnabled();
    await clearStock.click();
    await expect(clearStock).toBeDisabled();
    if (reducedMotion === "reduce" || inGameReducedMotion) {
      await expect(canvas).toHaveAttribute("data-broth-transition-active", "false");
      await expect(canvas).toHaveAttribute("data-toppings-loaded", "true");
      await page.clock.runFor(100); // publish the final image on the next render frames
      await expect(canvas).toHaveAttribute("data-broth-transition-active", "false");
    } else {
      await expect(canvas).toHaveAttribute("data-broth-transition-active", "true");
      await page.clock.runFor(120); // mid-crossfade
      await expect(canvas).toHaveAttribute("data-broth-transition-active", "true");
      expect(Buffer.compare(before, await captureSoup())).not.toBe(0);
      await page.clock.runFor(4_000); // far beyond the crossfade length
      await expect(canvas).toHaveAttribute("data-broth-transition-active", "false");
    }
    const finalDish = await captureSoup(test.info().outputPath("broth-final.png"));
    if (visualAssetId === "BRO001") {
      // The command changes flavor, but uses the same image. Once the display-only
      // effect ends, the fitted soup surface must return to its exact original size.
      expect(Buffer.compare(before, finalDish)).toBe(0);
    } else {
      expect(Buffer.compare(before, finalDish)).not.toBe(0);
    }
  });
}
