import { expect, test } from "@playwright/test";

for (const [w, h] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
  test(`free cooking HUD ${w}x${h}: labels only, no fake date or money`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    await expect(page.locator('[data-role="kitchen.hud-title"]')).toHaveText("自由制作");
    await expect(page.locator('[data-role="kitchen.currency"]')).toHaveText("食材無制限");
    const top = await page.locator(".ks-stage").innerText();
    expect(top).not.toMatch(/日目|\d+\s*G\b|— G/);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
    await page.screenshot({ path: `docs/ui-skin/screenshots/cooking-ui2/hud-free-${w}x${h}.png` });
  });
}
