import { expect, test } from "@playwright/test";
import ingredientSource from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniqueSource from "../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesSource from "../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import recipeSource from "../../data/recipes/examples.prototype.json" with { type: "json" };
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";

test("divided platter does not reuse the default bowl auto-arrangement", async ({ page }) => {
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
  const unlocked = new Set(catalogue.ingredients.map((item) => item.unlockEventId));
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.divided_platter";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  session.addTopping("ingredient.scallion", 8, { x: 0.8, y: 0.57 });
  const saved = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript((record) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(record));
  }, saved);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();

  const before = await page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype") ?? "null"));
  await page.getByRole("button", { name: "おまかせ" }).click();
  await expect(page.locator(".notice-area")).toContainText("この器の自動盛り付け候補はまだありません");
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype") ?? "null"));

  expect(after.state.recipe).toEqual(before.state.recipe);
  expect(after.state.revision).toBe(before.state.revision);
});
