import { expect, test } from "@playwright/test";

const sizes = [
  { width: 1920, height: 1080 },
  { width: 1600, height: 900 },
  { width: 1280, height: 720 },
] as const;

for (const size of sizes) {
  test(`free cooking clean audit ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    await expect(page.locator(".dish-canvas")).toHaveAttribute("data-dish-assets-loaded", "true");
    const skip = page.getByRole("button", { name: "スキップ" });
    if (await skip.isVisible()) await skip.click();
    await expect(page.locator('[data-role="kitchen.dragnote"]')).toBeVisible();
    await page.screenshot({ path: `docs/ui-skin/screenshots/cooking-layout/clean-audit-20261020-${size.width}x${size.height}.png` });
  });
}
