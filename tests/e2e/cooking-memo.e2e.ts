import { expect, test } from "@playwright/test";

for (const [w, h] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
  test(`taste memo ${w}x${h}: auto comment, player memo saved by Save and restored, no page scroll`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    await page.getByRole("tab", { name: "試食" }).click();
    const memo = page.locator('[data-role="player-memo"]');
    await expect(page.locator('[data-role="taste-memo-auto"]')).not.toHaveText("");
    await memo.fill("塩は控えめ\n香りを足したい");
    await expect(page.locator(".taste-memo-count")).toContainText("未保存");
    await page.getByRole("button", { name: "保存" }).click();
    await expect(page.locator(".taste-memo-count")).toContainText("保存済み");
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
    await page.screenshot({ path: `docs/ui-skin/screenshots/cooking-ui2/memo-${w}x${h}.png` });
    if (w === 1920) {
      await page.reload();
      await page.locator(".mode-card-button.primary").click();
      await page.getByRole("tab", { name: "試食" }).click();
      await expect(memo).toHaveValue("塩は控えめ\n香りを足したい");
      await memo.fill("a".repeat(400));
      await expect(page.locator(".taste-memo-count")).toContainText("300 / 300");
    }
  });
}
