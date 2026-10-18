import { expect, test } from "@playwright/test";

const SAVE_KEY = "ramen-sim-hyogo:prototype-cooking:browser-prototype";

test("selecting a seasoning is read-only; legacy grams change only by explicit count, undo/redo, and save", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/", { waitUntil: "commit" });
  await page.getByRole("button", { name: "ラーメン制作モード（自由制作）" }).click();
  await page.getByRole("button", { name: "保存", exact: true }).click();
  const savedBeforeEmptySelection = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null")?.state, SAVE_KEY);
  await page.locator(".ingredient-panel").getByRole("button", { name: /白塩の海塩/ }).click();
  await expect(page.locator('.ks-count-chip[data-count="0"]')).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null")?.state, SAVE_KEY)).toEqual(savedBeforeEmptySelection);

  // Convert the saved fixture to a valid legacy amount without a dose-master version.
  await page.evaluate((key) => {
    const record = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!record?.state?.recipe) throw new Error("prototype_save_missing");
    record.state.recipe.seasonings = [
      { ingredientId: "ingredient.salt", quantityGrams: 0.4, techniqueId: "" },
      { ingredientId: "ingredient.salt", quantityGrams: 0.5, techniqueId: "" },
    ];
    delete record.state.recipe.seasoningDoseMasterVersion;
    localStorage.setItem(key, JSON.stringify(record));
  }, SAVE_KEY);
  const savedBeforeLegacySelection = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null")?.state, SAVE_KEY);
  await page.reload();
  await page.locator(".mode-card-button.primary").click();

  const legacyStatus = page.locator('[data-role="kitchen.seasoning-status"]');
  await expect(legacyStatus).toHaveText("旧レシピの量：0.9 g（互換表示・マスタ: 未記録）");
  await expect(page.locator(".ks-count-chip[aria-pressed='true']")).toHaveCount(0);
  await page.locator(".ingredient-panel").getByRole("button", { name: /白塩の海塩/ }).click();
  await expect(legacyStatus).toHaveText("旧レシピの量：0.9 g（互換表示・マスタ: 未記録）");
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null")?.state, SAVE_KEY)).toEqual(savedBeforeLegacySelection);

  // A legacy amount split over duplicate lines is still one ingredient count: zero removes both lines atomically.
  await page.locator('.ks-count-chip[data-count="0"]').click();
  await expect(page.locator('.ks-count-chip[data-count="0"]')).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null")?.state.recipe.seasonings, SAVE_KEY)).toEqual([]);
  await page.getByRole("button", { name: "ひとつ戻す" }).click();
  await expect(legacyStatus).toHaveText("旧レシピの量：0.9 g（互換表示・マスタ: 未記録）");
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null")?.state.recipe.seasonings, SAVE_KEY)).toEqual(savedBeforeLegacySelection.recipe.seasonings);

  const oneUse = page.locator('.ks-count-chip[data-count="1"]');
  await oneUse.click();
  await expect(legacyStatus).toHaveCount(0);
  await expect(oneUse).toHaveAttribute("aria-pressed", "true");
  const undo = page.getByRole("button", { name: "ひとつ戻す" });
  const redo = page.getByRole("button", { name: "やり直す" });
  await undo.click();
  await expect(legacyStatus).toHaveText("旧レシピの量：0.9 g（互換表示・マスタ: 未記録）");
  await redo.click();
  await expect(oneUse).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "保存", exact: true }).click();
  await page.reload();
  await page.locator(".mode-card-button.primary").click();
  await expect(page.locator('.ks-count-chip[data-count="1"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-role="kitchen.seasoning-status"]')).toHaveCount(0);
});
