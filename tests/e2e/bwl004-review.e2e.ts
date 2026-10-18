import { expect, test } from "@playwright/test";

test("dev-only NSC014 review uses the BWL004 shallow plate without changing normal resolution", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/?reviewComposite=NSC014", { waitUntil: "commit" });
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  const dish = page.locator(".dish-canvas").first();
  await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
  await page.getByRole("button", { name: "器を変える" }).click();
  await page.getByRole("button", { name: "フレンチ風浅皿" }).click();
  await expect(dish).toHaveAttribute("data-noodle-soup-composite-asset", "NSC014");
  await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(dish).not.toHaveAttribute("data-error");
  const skip = page.getByRole("button", { name: "スキップ" });
  if (await skip.isVisible()) await skip.click();
  await page.screenshot({ path: "docs/design-review/screenshots/bwl004-review/bwl004-nsc014-1600x900.png", fullPage: false });
});
