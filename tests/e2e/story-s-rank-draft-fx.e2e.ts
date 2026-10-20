import { expect, test } from "@playwright/test";

test("draft S-rank celebration overlay is opt-in and renders in tasting stage", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/?sRankFx=draft&reviewRank=SSS", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await expect(page.locator(".dish-canvas").first()).toHaveAttribute("data-dish-assets-loaded", "true");
  await page.locator(".kitchen-taste").click();
  await page.locator('[data-role="tasting.scene"]').waitFor();
  await page.locator('[data-role="tasting.skip"]').click();
  await expect(page.locator('[data-role="tasting.stage2"]')).toBeVisible();
  const overlay = page.locator(".tasting-stage2__draft-fx");
  await expect(overlay).toHaveCount(1);
  await expect(overlay).toHaveAttribute("src", /s-rank-celebration-effect-draft-v1\.png$/);
  await expect(overlay).toHaveJSProperty("naturalWidth", 1672);
  const koharu = page.locator(".tasting-stage2__koharu-draft");
  await expect(koharu).toHaveCount(1);
  await expect(koharu).toHaveJSProperty("naturalWidth", 1024);
  await page.screenshot({ path: "docs/design-review/screenshots/s-rank-draft-fx-1600x900.png" });
});
