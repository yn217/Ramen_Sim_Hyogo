import { expect, test } from "@playwright/test";

test("discards an older ingredient texture load after cooking state changes", async ({ page }) => {
  let releaseRawTexture!: () => void;
  let releaseRoastedTexture!: () => void;
  let rawTextureRequested!: () => void;
  let roastedTextureRequested!: () => void;
  const rawTextureGate = new Promise<void>((resolve) => { releaseRawTexture = resolve; });
  const roastedTextureGate = new Promise<void>((resolve) => { releaseRoastedTexture = resolve; });
  const rawTextureRequest = new Promise<void>((resolve) => { rawTextureRequested = resolve; });
  const roastedTextureRequest = new Promise<void>((resolve) => { roastedTextureRequested = resolve; });

  await page.route("**/top001-oblique-v5*.png", async (route) => {
    rawTextureRequested();
    await rawTextureGate;
    await route.continue();
  });
  await page.route("**/top002-oblique-v5*.png", async (route) => {
    roastedTextureRequested();
    await roastedTextureGate;
    await route.continue();
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const dish = page.locator(".dish-canvas");
  const canvas = dish.locator("canvas");
  await expect(canvas).toBeVisible();
  await page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ }).click();
  await rawTextureRequest;

  const roast = page.getByRole("button", { name: "ロースト（1回押す）" });
  await expect(roast).toBeEnabled();
  await roast.click();
  await roastedTextureRequest;
  await expect(dish).toHaveAttribute("data-toppings-loaded", "false");
  releaseRoastedTexture();
  await expect(dish).toHaveAttribute("data-toppings-loaded", "true");
  await expect(dish).not.toHaveAttribute("data-texture-error", "asset_load_failed");

  releaseRawTexture();
  await expect(dish).toHaveAttribute("data-stale-texture-loads-discarded", "1");
  await expect(dish).not.toHaveAttribute("data-texture-error", "asset_load_failed");
});
