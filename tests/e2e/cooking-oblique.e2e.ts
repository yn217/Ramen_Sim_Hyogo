import { expect, test } from "@playwright/test";

test("free cooking: oblique bowl, drag/history, roast, taste/improve, save/reload and 12-slot limit", async ({ page }) => {
  await page.setViewportSize({ width: 1680, height: 940 });
  await page.goto("/");
  await page.getByRole("button", { name: "ラーメン制作モード（自由制作）" }).click();

  const dish = page.locator(".dish-canvas");
  await expect(dish).toHaveAttribute("data-bowl-loaded", "true");
  const canvas = dish.locator("canvas");
  await expect(canvas).toBeVisible();
  await expect(page.locator(".character-panel img")).toBeVisible();
  await expect(page.locator(".top-game-nav")).toBeVisible();
  await expect(page.locator(".ingredient-card")).toHaveCount(3);
  await expect(page.locator(".slot-tile")).toHaveCount(12);
  await page.screenshot({ path: "test-results/cooking-ui-after.png", fullPage: true });

  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("dish_canvas_bounds_missing");
  await page.mouse.move(bounds.x + bounds.width * 0.516, bounds.y + bounds.height * 0.4492);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.596, bounds.y + bounds.height * 0.4492);
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "元に戻す" })).toBeEnabled();
  await page.getByRole("button", { name: "元に戻す" }).click();
  await expect(page.getByRole("button", { name: "やり直す" })).toBeEnabled();
  await page.getByRole("button", { name: "やり直す" }).click();
  await expect(page.getByRole("button", { name: "元に戻す" })).toBeEnabled();

  await page.locator("#ingredient-choice").selectOption("ingredient.onion");
  await page.getByRole("button", { name: "具材を追加" }).click();
  const roast = page.getByRole("button", { name: "ロースト（1回押す）" });
  await expect(roast).toBeEnabled();
  await roast.click();
  await expect(roast).toBeDisabled();

  const taste = page.getByRole("button", { name: "試食する" });
  await taste.click();
  await expect(page.getByRole("heading", { name: "試食履歴" })).toBeVisible();
  await expect(taste).toBeDisabled();
  await page.locator("#selected-quantity").fill("18");
  await expect(taste).toBeEnabled();
  await taste.click();
  await expect(page.locator(".tasting-history li")).toHaveCount(2);
  await expect(page.locator("#selected-quantity")).toHaveValue("18");
  await page.getByRole("button", { name: "保存", exact: true }).click();

  await page.reload();
  const continueButton = page.locator(".mode-card-button.primary");
  await expect(continueButton).toBeEnabled();
  await continueButton.click();
  await expect(page.locator(".tasting-history li")).toHaveCount(2);
  await page.locator(".slot-tile").filter({ hasText: "潮凪の玉ねぎ" }).click();
  await expect(page.locator("#selected-quantity")).toHaveValue("18");

  const addTopping = page.getByRole("button", { name: "具材を追加" });
  for (let count = 0; count < 10; count += 1) await addTopping.click();
  await expect(page.locator(".dish-heading .slot-counter")).toHaveText("12 / 12");
  await expect(addTopping).toBeDisabled();
});
