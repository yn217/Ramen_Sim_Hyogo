import { expect, test } from "@playwright/test";

test("reuses the Pixi canvas across zoom remounts and modal reopen", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();

  const open = page.getByRole("button", { name: "拡大表示" });
  const dialog = page.locator('[data-role="bowl-zoom"]');
  const canvas = dialog.locator(".dish-canvas canvas");
  await open.click();
  await expect(dialog).toBeVisible();
  await expect(canvas).toBeVisible();
  const originalCanvas = await canvas.elementHandle();
  expect(originalCanvas).not.toBeNull();

  const initialWidth = (await canvas.boundingBox())!.width;
  await dialog.getByRole("button", { name: "150%" }).click();
  await expect.poll(async () => (await canvas.boundingBox())!.width).toBeGreaterThan(initialWidth * 1.3);
  await expect.poll(async () => originalCanvas!.evaluate((element) => element.isConnected)).toBe(true);

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect.poll(async () => originalCanvas!.evaluate((element) => element.isConnected)).toBe(false);

  await open.click();
  await expect(dialog).toBeVisible();
  await expect(canvas).toBeVisible();
  await expect.poll(async () => originalCanvas!.evaluate((element) => element.isConnected)).toBe(true);
});
