import { expect, test } from "@playwright/test";
import ingredientSource from "../../data/ingredients/catalog.prototype.json" with { type: "json" };
import techniqueSource from "../../data/techniques/catalog.prototype.json" with { type: "json" };
import rulesSource from "../../data/balance/cooking-prototype-rules.json" with { type: "json" };
import recipeSource from "../../data/recipes/examples.prototype.json" with { type: "json" };
import { PrototypeCookingSession } from "../../src/core/application/prototype-cooking-session.js";
import { createPrototypeCatalog, type PrototypeRecipe, type PrototypeRules } from "../../src/systems/cooking/prototype/index.js";
import { MemoryPrototypeCookingSavePort } from "../../src/systems/save/prototype-cooking-save.js";

test("keeps the saved bowl and recipe when a smaller bowl cannot contain placed toppings", async ({ page }) => {
  const catalogue = createPrototypeCatalog(ingredientSource, techniqueSource);
  const unlocked = new Set(catalogue.ingredients.map((item) => item.unlockEventId));
  const recipe = structuredClone((recipeSource as { recipes: PrototypeRecipe[] }).recipes[0]!);
  recipe.slots = Array.from({ length: 12 }, () => null);
  const session = new PrototypeCookingSession(recipe, {}, catalogue, rulesSource as PrototypeRules, unlocked, "unlimited");
  session.addTopping("ingredient.scallion", 8, { x: 0.8, y: 0.5 });
  const savedRecord = session.save(new MemoryPrototypeCookingSavePort(), "browser-prototype");
  const storageKey = "ramen-sim-hyogo:prototype-cooking:browser-prototype";

  await page.addInitScript(({ key, record }) => localStorage.setItem(key, JSON.stringify(record)), { key: storageKey, record: savedRecord });
  await page.goto("/");
  await page.getByRole("button", { name: "つづきから" }).click();
  const tutorialSkip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await tutorialSkip.isVisible().catch(() => false)) await tutorialSkip.click();

  await page.getByRole("button", { name: "器を変える" }).click();
  await page.locator('.bowl-card[data-bowl="BWL002"]').click();
  await expect(page.locator('[data-role="bowl-select"]')).toHaveCount(0);
  const savedRecipe = await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    const record = raw ? JSON.parse(raw) as { state?: { recipe?: { vesselId?: string; slots?: Array<{ ingredientId?: string } | null> } } } : null;
    return { vesselId: record?.state?.recipe?.vesselId, toppings: record?.state?.recipe?.slots?.filter(Boolean).map((slot) => slot?.ingredientId) ?? [] };
  }, storageKey);
  expect(savedRecipe).toEqual({ vesselId: "vessel.indigo_bowl", toppings: ["ingredient.scallion"] });
});

for (const [w, h] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
test(`bowl panel ${w}x${h}: all registered bowls switch to a loaded vessel`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await page.locator("#recipe-choice").selectOption("recipe.prototype.clear_chicken");
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    const undo = page.getByRole("button", { name: "ひとつ戻す" });
    await expect(undo).toBeDisabled();
    await page.getByRole("button", { name: "器を変える" }).click();
    const panel = page.locator('[data-role="bowl-select"]');
    await expect(panel).toBeVisible();
    const cards = panel.locator(".bowl-card");
    await expect(cards).toHaveCount(10);
    await expect(panel.locator('.bowl-card[data-supported="true"]')).toHaveCount(9);
    await expect(panel.locator('.bowl-card[data-supported="false"]')).toHaveCount(1);
    await expect(panel.locator('.bowl-card[data-bowl="BWL007"]')).toHaveAttribute("aria-disabled", "true");
    await expect(panel.locator('.bowl-card[data-bowl="BWL001"]')).toContainText("藍色の伝統ラーメン鉢");
    await expect(panel.locator('.bowl-card[data-bowl="BWL007"]')).toBeDisabled();
    const dish = page.locator(".dish-canvas");
    await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
    await expect(dish).not.toHaveAttribute("data-vessel-error");
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);

    // Changing to the explicit tsukemen fixture changes vessel compatibility as well;
    // a ramen draft must never be silently converted by clicking a serving set.
    await page.getByRole("combobox", { name: "レシピ" }).selectOption("recipe.prototype.tsukemen_trial");
    await page.getByRole("button", { name: "器を変える" }).click();
    await expect(panel.locator('.bowl-card[data-supported="true"]')).toHaveCount(1);
    await expect(panel.locator('.bowl-card[data-bowl="BWL007"]')).toHaveAttribute("aria-disabled", "false");
    await expect(panel.locator('.bowl-card[data-bowl="BWL007"]')).toHaveAttribute("aria-pressed", "true");
    await expect(panel.locator('.bowl-card[data-bowl="BWL001"]')).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
  });
}
