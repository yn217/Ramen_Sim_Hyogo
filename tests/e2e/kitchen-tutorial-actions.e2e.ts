import { expect, test } from "@playwright/test";

test("kitchen tutorial advances only after committed add and drag actions, and resumes its step after reload", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator(".mode-card-button.primary").click();

  const tutorial = page.locator('[data-role="kitchen-tutorial"]');
  await expect(tutorial.locator(".kt-progress")).toHaveText("1 / 4");
  await expect(tutorial.getByRole("button", { name: "次へ", exact: true })).toHaveCount(0);

  await page.locator(".ingredient-card").filter({ hasText: "青ねぎ" }).click();
  await expect(tutorial.locator(".kt-progress")).toHaveText("2 / 4");
  await expect(tutorial.getByRole("button", { name: "次へ", exact: true })).toHaveCount(0);

  await page.reload();
  await page.locator(".mode-card-button.primary").click();
  await expect(tutorial.locator(".kt-progress")).toHaveText("2 / 4");

  const dish = page.locator(".dish-canvas");
  const canvas = page.locator(".dish-canvas canvas");
  await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("dish_canvas_bounds_missing");
  await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.5);
  await page.mouse.down();
  await expect(dish).toHaveAttribute("data-drag-active", "true");
  await page.mouse.move(bounds.x + bounds.width * 0.60, bounds.y + bounds.height * 0.52);
  await page.mouse.up();
  await expect(dish).toHaveAttribute("data-drag-active", "false");
  await expect(tutorial.locator(".kt-progress")).toHaveText("3 / 4");
});
