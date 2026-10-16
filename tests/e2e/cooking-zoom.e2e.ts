import { expect, test } from "@playwright/test";

for (const [w, h] of [[1920, 1080], [1600, 900], [1280, 720]] as const) {
  test(`bowl zoom ${w}x${h}: view-only modal, 100-150%, three ways to close, recipe untouched`, async ({ page }) => {
    // Measured: every modal open builds a new Pixi application and reloads the dish textures (~3 s each on a software-GL runner).
    // The test opens it three times (Esc, backdrop, close button), so the default 30 s budget is below the real cost of the flow.
    test.setTimeout(90_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    await page.locator(".ingredient-card").nth(2).click(); // add scallion
    const counter = page.locator(".slot-counter");
    await expect(counter).toHaveText("2 / 12");
    const undoBefore = await page.getByRole("button", { name: "ひとつ戻す" }).isDisabled();
    const open = page.getByRole("button", { name: "拡大表示" });
    const dialog = page.locator('[data-role="bowl-zoom"]');
    const canvas = dialog.locator(".dish-canvas canvas");

    await open.click();
    await expect(dialog).toBeVisible();
    await expect(canvas).toBeVisible();
    const small = (await canvas.boundingBox())!.width;
    await dialog.getByRole("button", { name: "150%" }).click();
    await expect.poll(async () => (await canvas.boundingBox())!.width).toBeGreaterThan(small * 1.3);
    await page.screenshot({ path: `docs/ui-skin/screenshots/cooking-ui2/zoom-150-${w}x${h}.png` });
    // Drag attempts inside the modal change nothing.
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 30); await page.mouse.up();

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await open.click();
    await page.locator('[data-role="bowl-zoom-backdrop"]').click({ position: { x: 4, y: 4 } });
    await expect(dialog).toHaveCount(0);
    await open.click();
    await dialog.getByRole("button", { name: "閉じる" }).click();
    await expect(dialog).toHaveCount(0);

    await expect(counter).toHaveText("2 / 12");
    expect(await page.getByRole("button", { name: "ひとつ戻す" }).isDisabled()).toBe(undoBefore);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
  });
}
