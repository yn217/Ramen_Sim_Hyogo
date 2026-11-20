import { expect, test } from "@playwright/test";

test("keeps the oblique foreground rim source-aligned at target 16:9 sizes", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await page.locator("#recipe-choice").selectOption("recipe.prototype.sea_breeze");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const dish = page.locator(".dish-canvas");
  const foregroundTopping = page.locator(".slot-tile.occupied").nth(1);
  await foregroundTopping.click();
  await expect(foregroundTopping).toHaveAttribute("aria-pressed", "true");
  await expect(dish).toHaveAttribute("data-vessel-occlusion-source", "registered-mask-asset");
  for (const size of [
    { width: 1920, height: 1080 },
    { width: 1600, height: 900 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(size);
    await expect(dish).toHaveAttribute("data-ready", "true");
    await expect(dish).toHaveAttribute("data-toppings-loaded", "true");
    await expect(dish).not.toHaveAttribute("data-asset-fallback-count", /.+/);
    await expect(dish).not.toHaveAttribute("data-texture-error", "asset_load_failed");
    await dish.locator("canvas").screenshot({
      path: `test-results/bowl-source-aligned-foreground-${size.width}x${size.height}.png`,
    });
  }
});
