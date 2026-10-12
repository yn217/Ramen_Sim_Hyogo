import { expect, test } from "@playwright/test";

for (const [w, h] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
  test(`step tabs ${w}x${h}: flat single row, linked to sections, keyboard`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    const tabs = page.locator('[data-role="step-tabs"] [role="tab"]');
    await expect(tabs).toHaveText(["レシピ", "調理", "盛り付け", "試食"]);
    const ys = await tabs.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().bottom)));
    expect(new Set(ys).size).toBe(1); // one horizontal row
    await expect(tabs.first()).toHaveAttribute("data-state", "selected");

    const scroller = page.locator(".ks-scroll");
    await tabs.nth(3).click();
    await expect(tabs.nth(3)).toHaveAttribute("data-state", "selected");
    await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.screenshot({ path: `docs/ui-skin/screenshots/cooking-ui2/step-tabs-${w}x${h}.png` });

    await tabs.nth(3).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(tabs.nth(2)).toHaveAttribute("data-state", "selected");
    await page.keyboard.press("Home");
    await expect(tabs.nth(0)).toHaveAttribute("data-state", "selected");
    await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBe(0);
    await page.keyboard.press("End");
    await expect(tabs.nth(3)).toHaveAttribute("data-state", "selected");
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
  });
}
