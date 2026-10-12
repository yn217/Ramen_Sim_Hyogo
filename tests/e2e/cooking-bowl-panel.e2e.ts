import { expect, test } from "@playwright/test";

for (const [w, h] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
  test(`bowl panel ${w}x${h}: registered bowls, only supported selectable, recipe never changes for unsupported`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    const undo = page.getByRole("button", { name: "元に戻す" });
    await expect(undo).toBeDisabled();
    await page.getByRole("button", { name: "どんぶり変更" }).click();
    const panel = page.locator('[data-role="bowl-select"]');
    await expect(panel).toBeVisible();
    const cards = panel.locator(".bowl-card");
    await expect(cards).toHaveCount(10);
    await expect(panel.locator('.bowl-card[data-supported="true"]')).toHaveCount(1);
    await expect(panel.locator('.bowl-card[data-supported="false"]')).toHaveCount(9);
    await expect(panel.locator('.bowl-card[data-supported="false"]').first()).toBeDisabled();
    await expect(panel.locator('.bowl-card[data-supported="false"]').first()).toContainText("画像調整中");
    await expect(panel.locator('.bowl-card[data-bowl="BWL001"]')).toContainText("藍色の伝統ラーメン鉢");
    await page.screenshot({ path: `docs/ui-skin/screenshots/cooking-ui2/bowl-panel-${w}x${h}.png` });

    await panel.locator('.bowl-card[data-bowl="BWL002"]').click({ force: true }); // disabled: no effect
    await expect(panel).toBeVisible();
    await expect(undo).toBeDisabled();

    await panel.locator('.bowl-card[data-bowl="BWL001"]').click(); // current bowl: closes without a recipe change
    await expect(panel).toHaveCount(0);
    await expect(undo).toBeDisabled();

    await page.getByRole("button", { name: "どんぶり変更" }).click();
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
  });
}
