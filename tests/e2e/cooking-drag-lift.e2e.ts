import { expect, test } from "@playwright/test";

test("Pixi drag lifts only the topping art and commits its placement on release", async ({ page }) => {
  await page.setViewportSize({ width: 1680, height: 940 });
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const dish = page.locator(".dish-canvas");
  const canvas = page.locator(".dish-canvas canvas");
  await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(canvas).toHaveAttribute("data-drag-lift-active", "false");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("dish_canvas_bounds_missing");
  const slotCount = page.locator(".dish-heading .slot-counter");
  await expect(slotCount).toHaveText("1 / 12");
  const start = { x: bounds.x + bounds.width * 0.516, y: bounds.y + bounds.height * 0.4492 };

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await expect(canvas).toHaveAttribute("data-drag-lift-active", "true");
  await expect(slotCount).toHaveText("1 / 12"); // pointer movement is visual-only until release
  await page.mouse.move(bounds.x + bounds.width * 0.596, start.y);
  await expect(canvas).toHaveAttribute("data-drag-lift-active", "true");
  await page.mouse.up();

  await expect(canvas).toHaveAttribute("data-drag-lift-active", "false");
  await expect(slotCount).toHaveText("1 / 12");
  await expect(page.getByRole("button", { name: "元に戻す" })).toBeEnabled();
});
