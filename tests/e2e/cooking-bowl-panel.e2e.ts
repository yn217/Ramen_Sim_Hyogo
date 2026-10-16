import { expect, test } from "@playwright/test";

for (const [w, h] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
test(`bowl panel ${w}x${h}: all registered bowls switch to a loaded vessel`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    const undo = page.getByRole("button", { name: "ひとつ戻す" });
    await expect(undo).toBeDisabled();
    await page.getByRole("button", { name: "器を変える" }).click();
    const panel = page.locator('[data-role="bowl-select"]');
    await expect(panel).toBeVisible();
    const cards = panel.locator(".bowl-card");
    await expect(cards).toHaveCount(10);
    await expect(panel.locator('.bowl-card[data-supported="true"]')).toHaveCount(10);
    await expect(panel.locator('.bowl-card[data-supported="false"]')).toHaveCount(0);
    await expect(panel.locator('.bowl-card[data-bowl="BWL001"]')).toContainText("藍色の伝統ラーメン鉢");
    await page.screenshot({ path: `docs/ui-skin/screenshots/cooking-ui2/bowl-panel-${w}x${h}.png` });

    await panel.locator('.bowl-card[data-bowl="BWL007"]').click();
    await expect(panel).toHaveCount(0);
    const dish = page.locator(".dish-canvas");
    await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
    await expect(dish).not.toHaveAttribute("data-vessel-error");

    await page.getByRole("button", { name: "器を変える" }).click();
    await expect(panel.locator('.bowl-card[data-bowl="BWL007"]')).toHaveAttribute("aria-pressed", "true");
    await panel.locator('.bowl-card[data-bowl="BWL009"]').click();
    await expect(panel).toHaveCount(0);
    await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
    await expect(dish).not.toHaveAttribute("data-vessel-error");
    await expect(dish).not.toHaveAttribute("data-texture-error");

    await page.getByRole("button", { name: "器を変える" }).click();
    await panel.locator('.bowl-card[data-bowl="BWL010"]').click();
    await expect(panel).toHaveCount(0);
    await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
    await expect(dish).not.toHaveAttribute("data-vessel-error");
    await expect(dish).not.toHaveAttribute("data-texture-error");

    await page.getByRole("button", { name: "器を変える" }).click();
    await expect(panel.locator('.bowl-card[data-bowl="BWL010"]')).toHaveAttribute("aria-pressed", "true");
    await panel.locator('.bowl-card[data-bowl="BWL009"]').click();
    await expect(panel).toHaveCount(0);
    await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
    await expect(dish).not.toHaveAttribute("data-vessel-error");
    await expect(dish).not.toHaveAttribute("data-texture-error");
    await page.getByRole("button", { name: "器を変える" }).click();
    await panel.locator('.bowl-card[data-bowl="BWL002"]').click();
    await expect(panel).toHaveCount(0);
    await expect(dish).toHaveAttribute("data-dish-assets-loaded", "true");
    await expect(dish).not.toHaveAttribute("data-vessel-error");

    await page.getByRole("button", { name: "器を変える" }).click();
    await expect(panel.locator('.bowl-card[data-bowl="BWL002"]')).toHaveAttribute("aria-pressed", "true");
    await expect(panel.locator('.bowl-card[data-bowl="BWL001"]')).toHaveAttribute("aria-pressed", "false");
    await panel.locator('.bowl-card[data-bowl="BWL002"]').click(); // current bowl: closes without a recipe change
    await expect(panel).toHaveCount(0);

    await page.getByRole("button", { name: "器を変える" }).click();
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
  });
}
