import { expect, test } from "@playwright/test";

/**
 * Issue #81 (visual part): placing a topping pops its slot tile, cooking flashes it, and both clear on their own. The pulse timer
 * runs on Playwright's virtual clock so the check does not race the 800 ms window on a slow machine.
 */
test("slot tile reacts to adding and to roasting, then settles on its own; the pulse changes no game state", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: /ラーメン制作モード（自由制作）/ }).click();
  await expect(page.locator(".dish-canvas").first()).toHaveAttribute("data-dish-assets-loaded", "true");
  // No fanfare for the recipe that was already there when the screen opened.
  await expect(page.locator(".slot-tile[data-pulse]")).toHaveCount(0);

  await page.clock.install({ time: new Date("2026-10-17T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-10-17T00:00:05Z"));
  const occupiedBefore = await page.locator(".slot-tile.occupied").count();

  await page.locator(".ingredient-panel").getByRole("button", { name: /玉ねぎ/ }).first().evaluate((element) => (element as HTMLButtonElement).click());
  await expect(page.locator(".slot-tile.occupied")).toHaveCount(occupiedBefore + 1);
  await expect(page.locator('.slot-tile[data-pulse="added"]')).toHaveCount(1);
  await page.clock.runFor(1000);
  await expect(page.locator(".slot-tile[data-pulse]")).toHaveCount(0);
  await expect(page.locator(".slot-tile.occupied")).toHaveCount(occupiedBefore + 1); // cosmetic only

  // Roast with the single press: the tile flashes as "cooked" and settles.
  await page.locator(".slot-tile.occupied", { hasText: "玉ねぎ" }).first().click();
  await page.getByRole("button", { name: /^ロースト/ }).click();
  await expect(page.locator('.slot-tile[data-pulse="cooked"]')).toHaveCount(1);
  await page.clock.runFor(1000);
  await expect(page.locator(".slot-tile[data-pulse]")).toHaveCount(0);
});
