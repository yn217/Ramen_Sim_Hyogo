import { expect, test } from "@playwright/test";

for (const [w, h] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
  test(`reset plating ${w}x${h}: confirm, keeps toppings, one undo`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    const reset = page.getByRole("button", { name: "盛り付け位置を初期配置へ戻す" });
    const counter = page.locator(".dish-heading .slot-counter");
    await expect(reset).toBeDisabled(); // base recipe is already at its initial arrangement
    await page.locator(".ingredient-card").nth(2).click();
    await expect(counter).toHaveText("2 / 12");
    await expect(reset).toBeDisabled(); // a freshly added topping already sits at its initial spot
    await page.getByRole("button", { name: /右|→/ }).first().click(); // nudge the selected topping
    await page.getByRole("button", { name: /下|↓/ }).first().click();
    await expect(reset).toBeEnabled();
    const undo = page.getByRole("button", { name: "元に戻す" });

    page.once("dialog", (d) => d.dismiss());
    await reset.click();
    await expect(reset).toBeEnabled(); // cancelled: nothing changed

    page.once("dialog", (d) => d.accept());
    await reset.click();
    await expect(reset).toBeDisabled();
    await expect(counter).toHaveText("2 / 12"); // toppings kept
    await page.screenshot({ path: `docs/ui-skin/screenshots/cooking-ui2/reset-${w}x${h}.png` });
    await undo.click(); // one undo restores the nudged layout
    await expect(reset).toBeEnabled();
    await expect(counter).toHaveText("2 / 12");
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
  });
}
