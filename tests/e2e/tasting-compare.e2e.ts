import { expect, test, type Page } from "@playwright/test";

/** Issue #82: the second tasting shows the change from the first, plus a trend line and a next-step hint; the first shows none. */
const scene = (page: Page) => page.locator('[data-role="tasting.scene"]');

async function startFree(page: Page) {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await expect(page.locator(".dish-canvas").first()).toHaveAttribute("data-dish-assets-loaded", "true");
}

async function tasteAndWaitForResult(page: Page) {
  await page.getByRole("button", { name: "試食する" }).click();
  await expect(scene(page)).toBeVisible();
  await expect(scene(page)).toHaveAttribute("data-phase", "result", { timeout: 15_000 });
  await expect.poll(() => page.locator('.tasting-gauge[data-shown="true"]').count(), { timeout: 15_000 }).toBe(6);
}

test("first tasting has no deltas; the second shows all six changes, a trend and a hint; replay keeps them", async ({ page }) => {
  test.setTimeout(180_000);
  await startFree(page);
  await tasteAndWaitForResult(page);
  await expect(page.locator('[data-role="tasting.delta"]')).toHaveCount(0);
  await expect(page.locator('[data-role="tasting.trend"]')).toContainText("最初の一杯");
  await expect(page.locator('[data-role="tasting.hint"]')).toContainText("次のヒント");

  await page.getByRole("button", { name: "編集に戻る" }).click();
  await expect(scene(page)).toHaveCount(0);
  await page.locator(".ingredient-panel").getByRole("button", { name: "青ねぎ" }).evaluate((element) => (element as HTMLButtonElement).click());
  await expect(page.locator(".slot-counter").first()).toContainText(/\d+ \/ 12/);

  await tasteAndWaitForResult(page);
  await expect(page.locator('[data-role="tasting.delta"]')).toHaveCount(6);
  for (const text of await page.locator('[data-role="tasting.delta"]').allTextContents()) expect(text).toMatch(/^(\+\d+|−\d+|±0)$/);
  await expect(page.locator('[data-role="tasting.trend"]')).not.toContainText("最初の一杯");
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.screenshot({ path: test.info().outputPath("second-result-1280x720.png") });
  // Issue #84: the result panel uses the kitchen's cream look; every text role stays readable (WCAG AA 4.5:1) on it.
  const ratios = await page.evaluate(() => {
    const channels = (value: string) => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const lum = ([r, g, b]: number[]) => { const [x, y, z] = [r!, g!, b!].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * x! + 0.7152 * y! + 0.0722 * z!; };
    const bg = channels(getComputedStyle(document.querySelector('[data-role="tasting.result"]')!).backgroundColor);
    return ['[data-role="tasting.hint"]', '[data-role="tasting.trend"]', '[data-role="tasting.comment"]', '[data-role="tasting.delta"]', ".flat-gauge-value"].map((selector) => {
      const element = document.querySelector(`[data-role="tasting.result"] ${selector}`)!;
      const [hi, lo] = [lum(channels(getComputedStyle(element).color)), lum(bg)].sort((a, b) => b - a);
      return { selector, ratio: (hi! + 0.05) / (lo! + 0.05) };
    });
  });
  for (const { selector, ratio } of ratios) expect(ratio, selector).toBeGreaterThanOrEqual(4.5);
  const secondDeltas = await page.locator('[data-role="tasting.delta"]').allTextContents();

  // Replaying the same tasting compares with the same predecessor.
  await page.getByRole("button", { name: "もう一度見る" }).click();
  await expect(scene(page)).toHaveAttribute("data-phase", "result", { timeout: 15_000 });
  await expect.poll(() => page.locator('.tasting-gauge[data-shown="true"]').count(), { timeout: 15_000 }).toBe(6);
  expect(await page.locator('[data-role="tasting.delta"]').allTextContents()).toEqual(secondDeltas);
});
