import { expect, test } from "@playwright/test";

const label = process.env.LAYOUT_SHOT ?? "after";
const sizes = [{ width: 1920, height: 1080 }, { width: 1600, height: 900 }, { width: 1280, height: 720 }];

for (const size of sizes) {
  test(`free cooking screen fits ${size.width}x${size.height} without page scroll`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
    await expect(page.locator(".dish-canvas")).toBeVisible();
    await page.waitForTimeout(1200); // let the Pixi dish finish loading its textures
    await page.screenshot({ path: test.info().outputPath(`${label}-${size.width}x${size.height}.png`) });
    if (label === "before") return;
    const overflow = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, ih: window.innerHeight, iw: window.innerWidth }));
    expect(overflow.h).toBeLessThanOrEqual(overflow.ih);
    expect(overflow.w).toBeLessThanOrEqual(overflow.iw);
    for (const role of ["kitchen.topnav", "kitchen.tabs", "kitchen.actions"]) {
      const box = await page.locator(`[data-role="${role}"]`).first().boundingBox();
      expect(box, role).not.toBeNull();
      expect(box!.y + box!.height).toBeLessThanOrEqual(size.height + 1);
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 1);
    }
  });
}

test("played state: add toppings, roast, taste and save on the new layout (screenshot)", async ({ page }) => {
  test.skip(label === "before", "after-only");
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await expect(page.locator(".dish-canvas")).toHaveAttribute("data-dish-assets-loaded", "true");
  await page.locator(".ingredient-panel").getByRole("button", { name: /潮凪の玉ねぎ/ }).click();
  await page.locator(".ingredient-panel").getByRole("button", { name: /港のタコ/ }).click();
  await expect(page.locator(".slot-counter")).toHaveText("3 / 12");
  await page.locator(".slot-tile").nth(1).click();
  await page.getByRole("button", { name: "ロースト（1回押す）" }).click();
  await page.getByRole("button", { name: "試食する" }).click();
  await page.locator('[data-role="tasting.skip"]').click();
  await page.locator('[data-role="tasting.back"]').click();
  await expect(page.getByRole("heading", { name: "試食履歴" })).toBeVisible();
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: test.info().outputPath("after-played-1920x1080.png") });
  // the step tabs move the right window to the matching section without leaving the page
  await page.locator('[role="tab"]').filter({ hasText: "調理" }).click();
  await expect(page.locator("#ks-sec-cooking")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);

  await page.reload();
  const resume = page.locator(".mode-card-button.primary");
  await expect(resume).toBeEnabled();
  await resume.click();
  await expect(page.locator(".slot-counter")).toHaveText("3 / 12");
  await expect(page.locator(".tasting-history li")).toHaveCount(1);
  await expect(page.locator(".dish-canvas")).toHaveAttribute("data-dish-assets-loaded", "true");
  await expect(page.locator(".dish-canvas")).not.toHaveAttribute("data-texture-error");
  await page.getByRole("button", { name: /^02 潮凪の玉ねぎ/ }).click();
  await expect(page.getByRole("button", { name: "ロースト（1回押す）" })).toBeDisabled();
});
