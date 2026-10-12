import { expect, test } from "@playwright/test";

for (const [w, h] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
  test(`right panel ${w}x${h}: gauges and all 12 used-ingredient slots visible without scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    const panel = page.locator("#evaluation-panel");
    const slots = page.locator(".ks-right .slot-tile");
    await expect(slots).toHaveCount(12);
    const box = (await panel.boundingBox())!;
    for (const i of [0, 5, 6, 11]) {
      const b = (await slots.nth(i).boundingBox())!;
      expect(b.y + b.height, `slot ${i} bottom`).toBeLessThanOrEqual(box.y + box.height + 1);
      expect(b.y, `slot ${i} top`).toBeGreaterThanOrEqual(box.y);
    }
    await expect(page.locator(".ks-right .flat-gauge").first()).toBeInViewport();
    await page.screenshot({ path: `docs/ui-skin/screenshots/cooking-ui2/right-panel-${w}x${h}.png` });
  });
}
