import { expect, test } from "@playwright/test";

// The asset versions move (bowl v7, noodles v10, ...): match any version, and any content hash a production build appends.
test("keeps the dish editable with state-aware Pixi placeholders when food art is missing", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/bowl-oblique-*.png", (route) => route.abort());
  await page.route("**/bro001-oblique-*.png", (route) => route.abort());
  await page.route("**/ndl*-oblique-*.png", (route) => route.abort());
  await page.route("**/top*-oblique-*.png", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const dish = page.locator(".dish-canvas");
  const canvas = dish.locator("canvas");
  await expect(canvas).toBeVisible();
  await expect(dish).toHaveAttribute("data-ready", "true");
  await expect(dish).toHaveAttribute("data-bowl-loaded", "false");
  await expect(dish).toHaveAttribute("data-bowl-fallback", "true");
  await expect(dish).toHaveAttribute("data-texture-error", "asset_load_failed");
  await expect(dish).toHaveAttribute("data-asset-fallback-count", /[1-9]/);
  const rawOnionFrame = await canvas.screenshot();

  await page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ }).click();
  const roast = page.getByRole("button", { name: "ロースト（1回押す）" });
  await expect(roast).toBeEnabled();
  await roast.click();
  await expect(roast).toBeDisabled();
  await expect.poll(async () => Buffer.compare(rawOnionFrame, await canvas.screenshot()), { timeout: 5_000 }).not.toBe(0);
});
