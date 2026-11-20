import { expect, test } from "@playwright/test";

test("Free Cooking preserves selected vessel, soup, and noodles after save and resume", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("combobox", { name: "レシピ" }).selectOption("recipe.prototype.clear_chicken");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const tutorialSkip = page.getByRole("button", { name: "スキップ", exact: true });
  if (await tutorialSkip.count()) await tutorialSkip.click();

  const dish = page.locator(".dish-canvas");
  await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
  await page.getByRole("button", { name: "器を変える" }).click();
  await page.locator('.bowl-card[data-bowl="BWL002"]').click();

  // The production catalog currently exposes one soup and one noodle choice;
  // this verifies those base-component controls and their saved recipe contract.
  await page.getByRole("tab", { name: "スープ", exact: true }).click();
  const soupChoice = page.getByRole("button", { name: "鶏ガラ" });
  await expect(soupChoice).toBeVisible();
  await soupChoice.click();
  await expect(soupChoice).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("tab", { name: "麺", exact: true }).click();
  const noodleChoice = page.getByRole("button", { name: "細麺" });
  await expect(noodleChoice).toBeVisible();
  await noodleChoice.click();
  await expect(noodleChoice).toHaveAttribute("aria-pressed", "true");

  const saveKey = "ramen-sim-hyogo:prototype-cooking:browser-prototype";
  const readBaseRecipe = () => page.evaluate((key) => {
    const recipe = JSON.parse(localStorage.getItem(key) ?? "null")?.state?.recipe;
    if (!recipe) return null;
    return {
      vesselId: recipe.vesselId,
      brothId: recipe.brothId,
      broth: recipe.broth,
      noodlesId: recipe.noodlesId,
      noodles: recipe.noodles,
    };
  }, saveKey);
  const savedRecipe = await readBaseRecipe();
  expect(savedRecipe).toMatchObject({
    vesselId: "vessel.ivory_bowl",
    brothId: "broth.clear_chicken",
    broth: {
      sourceItems: [{ ingredientId: "ingredient.chicken_bones", quantityGrams: 100, techniqueId: "tech.clear_stock" }],
      volumeMl: 350,
      visualAssetId: "BRO001",
    },
    noodlesId: "ingredient.noodles",
    noodles: { ingredientId: "ingredient.noodles", quantityGrams: 120, visualAssetId: "NDL015" },
  });

  await page.getByRole("button", { name: "保存", exact: true }).click();
  await page.reload();
  await page.locator(".mode-card-button.primary").click();
  await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
  expect(await readBaseRecipe()).toEqual(savedRecipe);
});
