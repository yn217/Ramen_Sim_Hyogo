import { expect, test } from "@playwright/test";

test("free cooking opens with the oblique bowl texture loaded", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "ラーメン制作モード（自由制作）" }).click();

  const dish = page.locator(".dish-canvas");
  await expect(dish).toHaveAttribute("data-bowl-loaded", "true");
  const canvas = dish.locator("canvas");
  await expect(canvas).toBeVisible();
  await page.screenshot({ path: "test-results/cooking-oblique.png" });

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
});
