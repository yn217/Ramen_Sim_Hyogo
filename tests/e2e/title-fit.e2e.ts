import { expect, test } from "@playwright/test";

/** The title screen (including Settings / Credits / Language and the notice line) fits the viewport without page scroll. */
for (const [width, height] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
  test(`title ${width}x${height}: nothing is pushed below the viewport and the page does not scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.locator("main.title-screen")).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`title-${width}x${height}.png`) });
    const metrics = await page.evaluate(() => {
      const bottoms = Array.from(document.querySelectorAll<HTMLElement>("main.title-screen footer, main.title-screen .title-footer, main.title-screen .title-footer-button, main.title-screen .title-language"))
        .map((el) => Math.round(el.getBoundingClientRect().bottom));
      return { scrollHeight: document.documentElement.scrollHeight, innerHeight: window.innerHeight, maxFooterBottom: Math.max(...bottoms) };
    });
    expect(metrics.maxFooterBottom, "footer controls and notice end inside the viewport").toBeLessThanOrEqual(metrics.innerHeight);
    expect(metrics.scrollHeight, "no page scroll").toBeLessThanOrEqual(metrics.innerHeight + 1);
    // The two mode cards stay visible and clickable inside the viewport.
    for (const name of [/ストーリーを始める|ストーリーを選ぶ/, /ラーメン制作モード（自由制作）/]) {
      const box = (await page.getByRole("button", { name }).boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
  });
}
