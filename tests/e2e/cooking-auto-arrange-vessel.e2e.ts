import { expect, test } from "@playwright/test";
import ingredientSource from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniqueSource from "../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesSource from "../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import recipeSource from "../../data/recipes/examples.prototype.json" with { type: "json" };
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";

test("divided platter auto-arranges a topping only within its authored garnish well", async ({ page }) => {
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
  const unlocked = new Set(catalogue.ingredients.map((item) => item.unlockEventId));
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.vesselId = "vessel.divided_platter";
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  session.addTopping("ingredient.scallion", 8, { x: 0.83, y: 0.57 });
  const saved = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript((record) => {
    localStorage.setItem("ramen-sim-hyogo:prototype-cooking:browser-prototype", JSON.stringify(record));
  }, saved);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "つづきから" }).click();

  const before = await page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype") ?? "null"));
  await page.getByRole("button", { name: "おまかせ" }).click();
  await expect.poll(() => page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype") ?? "null");
    return saved?.state?.recipe?.slots?.find(Boolean)?.placement ?? null;
  })).not.toEqual(before.state.recipe.slots.find(Boolean).placement);
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem("ramen-sim-hyogo:prototype-cooking:browser-prototype") ?? "null"));

  expect(after.state.recipe.vesselId).toBe("vessel.divided_platter");
  const placement = after.state.recipe.slots.find(Boolean).placement as { x: number; y: number };
  const normalizedDistance = ((placement.x - 0.8) / 0.08) ** 2 + ((placement.y - 0.57) / 0.06) ** 2;
  expect(normalizedDistance).toBeLessThanOrEqual(1);
  expect(after.state.revision).toBeGreaterThan(before.state.revision);
});
