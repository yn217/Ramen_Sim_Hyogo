import { expect, test } from "@playwright/test";

test("dev-only NSC013 review uses the natural noodle bundle in the indigo bowl", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/?reviewComposite=NSC013", { waitUntil: "commit" });
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  const dish = page.locator(".dish-canvas").first();
  await expect(dish).toHaveAttribute("data-noodle-soup-composite-asset", "NSC013");
  await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(dish).not.toHaveAttribute("data-error");
  const skip = page.getByRole("button", { name: "スキップ" });
  if (await skip.isVisible()) await skip.click();
  for (const size of [{ width: 1920, height: 1080 }, { width: 1600, height: 900 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    await expect(dish).toHaveAttribute("data-noodle-soup-composite-asset", "NSC013");
    await page.screenshot({ path: `test-results/bwl017-nsc013-${size.width}x${size.height}.png`, fullPage: false });
  }
});
